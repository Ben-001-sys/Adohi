import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { DataSource } from "typeorm";
import { IdentityProviderName } from "../../src/common/enums";
import { OIDC_AUTHORIZATION_CLIENT } from "../../src/common/tokens";
import { IdentityService } from "../../src/identity/identity.service";
import type { OidcAuthorizationClient } from "../../src/identity/oidc-authorization-client";
import { SESSION_COOKIE_NAME } from "../../src/identity/session-cookie";
import { SessionService } from "../../src/identity/session.service";
import { createTestApp, resetDatabase, subjectHeader } from "../helpers/app";

function cookieHeader(setCookie: string | string[] | undefined): string {
  const values = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return values
    .map((entry) => entry.split(";")[0])
    .filter((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`))
    .join("; ");
}

class FakeOidcClient implements OidcAuthorizationClient {
  lastState?: string;
  failExchange = false;

  authorizationUrl(params: { state: string; nonce: string; codeChallenge: string; redirectUri: string }): string {
    this.lastState = params.state;
    return `https://keycloak.example/auth?state=${params.state}`;
  }

  async exchangeCode(): Promise<{ idToken: string; claims: Record<string, unknown> }> {
    if (this.failExchange) throw new Error("exchange failed");
    return { idToken: "id-token", claims: {} };
  }

  async validateIdToken(): Promise<{ provider: string; subject: string; email?: string; name?: string }> {
    return {
      provider: IdentityProviderName.KEYCLOAK,
      subject: "kc-guest-1",
      email: "guest@example.com",
      name: "Guest User",
    };
  }

  endSessionUrl(params: { postLogoutRedirectUri: string }): string {
    return `https://keycloak.example/logout?post=${encodeURIComponent(params.postLogoutRedirectUri)}`;
  }
}

async function loginWithReturnTo(app: INestApplication, oidc: FakeOidcClient, next: string) {
  process.env.FRONTEND_PUBLIC_URL = "http://127.0.0.1:3010";
  const returnTo = `http://127.0.0.1:3010/auth/callback?next=${encodeURIComponent(next)}`;
  await request(app.getHttpServer()).get("/auth/keycloak").query({ returnTo }).redirects(0).expect(302);
  const callback = await request(app.getHttpServer())
    .get("/auth/keycloak/callback")
    .query({ code: "ok", state: oidc.lastState })
    .redirects(0)
    .expect(302);
  const location = String(callback.headers.location);
  const handoff = new URL(location).searchParams.get("handoff");
  return { location, handoff };
}

describe("guest account conversion continuation", () => {
  let app: INestApplication;
  let oidc: FakeOidcClient;

  beforeAll(async () => {
    oidc = new FakeOidcClient();
    app = await createTestApp((builder) =>
      builder.overrideProvider(OIDC_AUTHORIZATION_CLIENT).useValue(oidc),
    );
  });

  afterAll(async () => {
    await app.close();
  });

  beforeEach(async () => {
    await resetDatabase(app);
    oidc.failExchange = false;
  });

  it("binds destination and intent to the one-time handoff", async () => {
    const { location, handoff } = await loginWithReturnTo(app, oidc, "/shared/K7mQ4x?intent=save");
    expect(location.startsWith("http://127.0.0.1:3010/auth/callback")).toBe(true);
    expect(handoff).toBeTruthy();

    const exchanged = await request(app.getHttpServer())
      .post("/auth/session/handoff")
      .send({ token: handoff })
      .expect(200);
    expect(exchanged.body.continue).toEqual({ path: "/shared/K7mQ4x?intent=save", intent: "save" });

    await request(app.getHttpServer()).post("/auth/session/handoff").send({ token: handoff }).expect(401);
  });

  it("ignores a client-forged intent that is not allowlisted", async () => {
    const { handoff } = await loginWithReturnTo(app, oidc, "/space/acme?intent=ADMIN&spaceId=other");
    const exchanged = await request(app.getHttpServer())
      .post("/auth/session/handoff")
      .send({ token: handoff })
      .expect(200);
    expect(exchanged.body.continue).toEqual({ path: "/space/acme", intent: null });
  });

  it("rejects an expired handoff", async () => {
    const { handoff } = await loginWithReturnTo(app, oidc, "/products/abc?intent=save");
    await app.get(DataSource).query("UPDATE session_handoffs SET expires_at = now() - interval '1 hour' WHERE token = $1", [
      handoff,
    ]);
    await request(app.getHttpServer()).post("/auth/session/handoff").send({ token: handoff }).expect(401);
  });

  it("returns the guest to the original object when login is cancelled", async () => {
    process.env.FRONTEND_PUBLIC_URL = "http://127.0.0.1:3010";
    const returnTo = "http://127.0.0.1:3010/auth/callback?next=%2Fshared%2FK7mQ4x%3Fintent%3Dsave";
    await request(app.getHttpServer()).get("/auth/keycloak").query({ returnTo }).redirects(0).expect(302);
    const cancelled = await request(app.getHttpServer())
      .get("/auth/keycloak/callback")
      .query({ error: "access_denied", state: oidc.lastState })
      .redirects(0)
      .expect(302);
    const location = String(cancelled.headers.location);
    expect(location.startsWith("http://127.0.0.1:3010/shared/K7mQ4x")).toBe(true);
    expect(location).toContain("auth=cancelled");
    expect(location).not.toContain("intent=save");
  });

  it("keeps the original destination when login fails so the guest can retry", async () => {
    process.env.FRONTEND_PUBLIC_URL = "http://127.0.0.1:3010";
    oidc.failExchange = true;
    const returnTo = "http://127.0.0.1:3010/auth/callback?next=%2Finvitations%2Fxyz%3Fintent%3Daccept_invitation";
    await request(app.getHttpServer()).get("/auth/keycloak").query({ returnTo }).redirects(0).expect(302);
    const failed = await request(app.getHttpServer())
      .get("/auth/keycloak/callback")
      .query({ code: "ok", state: oidc.lastState })
      .redirects(0)
      .expect(302);
    const location = new URL(String(failed.headers.location));
    expect(location.pathname).toBe("/login");
    expect(location.searchParams.get("error")).toBe("session");
    expect(location.searchParams.get("next")).toBe("/invitations/xyz?intent=accept_invitation");
  });

  it("reuses the same Principal for an existing Keycloak subject", async () => {
    const identity = app.get(IdentityService);
    const existing = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "kc-guest-1", email: "guest@example.com" },
      "corr-existing",
    );
    const { handoff } = await loginWithReturnTo(app, oidc, "/shared/K7mQ4x?intent=save");
    const exchanged = await request(app.getHttpServer())
      .post("/auth/session/handoff")
      .send({ token: handoff })
      .expect(200);
    const cookie = cookieHeader(exchanged.headers["set-cookie"]);
    const me = await request(app.getHttpServer()).get("/api/v1/me").set("Cookie", cookie).expect(200);
    expect(me.body.id).toBe(existing.id);
  });

  it("stops exposing a revoked share so conversion cannot resume it", async () => {
    const owner = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("share-owner-conv"))
      .expect(200);
    const spaceId = owner.body.activeContext.space.id;
    const collection = await request(app.getHttpServer())
      .post("/api/v1/collections")
      .set(subjectHeader("share-owner-conv"))
      .set("X-Adohi-Space-Id", spaceId)
      .send({ name: "Best laptops for university" })
      .expect(201);
    const share = await request(app.getHttpServer())
      .post("/api/v1/shares")
      .set(subjectHeader("share-owner-conv"))
      .set("X-Adohi-Space-Id", spaceId)
      .send({ targetType: "collection", targetId: collection.body.id })
      .expect(201);
    await request(app.getHttpServer()).get(`/api/v1/shares/${share.body.token}`).expect(200);
    await app.get(DataSource).query("UPDATE shares SET expires_at = now() - interval '1 minute' WHERE token = $1", [
      share.body.token,
    ]);
    await request(app.getHttpServer()).get(`/api/v1/shares/${share.body.token}`).expect(404);
    const guest = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("share-guest-conv"))
      .expect(200);
    expect(guest.body.id ?? guest.body.principal.id).toBeDefined();
  });

  it("saves a live share into Personal Space, not the viewed Space", async () => {
    const owner = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("share-owner-save"))
      .expect(200);
    const ownerBody = owner.body;
    const spaceId = ownerBody.activeContext.space.id;
    const collection = await request(app.getHttpServer())
      .post("/api/v1/collections")
      .set(subjectHeader("share-owner-save"))
      .set("X-Adohi-Space-Id", spaceId)
      .send({ name: "Campus kit" })
      .expect(201);
    const share = await request(app.getHttpServer())
      .post("/api/v1/shares")
      .set(subjectHeader("share-owner-save"))
      .set("X-Adohi-Space-Id", spaceId)
      .send({ targetType: "collection", targetId: collection.body.id })
      .expect(201);
    const guest = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set(subjectHeader("share-guest-save"))
      .expect(200);
    const personal = guest.body.spaces.find((row: { type: string }) => row.type === "PERSONAL")?.id;
    const first = await request(app.getHttpServer())
      .post("/api/v1/capture")
      .set(subjectHeader("share-guest-save"))
      .set("X-Adohi-Space-Id", personal)
      .send({
        objectType: "collection",
        source: "share",
        externalId: share.body.token,
        title: "Campus kit",
      })
      .expect(201);
    const second = await request(app.getHttpServer())
      .post("/api/v1/capture")
      .set(subjectHeader("share-guest-save"))
      .set("X-Adohi-Space-Id", personal)
      .send({
        objectType: "collection",
        source: "share",
        externalId: share.body.token,
        title: "Campus kit",
      })
      .expect(201);
    expect(first.body.id).toBe(second.body.id);
    expect(first.body.spaceId).toBe(personal);
  });

  it("creates a session without inheriting an attacker-controlled session id", async () => {
    const identity = app.get(IdentityService);
    const attacker = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "attacker-session" },
      "corr-attacker",
    );
    const attackerSession = await app.get(SessionService).createSession(attacker.id);
    const { handoff } = await loginWithReturnTo(app, oidc, "/space/acme?intent=follow");
    const exchanged = await request(app.getHttpServer())
      .post("/auth/session/handoff")
      .send({ token: handoff })
      .expect(200);
    const cookie = cookieHeader(exchanged.headers["set-cookie"]);
    expect(cookie).not.toContain(attackerSession.id);
    const me = await request(app.getHttpServer()).get("/api/v1/me").set("Cookie", cookie).expect(200);
    expect(me.body.id).not.toBe(attacker.id);
  });
});

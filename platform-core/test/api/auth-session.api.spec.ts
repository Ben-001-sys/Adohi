import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { DataSource } from "typeorm";
import { IdentityProviderName, PrincipalStatus } from "../../src/common/enums";
import { OIDC_AUTHORIZATION_CLIENT } from "../../src/common/tokens";
import { IdentityService } from "../../src/identity/identity.service";
import type { OidcAuthorizationClient } from "../../src/identity/oidc-authorization-client";
import { PrincipalEntity } from "../../src/identity/persistence/principal.entity";
import { serializeSessionCookie, SESSION_COOKIE_NAME } from "../../src/identity/session-cookie";
import { SessionService } from "../../src/identity/session.service";
import { createTestApp, resetDatabase, subjectHeader } from "../helpers/app";

class FakeOidcClient implements OidcAuthorizationClient {
  lastState?: string;
  lastNonce?: string;
  failExchange = false;

  authorizationUrl(params: { state: string; nonce: string; codeChallenge: string; redirectUri: string }): string {
    this.lastState = params.state;
    this.lastNonce = params.nonce;
    return `https://keycloak.example/auth?state=${params.state}`;
  }

  async exchangeCode(): Promise<{ idToken: string; claims: Record<string, unknown> }> {
    if (this.failExchange) {
      throw new Error("exchange failed");
    }
    return { idToken: "id-token", claims: {} };
  }

  async validateIdToken(): Promise<{ provider: string; subject: string; email?: string; name?: string }> {
    return {
      provider: IdentityProviderName.KEYCLOAK,
      subject: "kc-user-1",
      email: "user@example.com",
      name: "Keycloak User",
    };
  }

  endSessionUrl(params: { postLogoutRedirectUri: string }): string {
    return `https://keycloak.example/logout?post=${encodeURIComponent(params.postLogoutRedirectUri)}`;
  }
}

function cookieHeader(setCookie: string | string[] | undefined): string {
  const values = Array.isArray(setCookie) ? setCookie : setCookie ? [setCookie] : [];
  return values
    .map((entry) => entry.split(";")[0])
    .filter((part) => part.startsWith(`${SESSION_COOKIE_NAME}=`))
    .join("; ");
}

describe("auth session API", () => {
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

  it("rejects unauthenticated /api/v1/me", async () => {
    const response = await request(app.getHttpServer()).get("/api/v1/me").expect(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("authenticates /me and /me/context with a session cookie", async () => {
    const identity = app.get(IdentityService);
    const principal = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "session-user" },
      "corr-session",
    );
    const session = await app.get(SessionService).createSession(principal.id);
    const cookie = serializeSessionCookie(session.id, session.expiresAt);

    const me = await request(app.getHttpServer()).get("/api/v1/me").set("Cookie", cookie).expect(200);
    expect(me.body.id).toBe(principal.id);

    const context = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set("Cookie", cookie)
      .expect(200);
    expect(context.body.principal.id).toBe(principal.id);
    expect(context.body.activeContext.space.id).toBeDefined();
  });

  it("still authenticates Bearer tokens independently of the session cookie", async () => {
    const provisioned = await request(app.getHttpServer())
      .get("/api/v1/me")
      .set(subjectHeader("bearer-user"))
      .expect(200);
    expect(provisioned.body.id).toBeDefined();
  });

  it("fails safely when callback state is missing or unknown", async () => {
    const missing = await request(app.getHttpServer()).get("/auth/keycloak/callback").expect(401);
    expect(missing.body.error.code).toBe("UNAUTHENTICATED");
    expect(missing.headers["set-cookie"]).toBeUndefined();

    const unknown = await request(app.getHttpServer())
      .get("/auth/keycloak/callback")
      .query({ code: "abc", state: "not-a-real-state" })
      .expect(401);
    expect(unknown.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("hands a session to an allowlisted frontend returnTo after login", async () => {
    process.env.FRONTEND_PUBLIC_URL = "http://127.0.0.1:3010";
    const start = await request(app.getHttpServer())
      .get("/auth/keycloak")
      .query({ returnTo: "http://127.0.0.1:3010/auth/callback?next=%2Fplans" })
      .redirects(0)
      .expect(302);
    expect(start.headers.location).toContain("https://keycloak.example/auth");

    const callback = await request(app.getHttpServer())
      .get("/auth/keycloak/callback")
      .query({ code: "ok", state: oidc.lastState })
      .redirects(0)
      .expect(302);
    const location = String(callback.headers.location);
    expect(location.startsWith("http://127.0.0.1:3010/auth/callback")).toBe(true);
    const handoff = new URL(location).searchParams.get("handoff");
    expect(handoff).toBeTruthy();

    const exchanged = await request(app.getHttpServer())
      .post("/auth/session/handoff")
      .send({ token: handoff })
      .expect(200);
    expect(exchanged.body.ok).toBe(true);
    const cookie = cookieHeader(exchanged.headers["set-cookie"]);
    expect(cookie).toContain(SESSION_COOKIE_NAME);

    const me = await request(app.getHttpServer()).get("/api/v1/me").set("Cookie", cookie).expect(200);
    expect(me.body.id).toBeDefined();

    await request(app.getHttpServer()).post("/auth/session/handoff").send({ token: handoff }).expect(401);
  });

  it("rejects a returnTo that is not the frontend origin", async () => {
    process.env.FRONTEND_PUBLIC_URL = "http://127.0.0.1:3010";
    await request(app.getHttpServer())
      .get("/auth/keycloak")
      .query({ returnTo: "https://evil.example/steal" })
      .redirects(0)
      .expect(302);
    const callback = await request(app.getHttpServer())
      .get("/auth/keycloak/callback")
      .query({ code: "ok", state: oidc.lastState })
      .redirects(0)
      .expect(302);
    expect(callback.headers.location).toContain("/api/v1/me");
    expect(String(callback.headers.location)).not.toContain("evil.example");
  });

  it("creates a local development session when AUTH_MODE=dev", async () => {
    const created = await request(app.getHttpServer())
      .post("/auth/dev/session")
      .send({ subject: "local-alice", name: "Alice" })
      .expect(201);
    expect(created.body.ok).toBe(true);
    const cookie = cookieHeader(created.headers["set-cookie"]);
    const me = await request(app.getHttpServer()).get("/api/v1/me").set("Cookie", cookie).expect(200);
    expect(me.body.id).toBe(created.body.principalId);
  });

  it("completes login and sets a session cookie without exposing tokens", async () => {
    const start = await request(app.getHttpServer()).get("/auth/keycloak").redirects(0).expect(302);
    expect(start.headers.location).toContain("https://keycloak.example/auth");
    const callback = await request(app.getHttpServer())
      .get("/auth/keycloak/callback")
      .query({ code: "ok", state: oidc.lastState })
      .redirects(0)
      .expect(302);
    const cookie = cookieHeader(callback.headers["set-cookie"]);
    expect(cookie).toContain(SESSION_COOKIE_NAME);
    expect(JSON.stringify(callback.headers)).not.toContain("id-token");

    const me = await request(app.getHttpServer()).get("/api/v1/me").set("Cookie", cookie).expect(200);
    expect(me.body.id).toBeDefined();
  });

  it("rejects a disabled principal on session auth", async () => {
    const identity = app.get(IdentityService);
    const principal = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "disabled-user" },
      "corr-disabled",
    );
    await app.get(DataSource).getRepository(PrincipalEntity).update(
      { id: principal.id },
      { status: PrincipalStatus.DISABLED },
    );
    const session = await app.get(SessionService).createSession(principal.id);
    const cookie = serializeSessionCookie(session.id, session.expiresAt);
    const response = await request(app.getHttpServer()).get("/api/v1/me").set("Cookie", cookie).expect(401);
    expect(response.body.error.code).toBe("UNAUTHENTICATED");
  });

  it("rejects an expired session", async () => {
    const identity = app.get(IdentityService);
    const principal = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "expired-user" },
      "corr-expired",
    );
    const session = await app.get(SessionService).createSession(principal.id);
    await app.get(DataSource).query("UPDATE application_sessions SET expires_at = now() - interval '1 hour' WHERE id = $1", [
      session.id,
    ]);
    const cookie = serializeSessionCookie(session.id, session.expiresAt);
    await request(app.getHttpServer()).get("/api/v1/me").set("Cookie", cookie).expect(401);
  });

  it("keeps cross-space isolation when using a session cookie", async () => {
    const identity = app.get(IdentityService);
    const alice = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "alice-session" },
      "corr-alice",
    );
    const bob = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.KEYCLOAK, subject: "bob-session" },
      "corr-bob",
    );
    const aliceSession = await app.get(SessionService).createSession(alice.id);
    const bobSession = await app.get(SessionService).createSession(bob.id);
    const aliceCookie = serializeSessionCookie(aliceSession.id, aliceSession.expiresAt);
    const bobCookie = serializeSessionCookie(bobSession.id, bobSession.expiresAt);

    const aliceContext = await request(app.getHttpServer())
      .get("/api/v1/me/context")
      .set("Cookie", aliceCookie)
      .expect(200);
    const denied = await request(app.getHttpServer())
      .get(`/api/v1/spaces/${aliceContext.body.activeContext.space.id}`)
      .set("Cookie", bobCookie)
      .expect(403);
    expect(["FORBIDDEN", "INVALID_CONTEXT"]).toContain(denied.body.error.code);
  });
});

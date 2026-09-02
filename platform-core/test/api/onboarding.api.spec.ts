import type { INestApplication } from "@nestjs/common";
import request from "supertest";
import { IdentityProviderName } from "../../src/common/enums";
import { OIDC_AUTHORIZATION_CLIENT } from "../../src/common/tokens";
import { IdentityService } from "../../src/identity/identity.service";
import type { OidcAuthorizationClient } from "../../src/identity/oidc-authorization-client";
import { SESSION_COOKIE_NAME } from "../../src/identity/session-cookie";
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

  authorizationUrl(params: { state: string; nonce: string; codeChallenge: string; redirectUri: string }): string {
    this.lastState = params.state;
    return `https://keycloak.example/auth?state=${params.state}`;
  }

  async exchangeCode(): Promise<{ idToken: string; claims: Record<string, unknown> }> {
    return { idToken: "id-token", claims: {} };
  }

  async validateIdToken(): Promise<{ provider: string; subject: string; email?: string; name?: string }> {
    return {
      provider: IdentityProviderName.KEYCLOAK,
      subject: "kc-onboard-1",
      email: "onboard@example.com",
      name: "Onboard User",
    };
  }

  endSessionUrl(params: { postLogoutRedirectUri: string }): string {
    return `https://keycloak.example/logout?post=${encodeURIComponent(params.postLogoutRedirectUri)}`;
  }
}

describe("first-run onboarding", () => {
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
  });

  it("marks a new Principal as first-run on handoff and is idempotent after complete", async () => {
    process.env.FRONTEND_PUBLIC_URL = "http://127.0.0.1:3010";
    const returnTo = "http://127.0.0.1:3010/auth/callback?next=%2F";
    await request(app.getHttpServer()).get("/auth/keycloak").query({ returnTo }).redirects(0).expect(302);
    const callback = await request(app.getHttpServer())
      .get("/auth/keycloak/callback")
      .query({ code: "ok", state: oidc.lastState })
      .redirects(0)
      .expect(302);
    const handoff = new URL(String(callback.headers.location)).searchParams.get("handoff");
    const exchanged = await request(app.getHttpServer()).post("/auth/session/handoff").send({ token: handoff }).expect(200);
    expect(exchanged.body.firstRun).toBe(true);
    expect(exchanged.body.continue).toEqual({ path: "/", intent: null });
    const cookie = cookieHeader(exchanged.headers["set-cookie"]);

    const first = await request(app.getHttpServer()).post("/api/v1/me/onboarding").set("Cookie", cookie).expect(200);
    expect(first.body.metadata.onboardingCompletedAt).toBeTruthy();
    const second = await request(app.getHttpServer()).post("/api/v1/me/onboarding").set("Cookie", cookie).expect(200);
    expect(second.body.metadata.onboardingCompletedAt).toBe(first.body.metadata.onboardingCompletedAt);

    const identity = app.get(IdentityService);
    const principal = await identity.requireById(first.body.id);
    expect(identity.isFirstRun(principal)).toBe(false);
  });

  it("keeps a product destination on the handoff instead of replacing it with Home", async () => {
    process.env.FRONTEND_PUBLIC_URL = "http://127.0.0.1:3010";
    const returnTo = "http://127.0.0.1:3010/auth/callback?next=%2Fproducts%2Fabc%3Fintent%3Dbuy";
    await request(app.getHttpServer()).get("/auth/keycloak").query({ returnTo }).redirects(0).expect(302);
    const callback = await request(app.getHttpServer())
      .get("/auth/keycloak/callback")
      .query({ code: "ok", state: oidc.lastState })
      .redirects(0)
      .expect(302);
    const handoff = new URL(String(callback.headers.location)).searchParams.get("handoff");
    const exchanged = await request(app.getHttpServer()).post("/auth/session/handoff").send({ token: handoff }).expect(200);
    expect(exchanged.body.firstRun).toBe(true);
    expect(exchanged.body.continue).toEqual({ path: "/products/abc?intent=buy", intent: "buy" });
  });

  it("does not treat an existing completed Principal as first-run", async () => {
    const identity = app.get(IdentityService);
    const existing = await identity.resolveFromExternalIdentity(
      { provider: IdentityProviderName.DEV, subject: "already-onboarded" },
      "corr-onboarded",
    );
    await identity.completeOnboarding(existing.id);
    const completed = await identity.requireById(existing.id);
    expect(identity.isFirstRun(completed)).toBe(false);

    const session = await request(app.getHttpServer())
      .get("/api/v1/me")
      .set(subjectHeader("already-onboarded"))
      .expect(200);
    expect(session.body.metadata.onboardingCompletedAt).toBeTruthy();
  });
});

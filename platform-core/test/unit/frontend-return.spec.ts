import {
  appendHandoff,
  continuationFromReturnTo,
  entryContextFromPath,
  frontendHomeUrl,
  frontendPublicBaseUrl,
  isHomeLikePath,
  sanitizeContinuePath,
  sanitizeFrontendReturnTo,
} from "../../src/identity/frontend-return";

describe("frontend returnTo", () => {
  const previous = process.env.FRONTEND_PUBLIC_URL;

  afterEach(() => {
    process.env.FRONTEND_PUBLIC_URL = previous;
  });

  it("accepts the configured frontend origin and preserves the path", () => {
    process.env.FRONTEND_PUBLIC_URL = "http://127.0.0.1:3010";
    expect(sanitizeFrontendReturnTo("http://127.0.0.1:3010/auth/callback?next=%2Fsaved")).toBe(
      "http://127.0.0.1:3010/auth/callback?next=%2Fsaved",
    );
  });

  it("rejects other origins and credentials", () => {
    process.env.FRONTEND_PUBLIC_URL = "http://127.0.0.1:3010";
    expect(sanitizeFrontendReturnTo("https://evil.example/x")).toBeNull();
    expect(sanitizeFrontendReturnTo("http://user:pass@127.0.0.1:3010/x")).toBeNull();
    expect(sanitizeFrontendReturnTo("javascript:alert(1)")).toBeNull();
  });

  it("maps an allowed returnTo to the frontend homepage", () => {
    process.env.FRONTEND_PUBLIC_URL = "https://adohi.benuel.dedyn.io,http://127.0.0.1:3010";
    expect(frontendHomeUrl("https://adohi.benuel.dedyn.io/welcome")).toBe("https://adohi.benuel.dedyn.io/");
    expect(frontendHomeUrl()).toBe("https://adohi.benuel.dedyn.io/");
  });

  it("uses the first origin for invitation and public Space URLs", () => {
    process.env.FRONTEND_PUBLIC_URL = "https://adohi.benuel.dedyn.io,http://127.0.0.1:3010";
    expect(frontendPublicBaseUrl()).toBe("https://adohi.benuel.dedyn.io");
  });

  it("appends a one-time handoff without dropping next", () => {
    const url = appendHandoff("http://127.0.0.1:3010/auth/callback?next=%2Fplans", "abc");
    expect(url).toContain("next=%2Fplans");
    expect(url).toContain("handoff=abc");
  });
});

describe("auth continuation", () => {
  const previous = process.env.FRONTEND_PUBLIC_URL;

  afterEach(() => {
    process.env.FRONTEND_PUBLIC_URL = previous;
  });

  it("reads a same-origin next path and allowlisted intent from returnTo", () => {
    process.env.FRONTEND_PUBLIC_URL = "http://127.0.0.1:3010";
    expect(
      continuationFromReturnTo("http://127.0.0.1:3010/auth/callback?next=%2Fshared%2FK7mQ4x%3Fintent%3Dsave"),
    ).toEqual({ path: "/shared/K7mQ4x?intent=save", intent: "save" });
  });

  it("strips unknown query parameters and forged intents", () => {
    process.env.FRONTEND_PUBLIC_URL = "http://127.0.0.1:3010";
    expect(sanitizeContinuePath("/shared/abc?intent=ADMIN&spaceId=other")).toBe("/shared/abc");
    expect(sanitizeContinuePath("https://evil.example/steal")).toBe("/steal");
    expect(sanitizeContinuePath("//evil.example")).toBe("/");
    expect(sanitizeContinuePath("/auth/callback")).toBe("/");
    expect(continuationFromReturnTo("https://evil.example/x")).toEqual({ path: "/", intent: null });
  });
});

describe("entry context", () => {
  it("derives onboarding context from the continuation path", () => {
    expect(entryContextFromPath("/products/abc?intent=save")).toBe("PRODUCT");
    expect(entryContextFromPath("/shared/K7mQ4x?intent=save")).toBe("COLLECTION");
    expect(entryContextFromPath("/collections/xyz")).toBe("COLLECTION");
    expect(entryContextFromPath("/events/meetup")).toBe("EVENT_INVITATION");
    expect(entryContextFromPath("/invitations/abc?intent=accept_invitation")).toBe("EVENT_INVITATION");
    expect(entryContextFromPath("/space/ama-creates?intent=follow")).toBe("CREATOR");
    expect(entryContextFromPath("/catalog")).toBe("BUSINESS");
    expect(entryContextFromPath("/")).toBe("DIRECT_SIGNUP");
    expect(entryContextFromPath("/welcome")).toBe("DIRECT_SIGNUP");
  });

  it("treats home-like paths as the direct-signup landing", () => {
    expect(isHomeLikePath("/")).toBe(true);
    expect(isHomeLikePath("/welcome")).toBe(true);
    expect(isHomeLikePath("/start")).toBe(true);
    expect(isHomeLikePath("/products/abc")).toBe(false);
  });
});

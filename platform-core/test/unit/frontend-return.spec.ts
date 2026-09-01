import {
  appendHandoff,
  frontendHomeUrl,
  frontendPublicBaseUrl,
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

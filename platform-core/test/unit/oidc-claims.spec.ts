import { IdentityProviderName } from "../../src/common/enums";
import { AppException } from "../../src/common/errors";
import { mapVerifiedOidcClaims } from "../../src/identity/identity-provider/oidc-claims";

const now = 1_700_000_000;
const valid = {
  sub: "kc-subject-1",
  iss: "https://keycloak.emma.benuel.dedyn.io/realms/sso-test",
  aud: "adohi-core",
  exp: now + 300,
  nbf: now - 10,
  nonce: "nonce-1",
  email: "same@example.com",
  name: "Example User",
};

const expected = {
  issuer: valid.iss,
  audience: "adohi-core",
  nonce: "nonce-1",
  now,
  requireNonce: true,
};

describe("OIDC claim mapping", () => {
  it("uses sub only as the identity subject", () => {
    const mapped = mapVerifiedOidcClaims(valid, expected);
    expect(mapped.subject).toBe("kc-subject-1");
    expect(mapped.subject).not.toBe(valid.email);
    expect(mapped.email).toBe("same@example.com");
    expect(mapped.name).toBe("Example User");
    expect(mapped.username).toBeUndefined();
  });

  it("maps preferred_username as username", () => {
    const mapped = mapVerifiedOidcClaims({ ...valid, preferred_username: "ama" }, expected);
    expect(mapped.username).toBe("ama");
    expect(mapped.subject).toBe("kc-subject-1");
  });

  it("does not treat email as the identity key", () => {
    const first = mapVerifiedOidcClaims(valid, expected);
    const second = mapVerifiedOidcClaims({ ...valid, sub: "kc-subject-2" }, expected);
    expect(first.subject).not.toBe(second.subject);
    expect(first.email).toBe(second.email);
  });

  it.each([
    ["missing sub", { ...valid, sub: undefined }, "Token is missing a subject"],
    ["invalid issuer", { ...valid, iss: "https://other.example/realms/sso-test" }, "Token issuer is invalid"],
    ["invalid audience", { ...valid, aud: "someone-else" }, "Token audience is invalid"],
    ["expired", { ...valid, exp: now - 1 }, "Token is expired"],
    ["not yet valid", { ...valid, nbf: now + 60 }, "Token is not yet valid"],
    ["invalid nonce", { ...valid, nonce: "wrong" }, "Token nonce is invalid"],
    ["missing nonce", { ...valid, nonce: undefined }, "Token nonce is invalid"],
  ])("rejects %s", (_label, payload, message) => {
    expect(() => mapVerifiedOidcClaims(payload, expected)).toThrow(AppException);
    try {
      mapVerifiedOidcClaims(payload, expected);
    } catch (error) {
      expect((error as AppException).message).toBe(message);
    }
  });

  it("accepts audience arrays that include the client", () => {
    const mapped = mapVerifiedOidcClaims({ ...valid, aud: ["account", "adohi-core"] }, expected);
    expect(mapped.subject).toBe("kc-subject-1");
  });

  it("maps Keycloak as the provider name at the identity boundary", () => {
    const mapped = mapVerifiedOidcClaims(valid, expected);
    expect(IdentityProviderName.KEYCLOAK).toBe("keycloak");
    expect(mapped.subject).toBe(valid.sub);
  });
});

import { createRemoteJWKSet, jwtVerify } from "jose";
import { IdentityProviderName } from "../../common/enums";
import { unauthenticated } from "../../common/errors";
import type { ExternalIdentity, IdentityProvider } from "../identity-provider";

export class OidcJwtIdentityProvider implements IdentityProvider {
  private readonly jwks: ReturnType<typeof createRemoteJWKSet>;

  constructor(
    private readonly issuer: string,
    private readonly options: { audience?: string; provider?: string } = {},
  ) {
    const url = new URL(`${issuer.replace(/\/$/, "")}/protocol/openid-connect/certs`);
    this.jwks = createRemoteJWKSet(url);
  }

  async validate(token: string): Promise<ExternalIdentity> {
    try {
      const { payload } = await jwtVerify(token, this.jwks, {
        issuer: this.issuer,
        audience: this.options.audience,
      });
      if (!payload.sub) {
        throw unauthenticated("Token is missing a subject");
      }
      const preferred = payload.preferred_username;
      return {
        provider: this.options.provider ?? IdentityProviderName.OIDC,
        subject: payload.sub,
        email: typeof payload.email === "string" ? payload.email : undefined,
        name: typeof payload.name === "string" ? payload.name : undefined,
        username: typeof preferred === "string" ? preferred : undefined,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AppException") {
        throw error;
      }
      throw unauthenticated("Invalid identity token");
    }
  }
}

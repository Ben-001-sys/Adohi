import { unauthenticated } from "../../common/errors";
import type { ExternalIdentity, IdentityProvider } from "../identity-provider";

export class CompositeIdentityProvider implements IdentityProvider {
  constructor(
    private readonly mode: string,
    private readonly oidc: IdentityProvider | null,
    private readonly dev: IdentityProvider,
  ) {}

  async validate(token: string): Promise<ExternalIdentity> {
    if (!token) {
      throw unauthenticated();
    }
    if (this.mode === "dev" || token.startsWith("dev:") || token.startsWith("dev-subject:")) {
      return this.dev.validate(token);
    }
    if (!this.oidc) {
      throw unauthenticated("OIDC identity provider is not configured");
    }
    return this.oidc.validate(token);
  }
}

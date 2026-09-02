import { IdentityProviderName } from "../../common/enums";
import { unauthenticated } from "../../common/errors";
import type { ExternalIdentity, IdentityProvider } from "../identity-provider";

export class DevIdentityProvider implements IdentityProvider {
  constructor(private readonly enabled: boolean) {}

  async validate(token: string): Promise<ExternalIdentity> {
    if (!this.enabled) {
      throw unauthenticated("Dev identity provider is disabled");
    }
    if (token.startsWith("dev-subject:")) {
      const subject = token.slice("dev-subject:".length).trim();
      if (!subject) {
        throw unauthenticated("Invalid development token");
      }
      return {
        provider: IdentityProviderName.DEV,
        subject,
        username: subject,
        name: subject,
      };
    }
    if (token.startsWith("dev:")) {
      const principalId = token.slice("dev:".length).trim();
      if (!principalId) {
        throw unauthenticated("Invalid development token");
      }
      return {
        provider: IdentityProviderName.DEV,
        subject: principalId,
        existingPrincipalId: principalId,
      };
    }
    throw unauthenticated("Unsupported development token");
  }
}

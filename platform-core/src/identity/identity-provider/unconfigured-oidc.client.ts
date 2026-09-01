import { unauthenticated } from "../../common/errors";
import type {
  OidcAuthorizationClient,
  OidcTokenExchange,
  ValidatedOidcIdentity,
} from "../oidc-authorization-client";

export class UnconfiguredOidcClient implements OidcAuthorizationClient {
  authorizationUrl(): string {
    throw unauthenticated("Keycloak OIDC is not configured");
  }

  async exchangeCode(): Promise<OidcTokenExchange> {
    throw unauthenticated("Keycloak OIDC is not configured");
  }

  async validateIdToken(): Promise<ValidatedOidcIdentity> {
    throw unauthenticated("Keycloak OIDC is not configured");
  }

  endSessionUrl(params: { postLogoutRedirectUri: string }): string {
    return params.postLogoutRedirectUri;
  }
}

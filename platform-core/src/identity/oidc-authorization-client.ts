import type { ExternalIdentity } from "./identity-provider";

export type OidcAuthorizationUrlParams = {
  state: string;
  nonce: string;
  codeChallenge: string;
  redirectUri: string;
};

export type OidcTokenExchange = {
  idToken: string;
  claims: Record<string, unknown>;
};

export type OidcIdTokenValidation = {
  nonce: string;
  audience: string;
};

export type ValidatedOidcIdentity = ExternalIdentity & {
  email?: string;
  name?: string;
};

export interface OidcAuthorizationClient {
  authorizationUrl(params: OidcAuthorizationUrlParams): string | Promise<string>;
  exchangeCode(code: string, codeVerifier: string, redirectUri: string): Promise<OidcTokenExchange>;
  validateIdToken(idToken: string, options: OidcIdTokenValidation): Promise<ValidatedOidcIdentity>;
  endSessionUrl(params: { idTokenHint?: string; postLogoutRedirectUri: string }): string | Promise<string>;
}

import { createRemoteJWKSet, jwtVerify } from "jose";
import { IdentityProviderName } from "../../common/enums";
import { unauthenticated } from "../../common/errors";
import type {
  OidcAuthorizationClient,
  OidcAuthorizationUrlParams,
  OidcIdTokenValidation,
  OidcTokenExchange,
  ValidatedOidcIdentity,
} from "../oidc-authorization-client";
import { mapVerifiedOidcClaims } from "./oidc-claims";

type OidcDiscovery = {
  authorization_endpoint: string;
  token_endpoint: string;
  jwks_uri: string;
  end_session_endpoint?: string;
};

export class KeycloakOidcClient implements OidcAuthorizationClient {
  private discovery: Promise<OidcDiscovery> | null = null;
  private jwks: ReturnType<typeof createRemoteJWKSet> | null = null;

  constructor(
    private readonly issuer: string,
    private readonly clientId: string,
    private readonly clientSecret: string,
  ) {}

  async authorizationUrl(params: OidcAuthorizationUrlParams): Promise<string> {
    const discovered = await this.discover();
    const url = new URL(discovered.authorization_endpoint);
    url.searchParams.set("client_id", this.clientId);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid profile email");
    url.searchParams.set("redirect_uri", params.redirectUri);
    url.searchParams.set("state", params.state);
    url.searchParams.set("nonce", params.nonce);
    url.searchParams.set("code_challenge", params.codeChallenge);
    url.searchParams.set("code_challenge_method", "S256");
    return url.toString();
  }

  async exchangeCode(code: string, codeVerifier: string, redirectUri: string): Promise<OidcTokenExchange> {
    const discovered = await this.discover();
    const response = await fetch(discovered.token_endpoint, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        grant_type: "authorization_code",
        code,
        redirect_uri: redirectUri,
        client_id: this.clientId,
        client_secret: this.clientSecret,
        code_verifier: codeVerifier,
      }),
    });
    if (!response.ok) {
      throw unauthenticated("Authorization code exchange failed");
    }
    const body = (await response.json()) as { id_token?: string };
    if (!body.id_token) {
      throw unauthenticated("Authorization code exchange returned no ID token");
    }
    return { idToken: body.id_token, claims: {} };
  }

  async validateIdToken(idToken: string, options: OidcIdTokenValidation): Promise<ValidatedOidcIdentity> {
    try {
      const discovered = await this.discover();
      this.jwks ??= createRemoteJWKSet(new URL(discovered.jwks_uri));
      const { payload } = await jwtVerify(idToken, this.jwks, {
        issuer: this.issuer,
        audience: options.audience,
      });
      const claims = mapVerifiedOidcClaims(payload, {
        issuer: this.issuer,
        audience: options.audience,
        nonce: options.nonce,
        requireNonce: true,
      });
      return {
        provider: IdentityProviderName.KEYCLOAK,
        subject: claims.subject,
        email: claims.email,
        name: claims.name,
        username: claims.username,
      };
    } catch (error) {
      if (error instanceof Error && error.name === "AppException") {
        throw error;
      }
      throw unauthenticated("Invalid identity token");
    }
  }

  async endSessionUrl(params: { idTokenHint?: string; postLogoutRedirectUri: string }): Promise<string> {
    const discovered = await this.discover();
    const endpoint = discovered.end_session_endpoint;
    if (!endpoint) {
      return params.postLogoutRedirectUri;
    }
    const url = new URL(endpoint);
    url.searchParams.set("client_id", this.clientId);
    url.searchParams.set("post_logout_redirect_uri", params.postLogoutRedirectUri);
    if (params.idTokenHint) {
      url.searchParams.set("id_token_hint", params.idTokenHint);
    }
    return url.toString();
  }

  private discover(): Promise<OidcDiscovery> {
    this.discovery ??= this.loadDiscovery();
    return this.discovery;
  }

  private async loadDiscovery(): Promise<OidcDiscovery> {
    const url = `${this.issuer.replace(/\/$/, "")}/.well-known/openid-configuration`;
    const response = await fetch(url);
    if (!response.ok) {
      throw unauthenticated("OIDC discovery failed");
    }
    return (await response.json()) as OidcDiscovery;
  }
}

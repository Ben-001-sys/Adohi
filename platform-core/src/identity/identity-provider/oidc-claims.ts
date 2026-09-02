import { unauthenticated } from "../../common/errors";

export type OidcClaimPayload = {
  sub?: unknown;
  iss?: unknown;
  aud?: unknown;
  exp?: unknown;
  nbf?: unknown;
  nonce?: unknown;
  email?: unknown;
  name?: unknown;
  preferred_username?: unknown;
};

export type OidcClaimExpectations = {
  issuer: string;
  audience: string;
  nonce?: string;
  now?: number;
  requireNonce?: boolean;
};

export type MappedOidcClaims = {
  subject: string;
  email?: string;
  name?: string;
  username?: string;
};

function audienceList(aud: unknown): string[] {
  if (typeof aud === "string") {
    return [aud];
  }
  if (Array.isArray(aud)) {
    return aud.filter((item): item is string => typeof item === "string");
  }
  return [];
}

function asOptionalString(value: unknown): string | undefined {
  return typeof value === "string" && value.length > 0 ? value : undefined;
}

export function mapVerifiedOidcClaims(
  payload: OidcClaimPayload,
  expected: OidcClaimExpectations,
): MappedOidcClaims {
  const now = expected.now ?? Math.floor(Date.now() / 1000);
  const subject = asOptionalString(payload.sub);
  if (!subject) {
    throw unauthenticated("Token is missing a subject");
  }
  if (payload.iss !== expected.issuer) {
    throw unauthenticated("Token issuer is invalid");
  }
  if (!audienceList(payload.aud).includes(expected.audience)) {
    throw unauthenticated("Token audience is invalid");
  }
  if (typeof payload.exp !== "number" || payload.exp <= now) {
    throw unauthenticated("Token is expired");
  }
  if (typeof payload.nbf === "number" && payload.nbf > now) {
    throw unauthenticated("Token is not yet valid");
  }
  if (expected.requireNonce || expected.nonce !== undefined) {
    if (typeof payload.nonce !== "string" || payload.nonce !== expected.nonce) {
      throw unauthenticated("Token nonce is invalid");
    }
  }
  return {
    subject,
    email: asOptionalString(payload.email),
    name: asOptionalString(payload.name),
    username: asOptionalString(payload.preferred_username),
  };
}

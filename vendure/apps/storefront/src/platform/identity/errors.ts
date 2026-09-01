export type AuthErrorCode =
    | 'keycloak_unavailable'
    | 'invalid_callback'
    | 'invalid_state'
    | 'missing_code'
    | 'expired_code'
    | 'invalid_client'
    | 'invalid_redirect_uri'
    | 'invalid_id_token'
    | 'missing_email'
    | 'unknown_administrator'
    | 'unknown_customer'
    | 'vendure_authentication_failed'
    | 'network_failure'
    | 'session_expired'
    | 'logout_failure'
    | 'login_required';

const USER_MESSAGES: Record<AuthErrorCode, string> = {
    keycloak_unavailable: 'Sign-in is temporarily unavailable. Please try again.',
    invalid_callback: 'This sign-in link is invalid. Please try again.',
    invalid_state: 'This sign-in request could not be verified. Please try again.',
    missing_code: 'Sign-in did not complete. Please try again.',
    expired_code: 'This sign-in request expired. Please try again.',
    invalid_client: 'Sign-in is misconfigured. Please contact support.',
    invalid_redirect_uri: 'Sign-in is misconfigured. Please contact support.',
    invalid_id_token: 'The identity provider returned an untrusted response.',
    missing_email: 'Your identity provider account must include a verified email.',
    unknown_administrator: 'This account is not authorized for administration.',
    unknown_customer: 'No store account is associated with this identity.',
    vendure_authentication_failed: 'We could not complete sign-in. Please try again.',
    network_failure: 'A network error interrupted sign-in. Please try again.',
    session_expired: 'Your session expired. Please sign in again.',
    logout_failure: 'We could not complete sign-out. Please try again.',
    login_required: 'Please sign in to continue.',
};

export function userFacingAuthMessage(code: AuthErrorCode): string {
    return USER_MESSAGES[code];
}

export function mapAuthFailure(message: string | undefined): AuthErrorCode {
    const text = (message ?? '').toLowerCase();
    if (text.includes('login_required') || text.includes('interaction_required')) return 'login_required';
    if (text.includes('invalid_state') || text.includes('state')) return 'invalid_state';
    if (text.includes('missing authorization code') || text.includes('missing_code')) return 'missing_code';
    if (text.includes('expired') || text.includes('invalid_grant')) return 'expired_code';
    if (text.includes('invalid_client')) return 'invalid_client';
    if (text.includes('redirect')) return 'invalid_redirect_uri';
    if (text.includes('no administrator')) return 'unknown_administrator';
    if (text.includes('no customer')) return 'unknown_customer';
    if (text.includes('email')) return 'missing_email';
    if (text.includes('id_token') || text.includes('jwks') || text.includes('jwt')) return 'invalid_id_token';
    if (text.includes('fetch') || text.includes('network') || text.includes('econnrefused')) return 'network_failure';
    if (text.includes('keycloak')) return 'keycloak_unavailable';
    return 'vendure_authentication_failed';
}

export const AUTH_STATES = [
    'INITIALIZING',
    'CHECKING_APP_SESSION',
    'APP_AUTHENTICATED',
    'TRYING_SSO',
    'SSO_AUTHENTICATED',
    'SSO_UNAVAILABLE',
    'CALLBACK',
    'LOGIN_REQUIRED',
    'SSO_FAILED',
] as const;

export type AuthState = (typeof AUTH_STATES)[number];

export function nextAuthState(current: AuthState, event: AuthEvent): AuthState {
    switch (event.type) {
        case 'SESSION_FOUND':
            return 'APP_AUTHENTICATED';
        case 'SESSION_MISSING':
            return current === 'INITIALIZING' || current === 'CHECKING_APP_SESSION'
                ? 'TRYING_SSO'
                : current;
        case 'SSO_STARTED':
            return 'TRYING_SSO';
        case 'SSO_SUCCEEDED':
            return 'SSO_AUTHENTICATED';
        case 'SSO_SKIPPED':
            return 'LOGIN_REQUIRED';
        case 'SSO_FAILED':
            return 'SSO_FAILED';
        case 'CALLBACK_STARTED':
            return 'CALLBACK';
        case 'LOGGED_OUT':
            return 'LOGIN_REQUIRED';
        default:
            return current;
    }
}

export type AuthEvent =
    | { type: 'SESSION_FOUND' }
    | { type: 'SESSION_MISSING' }
    | { type: 'SSO_STARTED' }
    | { type: 'SSO_SUCCEEDED' }
    | { type: 'SSO_SKIPPED' }
    | { type: 'SSO_FAILED'; reason: string }
    | { type: 'CALLBACK_STARTED' }
    | { type: 'LOGGED_OUT' };

export function shouldShowKeycloakWidget(state: AuthState): boolean {
    return state === 'LOGIN_REQUIRED' || state === 'SSO_FAILED' || state === 'SSO_UNAVAILABLE';
}

export function shouldAttemptSilentSso(state: AuthState, alreadyAttempted: boolean): boolean {
    return !alreadyAttempted && (state === 'TRYING_SSO' || state === 'CHECKING_APP_SESSION');
}

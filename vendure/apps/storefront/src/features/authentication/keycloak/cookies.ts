import {cookies} from 'next/headers';

export const SSO_STATE_COOKIE = 'adohi-sso-state';
export const SSO_RETURN_COOKIE = 'adohi-sso-return';
export const SSO_ATTEMPTED_COOKIE = 'adohi-sso-attempted';
export const SSO_MODE_COOKIE = 'adohi-sso-mode';

const TEN_MINUTES = 60 * 10;

function cookieOptions(maxAge = TEN_MINUTES) {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';
    return {
        httpOnly: true,
        sameSite: 'lax' as const,
        secure: siteUrl.startsWith('https://'),
        path: '/',
        maxAge,
    };
}

export async function setSsoCookies(input: {
    state: string;
    returnTo: string;
    mode: 'interactive' | 'silent';
    markAttempted?: boolean;
}) {
    const store = await cookies();
    store.set(SSO_STATE_COOKIE, input.state, cookieOptions());
    store.set(SSO_RETURN_COOKIE, input.returnTo, cookieOptions());
    store.set(SSO_MODE_COOKIE, input.mode, cookieOptions());
    if (input.markAttempted) {
        store.set(SSO_ATTEMPTED_COOKIE, '1', cookieOptions());
    }
}

export async function readSsoCookies() {
    const store = await cookies();
    return {
        state: store.get(SSO_STATE_COOKIE)?.value,
        returnTo: store.get(SSO_RETURN_COOKIE)?.value,
        mode: store.get(SSO_MODE_COOKIE)?.value as 'interactive' | 'silent' | undefined,
        attempted: store.get(SSO_ATTEMPTED_COOKIE)?.value === '1',
    };
}

export async function clearSsoFlowCookies() {
    const store = await cookies();
    store.delete(SSO_STATE_COOKIE);
    store.delete(SSO_RETURN_COOKIE);
    store.delete(SSO_MODE_COOKIE);
}

export async function markSsoAttempted() {
    const store = await cookies();
    store.set(SSO_ATTEMPTED_COOKIE, '1', cookieOptions());
}

export async function hasSsoAttempted() {
    const store = await cookies();
    return store.get(SSO_ATTEMPTED_COOKIE)?.value === '1';
}

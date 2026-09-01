import {cookies} from 'next/headers';

const AUTH_TOKEN_COOKIE = process.env.VENDURE_AUTH_TOKEN_COOKIE || 'vendure-auth-token';

function authCookieOptions() {
    const siteUrl = process.env.NEXT_PUBLIC_SITE_URL ?? '';
    return {
        httpOnly: true,
        sameSite: 'lax' as const,
        secure: siteUrl.startsWith('https://'),
        path: '/',
        maxAge: 60 * 60 * 24 * 7,
    };
}

export async function setAuthToken(token: string) {
    const cookieStore = await cookies();
    cookieStore.set(AUTH_TOKEN_COOKIE, token, authCookieOptions());
}

export async function getAuthToken(): Promise<string | undefined> {
    const cookieStore = await cookies();
    return cookieStore.get(AUTH_TOKEN_COOKIE)?.value;
}

export async function removeAuthToken() {
    const cookieStore = await cookies();
    cookieStore.delete(AUTH_TOKEN_COOKIE);
}

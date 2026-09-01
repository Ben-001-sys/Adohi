const PRODUCTION_SHOP_REDIRECT = 'https://vendurefront.emma.benuel.dedyn.io/auth/callback';

function configuredRedirects(): string[] {
    const fromEnv = (process.env.KEYCLOAK_SHOP_REDIRECT_URIS ?? '')
        .split(',')
        .map((value) => value.trim())
        .filter(Boolean);
    const primary = process.env.KEYCLOAK_SHOP_REDIRECT_URI?.trim();
    const site = process.env.NEXT_PUBLIC_SITE_URL?.replace(/\/$/, '');
    const derived = site ? `${site}/auth/callback` : undefined;
    return [...new Set([
        ...fromEnv,
        primary,
        derived,
        PRODUCTION_SHOP_REDIRECT,
        'http://localhost:3001/auth/callback',
        'http://127.0.0.1:3001/auth/callback',
    ].filter((value): value is string => Boolean(value)))];
}

export function shopRedirectUri(requestUrl: URL): string {
    const forwardedHost = requestUrl.searchParams.get('_unused');
    void forwardedHost;
    const proto = requestUrl.protocol.replace(':', '');
    const host = requestUrl.host;
    const candidate = `${proto}://${host}/auth/callback`;
    const allowed = configuredRedirects();
    if (allowed.includes(candidate)) return candidate;
    return allowed[0] ?? PRODUCTION_SHOP_REDIRECT;
}

export function shopRedirectUriFromHeaders(headers: Headers): string {
    const host = headers.get('x-forwarded-host') ?? headers.get('host') ?? 'localhost:3001';
    const proto = headers.get('x-forwarded-proto') ?? (host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https');
    const candidate = `${proto}://${host}/auth/callback`;
    const allowed = configuredRedirects();
    if (allowed.includes(candidate)) return candidate;
    return allowed[0] ?? PRODUCTION_SHOP_REDIRECT;
}

export function keycloakIssuer(): string {
    const server = (process.env.KEYCLOAK_SERVER_URL ?? process.env.NEXT_PUBLIC_KEYCLOAK_SERVER_URL ?? 'https://keycloak.emma.benuel.dedyn.io').replace(/\/$/, '');
    const realm = process.env.KEYCLOAK_REALM ?? process.env.NEXT_PUBLIC_KEYCLOAK_REALM ?? 'sso-test';
    return `${server}/realms/${realm}`;
}

export function keycloakShopClientId(): string {
    return process.env.KEYCLOAK_SHOP_CLIENT_ID ?? process.env.NEXT_PUBLIC_KEYCLOAK_SHOP_CLIENT_ID ?? 'adohi-vendure-shop';
}

export function publicSiteUrl(): string {
    return (process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3001').replace(/\/$/, '');
}

export function publicOriginFromHeaders(headers: Headers): string {
    const host = headers.get('x-forwarded-host') ?? headers.get('host') ?? 'localhost:3001';
    const proto = headers.get('x-forwarded-proto') ?? (host.includes('localhost') || host.startsWith('127.') ? 'http' : 'https');
    return `${proto}://${host}`;
}

export function publicUrlFromHeaders(headers: Headers, path: string): URL {
    return new URL(path, publicOriginFromHeaders(headers));
}

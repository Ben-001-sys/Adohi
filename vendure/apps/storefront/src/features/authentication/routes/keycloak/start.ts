import {NextRequest, NextResponse} from 'next/server';
import {createOauthState, createSilentOauthState, safeReturnTo} from '@/platform/identity';
import {getAuthToken} from '@/platform/vendure/auth-token';
import {getKeycloakAuthorizationUrl} from '../../keycloak/commerce';
import {keycloakShopClientId, publicUrlFromHeaders, shopRedirectUriFromHeaders} from '../../keycloak/config';
import {hasSsoAttempted, markSsoAttempted, setSsoCookies} from '../../keycloak/cookies';
import {logAuthEvent} from '../../keycloak/log';

export async function GET(request: NextRequest) {
    const correlationId = crypto.randomUUID();
    const silent = request.nextUrl.searchParams.get('silent') === '1';
    const returnTo = safeReturnTo(request.nextUrl.searchParams.get('returnTo'));

    const existing = await getAuthToken();
    if (existing) {
        return NextResponse.redirect(publicUrlFromHeaders(request.headers, returnTo));
    }

    if (silent && await hasSsoAttempted()) {
        logAuthEvent({
            outcome: 'skipped',
            reason: 'sso_already_attempted',
            clientId: keycloakShopClientId(),
            correlationId,
        });
        return NextResponse.redirect(publicUrlFromHeaders(request.headers, returnTo));
    }

    const state = silent ? createSilentOauthState() : createOauthState();
    const redirectUri = shopRedirectUriFromHeaders(request.headers);

    try {
        const authorizationUrl = new URL(await getKeycloakAuthorizationUrl(redirectUri));
        authorizationUrl.searchParams.set('state', state);
        if (silent) {
            authorizationUrl.searchParams.set('prompt', 'none');
        }

        await setSsoCookies({
            state,
            returnTo,
            mode: silent ? 'silent' : 'interactive',
            markAttempted: silent,
        });

        logAuthEvent({
            outcome: 'started',
            reason: silent ? 'silent_sso' : 'interactive',
            clientId: keycloakShopClientId(),
            correlationId,
        });

        return NextResponse.redirect(authorizationUrl);
    } catch (error) {
        const reason = error instanceof Error ? error.message : 'keycloak_unavailable';
        await markSsoAttempted();
        logAuthEvent({
            outcome: 'failed',
            reason,
            clientId: keycloakShopClientId(),
            correlationId,
        });
        const destination = silent
            ? publicUrlFromHeaders(request.headers, returnTo)
            : publicUrlFromHeaders(request.headers, `/auth/error?code=keycloak_unavailable`);
        return NextResponse.redirect(destination);
    }
}

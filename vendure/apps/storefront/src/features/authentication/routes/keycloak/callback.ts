import {NextRequest, NextResponse} from 'next/server';
import {isSilentState, mapAuthFailure, safeReturnTo, statesMatch} from '@/platform/identity';
import {setAuthToken} from '@/platform/vendure/auth-token';
import {authenticateKeycloakShop} from '../../keycloak/commerce';
import {keycloakShopClientId, publicUrlFromHeaders, shopRedirectUriFromHeaders} from '../../keycloak/config';
import {clearSsoFlowCookies, markSsoAttempted, readSsoCookies} from '../../keycloak/cookies';
import {logAuthEvent} from '../../keycloak/log';

function redirectHome(request: NextRequest, path: string) {
    return NextResponse.redirect(publicUrlFromHeaders(request.headers, path));
}

export async function GET(request: NextRequest) {
    const correlationId = crypto.randomUUID();
    const code = request.nextUrl.searchParams.get('code');
    const state = request.nextUrl.searchParams.get('state');
    const error = request.nextUrl.searchParams.get('error');
    const stored = await readSsoCookies();
    const returnTo = safeReturnTo(stored.returnTo);
    const silent = stored.mode === 'silent' || isSilentState(state);

    if (error) {
        await markSsoAttempted();
        await clearSsoFlowCookies();
        logAuthEvent({
            outcome: silent ? 'skipped' : 'failed',
            reason: error,
            clientId: keycloakShopClientId(),
            correlationId,
        });
        if (silent) {
            return redirectHome(request, returnTo);
        }
        return redirectHome(request, `/auth/error?code=${mapAuthFailure(error)}`);
    }

    if (!statesMatch(stored.state, state)) {
        await markSsoAttempted();
        await clearSsoFlowCookies();
        logAuthEvent({
            outcome: 'failed',
            reason: 'invalid_state',
            clientId: keycloakShopClientId(),
            correlationId,
        });
        return redirectHome(request, silent ? returnTo : '/auth/error?code=invalid_state');
    }

    if (!code) {
        await markSsoAttempted();
        await clearSsoFlowCookies();
        return redirectHome(request, silent ? returnTo : '/auth/error?code=missing_code');
    }

    try {
        const redirectUri = shopRedirectUriFromHeaders(request.headers);
        const { user, token } = await authenticateKeycloakShop(code, redirectUri);
        if (user.__typename !== 'CurrentUser' || !token) {
            throw new Error(user.message || 'vendure_authentication_failed');
        }
        await setAuthToken(token);
        await clearSsoFlowCookies();
        logAuthEvent({
            outcome: 'succeeded',
            reason: silent ? 'silent_sso' : 'interactive',
            clientId: keycloakShopClientId(),
            correlationId,
        });
        return redirectHome(request, returnTo);
    } catch (error) {
        const message = error instanceof Error ? error.message : 'vendure_authentication_failed';
        await markSsoAttempted();
        await clearSsoFlowCookies();
        logAuthEvent({
            outcome: 'failed',
            reason: message,
            clientId: keycloakShopClientId(),
            correlationId,
        });
        if (silent) {
            return redirectHome(request, returnTo);
        }
        return redirectHome(request, `/auth/error?code=${mapAuthFailure(message)}`);
    }
}

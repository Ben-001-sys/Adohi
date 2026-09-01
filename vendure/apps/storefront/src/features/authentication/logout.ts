'use server';

import {getLocale} from 'next-intl/server';
import {redirect as nextRedirect} from 'next/navigation';
import {redirect} from '@/platform/i18n/navigation';
import {removeAuthToken} from '@/platform/vendure/auth-token';
import {mutate} from '@/platform/vendure/api';
import {LogoutMutation} from './graphql';
import {keycloakIssuer, keycloakShopClientId, publicSiteUrl} from './keycloak/config';

export async function logoutAction() {
    try {
        await mutate(LogoutMutation);
    } catch {
        // Local session is still cleared below.
    }
    await removeAuthToken();

    const locale = await getLocale();
    redirect({href: '/', locale});
}

export async function logoutEverywhereAction() {
    try {
        await mutate(LogoutMutation);
    } catch {
        // Continue to Keycloak logout even if the commerce session is already gone.
    }
    await removeAuthToken();

    const logout = new URL(`${keycloakIssuer()}/protocol/openid-connect/logout`);
    logout.searchParams.set('client_id', keycloakShopClientId());
    logout.searchParams.set('post_logout_redirect_uri', publicSiteUrl());
    nextRedirect(logout.toString());
}

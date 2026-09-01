import {shopGraphql} from '@/platform/vendure/shop-graphql';

const KEYCLOAK_AUTH_CONFIG = `
    query KeycloakAuthConfig($redirectUri: String!) {
        keycloakAuthConfig(redirectUri: $redirectUri) {
            authorizationUrl
        }
    }
`;

const AUTHENTICATE_KEYCLOAK_SHOP = `
    mutation AuthenticateKeycloakShop($code: String!, $redirectUri: String!) {
        authenticate(input: {
            keycloak_shop: { code: $code, redirectUri: $redirectUri }
        }) {
            __typename
            ... on CurrentUser {
                id
                identifier
            }
            ... on ErrorResult {
                errorCode
                message
            }
        }
    }
`;

type KeycloakAuthConfigResult = {
    keycloakAuthConfig: { authorizationUrl: string };
};

type AuthenticateResult = {
    authenticate: {
        __typename: string;
        id?: string;
        identifier?: string;
        errorCode?: string;
        message?: string;
    };
};

export async function getKeycloakAuthorizationUrl(redirectUri: string): Promise<string> {
    const { data } = await shopGraphql<KeycloakAuthConfigResult>(KEYCLOAK_AUTH_CONFIG, { redirectUri });
    return data.keycloakAuthConfig.authorizationUrl;
}

export async function authenticateKeycloakShop(code: string, redirectUri: string) {
    const result = await shopGraphql<AuthenticateResult>(AUTHENTICATE_KEYCLOAK_SHOP, { code, redirectUri });
    return {
        user: result.data.authenticate,
        token: result.token,
    };
}

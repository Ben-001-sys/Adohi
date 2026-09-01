import {getAuthToken} from './auth-token';

const VENDURE_API_URL = process.env.VENDURE_SHOP_API_URL || process.env.NEXT_PUBLIC_VENDURE_SHOP_API_URL;
const VENDURE_CHANNEL_TOKEN = process.env.VENDURE_CHANNEL_TOKEN || process.env.NEXT_PUBLIC_VENDURE_CHANNEL_TOKEN || '__default_channel__';
const VENDURE_AUTH_TOKEN_HEADER = process.env.VENDURE_AUTH_TOKEN_HEADER || 'vendure-auth-token';
const VENDURE_CHANNEL_TOKEN_HEADER = process.env.VENDURE_CHANNEL_TOKEN_HEADER || 'vendure-token';

if (!VENDURE_API_URL) {
    throw new Error('VENDURE_SHOP_API_URL or NEXT_PUBLIC_VENDURE_SHOP_API_URL environment variable is not set');
}

type GraphQlResponse<T> = {
    data?: T;
    errors?: Array<{ message: string }>;
};

export async function shopGraphql<T>(
    document: string,
    variables: Record<string, unknown> = {},
    options: { useAuthToken?: boolean } = {},
): Promise<{ data: T; token?: string }> {
    const headers: Record<string, string> = {
        'Content-Type': 'application/json',
        [VENDURE_CHANNEL_TOKEN_HEADER]: VENDURE_CHANNEL_TOKEN,
    };

    if (options.useAuthToken) {
        const token = await getAuthToken();
        if (token) headers.Authorization = `Bearer ${token}`;
    }

    let response: Response;
    try {
        response = await fetch(VENDURE_API_URL!, {
            method: 'POST',
            headers,
            body: JSON.stringify({ query: document, variables }),
            cache: 'no-store',
        });
    } catch {
        throw new Error('network_failure');
    }

    if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
    }

    const result = (await response.json()) as GraphQlResponse<T>;
    if (result.errors?.length) {
        throw new Error(result.errors.map((error) => error.message).join(', '));
    }
    if (!result.data) {
        throw new Error('No data returned from Vendure API');
    }

    const token = response.headers.get(VENDURE_AUTH_TOKEN_HEADER) ?? undefined;
    return { data: result.data, token };
}

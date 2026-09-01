/**
 * PKCE helpers for browser-initiated authorization.
 * The Vendure Keycloak plugin exchanges the code server-side with a
 * confidential client secret and does not accept a code_verifier.
 * These helpers exist so the storefront can add PKCE if the plugin
 * later supports it, without sending a challenge the plugin cannot redeem.
 */
export async function createPkcePair(): Promise<{ verifier: string; challenge: string }> {
    const verifier = base64Url(crypto.getRandomValues(new Uint8Array(32)));
    const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier));
    return { verifier, challenge: base64Url(new Uint8Array(digest)) };
}

function base64Url(bytes: Uint8Array): string {
    let binary = '';
    for (const byte of bytes) binary += String.fromCharCode(byte);
    return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

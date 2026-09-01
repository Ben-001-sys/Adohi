export function createOauthState(): string {
    return crypto.randomUUID();
}

export function statesMatch(expected: string | undefined, received: string | null | undefined): boolean {
    if (!expected || !received) return false;
    if (expected.length !== received.length) return false;
    const expectedBytes = new TextEncoder().encode(expected);
    const receivedBytes = new TextEncoder().encode(received);
    if (expectedBytes.length !== receivedBytes.length) return false;
    let mismatch = 0;
    for (let i = 0; i < expectedBytes.length; i += 1) {
        mismatch |= expectedBytes[i] ^ receivedBytes[i];
    }
    return mismatch === 0;
}

export function isSilentState(state: string | null | undefined): boolean {
    return Boolean(state?.startsWith('silent:'));
}

export function createSilentOauthState(): string {
    return `silent:${crypto.randomUUID()}`;
}

const FALLBACK = '/';

export function safeReturnTo(value: string | null | undefined, fallback = FALLBACK): string {
    if (!value) return fallback;
    let decoded = value;
    try {
        decoded = decodeURIComponent(value);
    } catch {
        return fallback;
    }
    if (!decoded.startsWith('/')) return fallback;
    if (decoded.startsWith('//')) return fallback;
    if (decoded.includes('\\')) return fallback;
    if (/^[a-zA-Z][a-zA-Z+\-.]*:/.test(decoded)) return fallback;
    return decoded;
}

const DEFAULT_FRONTEND = "http://127.0.0.1:3010";

export function frontendPublicOrigins(): string[] {
  const raw = process.env.FRONTEND_PUBLIC_URL ?? DEFAULT_FRONTEND;
  return raw
    .split(",")
    .map((value) => value.trim().replace(/\/$/, ""))
    .filter(Boolean);
}

export function frontendPublicBaseUrl(): string {
  return frontendPublicOrigins()[0] ?? DEFAULT_FRONTEND;
}

export function sanitizeFrontendReturnTo(raw?: string): string | null {
  if (!raw) {
    return null;
  }
  try {
    const url = new URL(raw);
    if (url.protocol !== "http:" && url.protocol !== "https:") {
      return null;
    }
    if (url.username || url.password) {
      return null;
    }
    const allowed = frontendPublicOrigins();
    if (!allowed.includes(url.origin)) {
      return null;
    }
    return url.toString();
  } catch {
    return null;
  }
}

export function frontendHomeUrl(returnTo?: string): string {
  const sanitized = sanitizeFrontendReturnTo(returnTo);
  const url = new URL(sanitized ?? `${frontendPublicOrigins()[0]}/`);
  url.pathname = "/";
  url.search = "";
  url.hash = "";
  return url.toString();
}

export function appendHandoff(returnTo: string, token: string): string {
  const url = new URL(returnTo);
  url.searchParams.set("handoff", token);
  return url.toString();
}

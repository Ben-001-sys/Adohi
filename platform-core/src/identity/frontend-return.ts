const DEFAULT_FRONTEND = "http://127.0.0.1:3010";

export const CONTINUE_INTENTS = [
  "view",
  "save",
  "follow",
  "join",
  "accept_invitation",
  "collaborate",
  "buy",
] as const;

export type ContinueIntent = (typeof CONTINUE_INTENTS)[number];

export type AuthContinuation = {
  path: string;
  intent: ContinueIntent | null;
};

export const ENTRY_CONTEXTS = [
  "PRODUCT",
  "COLLECTION",
  "EVENT_INVITATION",
  "CREATOR",
  "BUSINESS",
  "DIRECT_SIGNUP",
] as const;

export type EntryContext = (typeof ENTRY_CONTEXTS)[number];

export function isHomeLikePath(path: string): boolean {
  const pathname = new URL(sanitizeContinuePath(path), "http://adohi.local").pathname;
  return pathname === "/" || pathname === "/welcome" || pathname === "/login" || pathname === "/start";
}

export function entryContextFromPath(path: string, intent?: ContinueIntent | null): EntryContext {
  const sanitized = sanitizeContinuePath(path);
  const url = new URL(sanitized, "http://adohi.local");
  const pathname = url.pathname;
  const resolved = intent ?? parseContinueIntent(url.searchParams.get("intent"));
  if (
    pathname.startsWith("/products") ||
    pathname.startsWith("/cart") ||
    pathname.startsWith("/checkout") ||
    resolved === "buy"
  ) {
    return "PRODUCT";
  }
  if (pathname.startsWith("/shared") || pathname.startsWith("/collections")) {
    return "COLLECTION";
  }
  if (pathname.startsWith("/events") || pathname.startsWith("/invitations") || resolved === "accept_invitation") {
    return "EVENT_INVITATION";
  }
  if (pathname.startsWith("/space") || pathname.startsWith("/creator") || pathname.startsWith("/audience") || resolved === "follow") {
    return "CREATOR";
  }
  if (
    pathname.startsWith("/catalog") ||
    pathname.startsWith("/orders") ||
    pathname.startsWith("/customers") ||
    pathname.startsWith("/members") ||
    pathname.startsWith("/inventory")
  ) {
    return "BUSINESS";
  }
  return "DIRECT_SIGNUP";
}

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

export function sanitizeContinuePath(raw?: string | null): string {
  if (!raw) return "/";
  let path = raw;
  try {
    if (raw.startsWith("http://") || raw.startsWith("https://")) {
      const url = new URL(raw);
      path = `${url.pathname}${url.search}`;
    }
  } catch {
    return "/";
  }
  if (!path.startsWith("/") || path.startsWith("//") || path.includes("\\")) return "/";
  if (path.startsWith("/auth/") || path.startsWith("/api/")) return "/";
  const [pathname, query = ""] = path.split("?");
  const params = new URLSearchParams(query);
  const intent = parseContinueIntent(params.get("intent"));
  const next = new URLSearchParams();
  if (intent) {
    next.set("intent", intent);
  }
  const converted = params.get("converted");
  if (converted === "1") {
    next.set("converted", "1");
  }
  const search = next.toString();
  return search ? `${pathname}?${search}` : pathname;
}

export function parseContinueIntent(raw?: string | null): ContinueIntent | null {
  if (!raw) return null;
  return (CONTINUE_INTENTS as readonly string[]).includes(raw) ? (raw as ContinueIntent) : null;
}

export function continuationFromReturnTo(returnTo?: string | null): AuthContinuation {
  const sanitized = sanitizeFrontendReturnTo(returnTo ?? undefined);
  if (!sanitized) {
    return { path: "/", intent: null };
  }
  try {
    const url = new URL(sanitized);
    const path = sanitizeContinuePath(url.searchParams.get("next"));
    const intent = parseContinueIntent(new URL(path, "http://adohi.local").searchParams.get("intent"));
    return { path, intent };
  } catch {
    return { path: "/", intent: null };
  }
}

export function continueDestinationUrl(path: string, origin = frontendPublicBaseUrl()): string {
  return new URL(sanitizeContinuePath(path), `${origin.replace(/\/$/, "")}/`).toString();
}

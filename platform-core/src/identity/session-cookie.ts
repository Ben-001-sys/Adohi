import { createHmac, timingSafeEqual } from "node:crypto";
import type { Request } from "express";

export const SESSION_COOKIE_NAME = "adohi_core_session";

export function sessionSecret(): string {
  return process.env.SESSION_SECRET || (process.env.NODE_ENV === "test" ? "test-session-secret" : "");
}

export function sessionCookieSecure(): boolean {
  return (process.env.CORE_PUBLIC_URL ?? "").startsWith("https://");
}

export function signCookieValue(value: string, secret: string): string {
  const signature = createHmac("sha256", secret).update(value).digest("base64url");
  return `${value}.${signature}`;
}

export function unsignCookieValue(cookie: string, secret: string): string | null {
  const index = cookie.lastIndexOf(".");
  if (index <= 0) {
    return null;
  }
  const value = cookie.slice(0, index);
  const expected = signCookieValue(value, secret);
  const left = Buffer.from(cookie);
  const right = Buffer.from(expected);
  if (left.length !== right.length || !timingSafeEqual(left, right)) {
    return null;
  }
  return value;
}

export function parseCookies(request: Request): Record<string, string> {
  const header = request.headers.cookie;
  if (!header) {
    return {};
  }
  const cookies: Record<string, string> = {};
  for (const part of header.split(";")) {
    const index = part.indexOf("=");
    if (index === -1) {
      continue;
    }
    const key = part.slice(0, index).trim();
    try {
      cookies[key] = decodeURIComponent(part.slice(index + 1).trim());
    } catch {
      cookies[key] = part.slice(index + 1).trim();
    }
  }
  return cookies;
}

export function serializeSessionCookie(sessionId: string, expiresAt: Date): string {
  const secret = sessionSecret();
  const value = encodeURIComponent(signCookieValue(sessionId, secret));
  const parts = [
    `${SESSION_COOKIE_NAME}=${value}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Expires=${expiresAt.toUTCString()}`,
  ];
  if (sessionCookieSecure()) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function clearSessionCookie(): string {
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    "Expires=Thu, 01 Jan 1970 00:00:00 GMT",
  ];
  if (sessionCookieSecure()) {
    parts.push("Secure");
  }
  return parts.join("; ");
}

export function readSignedSessionId(request: Request): string | null {
  const secret = sessionSecret();
  if (!secret) {
    return null;
  }
  const raw = parseCookies(request)[SESSION_COOKIE_NAME];
  if (!raw) {
    return null;
  }
  return unsignCookieValue(raw, secret);
}

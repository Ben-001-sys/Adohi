import { cookies } from "next/headers";
import { APP_SESSION_COOKIE, APP_SPACE_COOKIE } from "@/config/runtime";

export function coreBaseUrl(): string {
  return (process.env.ADOHI_CORE_URL ?? "http://127.0.0.1:3020").replace(/\/$/, "");
}

export function corePublicUrl(): string {
  return (process.env.CORE_PUBLIC_URL ?? coreBaseUrl()).replace(/\/$/, "");
}

export function frontendPublicUrl(): string {
  const raw = process.env.FRONTEND_PUBLIC_URL ?? "http://127.0.0.1:3010";
  return raw.split(",")[0]?.trim().replace(/\/$/, "") || "http://127.0.0.1:3010";
}

export function coreSessionCookieName(): string {
  return "adohi_core_session";
}

export async function readAppSession(): Promise<string | null> {
  const store = await cookies();
  return store.get(APP_SESSION_COOKIE)?.value ?? null;
}

export async function readAppSpace(): Promise<string | null> {
  const store = await cookies();
  return store.get(APP_SPACE_COOKIE)?.value ?? null;
}

export async function fetchPublicSpaceProfile(idOrSlug: string) {
  try {
    const response = await fetch(`${coreBaseUrl()}/api/v1/spaces/${encodeURIComponent(idOrSlug)}/profile`, {
      cache: "no-store",
      headers: { Accept: "application/json" },
    });
    if (!response.ok) return null;
    return (await response.json()) as import("@/services/api/types").PublicSpaceProfile;
  } catch {
    return null;
  }
}

export function extractCoreSessionCookie(setCookie: string | null): { value: string; expires?: Date } | null {
  if (!setCookie) return null;
  const parts = setCookie.split(",").flatMap((entry) => entry.split(/,(?=\s*[^;]+=)/));
  const match = [setCookie, ...parts].find((entry) => entry.trim().startsWith(`${coreSessionCookieName()}=`));
  if (!match) return null;
  const first = match.split(";")[0];
  const value = first.slice(first.indexOf("=") + 1);
  if (!value) return null;
  const expiresPart = match.split(";").find((part) => part.trim().toLowerCase().startsWith("expires="));
  const expires = expiresPart ? new Date(expiresPart.trim().slice(8)) : undefined;
  return { value, expires };
}

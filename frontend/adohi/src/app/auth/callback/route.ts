import { NextRequest, NextResponse } from "next/server";
import { APP_SESSION_COOKIE } from "@/config/runtime";
import { coreBaseUrl, extractCoreSessionCookie, frontendPublicUrl } from "@/services/api/server";
import { safeNextPath } from "@/services/identity/continue";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const handoff = request.nextUrl.searchParams.get("handoff");
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  if (!handoff) {
    return NextResponse.redirect(new URL("/login?error=session", request.url));
  }

  const upstream = await fetch(`${coreBaseUrl()}/auth/session/handoff`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ token: handoff }),
    cache: "no-store",
  });
  if (!upstream.ok) {
    return NextResponse.redirect(new URL("/login?error=session", request.url));
  }

  const setCookie = upstream.headers.get("set-cookie");
  const parsed = extractCoreSessionCookie(setCookie);
  if (!parsed) {
    return NextResponse.redirect(new URL("/login?error=session", request.url));
  }

  const response = NextResponse.redirect(new URL(next, frontendPublicUrl()));
  response.cookies.set({
    name: APP_SESSION_COOKIE,
    value: parsed.value,
    httpOnly: true,
    sameSite: "lax",
    path: "/",
    secure: frontendPublicUrl().startsWith("https://"),
    expires: parsed.expires,
  });
  return response;
}

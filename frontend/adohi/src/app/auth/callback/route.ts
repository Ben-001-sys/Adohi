import { NextRequest, NextResponse } from "next/server";
import { APP_SESSION_COOKIE } from "@/config/runtime";
import { coreBaseUrl, extractCoreSessionCookie, frontendPublicUrl } from "@/services/api/server";
import { postAuthPath, sanitizeContinuePath } from "@/services/identity/continue";

export const dynamic = "force-dynamic";

type HandoffBody = {
  ok?: boolean;
  continue?: { path?: string | null; intent?: string | null };
  firstRun?: boolean;
};

export async function GET(request: NextRequest) {
  const handoff = request.nextUrl.searchParams.get("handoff");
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
    const fallback = sanitizeContinuePath(request.nextUrl.searchParams.get("next"));
    const login = new URL("/login", request.url);
    login.searchParams.set("error", "session");
    if (fallback !== "/") login.searchParams.set("next", fallback);
    return NextResponse.redirect(login);
  }

  const setCookie = upstream.headers.get("set-cookie");
  const parsed = extractCoreSessionCookie(setCookie);
  if (!parsed) {
    return NextResponse.redirect(new URL("/login?error=session", request.url));
  }

  const body = (await upstream.json().catch(() => ({}))) as HandoffBody;
  const destination = postAuthPath(
    typeof body.continue?.path === "string" ? body.continue.path : "/",
    body.firstRun === true,
  );
  const url = new URL(destination, frontendPublicUrl());
  url.searchParams.set("converted", "1");

  const response = NextResponse.redirect(url);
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

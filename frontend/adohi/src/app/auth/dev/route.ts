import { NextRequest, NextResponse } from "next/server";
import { APP_SESSION_COOKIE, allowDevAuth } from "@/config/runtime";
import { coreBaseUrl, extractCoreSessionCookie, frontendPublicUrl } from "@/services/api/server";
import { postAuthPath, sanitizeContinuePath } from "@/services/identity/continue";

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  if (!allowDevAuth() && process.env.ADOHI_ALLOW_DEV_AUTH !== "true") {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Local sign-in is not available", details: {} } }, { status: 401 });
  }
  const body = (await request.json().catch(() => ({}))) as { subject?: string; name?: string; next?: string };
  const subject = (body.subject ?? "").trim();
  if (!subject) {
    return NextResponse.json({ error: { code: "VALIDATION_ERROR", message: "A name is required", details: {} } }, { status: 400 });
  }
  const upstream = await fetch(`${coreBaseUrl()}/auth/dev/session`, {
    method: "POST",
    headers: { "Content-Type": "application/json", Accept: "application/json" },
    body: JSON.stringify({ subject, name: body.name ?? subject }),
    cache: "no-store",
  });
  if (!upstream.ok) {
    return NextResponse.json(await upstream.json().catch(() => ({})), { status: upstream.status });
  }
  const parsed = extractCoreSessionCookie(upstream.headers.get("set-cookie"));
  if (!parsed) {
    return NextResponse.json({ error: { code: "UNAUTHENTICATED", message: "Sign-in could not be completed", details: {} } }, { status: 401 });
  }
  const payload = (await upstream.json().catch(() => ({}))) as { firstRun?: boolean };
  const next = postAuthPath(sanitizeContinuePath(body.next), payload.firstRun === true);
  const response = NextResponse.json({ ok: true, next });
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

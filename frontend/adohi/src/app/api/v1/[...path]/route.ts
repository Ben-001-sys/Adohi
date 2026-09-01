import { NextRequest, NextResponse } from "next/server";
import { cookies } from "next/headers";
import { APP_SESSION_COOKIE, APP_SPACE_COOKIE } from "@/config/runtime";
import { coreBaseUrl, coreSessionCookieName } from "@/services/api/server";

export const dynamic = "force-dynamic";

const HOP = new Set(["host", "connection", "content-length", "cookie"]);

async function proxy(request: NextRequest, path: string[]): Promise<NextResponse> {
  const store = await cookies();
  const session = store.get(APP_SESSION_COOKIE)?.value;
  const spaceHint = request.headers.get("x-adohi-space-id") ?? store.get(APP_SPACE_COOKIE)?.value;
  const target = `${coreBaseUrl()}/api/v1/${path.join("/")}${request.nextUrl.search}`;

  const headers = new Headers();
  request.headers.forEach((value, key) => {
    if (!HOP.has(key.toLowerCase())) {
      headers.set(key, value);
    }
  });
  if (session) {
    headers.set("Cookie", `${coreSessionCookieName()}=${session}`);
  }
  if (spaceHint) {
    headers.set("X-Adohi-Space-Id", spaceHint);
  }

  const init: RequestInit = {
    method: request.method,
    headers,
    cache: "no-store",
    redirect: "manual",
  };
  if (request.method !== "GET" && request.method !== "HEAD") {
    const body = await request.arrayBuffer();
    if (body.byteLength) {
      init.body = body;
    }
  }

  const upstream = await fetch(target, init);
  const responseHeaders = new Headers();
  upstream.headers.forEach((value, key) => {
    if (key.toLowerCase() === "set-cookie") return;
    responseHeaders.set(key, value);
  });
  const payload = await upstream.arrayBuffer();
  return new NextResponse(payload, { status: upstream.status, headers: responseHeaders });
}

type Context = { params: Promise<{ path: string[] }> };

export async function GET(request: NextRequest, context: Context) {
  return proxy(request, (await context.params).path);
}
export async function POST(request: NextRequest, context: Context) {
  return proxy(request, (await context.params).path);
}
export async function PUT(request: NextRequest, context: Context) {
  return proxy(request, (await context.params).path);
}
export async function PATCH(request: NextRequest, context: Context) {
  return proxy(request, (await context.params).path);
}
export async function DELETE(request: NextRequest, context: Context) {
  return proxy(request, (await context.params).path);
}

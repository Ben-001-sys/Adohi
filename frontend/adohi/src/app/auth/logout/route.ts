import { NextRequest, NextResponse } from "next/server";
import { APP_SESSION_COOKIE, APP_SPACE_COOKIE } from "@/config/runtime";
import { corePublicUrl } from "@/services/api/server";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const target = new URL("/auth/logout", corePublicUrl());
  const home = `${new URL(request.url).origin}/`;
  target.searchParams.set("returnTo", home);
  const response = NextResponse.redirect(target);
  response.cookies.set({ name: APP_SESSION_COOKIE, value: "", path: "/", expires: new Date(0) });
  response.cookies.set({ name: APP_SPACE_COOKIE, value: "", path: "/", expires: new Date(0) });
  return response;
}

export async function POST(request: NextRequest) {
  return GET(request);
}

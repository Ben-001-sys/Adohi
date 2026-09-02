import { NextRequest, NextResponse } from "next/server";
import { isFixturesMode } from "@/config/runtime";
import { corePublicUrl, frontendPublicUrl } from "@/services/api/server";
import { sanitizeContinuePath } from "@/services/identity/continue";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  if (isFixturesMode()) {
    return NextResponse.redirect(new URL("/", request.url));
  }
  const next = sanitizeContinuePath(request.nextUrl.searchParams.get("next"));
  const returnTo = new URL("/auth/callback", frontendPublicUrl());
  returnTo.searchParams.set("next", next);
  const target = new URL("/auth/keycloak", corePublicUrl());
  target.searchParams.set("returnTo", returnTo.toString());
  return NextResponse.redirect(target);
}

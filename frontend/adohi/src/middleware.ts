import { NextRequest, NextResponse } from "next/server";
import { APP_SESSION_COOKIE } from "@/config/runtime";
import { sanitizeContinuePath } from "@/services/identity/continue";

const PUBLIC_PREFIXES = [
  "/welcome",
  "/login",
  "/shared",
  "/invitations",
  "/discover",
  "/space",
  "/read",
  "/creator",
  "/events",
  "/requests",
  "/products",
  "/auth",
  "/api",
];

function isPublic(pathname: string): boolean {
  if (pathname === "/") return true;
  return PUBLIC_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

export function middleware(request: NextRequest) {
  if (process.env.NEXT_PUBLIC_ADOHI_DATA_MODE === "fixtures") {
    return NextResponse.next();
  }
  const { pathname } = request.nextUrl;
  if (isPublic(pathname)) {
    return NextResponse.next();
  }
  if (request.cookies.get(APP_SESSION_COOKIE)?.value) {
    return NextResponse.next();
  }
  const login = request.nextUrl.clone();
  login.pathname = "/login";
  login.search = `?next=${encodeURIComponent(sanitizeContinuePath(`${pathname}${request.nextUrl.search}`))}`;
  return NextResponse.redirect(login);
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|manifest.webmanifest|sw.js|icon.svg|.*\\.(?:svg|png|jpg|ico)$).*)"],
};

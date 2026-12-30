import { NextResponse, type NextRequest } from "next/server";
import {
  ADMIN_SESSION_COOKIE,
  DEMO_ADMIN_COOKIE,
  isDatabaseConfigured,
  verifyAdminSessionToken,
} from "@/lib/session";

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // Endpoint API menangani otorisasi JSON (401/403) melalui requireAdminSession()
  if (pathname.startsWith("/api/")) {
    return NextResponse.next();
  }

  const isLoginPage = pathname === "/login";

  // =========================================================================
  // MODE 1: NEON POSTGRESQL LIVE (COOKIE DEMO DIABAIKAN TOTAL)
  // =========================================================================
  if (isDatabaseConfigured()) {
    const token = request.cookies.get(ADMIN_SESSION_COOKIE)?.value ?? "";
    const session = await verifyAdminSessionToken(token);

    if (!session && !isLoginPage) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = "/login";
      loginUrl.searchParams.set("redirectTo", pathname);
      return NextResponse.redirect(loginUrl);
    }

    if (session && isLoginPage) {
      const homeUrl = request.nextUrl.clone();
      homeUrl.pathname = "/";
      homeUrl.search = "";
      return NextResponse.redirect(homeUrl);
    }

    return NextResponse.next();
  }

  // =========================================================================
  // MODE 2: DEMO LOKAL (HANYA AKTIF BILA DATABASE_URL BELUM DIKONFIGURASI)
  // =========================================================================
  const hasDemoSession =
    request.cookies.get(DEMO_ADMIN_COOKIE)?.value === "active";

  if (!hasDemoSession && !isLoginPage) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = "/login";
    loginUrl.searchParams.set("redirectTo", pathname);
    return NextResponse.redirect(loginUrl);
  }

  if (hasDemoSession && isLoginPage) {
    const homeUrl = request.nextUrl.clone();
    homeUrl.pathname = "/";
    homeUrl.search = "";
    return NextResponse.redirect(homeUrl);
  }

  return NextResponse.next();
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|images/|patterns/|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};

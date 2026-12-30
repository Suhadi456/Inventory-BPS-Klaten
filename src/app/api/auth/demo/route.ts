import { NextResponse } from "next/server";
import { DEMO_ADMIN_PROFILE } from "@/lib/auth";
import { DEMO_ADMIN_COOKIE, isDatabaseConfigured } from "@/lib/session";

export async function POST(request: Request) {
  if (isDatabaseConfigured()) {
    return NextResponse.json(
      {
        error:
          "Mode Demo Lokal dinonaktifkan karena koneksi Neon PostgreSQL sudah aktif.",
      },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: "login" | "logout";
  };

  if (body.action === "logout") {
    const res = NextResponse.json({ ok: true, authenticated: false, profile: null });
    res.cookies.delete(DEMO_ADMIN_COOKIE);
    return res;
  }

  const res = NextResponse.json({
    ok: true,
    authenticated: true,
    profile: DEMO_ADMIN_PROFILE,
  });

  res.cookies.set(DEMO_ADMIN_COOKIE, "active", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return res;
}

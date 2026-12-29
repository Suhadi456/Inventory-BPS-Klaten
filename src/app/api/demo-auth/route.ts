import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { DEMO_COOKIE_NAME, isSupabaseConfigured } from "@/lib/supabase/config";

const DEMO_ADMIN_PROFILE = {
  id: "demo-admin-bps-klaten",
  email: "admin.persediaan@bpsklaten.go.id",
  nama_lengkap: "Admin Persediaan BPS",
  jabatan: "Pengelola Persediaan — Subbag Umum",
  isDemo: true,
};

export async function GET() {
  if (isSupabaseConfigured()) {
    return NextResponse.json(
      { enabled: false, authenticated: false, profile: null },
      { status: 200 }
    );
  }

  const cookieStore = await cookies();
  const isActive = cookieStore.get(DEMO_COOKIE_NAME)?.value === "active";
  if (isActive) {
    return NextResponse.json({
      enabled: true,
      authenticated: true,
      profile: DEMO_ADMIN_PROFILE,
    });
  }

  return NextResponse.json({
    enabled: true,
    authenticated: false,
    profile: null,
  });
}

export async function POST(request: Request) {
  // Cegah aktivasi mode demo jika Supabase sudah terkonfigurasi
  if (isSupabaseConfigured()) {
    return NextResponse.json(
      { error: "Mode Demo Lokal nonaktif karena koneksi Supabase sudah terhubung." },
      { status: 403 }
    );
  }

  const body = (await request.json().catch(() => ({}))) as {
    action?: "login" | "logout";
  };

  const cookieStore = await cookies();

  if (body.action === "logout") {
    cookieStore.delete(DEMO_COOKIE_NAME);
    return NextResponse.json({ ok: true, authenticated: false, profile: null });
  }

  cookieStore.set(DEMO_COOKIE_NAME, "active", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });

  return NextResponse.json({
    ok: true,
    authenticated: true,
    profile: DEMO_ADMIN_PROFILE,
  });
}

import { NextResponse } from "next/server";
import { verifyAdminCredentials } from "@/lib/auth";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";
import {
  ADMIN_SESSION_COOKIE,
  createAdminSessionToken,
} from "@/lib/session";

export async function POST(request: Request) {
  const ip = getClientIp(request);
  const limit = checkRateLimit(`inv-login:${ip}`, 15, 10 * 60 * 1000);
  if (!limit.allowed) {
    return NextResponse.json(
      {
        error: `Terlalu banyak percobaan login. Coba lagi dalam ${limit.retryAfterSeconds} detik.`,
      },
      { status: 429 }
    );
  }

  try {
    const body = (await request.json().catch(() => ({}))) as {
      email?: string;
      password?: string;
    };

    const result = await verifyAdminCredentials(
      String(body.email ?? ""),
      String(body.password ?? "")
    );

    if (!result.ok || !result.email) {
      return NextResponse.json(
        { error: result.error || "Email atau kata sandi tidak sesuai." },
        { status: 401 }
      );
    }

    const token = await createAdminSessionToken({
      email: result.email,
      nama_lengkap: result.nama_lengkap || "Admin Persediaan BPS",
      jabatan: result.jabatan || "Pengelola Persediaan — Subbag Umum",
    });

    const res = NextResponse.json({
      ok: true,
      profile: {
        id: result.email,
        email: result.email,
        nama_lengkap: result.nama_lengkap || "Admin Persediaan BPS",
        jabatan: result.jabatan || "Pengelola Persediaan — Subbag Umum",
        isDemo: false,
      },
    });

    res.cookies.set(ADMIN_SESSION_COOKIE, token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 60 * 60 * 24 * 7,
    });

    return res;
  } catch (err) {
    return NextResponse.json(
      {
        error:
          err instanceof Error
            ? err.message
            : "Gagal memproses autentikasi Admin.",
      },
      { status: 500 }
    );
  }
}

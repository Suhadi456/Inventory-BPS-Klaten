import { createHash, randomBytes, scryptSync, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";
import { getDb, isDatabaseConfigured } from "@/lib/db";
import {
  ADMIN_SESSION_COOKIE,
  DEMO_ADMIN_COOKIE,
  isAuthSecretConfigured,
  verifyAdminSessionToken,
} from "@/lib/session";
import type { UserProfile } from "@/types/inventory";

export const DEMO_ADMIN_PROFILE: UserProfile = {
  id: "demo-admin-bps-klaten",
  email: "admin.persediaan@bpsklaten.go.id",
  nama_lengkap: "Admin Persediaan BPS",
  jabatan: "Pengelola Persediaan — Subbag Umum",
  isDemo: true,
};

/**
 * Hash password dengan scrypt bawaan Node.js (format: scrypt:<saltHex>:<hashHex>).
 */
export function hashPassword(plain: string): string {
  const salt = randomBytes(16).toString("hex");
  const derived = scryptSync(plain, salt, 64).toString("hex");
  return `scrypt:${salt}:${derived}`;
}

/**
 * Verifikasi password secara constant-time terhadap hash scrypt atau string env.
 */
export function verifyPassword(plain: string, stored: string): boolean {
  if (!plain || !stored) return false;

  if (stored.startsWith("scrypt:")) {
    const parts = stored.split(":");
    if (parts.length !== 3) return false;
    const [, salt, hashHex] = parts;
    if (!salt || !hashHex) return false;
    try {
      const derived = scryptSync(plain, salt, 64);
      const expected = Buffer.from(hashHex, "hex");
      if (derived.length !== expected.length) return false;
      return timingSafeEqual(derived, expected);
    } catch {
      return false;
    }
  }

  const a = createHash("sha256").update(plain).digest();
  const b = createHash("sha256").update(stored).digest();
  return timingSafeEqual(a, b);
}

export function isEnvAdminConfigured(): boolean {
  const email = process.env.ADMIN_EMAIL?.trim() ?? "";
  const password = process.env.ADMIN_PASSWORD?.trim() ?? "";
  if (!email || !password) return false;
  if (password === "ganti-password-kuat") return false;
  return true;
}

/**
 * Verifikasi kredensial email & password Admin Persediaan:
 * 1. Cek tabel public.admin_users di Neon (jika tersedia & email terdaftar)
 * 2. Cek environment variable ADMIN_EMAIL & ADMIN_PASSWORD
 */
export async function verifyAdminCredentials(
  rawEmail: string,
  rawPassword: string
): Promise<{
  ok: boolean;
  email?: string;
  nama_lengkap?: string;
  jabatan?: string;
  error?: string;
}> {
  const email = rawEmail.trim().toLowerCase();
  const password = rawPassword;

  if (!email || !password) {
    return { ok: false, error: "Alamat email dan kata sandi wajib diisi." };
  }

  if (!isDatabaseConfigured()) {
    return {
      ok: false,
      error:
        "DATABASE_URL Neon belum diatur. Gunakan Mode Demo Lokal untuk pengujian.",
    };
  }

  if (!isAuthSecretConfigured()) {
    return {
      ok: false,
      error:
        "Variabel AUTH_SECRET (minimal 16 karakter acak) belum diisi di Environment Variables.",
    };
  }

  // 1. Cek tabel public.admin_users di Neon (jika sudah diisi)
  try {
    const sql = getDb();
    const rows = (await sql`
      SELECT email, nama_lengkap, jabatan, password_hash
      FROM public.admin_users
      WHERE LOWER(email) = ${email} AND is_active = TRUE
      LIMIT 1
    `) as Array<{
      email: string;
      nama_lengkap: string;
      jabatan: string;
      password_hash: string;
    }>;

    if (rows.length > 0) {
      const user = rows[0];
      if (verifyPassword(password, user.password_hash)) {
        return {
          ok: true,
          email: user.email,
          nama_lengkap: user.nama_lengkap || "Admin Persediaan BPS",
          jabatan: user.jabatan || "Pengelola Persediaan — Subbag Umum",
        };
      }
      return { ok: false, error: "Email atau kata sandi tidak sesuai." };
    }
  } catch {
    // Jika tabel admin_users belum dibuat, tetap lanjut cek env ADMIN_EMAIL & ADMIN_PASSWORD
  }

  // 2. Cek kredensial utama dari Environment Variables
  const envEmail = process.env.ADMIN_EMAIL?.trim().toLowerCase() ?? "";
  const envPassword = process.env.ADMIN_PASSWORD?.trim() ?? "";

  if (!envEmail || !envPassword) {
    return {
      ok: false,
      error:
        "Akun admin belum dikonfigurasi. Isi ADMIN_EMAIL dan ADMIN_PASSWORD di Environment Variables.",
    };
  }

  if (email === envEmail && verifyPassword(password, envPassword)) {
    const displayEmail = process.env.ADMIN_EMAIL!.trim();
    const envName =
      process.env.ADMIN_NAME?.trim() || "Admin Persediaan BPS";
    return {
      ok: true,
      email: displayEmail,
      nama_lengkap: envName,
      jabatan: "Pengelola Persediaan — Subbag Umum",
    };
  }

  return { ok: false, error: "Email atau kata sandi tidak sesuai." };
}

/**
 * Guard otorisasi Admin untuk seluruh endpoint /api/inventory/* dan /api/auth/me
 */
export async function requireAdminSession(): Promise<{
  ok: boolean;
  mode: "neon" | "demo";
  profile: UserProfile | null;
}> {
  const cookieStore = await cookies();

  if (isDatabaseConfigured()) {
    const token = cookieStore.get(ADMIN_SESSION_COOKIE)?.value ?? "";
    const session = await verifyAdminSessionToken(token);
    if (!session) {
      return { ok: false, mode: "neon", profile: null };
    }
    return {
      ok: true,
      mode: "neon",
      profile: {
        id: session.email,
        email: session.email,
        nama_lengkap: session.nama_lengkap,
        jabatan: session.jabatan,
        isDemo: false,
      },
    };
  }

  // Fallback Mode Demo Lokal hanya aktif bila DATABASE_URL belum dikonfigurasi
  const hasDemo = cookieStore.get(DEMO_ADMIN_COOKIE)?.value === "active";
  if (!hasDemo) {
    return { ok: false, mode: "demo", profile: null };
  }
  return {
    ok: true,
    mode: "demo",
    profile: DEMO_ADMIN_PROFILE,
  };
}

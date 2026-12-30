import { SignJWT } from "jose/jwt/sign";
import { jwtVerify } from "jose/jwt/verify";

export const ADMIN_SESSION_COOKIE = "inv_bps_session";
export const DEMO_ADMIN_COOKIE = "inv_bps_demo_session";

const SESSION_DURATION = "7d";

export function normalizeDatabaseUrl(raw?: string): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed) return "";
  if (
    trimmed.includes("ep-xxxx") ||
    trimmed.includes("neondb_owner:password@") ||
    trimmed.includes("your-database-url")
  ) {
    return "";
  }
  if (
    !trimmed.startsWith("postgres://") &&
    !trimmed.startsWith("postgresql://")
  ) {
    return "";
  }
  try {
    const parsed = new URL(trimmed);
    if (!parsed.hostname) return "";
    return trimmed;
  } catch {
    return "";
  }
}

export function isDatabaseConfigured(): boolean {
  return Boolean(normalizeDatabaseUrl(process.env.DATABASE_URL));
}

function getRawAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim() ?? "";
  if (
    !secret ||
    secret.length < 16 ||
    secret.includes("ganti-dengan-string-acak")
  ) {
    return "";
  }
  return secret;
}

export function isAuthSecretConfigured(): boolean {
  return Boolean(getRawAuthSecret());
}

function getSecretKeyBytes(): Uint8Array {
  const secret = getRawAuthSecret();
  if (!secret) {
    throw new Error(
      "AUTH_SECRET belum diatur (minimal 16 karakter acak) di environment server."
    );
  }
  return new TextEncoder().encode(secret);
}

export interface AdminSessionPayload {
  email: string;
  nama_lengkap: string;
  jabatan: string;
}

export async function createAdminSessionToken(
  payload: AdminSessionPayload
): Promise<string> {
  const key = getSecretKeyBytes();
  return new SignJWT({
    email: payload.email,
    nama_lengkap: payload.nama_lengkap,
    jabatan: payload.jabatan,
    role: "admin_persediaan",
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(SESSION_DURATION)
    .sign(key);
}

export async function verifyAdminSessionToken(
  token: string
): Promise<AdminSessionPayload | null> {
  if (!token || !isAuthSecretConfigured()) return null;
  try {
    const key = getSecretKeyBytes();
    const { payload } = await jwtVerify(token, key, {
      algorithms: ["HS256"],
    });
    if (
      payload.role !== "admin_persediaan" ||
      typeof payload.email !== "string" ||
      !payload.email
    ) {
      return null;
    }
    return {
      email: payload.email,
      nama_lengkap:
        typeof payload.nama_lengkap === "string" && payload.nama_lengkap
          ? payload.nama_lengkap
          : payload.email.split("@")[0] || "Admin Persediaan",
      jabatan:
        typeof payload.jabatan === "string" && payload.jabatan
          ? payload.jabatan
          : "Pengelola Persediaan — Subbag Umum",
    };
  } catch {
    return null;
  }
}

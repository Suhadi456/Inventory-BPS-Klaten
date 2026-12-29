export const DEMO_COOKIE_NAME = "bps_inv_demo_session";

function normalizeSupabaseUrl(raw?: string): string {
  const trimmed = raw?.trim() ?? "";
  if (!trimmed || trimmed.includes("your-project")) return "";
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
    // Otomatis bersihkan jika user menyalin URL Data API berakhiran /rest/v1/
    return parsed.origin;
  } catch {
    return "";
  }
}

function getRawSupabaseKey(): string {
  const key =
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    "";
  if (!key || key.includes("your-anon-key")) return "";
  return key;
}

export function isSupabaseConfigured(): boolean {
  return Boolean(
    normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL) &&
      getRawSupabaseKey()
  );
}

export function getSupabaseConfig() {
  return {
    url: normalizeSupabaseUrl(process.env.NEXT_PUBLIC_SUPABASE_URL),
    anonKey: getRawSupabaseKey(),
  };
}

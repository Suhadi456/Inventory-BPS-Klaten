import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import { extractPgError, upsertNeonKategori } from "@/lib/inventory-server";

export async function POST(request: Request) {
  const session = await requireAdminSession();
  if (!session.ok || !session.profile) {
    return NextResponse.json(
      { error: "Sesi login tidak valid. Silakan masuk kembali." },
      { status: 401 }
    );
  }

  if (!isDatabaseConfigured()) {
    return NextResponse.json(
      { error: "DATABASE_URL Neon belum dikonfigurasi." },
      { status: 400 }
    );
  }

  try {
    const body = (await request.json()) as { nama_kategori?: string };
    const snapshot = await upsertNeonKategori({
      nama_kategori: String(body.nama_kategori ?? ""),
    });
    return NextResponse.json({ ok: true, snapshot }, { status: 201 });
  } catch (err) {
    const { message, status } = extractPgError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

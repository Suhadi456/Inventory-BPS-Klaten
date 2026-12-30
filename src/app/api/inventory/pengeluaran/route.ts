import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import {
  createNeonBarangKeluar,
  extractPgError,
} from "@/lib/inventory-server";
import type { BarangKeluarInput } from "@/types/inventory";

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
    const body = (await request.json()) as BarangKeluarInput;
    const snapshot = await createNeonBarangKeluar(body, session.profile);
    return NextResponse.json({ ok: true, snapshot }, { status: 201 });
  } catch (err) {
    const { message, status } = extractPgError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

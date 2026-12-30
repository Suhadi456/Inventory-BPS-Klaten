import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import {
  deleteNeonKategori,
  extractPgError,
  upsertNeonKategori,
} from "@/lib/inventory-server";

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id: rawId } = await context.params;
  const id = Number.parseInt(rawId, 10);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json(
      { error: "ID kategori tidak valid." },
      { status: 400 }
    );
  }

  try {
    const body = (await request.json()) as { nama_kategori?: string };
    const snapshot = await upsertNeonKategori({
      id,
      nama_kategori: String(body.nama_kategori ?? ""),
    });
    return NextResponse.json({ ok: true, snapshot });
  } catch (err) {
    const { message, status } = extractPgError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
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

  const { id: rawId } = await context.params;
  const id = Number.parseInt(rawId, 10);
  if (!Number.isInteger(id) || id <= 0) {
    return NextResponse.json(
      { error: "ID kategori tidak valid." },
      { status: 400 }
    );
  }

  try {
    const snapshot = await deleteNeonKategori(id);
    return NextResponse.json({ ok: true, snapshot });
  } catch (err) {
    const { message, status } = extractPgError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

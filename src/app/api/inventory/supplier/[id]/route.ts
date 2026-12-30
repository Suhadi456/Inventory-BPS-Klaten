import { NextResponse } from "next/server";
import { requireAdminSession } from "@/lib/auth";
import { isDatabaseConfigured } from "@/lib/db";
import {
  deleteNeonSupplier,
  extractPgError,
  upsertNeonSupplier,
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
      { error: "ID supplier tidak valid." },
      { status: 400 }
    );
  }

  try {
    const body = (await request.json()) as {
      nama_supplier?: string;
      kontak?: string;
      alamat?: string;
    };
    const snapshot = await upsertNeonSupplier({
      id,
      nama_supplier: String(body.nama_supplier ?? ""),
      kontak: String(body.kontak ?? ""),
      alamat: String(body.alamat ?? ""),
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
      { error: "ID supplier tidak valid." },
      { status: 400 }
    );
  }

  try {
    const snapshot = await deleteNeonSupplier(id);
    return NextResponse.json({ ok: true, snapshot });
  } catch (err) {
    const { message, status } = extractPgError(err);
    return NextResponse.json({ error: message }, { status });
  }
}

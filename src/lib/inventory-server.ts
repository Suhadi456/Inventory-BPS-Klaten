import { getDb } from "@/lib/db";
import type {
  Barang,
  BarangInput,
  BarangKeluar,
  BarangKeluarInput,
  InventorySnapshot,
  JenisMutasi,
  KategoriBarang,
  LogMutasiStok,
  Pengadaan,
  PengadaanInput,
  StockOpnameInput,
  Supplier,
  UserProfile,
} from "@/types/inventory";

interface PgErrorShape {
  code?: string;
  message?: string;
}

export function extractPgError(err: unknown): { message: string; status: number } {
  const pgErr = (err ?? {}) as PgErrorShape;
  if (pgErr.code === "23505") {
    return {
      message:
        "Data duplikat terdeteksi (kode barang, nomor dokumen, atau kategori sudah digunakan).",
      status: 409,
    };
  }
  if (pgErr.code === "23503") {
    return {
      message:
        "Data tidak dapat dihapus karena masih digunakan pada riwayat transaksi atau data barang.",
      status: 409,
    };
  }
  if (pgErr.code === "23514" || pgErr.code === "P0001") {
    return {
      message: pgErr.message || "Validasi data tidak memenuhi syarat.",
      status: 400,
    };
  }
  if (err instanceof Error) {
    return { message: err.message, status: 400 };
  }
  return { message: "Operasi database gagal dijalankan.", status: 500 };
}

function toDateOnlyString(value: unknown): string {
  if (!value) return "";
  if (value instanceof Date) {
    return value.toISOString().slice(0, 10);
  }
  const str = String(value);
  return str.length >= 10 ? str.slice(0, 10) : str;
}

function toIsoTimestamp(value: unknown): string {
  if (!value) return new Date().toISOString();
  if (value instanceof Date) return value.toISOString();
  const str = String(value);
  const parsed = new Date(str);
  return Number.isNaN(parsed.getTime()) ? str : parsed.toISOString();
}

export async function loadNeonInventorySnapshot(): Promise<InventorySnapshot> {
  const sql = getDb();

  const [
    katRows,
    supRows,
    brgRows,
    pgdRows,
    detPgdRows,
    bklRows,
    detBklRows,
    logRows,
  ] = await Promise.all([
    sql`SELECT id, nama_kategori, created_at FROM public.kategori_barang ORDER BY nama_kategori ASC`,
    sql`SELECT id, nama_supplier, kontak, alamat, created_at FROM public.supplier ORDER BY nama_supplier ASC`,
    sql`SELECT id, kode_barang, nama_barang, id_kategori, satuan, stok_sekarang, stok_minimum, lokasi_simpan, keterangan, updated_at FROM public.barang ORDER BY nama_barang ASC`,
    sql`SELECT id, nomor_dokumen, tanggal, id_supplier, catatan, created_by_email, created_at FROM public.pengadaan ORDER BY tanggal DESC, id DESC`,
    sql`SELECT id, id_pengadaan, id_barang, jumlah, harga_satuan FROM public.detail_pengadaan ORDER BY id ASC`,
    sql`SELECT id, nomor_dokumen, tanggal, unit_penerima, nama_penerima, catatan, created_by_email, created_at FROM public.barang_keluar ORDER BY tanggal DESC, id DESC`,
    sql`SELECT id, id_barang_keluar, id_barang, jumlah FROM public.detail_barang_keluar ORDER BY id ASC`,
    sql`SELECT id, id_barang, jenis_mutasi, jumlah_perubahan, stok_sebelum, stok_sesudah, referensi_dokumen, alasan, created_by_email, created_by_nama, created_at FROM public.log_mutasi_stok ORDER BY created_at DESC, id DESC LIMIT 500`,
  ]);

  const kategori: KategoriBarang[] = (katRows as Array<Record<string, unknown>>).map(
    (k) => ({
      id: Number(k.id),
      nama_kategori: String(k.nama_kategori ?? ""),
      created_at: toIsoTimestamp(k.created_at),
    })
  );

  const supplier: Supplier[] = (supRows as Array<Record<string, unknown>>).map(
    (s) => ({
      id: Number(s.id),
      nama_supplier: String(s.nama_supplier ?? ""),
      kontak: String(s.kontak ?? ""),
      alamat: String(s.alamat ?? ""),
      created_at: toIsoTimestamp(s.created_at),
    })
  );

  const katMap = new Map(kategori.map((k) => [k.id, k.nama_kategori]));
  const supMap = new Map(supplier.map((s) => [s.id, s.nama_supplier]));

  const barang: Barang[] = (brgRows as Array<Record<string, unknown>>).map((b) => {
    const idKategori = Number(b.id_kategori);
    return {
      id: Number(b.id),
      kode_barang: String(b.kode_barang ?? ""),
      nama_barang: String(b.nama_barang ?? ""),
      id_kategori: idKategori,
      kategori_nama: katMap.get(idKategori) ?? "Lainnya",
      satuan: String(b.satuan ?? ""),
      stok_sekarang: Number(b.stok_sekarang ?? 0),
      stok_minimum: Number(b.stok_minimum ?? 0),
      lokasi_simpan: String(b.lokasi_simpan ?? ""),
      keterangan: String(b.keterangan ?? ""),
      updated_at: toIsoTimestamp(b.updated_at),
    };
  });

  const brgMap = new Map(barang.map((b) => [b.id, b]));

  const pgdDetailsByHeader = new Map<number, Pengadaan["items"]>();
  for (const d of detPgdRows as Array<Record<string, unknown>>) {
    const idPgd = Number(d.id_pengadaan);
    const idBrg = Number(d.id_barang);
    const item = brgMap.get(idBrg);
    const list = pgdDetailsByHeader.get(idPgd) ?? [];
    list.push({
      id: Number(d.id),
      id_pengadaan: idPgd,
      id_barang: idBrg,
      kode_barang: item?.kode_barang ?? "-",
      nama_barang: item?.nama_barang ?? `Barang #${idBrg}`,
      satuan: item?.satuan ?? "Unit",
      jumlah: Number(d.jumlah ?? 0),
      harga_satuan: Number(d.harga_satuan ?? 0),
    });
    pgdDetailsByHeader.set(idPgd, list);
  }

  const pengadaan: Pengadaan[] = (pgdRows as Array<Record<string, unknown>>).map(
    (p) => {
      const id = Number(p.id);
      const idSup = Number(p.id_supplier);
      return {
        id,
        nomor_dokumen: String(p.nomor_dokumen ?? ""),
        tanggal: toDateOnlyString(p.tanggal),
        id_supplier: idSup,
        supplier_nama: supMap.get(idSup) ?? "-",
        catatan: String(p.catatan ?? ""),
        created_by: p.created_by_email ? String(p.created_by_email) : null,
        created_at: toIsoTimestamp(p.created_at),
        items: pgdDetailsByHeader.get(id) ?? [],
      };
    }
  );

  const bklDetailsByHeader = new Map<number, BarangKeluar["items"]>();
  for (const d of detBklRows as Array<Record<string, unknown>>) {
    const idBkl = Number(d.id_barang_keluar);
    const idBrg = Number(d.id_barang);
    const item = brgMap.get(idBrg);
    const list = bklDetailsByHeader.get(idBkl) ?? [];
    list.push({
      id: Number(d.id),
      id_barang_keluar: idBkl,
      id_barang: idBrg,
      kode_barang: item?.kode_barang ?? "-",
      nama_barang: item?.nama_barang ?? `Barang #${idBrg}`,
      satuan: item?.satuan ?? "Unit",
      jumlah: Number(d.jumlah ?? 0),
    });
    bklDetailsByHeader.set(idBkl, list);
  }

  const barangKeluar: BarangKeluar[] = (
    bklRows as Array<Record<string, unknown>>
  ).map((b) => {
    const id = Number(b.id);
    return {
      id,
      nomor_dokumen: String(b.nomor_dokumen ?? ""),
      tanggal: toDateOnlyString(b.tanggal),
      unit_penerima: String(b.unit_penerima ?? ""),
      nama_penerima: String(b.nama_penerima ?? ""),
      catatan: String(b.catatan ?? ""),
      created_by: b.created_by_email ? String(b.created_by_email) : null,
      created_at: toIsoTimestamp(b.created_at),
      items: bklDetailsByHeader.get(id) ?? [],
    };
  });

  const logMutasi: LogMutasiStok[] = (
    logRows as Array<Record<string, unknown>>
  ).map((l) => {
    const idBrg = Number(l.id_barang);
    const item = brgMap.get(idBrg);
    return {
      id: Number(l.id),
      id_barang: idBrg,
      kode_barang: item?.kode_barang ?? "-",
      nama_barang: item?.nama_barang ?? `Barang #${idBrg}`,
      satuan: item?.satuan ?? "Unit",
      id_kategori: item?.id_kategori,
      kategori_nama: item?.kategori_nama ?? "-",
      jenis_mutasi: String(l.jenis_mutasi) as JenisMutasi,
      jumlah_perubahan: Number(l.jumlah_perubahan ?? 0),
      stok_sebelum: Number(l.stok_sebelum ?? 0),
      stok_sesudah: Number(l.stok_sesudah ?? 0),
      referensi_dokumen: String(l.referensi_dokumen ?? ""),
      alasan: String(l.alasan ?? ""),
      created_by: l.created_by_email ? String(l.created_by_email) : null,
      created_by_nama: String(l.created_by_nama ?? "Admin Persediaan"),
      created_at: toIsoTimestamp(l.created_at),
    };
  });

  return { kategori, supplier, barang, pengadaan, barangKeluar, logMutasi };
}

export async function createNeonBarang(
  input: BarangInput,
  actor: UserProfile
): Promise<InventorySnapshot> {
  const kode = input.kode_barang.trim().toUpperCase();
  const nama = input.nama_barang.trim();
  const satuan = input.satuan.trim();
  const stokAwal = Number(input.stok_sekarang);
  const stokMin = Number(input.stok_minimum);

  if (!kode || !nama || !satuan) {
    throw new Error("Kode barang, nama barang, dan satuan wajib diisi.");
  }
  if (!Number.isInteger(stokAwal) || stokAwal < 0 || !Number.isInteger(stokMin) || stokMin < 0) {
    throw new Error("Stok awal dan stok minimum harus berupa bilangan bulat 0 atau lebih.");
  }

  const sql = getDb();
  const inserted = (await sql`
    INSERT INTO public.barang (
      kode_barang, nama_barang, id_kategori, satuan,
      stok_sekarang, stok_minimum, lokasi_simpan, keterangan
    ) VALUES (
      ${kode}, ${nama}, ${Number(input.id_kategori)}, ${satuan},
      ${stokAwal}, ${stokMin}, ${input.lokasi_simpan.trim()}, ${input.keterangan.trim()}
    )
    RETURNING id
  `) as Array<{ id: number }>;

  const newId = inserted[0]?.id;
  if (newId && stokAwal > 0) {
    await sql`
      INSERT INTO public.log_mutasi_stok (
        id_barang, jenis_mutasi, jumlah_perubahan, stok_sebelum, stok_sesudah,
        referensi_dokumen, alasan, created_by_email, created_by_nama
      ) VALUES (
        ${newId},
        'penyesuaian_manual',
        ${stokAwal},
        0,
        ${stokAwal},
        ${`INIT/${kode}`},
        'Saldo Awal — Pencatatan jenis barang baru di katalog kantor',
        ${actor.email},
        ${actor.nama_lengkap}
      )
    `;
  }

  return loadNeonInventorySnapshot();
}

export async function updateNeonBarang(
  id: number,
  input: Omit<BarangInput, "stok_sekarang">
): Promise<InventorySnapshot> {
  const kode = input.kode_barang.trim().toUpperCase();
  const nama = input.nama_barang.trim();
  const satuan = input.satuan.trim();
  const stokMin = Number(input.stok_minimum);

  if (!kode || !nama || !satuan) {
    throw new Error("Kode barang, nama barang, dan satuan wajib diisi.");
  }
  if (!Number.isInteger(stokMin) || stokMin < 0) {
    throw new Error("Batas minimum harus berupa bilangan bulat 0 atau lebih.");
  }

  const sql = getDb();
  const updated = (await sql`
    UPDATE public.barang
    SET
      kode_barang = ${kode},
      nama_barang = ${nama},
      id_kategori = ${Number(input.id_kategori)},
      satuan = ${satuan},
      stok_minimum = ${stokMin},
      lokasi_simpan = ${input.lokasi_simpan.trim()},
      keterangan = ${input.keterangan.trim()}
    WHERE id = ${id}
    RETURNING id
  `) as Array<{ id: number }>;

  if (updated.length === 0) {
    throw new Error("Barang yang akan diubah tidak ditemukan.");
  }

  return loadNeonInventorySnapshot();
}

export async function deleteNeonBarang(id: number): Promise<InventorySnapshot> {
  const sql = getDb();
  await sql`DELETE FROM public.barang WHERE id = ${id}`;
  return loadNeonInventorySnapshot();
}

export async function createNeonStockOpname(
  input: StockOpnameInput,
  actor: UserProfile
): Promise<InventorySnapshot> {
  const stokBaru = Number(input.stok_baru);
  if (!Number.isInteger(stokBaru) || stokBaru < 0) {
    throw new Error("Stok fisik baru harus berupa bilangan bulat 0 atau lebih.");
  }
  if (!input.alasan.trim()) {
    throw new Error("Alasan koreksi stok wajib dipilih.");
  }

  const sql = getDb();
  await sql`
    SELECT public.create_stock_opname(
      ${Number(input.id_barang)},
      ${stokBaru},
      ${input.alasan.trim()},
      ${input.catatan?.trim() ?? ""},
      ${input.referensi?.trim() || null},
      ${actor.email},
      ${actor.nama_lengkap}
    )
  `;

  return loadNeonInventorySnapshot();
}

export async function createNeonPengadaan(
  input: PengadaanInput,
  actor: UserProfile
): Promise<InventorySnapshot> {
  const nomor = input.nomor_dokumen.trim();
  if (!nomor) throw new Error("Nomor dokumen pengadaan wajib diisi.");
  if (!input.id_supplier) throw new Error("Supplier wajib dipilih.");
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error("Minimal 1 baris barang harus ditambahkan.");
  }

  const normalizedItems = input.items.map((item) => {
    const jumlah = Number(item.jumlah);
    const harga = Number(item.harga_satuan ?? 0);
    if (!item.id_barang || !Number.isInteger(jumlah) || jumlah <= 0) {
      throw new Error("Setiap baris barang harus valid dengan jumlah lebih dari 0.");
    }
    if (Number.isNaN(harga) || harga < 0) {
      throw new Error("Harga satuan tidak boleh bernilai negatif.");
    }
    return {
      id_barang: Number(item.id_barang),
      jumlah,
      harga_satuan: harga,
    };
  });

  const sql = getDb();
  await sql`
    SELECT public.create_pengadaan_transaksi(
      ${nomor},
      ${input.tanggal},
      ${Number(input.id_supplier)},
      ${input.catatan?.trim() ?? ""},
      ${JSON.stringify(normalizedItems)}::jsonb,
      ${actor.email},
      ${actor.nama_lengkap}
    )
  `;

  return loadNeonInventorySnapshot();
}

export async function createNeonBarangKeluar(
  input: BarangKeluarInput,
  actor: UserProfile
): Promise<InventorySnapshot> {
  const nomor = input.nomor_dokumen.trim();
  if (!nomor) throw new Error("Nomor bon barang keluar wajib diisi.");
  if (!input.unit_penerima.trim() || !input.nama_penerima.trim()) {
    throw new Error("Unit penerima dan nama penerima wajib diisi.");
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    throw new Error("Minimal 1 baris barang harus ditambahkan.");
  }

  const normalizedItems = input.items.map((item) => {
    const jumlah = Number(item.jumlah);
    if (!item.id_barang || !Number.isInteger(jumlah) || jumlah <= 0) {
      throw new Error("Setiap baris barang harus valid dengan jumlah lebih dari 0.");
    }
    return {
      id_barang: Number(item.id_barang),
      jumlah,
    };
  });

  const sql = getDb();
  await sql`
    SELECT public.create_barang_keluar_transaksi(
      ${nomor},
      ${input.tanggal},
      ${input.unit_penerima.trim()},
      ${input.nama_penerima.trim()},
      ${input.catatan?.trim() ?? ""},
      ${JSON.stringify(normalizedItems)}::jsonb,
      ${actor.email},
      ${actor.nama_lengkap}
    )
  `;

  return loadNeonInventorySnapshot();
}

export async function upsertNeonKategori(payload: {
  id?: number;
  nama_kategori: string;
}): Promise<InventorySnapshot> {
  const nama = payload.nama_kategori.trim();
  if (!nama) throw new Error("Nama kategori wajib diisi.");

  const sql = getDb();
  if (payload.id) {
    await sql`
      UPDATE public.kategori_barang
      SET nama_kategori = ${nama}
      WHERE id = ${Number(payload.id)}
    `;
  } else {
    await sql`
      INSERT INTO public.kategori_barang (nama_kategori)
      VALUES (${nama})
    `;
  }

  return loadNeonInventorySnapshot();
}

export async function deleteNeonKategori(id: number): Promise<InventorySnapshot> {
  const sql = getDb();
  await sql`DELETE FROM public.kategori_barang WHERE id = ${id}`;
  return loadNeonInventorySnapshot();
}

export async function upsertNeonSupplier(payload: {
  id?: number;
  nama_supplier: string;
  kontak: string;
  alamat: string;
}): Promise<InventorySnapshot> {
  const nama = payload.nama_supplier.trim();
  if (!nama) throw new Error("Nama supplier wajib diisi.");

  const sql = getDb();
  if (payload.id) {
    await sql`
      UPDATE public.supplier
      SET
        nama_supplier = ${nama},
        kontak = ${payload.kontak.trim()},
        alamat = ${payload.alamat.trim()}
      WHERE id = ${Number(payload.id)}
    `;
  } else {
    await sql`
      INSERT INTO public.supplier (nama_supplier, kontak, alamat)
      VALUES (${nama}, ${payload.kontak.trim()}, ${payload.alamat.trim()})
    `;
  }

  return loadNeonInventorySnapshot();
}

export async function deleteNeonSupplier(id: number): Promise<InventorySnapshot> {
  const sql = getDb();
  await sql`DELETE FROM public.supplier WHERE id = ${id}`;
  return loadNeonInventorySnapshot();
}

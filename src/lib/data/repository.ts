import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { createInitialDemoSnapshot } from "@/lib/data/seed-demo";
import { generateDocNumber } from "@/lib/utils/format";
import type {
  Barang,
  BarangInput,
  BarangKeluar,
  BarangKeluarInput,
  InventorySnapshot,
  KategoriBarang,
  LogMutasiStok,
  Pengadaan,
  PengadaanInput,
  StockOpnameInput,
  Supplier,
  UserProfile,
} from "@/types/inventory";

const STORAGE_KEY = "bps_klaten_inventory_demo_v1";

function readDemoStore(): InventorySnapshot {
  if (typeof window === "undefined") {
    return createInitialDemoSnapshot();
  }
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const seed = createInitialDemoSnapshot();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
      return seed;
    }
    const parsed = JSON.parse(raw) as InventorySnapshot;
    if (!Array.isArray(parsed.barang) || !Array.isArray(parsed.kategori)) {
      throw new Error("Struktur demo tidak valid");
    }
    return parsed;
  } catch {
    const seed = createInitialDemoSnapshot();
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(seed));
    return seed;
  }
}

function writeDemoStore(snapshot: InventorySnapshot): InventorySnapshot {
  if (typeof window !== "undefined") {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(snapshot));
  }
  return snapshot;
}

function nextId(items: Array<{ id: number }>): number {
  return items.reduce((max, item) => (item.id > max ? item.id : max), 0) + 1;
}

function assertAuthenticated(profile: UserProfile | null) {
  if (!profile) {
    throw new Error("Sesi login tidak aktif. Silakan masuk kembali.");
  }
}

function mapSupabaseError(error: { message?: string; code?: string } | null): Error {
  if (!error) return new Error("Terjadi kesalahan yang tidak diketahui.");
  if (error.code === "23505") {
    return new Error("Data duplikat terdeteksi (kode barang, nomor dokumen, atau kategori sudah digunakan).");
  }
  if (error.code === "23503") {
    return new Error("Data tidak dapat dihapus karena masih digunakan pada riwayat transaksi atau barang.");
  }
  return new Error(error.message || "Operasi database gagal dijalankan.");
}

// ============================================================================
// LOAD FULL SNAPSHOT (AUTO-DETECT DEMO VS SUPABASE)
// ============================================================================
export async function loadInventorySnapshot(isDemo: boolean): Promise<InventorySnapshot> {
  if (isDemo) {
    return readDemoStore();
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) {
    return readDemoStore();
  }

  const [
    katRes,
    supRes,
    brgRes,
    pgdRes,
    detPgdRes,
    bklRes,
    detBklRes,
    logRes,
    profRes,
  ] = await Promise.all([
    supabase.from("kategori_barang").select("*").order("nama_kategori", { ascending: true }),
    supabase.from("supplier").select("*").order("nama_supplier", { ascending: true }),
    supabase.from("barang").select("*").order("nama_barang", { ascending: true }),
    supabase.from("pengadaan").select("*").order("tanggal", { ascending: false }).order("id", { ascending: false }),
    supabase.from("detail_pengadaan").select("*").order("id", { ascending: true }),
    supabase.from("barang_keluar").select("*").order("tanggal", { ascending: false }).order("id", { ascending: false }),
    supabase.from("detail_barang_keluar").select("*").order("id", { ascending: true }),
    supabase.from("log_mutasi_stok").select("*").order("created_at", { ascending: false }).limit(500),
    supabase.from("profiles").select("id, nama_lengkap"),
  ]);

  if (katRes.error) throw mapSupabaseError(katRes.error);
  if (supRes.error) throw mapSupabaseError(supRes.error);
  if (brgRes.error) throw mapSupabaseError(brgRes.error);
  if (pgdRes.error) throw mapSupabaseError(pgdRes.error);
  if (detPgdRes.error) throw mapSupabaseError(detPgdRes.error);
  if (bklRes.error) throw mapSupabaseError(bklRes.error);
  if (detBklRes.error) throw mapSupabaseError(detBklRes.error);
  if (logRes.error) throw mapSupabaseError(logRes.error);

  const kategori: KategoriBarang[] = katRes.data ?? [];
  const supplier: Supplier[] = supRes.data ?? [];
  const katMap = new Map(kategori.map((k) => [k.id, k.nama_kategori]));
  const supMap = new Map(supplier.map((s) => [s.id, s.nama_supplier]));
  const profMap = new Map(
    (profRes.data ?? []).map((p: { id: string; nama_lengkap: string }) => [
      p.id,
      p.nama_lengkap,
    ])
  );

  const barang: Barang[] = (brgRes.data ?? []).map((b) => ({
    ...b,
    stok_sekarang: Number(b.stok_sekarang),
    stok_minimum: Number(b.stok_minimum),
    kategori_nama: katMap.get(b.id_kategori) ?? "Lainnya",
  }));
  const brgMap = new Map(barang.map((b) => [b.id, b]));

  const pgdDetailsByHeader = new Map<number, Pengadaan["items"]>();
  for (const d of detPgdRes.data ?? []) {
    const item = brgMap.get(d.id_barang);
    const list = pgdDetailsByHeader.get(d.id_pengadaan) ?? [];
    list.push({
      ...d,
      jumlah: Number(d.jumlah),
      harga_satuan: Number(d.harga_satuan ?? 0),
      kode_barang: item?.kode_barang ?? "-",
      nama_barang: item?.nama_barang ?? `Barang #${d.id_barang}`,
      satuan: item?.satuan ?? "Unit",
    });
    pgdDetailsByHeader.set(d.id_pengadaan, list);
  }

  const pengadaan: Pengadaan[] = (pgdRes.data ?? []).map((p) => ({
    ...p,
    supplier_nama: supMap.get(p.id_supplier) ?? "-",
    items: pgdDetailsByHeader.get(p.id) ?? [],
  }));

  const bklDetailsByHeader = new Map<number, BarangKeluar["items"]>();
  for (const d of detBklRes.data ?? []) {
    const item = brgMap.get(d.id_barang);
    const list = bklDetailsByHeader.get(d.id_barang_keluar) ?? [];
    list.push({
      ...d,
      jumlah: Number(d.jumlah),
      kode_barang: item?.kode_barang ?? "-",
      nama_barang: item?.nama_barang ?? `Barang #${d.id_barang}`,
      satuan: item?.satuan ?? "Unit",
    });
    bklDetailsByHeader.set(d.id_barang_keluar, list);
  }

  const barangKeluar: BarangKeluar[] = (bklRes.data ?? []).map((b) => ({
    ...b,
    items: bklDetailsByHeader.get(b.id) ?? [],
  }));

  const logMutasi: LogMutasiStok[] = (logRes.data ?? []).map((l) => {
    const item = brgMap.get(l.id_barang);
    return {
      ...l,
      jumlah_perubahan: Number(l.jumlah_perubahan),
      stok_sebelum: Number(l.stok_sebelum),
      stok_sesudah: Number(l.stok_sesudah),
      kode_barang: item?.kode_barang ?? "-",
      nama_barang: item?.nama_barang ?? `Barang #${l.id_barang}`,
      satuan: item?.satuan ?? "Unit",
      id_kategori: item?.id_kategori,
      kategori_nama: item?.kategori_nama ?? "-",
      created_by_nama: l.created_by ? profMap.get(l.created_by) ?? "Admin" : "Sistem",
    };
  });

  return { kategori, supplier, barang, pengadaan, barangKeluar, logMutasi };
}

export function resetDemoInventory(): InventorySnapshot {
  const seed = createInitialDemoSnapshot();
  return writeDemoStore(seed);
}

// ============================================================================
// CRUD BARANG
// ============================================================================
export async function createBarang(
  input: BarangInput,
  profile: UserProfile | null
): Promise<InventorySnapshot> {
  assertAuthenticated(profile);

  const kode = input.kode_barang.trim().toUpperCase();
  const nama = input.nama_barang.trim();
  if (!kode || !nama || !input.satuan.trim()) {
    throw new Error("Kode barang, nama barang, dan satuan wajib diisi.");
  }
  if (input.stok_sekarang < 0 || input.stok_minimum < 0) {
    throw new Error("Stok awal dan stok minimum tidak boleh negatif.");
  }

  if (profile!.isDemo) {
    const db = readDemoStore();
    if (db.barang.some((b) => b.kode_barang.toUpperCase() === kode)) {
      throw new Error(`Kode barang "${kode}" sudah digunakan.`);
    }
    const kat = db.kategori.find((k) => k.id === input.id_kategori);
    if (!kat) throw new Error("Kategori barang tidak ditemukan.");

    const now = new Date().toISOString();
    const newId = nextId(db.barang);
    const created: Barang = {
      id: newId,
      kode_barang: kode,
      nama_barang: nama,
      id_kategori: input.id_kategori,
      kategori_nama: kat.nama_kategori,
      satuan: input.satuan.trim(),
      stok_sekarang: input.stok_sekarang,
      stok_minimum: input.stok_minimum,
      lokasi_simpan: input.lokasi_simpan.trim(),
      keterangan: input.keterangan.trim(),
      updated_at: now,
    };

    const nextLogs = [...db.logMutasi];
    if (input.stok_sekarang > 0) {
      nextLogs.unshift({
        id: nextId(db.logMutasi),
        id_barang: newId,
        kode_barang: kode,
        nama_barang: nama,
        satuan: created.satuan,
        id_kategori: kat.id,
        kategori_nama: kat.nama_kategori,
        jenis_mutasi: "penyesuaian_manual",
        jumlah_perubahan: input.stok_sekarang,
        stok_sebelum: 0,
        stok_sesudah: input.stok_sekarang,
        referensi_dokumen: `INIT/${kode}`,
        alasan: "Saldo Awal — Pencatatan barang baru di master inventaris",
        created_by: profile!.id,
        created_by_nama: profile!.nama_lengkap,
        created_at: now,
      });
    }

    return writeDemoStore({
      ...db,
      barang: [...db.barang, created].sort((a, b) =>
        a.nama_barang.localeCompare(b.nama_barang, "id")
      ),
      logMutasi: nextLogs,
    });
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Koneksi Supabase tidak tersedia.");

  const { data, error } = await supabase
    .from("barang")
    .insert({
      kode_barang: kode,
      nama_barang: nama,
      id_kategori: input.id_kategori,
      satuan: input.satuan.trim(),
      stok_sekarang: input.stok_sekarang,
      stok_minimum: input.stok_minimum,
      lokasi_simpan: input.lokasi_simpan.trim(),
      keterangan: input.keterangan.trim(),
    })
    .select("id")
    .single();

  if (error) throw mapSupabaseError(error);

  if (data && input.stok_sekarang > 0) {
    await supabase.from("log_mutasi_stok").insert({
      id_barang: data.id,
      jenis_mutasi: "penyesuaian_manual",
      jumlah_perubahan: input.stok_sekarang,
      stok_sebelum: 0,
      stok_sesudah: input.stok_sekarang,
      referensi_dokumen: `INIT/${kode}`,
      alasan: "Saldo Awal — Pencatatan barang baru di master inventaris",
      created_by: profile!.id,
    });
  }

  return loadInventorySnapshot(false);
}

export async function updateBarang(
  id: number,
  input: Omit<BarangInput, "stok_sekarang">,
  profile: UserProfile | null
): Promise<InventorySnapshot> {
  assertAuthenticated(profile);

  const kode = input.kode_barang.trim().toUpperCase();
  const nama = input.nama_barang.trim();
  if (!kode || !nama || !input.satuan.trim()) {
    throw new Error("Kode barang, nama barang, dan satuan wajib diisi.");
  }
  if (input.stok_minimum < 0) {
    throw new Error("Stok minimum tidak boleh negatif.");
  }

  if (profile!.isDemo) {
    const db = readDemoStore();
    if (db.barang.some((b) => b.id !== id && b.kode_barang.toUpperCase() === kode)) {
      throw new Error(`Kode barang "${kode}" sudah dipakai barang lain.`);
    }
    const kat = db.kategori.find((k) => k.id === input.id_kategori);
    if (!kat) throw new Error("Kategori barang tidak ditemukan.");

    const updatedBarang = db.barang.map((b) =>
      b.id === id
        ? {
            ...b,
            kode_barang: kode,
            nama_barang: nama,
            id_kategori: input.id_kategori,
            kategori_nama: kat.nama_kategori,
            satuan: input.satuan.trim(),
            stok_minimum: input.stok_minimum,
            lokasi_simpan: input.lokasi_simpan.trim(),
            keterangan: input.keterangan.trim(),
            updated_at: new Date().toISOString(),
          }
        : b
    );

    const updatedLogs = db.logMutasi.map((l) =>
      l.id_barang === id
        ? {
            ...l,
            kode_barang: kode,
            nama_barang: nama,
            satuan: input.satuan.trim(),
            id_kategori: kat.id,
            kategori_nama: kat.nama_kategori,
          }
        : l
    );

    return writeDemoStore({
      ...db,
      barang: updatedBarang,
      logMutasi: updatedLogs,
    });
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Koneksi Supabase tidak tersedia.");

  const { error } = await supabase
    .from("barang")
    .update({
      kode_barang: kode,
      nama_barang: nama,
      id_kategori: input.id_kategori,
      satuan: input.satuan.trim(),
      stok_minimum: input.stok_minimum,
      lokasi_simpan: input.lokasi_simpan.trim(),
      keterangan: input.keterangan.trim(),
    })
    .eq("id", id);

  if (error) throw mapSupabaseError(error);
  return loadInventorySnapshot(false);
}

export async function deleteBarang(
  id: number,
  profile: UserProfile | null
): Promise<InventorySnapshot> {
  assertAuthenticated(profile);

  if (profile!.isDemo) {
    const db = readDemoStore();
    const hasTx =
      db.pengadaan.some((p) => p.items.some((i) => i.id_barang === id)) ||
      db.barangKeluar.some((k) => k.items.some((i) => i.id_barang === id)) ||
      db.logMutasi.some((l) => l.id_barang === id);

    if (hasTx) {
      throw new Error(
        "Barang tidak dapat dihapus karena sudah memiliki riwayat transaksi atau mutasi stok (audit trail)."
      );
    }

    return writeDemoStore({
      ...db,
      barang: db.barang.filter((b) => b.id !== id),
    });
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Koneksi Supabase tidak tersedia.");

  const { error } = await supabase.from("barang").delete().eq("id", id);
  if (error) throw mapSupabaseError(error);
  return loadInventorySnapshot(false);
}

// ============================================================================
// STOCK OPNAME (PENYESUAIAN STOK MANUAL + AUDIT TRAIL WAJIB ALASAN)
// ============================================================================
export async function createStockOpname(
  input: StockOpnameInput,
  profile: UserProfile | null
): Promise<InventorySnapshot> {
  assertAuthenticated(profile);

  if (input.stok_baru < 0 || !Number.isInteger(input.stok_baru)) {
    throw new Error("Stok fisik baru harus berupa bilangan bulat 0 atau lebih.");
  }
  if (!input.alasan.trim()) {
    throw new Error("Alasan penyesuaian stok manual wajib dipilih.");
  }

  if (profile!.isDemo) {
    const db = readDemoStore();
    const target = db.barang.find((b) => b.id === input.id_barang);
    if (!target) throw new Error("Barang tidak ditemukan.");

    const selisih = input.stok_baru - target.stok_sekarang;
    if (selisih === 0) {
      throw new Error(
        `Stok fisik baru sama dengan stok sistem saat ini (${target.stok_sekarang} ${target.satuan}).`
      );
    }

    const now = new Date().toISOString();
    const existingOpn = db.logMutasi
      .filter((l) => l.jenis_mutasi === "penyesuaian_manual")
      .map((l) => l.referensi_dokumen);
    const ref =
      input.referensi?.trim() || generateDocNumber("OPN", existingOpn);
    const alasanLengkap = input.catatan?.trim()
      ? `${input.alasan.trim()} — ${input.catatan.trim()}`
      : input.alasan.trim();

    const updatedBarang = db.barang.map((b) =>
      b.id === input.id_barang
        ? { ...b, stok_sekarang: input.stok_baru, updated_at: now }
        : b
    );

    const newLog: LogMutasiStok = {
      id: nextId(db.logMutasi),
      id_barang: target.id,
      kode_barang: target.kode_barang,
      nama_barang: target.nama_barang,
      satuan: target.satuan,
      id_kategori: target.id_kategori,
      kategori_nama: target.kategori_nama,
      jenis_mutasi: "penyesuaian_manual",
      jumlah_perubahan: selisih,
      stok_sebelum: target.stok_sekarang,
      stok_sesudah: input.stok_baru,
      referensi_dokumen: ref,
      alasan: alasanLengkap,
      created_by: profile!.id,
      created_by_nama: profile!.nama_lengkap,
      created_at: now,
    };

    return writeDemoStore({
      ...db,
      barang: updatedBarang,
      logMutasi: [newLog, ...db.logMutasi],
    });
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Koneksi Supabase tidak tersedia.");

  const { error } = await supabase.rpc("create_stock_opname", {
    p_id_barang: input.id_barang,
    p_stok_baru: input.stok_baru,
    p_alasan: input.alasan.trim(),
    p_catatan: input.catatan?.trim() ?? "",
    p_referensi: input.referensi?.trim() || null,
  });

  if (error) throw mapSupabaseError(error);
  return loadInventorySnapshot(false);
}

// ============================================================================
// TRANSAKSI PENGADAAN (BARANG MASUK MULTI-ITEM)
// ============================================================================
export async function createPengadaan(
  input: PengadaanInput,
  profile: UserProfile | null
): Promise<InventorySnapshot> {
  assertAuthenticated(profile);

  const nomor = input.nomor_dokumen.trim();
  if (!nomor) throw new Error("Nomor dokumen pengadaan wajib diisi.");
  if (!input.id_supplier) throw new Error("Supplier wajib dipilih.");
  if (!input.items.length) throw new Error("Minimal 1 baris barang harus ditambahkan.");

  for (const item of input.items) {
    if (!item.id_barang || item.jumlah <= 0 || !Number.isInteger(item.jumlah)) {
      throw new Error("Setiap baris barang harus memiliki barang valid dan jumlah lebih dari 0.");
    }
    if (item.harga_satuan < 0) {
      throw new Error("Harga satuan tidak boleh bernilai negatif.");
    }
  }

  if (profile!.isDemo) {
    const db = readDemoStore();
    if (db.pengadaan.some((p) => p.nomor_dokumen.toLowerCase() === nomor.toLowerCase())) {
      throw new Error(`Nomor dokumen pengadaan "${nomor}" sudah pernah dicatat.`);
    }
    const sup = db.supplier.find((s) => s.id === input.id_supplier);
    if (!sup) throw new Error("Supplier tidak ditemukan.");

    const now = new Date().toISOString();
    const pgdId = nextId(db.pengadaan);
    let detailSeq =
      db.pengadaan.flatMap((p) => p.items).reduce((m, i) => Math.max(m, i.id), 0) + 1;
    let logSeq = nextId(db.logMutasi);

    const barangMap = new Map(db.barang.map((b) => [b.id, { ...b }]));
    const newDetails: Pengadaan["items"] = [];
    const newLogs: LogMutasiStok[] = [];

    for (const row of input.items) {
      const target = barangMap.get(row.id_barang);
      if (!target) throw new Error(`Barang ID ${row.id_barang} tidak ditemukan.`);

      const stokSebelum = target.stok_sekarang;
      const stokSesudah = stokSebelum + row.jumlah;
      target.stok_sekarang = stokSesudah;
      target.updated_at = now;

      newDetails.push({
        id: detailSeq++,
        id_pengadaan: pgdId,
        id_barang: target.id,
        kode_barang: target.kode_barang,
        nama_barang: target.nama_barang,
        satuan: target.satuan,
        jumlah: row.jumlah,
        harga_satuan: row.harga_satuan,
      });

      newLogs.push({
        id: logSeq++,
        id_barang: target.id,
        kode_barang: target.kode_barang,
        nama_barang: target.nama_barang,
        satuan: target.satuan,
        id_kategori: target.id_kategori,
        kategori_nama: target.kategori_nama,
        jenis_mutasi: "masuk",
        jumlah_perubahan: row.jumlah,
        stok_sebelum: stokSebelum,
        stok_sesudah: stokSesudah,
        referensi_dokumen: nomor,
        alasan: input.catatan.trim()
          ? `Pengadaan dari ${sup.nama_supplier} — ${input.catatan.trim()}`
          : `Pengadaan dari ${sup.nama_supplier}`,
        created_by: profile!.id,
        created_by_nama: profile!.nama_lengkap,
        created_at: now,
      });
    }

    const newPgd: Pengadaan = {
      id: pgdId,
      nomor_dokumen: nomor,
      tanggal: input.tanggal,
      id_supplier: sup.id,
      supplier_nama: sup.nama_supplier,
      catatan: input.catatan.trim(),
      created_by: profile!.id,
      created_at: now,
      items: newDetails,
    };

    return writeDemoStore({
      ...db,
      barang: Array.from(barangMap.values()).sort((a, b) =>
        a.nama_barang.localeCompare(b.nama_barang, "id")
      ),
      pengadaan: [newPgd, ...db.pengadaan],
      logMutasi: [...newLogs.reverse(), ...db.logMutasi],
    });
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Koneksi Supabase tidak tersedia.");

  const { error } = await supabase.rpc("create_pengadaan_transaksi", {
    p_nomor_dokumen: nomor,
    p_tanggal: input.tanggal,
    p_id_supplier: input.id_supplier,
    p_catatan: input.catatan.trim(),
    p_items: input.items,
  });

  if (error) throw mapSupabaseError(error);
  return loadInventorySnapshot(false);
}

// ============================================================================
// TRANSAKSI BARANG KELUAR (PEMAKAIAN UNIT + VALIDASI STOK KETAT)
// ============================================================================
export async function createBarangKeluar(
  input: BarangKeluarInput,
  profile: UserProfile | null
): Promise<InventorySnapshot> {
  assertAuthenticated(profile);

  const nomor = input.nomor_dokumen.trim();
  if (!nomor) throw new Error("Nomor bon/permintaan barang keluar wajib diisi.");
  if (!input.unit_penerima.trim() || !input.nama_penerima.trim()) {
    throw new Error("Unit penerima dan nama penerima wajib diisi.");
  }
  if (!input.items.length) throw new Error("Minimal 1 baris barang harus ditambahkan.");

  for (const item of input.items) {
    if (!item.id_barang || item.jumlah <= 0 || !Number.isInteger(item.jumlah)) {
      throw new Error("Setiap baris barang harus valid dengan jumlah lebih dari 0.");
    }
  }

  if (profile!.isDemo) {
    const db = readDemoStore();
    if (
      db.barangKeluar.some((k) => k.nomor_dokumen.toLowerCase() === nomor.toLowerCase())
    ) {
      throw new Error(`Nomor bon barang keluar "${nomor}" sudah pernah dicatat.`);
    }

    // Validasi gabungan jika barang yang sama dipilih lebih dari 1 baris
    const requestedTotals = new Map<number, number>();
    for (const row of input.items) {
      requestedTotals.set(
        row.id_barang,
        (requestedTotals.get(row.id_barang) ?? 0) + row.jumlah
      );
    }

    const barangMap = new Map(db.barang.map((b) => [b.id, { ...b }]));
    for (const [idBarang, totalQty] of requestedTotals.entries()) {
      const target = barangMap.get(idBarang);
      if (!target) throw new Error(`Barang ID ${idBarang} tidak ditemukan.`);
      if (totalQty > target.stok_sekarang) {
        throw new Error(
          `Stok tidak mencukupi untuk "${target.nama_barang}": diminta ${totalQty} ${target.satuan}, tersedia ${target.stok_sekarang} ${target.satuan}.`
        );
      }
    }

    const now = new Date().toISOString();
    const bklId = nextId(db.barangKeluar);
    let detailSeq =
      db.barangKeluar.flatMap((k) => k.items).reduce((m, i) => Math.max(m, i.id), 0) + 1;
    let logSeq = nextId(db.logMutasi);

    const newDetails: BarangKeluar["items"] = [];
    const newLogs: LogMutasiStok[] = [];

    for (const row of input.items) {
      const target = barangMap.get(row.id_barang)!;
      const stokSebelum = target.stok_sekarang;
      const stokSesudah = stokSebelum - row.jumlah;
      target.stok_sekarang = stokSesudah;
      target.updated_at = now;

      newDetails.push({
        id: detailSeq++,
        id_barang_keluar: bklId,
        id_barang: target.id,
        kode_barang: target.kode_barang,
        nama_barang: target.nama_barang,
        satuan: target.satuan,
        jumlah: row.jumlah,
      });

      newLogs.push({
        id: logSeq++,
        id_barang: target.id,
        kode_barang: target.kode_barang,
        nama_barang: target.nama_barang,
        satuan: target.satuan,
        id_kategori: target.id_kategori,
        kategori_nama: target.kategori_nama,
        jenis_mutasi: "keluar",
        jumlah_perubahan: -row.jumlah,
        stok_sebelum: stokSebelum,
        stok_sesudah: stokSesudah,
        referensi_dokumen: nomor,
        alasan: input.catatan.trim()
          ? `Pemakaian ${input.unit_penerima.trim()} — ${input.nama_penerima.trim()} (${input.catatan.trim()})`
          : `Pemakaian ${input.unit_penerima.trim()} — ${input.nama_penerima.trim()}`,
        created_by: profile!.id,
        created_by_nama: profile!.nama_lengkap,
        created_at: now,
      });
    }

    const newBkl: BarangKeluar = {
      id: bklId,
      nomor_dokumen: nomor,
      tanggal: input.tanggal,
      unit_penerima: input.unit_penerima.trim(),
      nama_penerima: input.nama_penerima.trim(),
      catatan: input.catatan.trim(),
      created_by: profile!.id,
      created_at: now,
      items: newDetails,
    };

    return writeDemoStore({
      ...db,
      barang: Array.from(barangMap.values()).sort((a, b) =>
        a.nama_barang.localeCompare(b.nama_barang, "id")
      ),
      barangKeluar: [newBkl, ...db.barangKeluar],
      logMutasi: [...newLogs.reverse(), ...db.logMutasi],
    });
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Koneksi Supabase tidak tersedia.");

  const { error } = await supabase.rpc("create_barang_keluar_transaksi", {
    p_nomor_dokumen: nomor,
    p_tanggal: input.tanggal,
    p_unit_penerima: input.unit_penerima.trim(),
    p_nama_penerima: input.nama_penerima.trim(),
    p_catatan: input.catatan.trim(),
    p_items: input.items,
  });

  if (error) throw mapSupabaseError(error);
  return loadInventorySnapshot(false);
}

// ============================================================================
// CRUD KATEGORI BARANG
// ============================================================================
export async function saveKategori(
  payload: { id?: number; nama_kategori: string },
  profile: UserProfile | null
): Promise<InventorySnapshot> {
  assertAuthenticated(profile);
  const nama = payload.nama_kategori.trim();
  if (!nama) throw new Error("Nama kategori wajib diisi.");

  if (profile!.isDemo) {
    const db = readDemoStore();
    if (
      db.kategori.some(
        (k) => k.id !== payload.id && k.nama_kategori.toLowerCase() === nama.toLowerCase()
      )
    ) {
      throw new Error(`Kategori "${nama}" sudah ada.`);
    }

    if (payload.id) {
      return writeDemoStore({
        ...db,
        kategori: db.kategori.map((k) =>
          k.id === payload.id ? { ...k, nama_kategori: nama } : k
        ),
        barang: db.barang.map((b) =>
          b.id_kategori === payload.id ? { ...b, kategori_nama: nama } : b
        ),
      });
    }

    return writeDemoStore({
      ...db,
      kategori: [
        ...db.kategori,
        { id: nextId(db.kategori), nama_kategori: nama, created_at: new Date().toISOString() },
      ],
    });
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Koneksi Supabase tidak tersedia.");

  const res = payload.id
    ? await supabase
        .from("kategori_barang")
        .update({ nama_kategori: nama })
        .eq("id", payload.id)
    : await supabase.from("kategori_barang").insert({ nama_kategori: nama });

  if (res.error) throw mapSupabaseError(res.error);
  return loadInventorySnapshot(false);
}

export async function deleteKategori(
  id: number,
  profile: UserProfile | null
): Promise<InventorySnapshot> {
  assertAuthenticated(profile);

  if (profile!.isDemo) {
    const db = readDemoStore();
    if (db.barang.some((b) => b.id_kategori === id)) {
      throw new Error("Kategori tidak dapat dihapus karena masih dipakai pada data barang.");
    }
    return writeDemoStore({
      ...db,
      kategori: db.kategori.filter((k) => k.id !== id),
    });
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Koneksi Supabase tidak tersedia.");

  const { error } = await supabase.from("kategori_barang").delete().eq("id", id);
  if (error) throw mapSupabaseError(error);
  return loadInventorySnapshot(false);
}

// ============================================================================
// CRUD SUPPLIER
// ============================================================================
export async function saveSupplier(
  payload: { id?: number; nama_supplier: string; kontak: string; alamat: string },
  profile: UserProfile | null
): Promise<InventorySnapshot> {
  assertAuthenticated(profile);
  const nama = payload.nama_supplier.trim();
  if (!nama) throw new Error("Nama supplier wajib diisi.");

  if (profile!.isDemo) {
    const db = readDemoStore();
    if (payload.id) {
      return writeDemoStore({
        ...db,
        supplier: db.supplier.map((s) =>
          s.id === payload.id
            ? {
                ...s,
                nama_supplier: nama,
                kontak: payload.kontak.trim(),
                alamat: payload.alamat.trim(),
              }
            : s
        ),
        pengadaan: db.pengadaan.map((p) =>
          p.id_supplier === payload.id ? { ...p, supplier_nama: nama } : p
        ),
      });
    }

    return writeDemoStore({
      ...db,
      supplier: [
        ...db.supplier,
        {
          id: nextId(db.supplier),
          nama_supplier: nama,
          kontak: payload.kontak.trim(),
          alamat: payload.alamat.trim(),
          created_at: new Date().toISOString(),
        },
      ],
    });
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Koneksi Supabase tidak tersedia.");

  const res = payload.id
    ? await supabase
        .from("supplier")
        .update({
          nama_supplier: nama,
          kontak: payload.kontak.trim(),
          alamat: payload.alamat.trim(),
        })
        .eq("id", payload.id)
    : await supabase.from("supplier").insert({
        nama_supplier: nama,
        kontak: payload.kontak.trim(),
        alamat: payload.alamat.trim(),
      });

  if (res.error) throw mapSupabaseError(res.error);
  return loadInventorySnapshot(false);
}

export async function deleteSupplier(
  id: number,
  profile: UserProfile | null
): Promise<InventorySnapshot> {
  assertAuthenticated(profile);

  if (profile!.isDemo) {
    const db = readDemoStore();
    if (db.pengadaan.some((p) => p.id_supplier === id)) {
      throw new Error("Supplier tidak dapat dihapus karena sudah tercatat di riwayat pengadaan.");
    }
    return writeDemoStore({
      ...db,
      supplier: db.supplier.filter((s) => s.id !== id),
    });
  }

  const supabase = createSupabaseBrowserClient();
  if (!supabase) throw new Error("Koneksi Supabase tidak tersedia.");

  const { error } = await supabase.from("supplier").delete().eq("id", id);
  if (error) throw mapSupabaseError(error);
  return loadInventorySnapshot(false);
}

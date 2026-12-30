import { createInitialDemoSnapshot } from "@/lib/data/seed-demo";
import { generateDocNumber } from "@/lib/utils/format";
import type {
  Barang,
  BarangInput,
  BarangKeluar,
  BarangKeluarInput,
  InventorySnapshot,
  LogMutasiStok,
  Pengadaan,
  PengadaanInput,
  StockOpnameInput,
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

async function requestInventoryApi(
  url: string,
  options: RequestInit = {}
): Promise<InventorySnapshot> {
  const res = await fetch(url, {
    ...options,
    cache: "no-store",
    headers: {
      "Content-Type": "application/json",
      ...(options.headers ?? {}),
    },
  });

  const data = (await res.json().catch(() => ({}))) as {
    snapshot?: InventorySnapshot;
    error?: string;
  };

  if (!res.ok) {
    throw new Error(data.error || `Permintaan gagal (HTTP ${res.status}).`);
  }

  if (!data.snapshot) {
    throw new Error("Respons server tidak menyertakan data persediaan.");
  }

  return data.snapshot;
}

// ============================================================================
// LOAD FULL SNAPSHOT (AUTO-DETECT DEMO VS NEON SERVER API)
// ============================================================================
export async function loadInventorySnapshot(
  isDemo: boolean
): Promise<InventorySnapshot> {
  if (isDemo) {
    return readDemoStore();
  }
  return requestInventoryApi("/api/inventory/snapshot", { method: "GET" });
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
        alasan: "Saldo Awal — Pencatatan jenis barang baru di katalog kantor",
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

  return requestInventoryApi("/api/inventory/barang", {
    method: "POST",
    body: JSON.stringify(input),
  });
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

  return requestInventoryApi(`/api/inventory/barang/${id}`, {
    method: "PATCH",
    body: JSON.stringify(input),
  });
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

  return requestInventoryApi(`/api/inventory/barang/${id}`, {
    method: "DELETE",
  });
}

// ============================================================================
// KOREKSI STOK FISIK (STOCK OPNAME MANUAL + AUDIT TRAIL WAJIB ALASAN)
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
    throw new Error("Alasan koreksi stok wajib dipilih.");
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

  return requestInventoryApi("/api/inventory/opname", {
    method: "POST",
    body: JSON.stringify(input),
  });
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
          ? `Barang masuk dari ${sup.nama_supplier} — ${input.catatan.trim()}`
          : `Barang masuk dari ${sup.nama_supplier}`,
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

  return requestInventoryApi("/api/inventory/pengadaan", {
    method: "POST",
    body: JSON.stringify(input),
  });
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
          ? `Diambil oleh ${input.unit_penerima.trim()} — ${input.nama_penerima.trim()} (${input.catatan.trim()})`
          : `Diambil oleh ${input.unit_penerima.trim()} — ${input.nama_penerima.trim()}`,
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

  return requestInventoryApi("/api/inventory/pengeluaran", {
    method: "POST",
    body: JSON.stringify(input),
  });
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

  if (payload.id) {
    return requestInventoryApi(`/api/inventory/kategori/${payload.id}`, {
      method: "PATCH",
      body: JSON.stringify({ nama_kategori: nama }),
    });
  }

  return requestInventoryApi("/api/inventory/kategori", {
    method: "POST",
    body: JSON.stringify({ nama_kategori: nama }),
  });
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

  return requestInventoryApi(`/api/inventory/kategori/${id}`, {
    method: "DELETE",
  });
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

  if (payload.id) {
    return requestInventoryApi(`/api/inventory/supplier/${payload.id}`, {
      method: "PATCH",
      body: JSON.stringify({
        nama_supplier: nama,
        kontak: payload.kontak.trim(),
        alamat: payload.alamat.trim(),
      }),
    });
  }

  return requestInventoryApi("/api/inventory/supplier", {
    method: "POST",
    body: JSON.stringify({
      nama_supplier: nama,
      kontak: payload.kontak.trim(),
      alamat: payload.alamat.trim(),
    }),
  });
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

  return requestInventoryApi(`/api/inventory/supplier/${id}`, {
    method: "DELETE",
  });
}

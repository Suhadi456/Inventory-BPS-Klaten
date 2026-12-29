export interface UserProfile {
  id: string;
  email: string;
  nama_lengkap: string;
  jabatan: string;
  isDemo: boolean;
}

export interface KategoriBarang {
  id: number;
  nama_kategori: string;
  created_at?: string;
}

export interface Supplier {
  id: number;
  nama_supplier: string;
  kontak: string;
  alamat: string;
  created_at?: string;
}

export type StockStatus = "aman" | "menipis" | "habis";

export interface Barang {
  id: number;
  kode_barang: string;
  nama_barang: string;
  id_kategori: number;
  kategori_nama?: string;
  satuan: string;
  stok_sekarang: number;
  stok_minimum: number;
  lokasi_simpan: string;
  keterangan: string;
  updated_at: string;
}

export interface DetailPengadaan {
  id: number;
  id_pengadaan: number;
  id_barang: number;
  kode_barang?: string;
  nama_barang?: string;
  satuan?: string;
  jumlah: number;
  harga_satuan: number;
}

export interface Pengadaan {
  id: number;
  nomor_dokumen: string;
  tanggal: string; // YYYY-MM-DD
  id_supplier: number;
  supplier_nama?: string;
  catatan: string;
  created_by: string | null;
  created_at: string;
  items: DetailPengadaan[];
}

export interface DetailBarangKeluar {
  id: number;
  id_barang_keluar: number;
  id_barang: number;
  kode_barang?: string;
  nama_barang?: string;
  satuan?: string;
  jumlah: number;
}

export interface BarangKeluar {
  id: number;
  nomor_dokumen: string;
  tanggal: string; // YYYY-MM-DD
  unit_penerima: string;
  nama_penerima: string;
  catatan: string;
  created_by: string | null;
  created_at: string;
  items: DetailBarangKeluar[];
}

export type JenisMutasi = "masuk" | "keluar" | "penyesuaian_manual";

export interface LogMutasiStok {
  id: number;
  id_barang: number;
  kode_barang?: string;
  nama_barang?: string;
  satuan?: string;
  id_kategori?: number;
  kategori_nama?: string;
  jenis_mutasi: JenisMutasi;
  jumlah_perubahan: number;
  stok_sebelum: number;
  stok_sesudah: number;
  referensi_dokumen: string;
  alasan: string;
  created_by: string | null;
  created_by_nama?: string;
  created_at: string;
}

export interface InventorySnapshot {
  kategori: KategoriBarang[];
  supplier: Supplier[];
  barang: Barang[];
  pengadaan: Pengadaan[];
  barangKeluar: BarangKeluar[];
  logMutasi: LogMutasiStok[];
}

export interface BarangInput {
  kode_barang: string;
  nama_barang: string;
  id_kategori: number;
  satuan: string;
  stok_sekarang: number;
  stok_minimum: number;
  lokasi_simpan: string;
  keterangan: string;
}

export interface PengadaanInput {
  nomor_dokumen: string;
  tanggal: string;
  id_supplier: number;
  catatan: string;
  items: Array<{
    id_barang: number;
    jumlah: number;
    harga_satuan: number;
  }>;
}

export interface BarangKeluarInput {
  nomor_dokumen: string;
  tanggal: string;
  unit_penerima: string;
  nama_penerima: string;
  catatan: string;
  items: Array<{
    id_barang: number;
    jumlah: number;
  }>;
}

export interface StockOpnameInput {
  id_barang: number;
  stok_baru: number;
  alasan: string;
  catatan?: string;
  referensi?: string;
}

export const ALASAN_OPNAME_LIST = [
  "Saldo Awal",
  "Koreksi Kesalahan Input",
  "Barang Rusak",
  "Barang Hilang",
  "Penyesuaian Lainnya",
] as const;

export const UNIT_PENERIMA_BPS = [
  "Umum",
  "IPDS",
  "Statistik Sosial",
  "Statistik Produksi",
  "Statistik Distribusi",
  "Nerwilis",
] as const;

export const SATUAN_UMUM = [
  "Rim",
  "Pcs",
  "Unit",
  "Botol",
  "Pack",
  "Lusin",
  "Kotak",
  "Dus",
  "Roll",
  "Set",
] as const;

export function getStockStatus(stokSekarang: number, stokMinimum: number): StockStatus {
  if (stokSekarang <= 0) return "habis";
  if (stokSekarang <= stokMinimum) return "menipis";
  return "aman";
}

# Sistem Pencatatan Persediaan Barang — BPS Kabupaten Klaten

Aplikasi web internal yang praktis dan siap pakai untuk mencatat persediaan barang kantor (ATK, kertas/cetak, perangkat IT, dan perlengkapan kantor) di **Badan Pusat Statistik (BPS) Kabupaten Klaten**.

Dibangun menggunakan **Next.js 15 (App Router, TypeScript)**, **Tailwind CSS v4**, **Supabase (PostgreSQL + Auth)**, **Recharts**, **SheetJS (`xlsx`)**, dan **jsPDF (`jspdf-autotable`)** — siap deploy gratis ke **Vercel**.

---

## Ringkasan Menu & Fitur

1. **Beranda (`/`)**: 4 kartu ringkasan stok, panel **Peringatan Stok Menipis** dengan tombol cepat `+ Tambah Stok`, grafik batang perbandingan Barang Masuk vs Barang Keluar, dan 5 catatan mutasi terakhir.
2. **Daftar Barang (`/barang`)**: Cari & filter barang (`Semua`, `Aman`, `Menipis`, `Habis`), tambah/edit/hapus barang, serta tombol **aksi cepat langsung di setiap baris**: **`+ Masuk`**, **`- Keluar`**, dan **`Opname`** (penyesuaian stok fisik dengan alasan wajib).
3. **Barang Masuk (`/pengadaan`)**: Form pencatatan pembelian/penerimaan banyak barang sekaligus dari supplier + tabel riwayat dan detail nota.
4. **Barang Keluar (`/pengeluaran`)**: Form pengambilan barang banyak item untuk tim kerja BPS (`Umum`, `IPDS`, `Statistik Sosial`, `Statistik Produksi`, `Statistik Distribusi`, `Nerwilis`) dengan pengecekan stok otomatis agar tidak bisa melebihi sisa stok.
5. **Riwayat Stok (`/mutasi`)**: Catatan otomatis seluruh barang masuk, keluar, dan penyesuaian fisik (`Stok Sebelum → Perubahan → Stok Sesudah`) lengkap dengan filter tanggal, jenis, dan pencarian.
6. **Laporan (`/laporan`)**: 3 tab laporan (*Stok Akhir Barang*, *Rekap Pengadaan*, *Riwayat Mutasi*) dengan tombol ekspor **PDF berkop resmi BPS Klaten + logo + tanggal cetak + tanda tangan** dan **Excel (`.xlsx`)**.
7. **Pengaturan (`/master`)**: Kelola daftar Kategori, Supplier, informasi akun Admin aktif, dan tombol *Reset Data Demo* saat berjalan di Mode Demo Lokal.

### Model Keamanan Simpel (1 Role: Admin)
- Seluruh halaman utama wajib login (otomatis diarahkan ke `/login` lewat `middleware.ts`).
- Cukup **1 peran: Admin** — semua akun yang dibuat di Supabase Auth langsung bisa mengelola persediaan, sementara akses publik/anonim diblokir total oleh Row Level Security (RLS).
- **Mode Demo Lokal**: Jika `.env.local` belum diisi, tombol **"Masuk Mode Demo Lokal (Admin)"** muncul otomatis di `/login` agar seluruh fitur dapat langsung diuji. Begitu kredensial Supabase diisi, mode demo otomatis dinonaktifkan.

---

## 1. Menjalankan di Komputer Lokal (Langsung Mode Demo)

```bash
cd inventory
npm install
npm run dev
```

Buka `http://localhost:3000`, lalu klik **"Masuk Mode Demo Lokal (Admin)"**.

---

## 2. Menghubungkan ke Supabase

1. Buat project baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka **SQL Editor** dan jalankan secara berurutan:
   - [`supabase/schema.sql`](./supabase/schema.sql) (membuat 9 tabel relasional, RLS tanpa akses publik, dan 3 fungsi transaksi atomik).
   - [`supabase/seed.sql`](./supabase/seed.sql) (mengisi data contoh 4 kategori, 3 supplier, 12 barang, dan contoh riwayat).
3. Salin `.env.example` menjadi `.env.local` dan isi dari **Project Settings -> API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...
```

4. Buat akun login Admin di **Authentication -> Users -> Add User** (centang **Auto Confirm User**). Akun langsung siap dipakai masuk tanpa perlu query tambahan.

---

## 3. Deploy Gratis ke Vercel

1. Push folder `inventory` ke GitHub.
2. Impor repositori di [Vercel](https://vercel.com/new) (atur **Root Directory** ke `inventory` jika berada di dalam monorepo).
3. Isi Environment Variables (`NEXT_PUBLIC_SUPABASE_URL` & `NEXT_PUBLIC_SUPABASE_ANON_KEY`) jika ingin langsung terhubung ke Supabase, atau biarkan kosong dulu bila ingin dipakai dalam Mode Demo Lokal.
4. Klik **Deploy**.

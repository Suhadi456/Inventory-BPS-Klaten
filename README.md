# Sistem Pencatatan Persediaan Barang — BPS Kabupaten Klaten

Aplikasi web internal untuk mengelola persediaan barang kantor (ATK, kertas & bahan cetak, perangkat IT, serta perlengkapan kantor) di **Badan Pusat Statistik (BPS) Kabupaten Klaten**.

Dibangun menggunakan **Next.js 15 (App Router, TypeScript)**, **Tailwind CSS v4**, **Neon PostgreSQL (`@neondatabase/serverless`)**, **JWT Cookie Auth (`jose`)**, **Recharts**, **SheetJS (`xlsx`)**, dan **jsPDF (`jspdf-autotable`)** — siap deploy gratis ke **Vercel** tanpa terkena batas project atau auto-pause 7 hari.

---

## Ringkasan Menu & Fitur

1. **Beranda (`/`)**: 4 kartu ringkasan stok, panel **Peringatan Stok Menipis** dengan tombol cepat `+ Tambah Stok`, grafik batang perbandingan Barang Masuk vs Barang Keluar, dan 5 catatan mutasi terakhir.
2. **Daftar Barang (`/barang`)**: Cari & filter barang (`Semua`, `Aman`, `Menipis`, `Habis`), daftarkan jenis barang baru, edit/hapus di kolom **Kelola** terpisah, serta aksi cepat **`+ Stok`**, **`- Keluar`**, dan **`Koreksi`** langsung di tiap baris.
3. **Barang Masuk (`/pengadaan`)**: Pencatatan penerimaan/pembelian banyak barang sekaligus dari supplier + tabel riwayat dan detail nota.
4. **Barang Keluar (`/pengeluaran`)**: Pencatatan pengambilan barang untuk tim kerja BPS (`Umum`, `IPDS`, `Statistik Sosial`, `Statistik Produksi`, `Statistik Distribusi`, `Nerwilis`) dengan validasi stok real-time.
5. **Riwayat Stok (`/mutasi`)**: Catatan otomatis seluruh barang masuk, keluar, dan koreksi stok (`Stok Sebelum → Perubahan → Stok Sesudah`) lengkap dengan filter tanggal, jenis, dan pencarian.
6. **Laporan (`/laporan`)**: 3 tab laporan (*Stok Akhir Barang*, *Rekap Pengadaan*, *Riwayat Mutasi*) dengan ekspor **PDF berkop resmi BPS Klaten + logo + tanggal cetak + tanda tangan** dan **Excel (`.xlsx`)**.
7. **Pengaturan (`/master`)**: Kelola daftar Kategori, Supplier, informasi akun Admin aktif, serta tombol *Reset Data Demo* saat berada di Mode Demo Lokal.

### Arsitektur Keamanan
- Seluruh koneksi database Neon (`DATABASE_URL`) hanya berjalan di sisi server melalui Next.js API Routes (`/api/inventory/*`) dan tidak pernah terekspos ke browser.
- Seluruh halaman dilindungi `middleware.ts` dan seluruh endpoint API dilindungi `requireAdminSession()` berbasis cookie **`HttpOnly` JWT (`jose` HS256)**.
- **Mode Demo Lokal Otomatis**: Apabila `DATABASE_URL` belum diisi, tombol **"Masuk Mode Demo Lokal (Admin)"** muncul di `/login` dengan penyimpanan `localStorage`. Begitu `DATABASE_URL` aktif, Mode Demo Lokal otomatis dinonaktifkan total (`403 Forbidden`).

---

## 1. Menjalankan di Komputer Lokal (Mode Demo Langsung)

```bash
cd inventory
npm install
npm run dev
```

Buka `http://localhost:3000`, lalu klik **"Masuk Mode Demo Lokal (Admin)"**.

---

## 2. Setup Database Neon PostgreSQL

1. Buka [console.neon.tech](https://console.neon.tech) → klik **New Project** (mis. nama `inventory-bps-klaten`, region **AWS Asia Pacific Singapore**).
2. Buka menu **SQL Editor**, lalu jalankan secara berurutan:
   - Pertama: salin dan jalankan seluruh isi [`db/schema.sql`](./db/schema.sql) (membuat 9 tabel, indeks, trigger `updated_at`, serta 3 fungsi transaksi atomik `create_pengadaan_transaksi`, `create_barang_keluar_transaksi`, dan `create_stock_opname`).
   - Kedua *(opsional untuk data contoh)*: salin dan jalankan seluruh isi [`db/seed.sql`](./db/seed.sql).
3. Klik tombol **Connect** di dashboard Neon → pilih **Pooled connection** → salin connection string (`postgresql://neondb_owner:...@ep-xxxx-pooler...sslmode=require`).
4. Salin `.env.example` menjadi `.env.local` dan isi keempat variabel berikut:

```env
DATABASE_URL=postgresql://neondb_owner:password@ep-xxxx-pooler.ap-southeast-1.aws.neon.tech/neondb?sslmode=require
AUTH_SECRET=buat-string-acak-minimal-32-karakter-yang-aman
ADMIN_EMAIL=admin@ipds.id
ADMIN_PASSWORD=kata-sandi-admin-yang-kuat
```

*(Opsional: untuk menambah lebih dari 1 akun Admin, Anda juga dapat menambahkan baris ke tabel `public.admin_users` di Neon dengan password hash `scrypt`.)*

---

## 3. Deploy Manual ke Vercel

1. Push perubahan ke GitHub (`git push`).
2. Di **Vercel → Project Settings → Environment Variables**, hapus variabel Supabase lama (jika ada), lalu tambahkan 4 variabel Neon berikut untuk **Production & Preview**:
   - `DATABASE_URL`
   - `AUTH_SECRET` *(minimal 32 karakter acak, bisa dibuat lewat `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`) *
   - `ADMIN_EMAIL`
   - `ADMIN_PASSWORD`
3. Lakukan **Redeploy** di Vercel (atau otomatis ter-deploy saat `git push`).
4. Buka URL Vercel → login memakai `ADMIN_EMAIL` & `ADMIN_PASSWORD` yang sudah diatur.

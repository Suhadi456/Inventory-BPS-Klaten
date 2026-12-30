-- ============================================================================
-- DATA AWAL (SEED) NEON POSTGRESQL — Sistem Persediaan BPS Kabupaten Klaten
-- ============================================================================
-- Jalankan skrip ini di Neon SQL Editor SETELAH db/schema.sql berhasil.
-- Bersifat idempoten untuk kategori, barang, dan riwayat contoh.
-- ============================================================================

-- 1. SEED KATEGORI BARANG (4 Kategori Utama)
INSERT INTO public.kategori_barang (nama_kategori) VALUES
  ('ATK'),
  ('Kertas & Bahan Cetak'),
  ('Perangkat IT & Aksesoris'),
  ('Perlengkapan Kantor')
ON CONFLICT (nama_kategori) DO NOTHING;

-- 2. SEED SUPPLIER (3 Rekanan Contoh Wilayah Klaten & Solo Raya)
INSERT INTO public.supplier (nama_supplier, kontak, alamat)
SELECT * FROM (VALUES
  ('CV Pustaka Karya Klaten', '(0272) 321-840 / 0812-2650-4410', 'Jl. Pemuda Tengah No. 45, Klaten Tengah, Kab. Klaten'),
  ('PT Mitra Grafika Soloraya', '(0271) 642-119 / 0815-4870-9921', 'Jl. Slamet Riyadi No. 214, Laweyan, Surakarta'),
  ('UD Sinar Teknologi Nusantara', '(0272) 335-720 / 0857-2590-1834', 'Jl. Mayor Kusmanto No. 18, Klaten Utara, Kab. Klaten')
) AS v(nama_supplier, kontak, alamat)
WHERE NOT EXISTS (
  SELECT 1 FROM public.supplier s WHERE s.nama_supplier = v.nama_supplier
);

-- 3. SEED 12 BARANG INVENTARIS KANTOR REALISTIS
WITH kat AS (
  SELECT id, nama_kategori FROM public.kategori_barang
)
INSERT INTO public.barang (
  kode_barang, nama_barang, id_kategori, satuan, stok_sekarang, stok_minimum, lokasi_simpan, keterangan
) VALUES
  ('KRT-001', 'Kertas HVS A4 80gr (SiDU)', (SELECT id FROM kat WHERE nama_kategori = 'Kertas & Bahan Cetak'), 'Rim', 42, 15, 'Gudang Utama Rak A-01', 'Kebutuhan cetak kuesioner & surat dinas'),
  ('KRT-002', 'Kertas HVS F4 70gr (Bola Dunia)', (SELECT id FROM kat WHERE nama_kategori = 'Kertas & Bahan Cetak'), 'Rim', 8, 12, 'Gudang Utama Rak A-02', 'Stok menipis menjelang periode rilis bulanan'),
  ('KRT-003', 'Tinta Printer Epson 003 Hitam', (SELECT id FROM kat WHERE nama_kategori = 'Kertas & Bahan Cetak'), 'Botol', 4, 8, 'Lemari Cetak B-01', 'Untuk printer L3110/L3210 Subbag Umum & IPDS'),
  ('KRT-004', 'Toner HP LaserJet 85A Original', (SELECT id FROM kat WHERE nama_kategori = 'Kertas & Bahan Cetak'), 'Unit', 0, 3, 'Lemari Cetak B-02', 'Stok habis — prioritas pengadaan segera'),
  ('ATK-001', 'Map Snelhecter Plastik Folio', (SELECT id FROM kat WHERE nama_kategori = 'ATK'), 'Lusin', 18, 8, 'Lemari ATK C-01', 'Arsip dokumen SPJ dan laporan kegiatan'),
  ('ATK-002', 'Pulpen Gel Hitam 0.5mm (Standard)', (SELECT id FROM kat WHERE nama_kategori = 'ATK'), 'Pack', 24, 10, 'Lemari ATK C-02', 'Isi 12 pcs per pack untuk rapat & petugas'),
  ('ATK-003', 'Spidol Whiteboard Hitam (Snowman)', (SELECT id FROM kat WHERE nama_kategori = 'ATK'), 'Pcs', 5, 10, 'Lemari ATK C-02', 'Kebutuhan ruang rapat & papan jadwal'),
  ('ATK-004', 'Ordner Folio 7cm (Bantex)', (SELECT id FROM kat WHERE nama_kategori = 'ATK'), 'Pcs', 29, 10, 'Gudang Utama Rak B-03', 'Penyimpanan arsip administrasi tahunan'),
  ('IT-001',  'Kabel LAN UTP Cat6 Patch Cord 3m', (SELECT id FROM kat WHERE nama_kategori = 'Perangkat IT & Aksesoris'), 'Pcs', 14, 6, 'Ruang IPDS Lemari D-01', 'Cadangan koneksi workstation & switch'),
  ('IT-002',  'Flashdisk USB 3.2 64GB (SanDisk)', (SELECT id FROM kat WHERE nama_kategori = 'Perangkat IT & Aksesoris'), 'Unit', 3, 5, 'Ruang IPDS Lemari D-01', 'Backup data survei lapangan & publikasi'),
  ('PLK-001', 'Baterai Alkaline AA (Isi 4)', (SELECT id FROM kat WHERE nama_kategori = 'Perlengkapan Kantor'), 'Pack', 16, 8, 'Lemari Umum E-01', 'Mouse wireless, jam dinding, & remote proyektor'),
  ('PLK-002', 'Tisu Kotak Facial 250 Sheet', (SELECT id FROM kat WHERE nama_kategori = 'Perlengkapan Kantor'), 'Kotak', 21, 10, 'Lemari Umum E-02', 'Ruang pelayanan PST dan ruang rapat')
ON CONFLICT (kode_barang) DO NOTHING;

-- 4. SEED CONTOH RIWAYAT PENGADAAN, BARANG KELUAR & MUTASI
DO $$
DECLARE
  v_sup_atk INT;
  v_sup_kertas INT;
  v_sup_it INT;
  v_pgd_id INT;
  v_bkl_id INT;
  v_krt1 INT;
  v_krt2 INT;
  v_krt3 INT;
  v_atk1 INT;
  v_atk2 INT;
  v_it1 INT;
  v_plk1 INT;
BEGIN
  IF EXISTS (SELECT 1 FROM public.pengadaan WHERE nomor_dokumen = 'PGD/2026/001') THEN
    RETURN;
  END IF;

  SELECT id INTO v_sup_atk FROM public.supplier WHERE nama_supplier = 'CV Pustaka Karya Klaten' LIMIT 1;
  SELECT id INTO v_sup_kertas FROM public.supplier WHERE nama_supplier = 'PT Mitra Grafika Soloraya' LIMIT 1;
  SELECT id INTO v_sup_it FROM public.supplier WHERE nama_supplier = 'UD Sinar Teknologi Nusantara' LIMIT 1;

  SELECT id INTO v_krt1 FROM public.barang WHERE kode_barang = 'KRT-001';
  SELECT id INTO v_krt2 FROM public.barang WHERE kode_barang = 'KRT-002';
  SELECT id INTO v_krt3 FROM public.barang WHERE kode_barang = 'KRT-003';
  SELECT id INTO v_atk1 FROM public.barang WHERE kode_barang = 'ATK-001';
  SELECT id INTO v_atk2 FROM public.barang WHERE kode_barang = 'ATK-002';
  SELECT id INTO v_it1  FROM public.barang WHERE kode_barang = 'IT-001';
  SELECT id INTO v_plk1 FROM public.barang WHERE kode_barang = 'PLK-001';

  INSERT INTO public.pengadaan (nomor_dokumen, tanggal, id_supplier, catatan, created_by_email, created_at)
  VALUES ('PGD/2026/001', (CURRENT_DATE - INTERVAL '62 days')::DATE, v_sup_kertas, 'Pengadaan kertas & tinta rutin triwulan', 'admin@bpsklaten.go.id', NOW() - INTERVAL '62 days')
  RETURNING id INTO v_pgd_id;

  INSERT INTO public.detail_pengadaan (id_pengadaan, id_barang, jumlah, harga_satuan) VALUES
    (v_pgd_id, v_krt1, 40, 56000),
    (v_pgd_id, v_krt2, 20, 54000),
    (v_pgd_id, v_krt3, 10, 92000);

  INSERT INTO public.log_mutasi_stok (id_barang, jenis_mutasi, jumlah_perubahan, stok_sebelum, stok_sesudah, referensi_dokumen, alasan, created_by_email, created_by_nama, created_at) VALUES
    (v_krt1, 'masuk', 40, 18, 58, 'PGD/2026/001', 'Barang masuk dari PT Mitra Grafika Soloraya — Pengadaan rutin triwulan', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '62 days'),
    (v_krt2, 'masuk', 20, 4,  24, 'PGD/2026/001', 'Barang masuk dari PT Mitra Grafika Soloraya — Pengadaan rutin triwulan', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '62 days'),
    (v_krt3, 'masuk', 10, 2,  12, 'PGD/2026/001', 'Barang masuk dari PT Mitra Grafika Soloraya — Pengadaan rutin triwulan', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '62 days');

  INSERT INTO public.pengadaan (nomor_dokumen, tanggal, id_supplier, catatan, created_by_email, created_at)
  VALUES ('PGD/2026/002', (CURRENT_DATE - INTERVAL '32 days')::DATE, v_sup_atk, 'Pengadaan ATK persiapan survei lapangan', 'admin@bpsklaten.go.id', NOW() - INTERVAL '32 days')
  RETURNING id INTO v_pgd_id;

  INSERT INTO public.detail_pengadaan (id_pengadaan, id_barang, jumlah, harga_satuan) VALUES
    (v_pgd_id, v_atk1, 15, 38000),
    (v_pgd_id, v_atk2, 20, 27500),
    (v_pgd_id, v_plk1, 14, 24000);

  INSERT INTO public.log_mutasi_stok (id_barang, jenis_mutasi, jumlah_perubahan, stok_sebelum, stok_sesudah, referensi_dokumen, alasan, created_by_email, created_by_nama, created_at) VALUES
    (v_atk1, 'masuk', 15, 11, 26, 'PGD/2026/002', 'Barang masuk dari CV Pustaka Karya Klaten — Persiapan survei lapangan', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '32 days'),
    (v_atk2, 'masuk', 20, 12, 32, 'PGD/2026/002', 'Barang masuk dari CV Pustaka Karya Klaten — Persiapan survei lapangan', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '32 days'),
    (v_plk1, 'masuk', 14, 8,  22, 'PGD/2026/002', 'Barang masuk dari CV Pustaka Karya Klaten — Persiapan survei lapangan', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '32 days');

  INSERT INTO public.pengadaan (nomor_dokumen, tanggal, id_supplier, catatan, created_by_email, created_at)
  VALUES ('PGD/2026/003', (CURRENT_DATE - INTERVAL '8 days')::DATE, v_sup_it, 'Pengadaan aksesoris jaringan ruang IPDS', 'admin@bpsklaten.go.id', NOW() - INTERVAL '8 days')
  RETURNING id INTO v_pgd_id;

  INSERT INTO public.detail_pengadaan (id_pengadaan, id_barang, jumlah, harga_satuan) VALUES
    (v_pgd_id, v_it1, 10, 45000);

  INSERT INTO public.log_mutasi_stok (id_barang, jenis_mutasi, jumlah_perubahan, stok_sebelum, stok_sesudah, referensi_dokumen, alasan, created_by_email, created_by_nama, created_at) VALUES
    (v_it1, 'masuk', 10, 6, 16, 'PGD/2026/003', 'Barang masuk dari UD Sinar Teknologi Nusantara — Aksesoris jaringan IPDS', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '8 days');

  INSERT INTO public.barang_keluar (nomor_dokumen, tanggal, unit_penerima, nama_penerima, catatan, created_by_email, created_at)
  VALUES ('BKL/2026/001', (CURRENT_DATE - INTERVAL '25 days')::DATE, 'Statistik Sosial', 'Rina Kusuma, S.ST', 'Distribusi ATK pelatihan petugas Susenas', 'admin@bpsklaten.go.id', NOW() - INTERVAL '25 days')
  RETURNING id INTO v_bkl_id;

  INSERT INTO public.detail_barang_keluar (id_barang_keluar, id_barang, jumlah) VALUES
    (v_bkl_id, v_krt1, 10),
    (v_bkl_id, v_atk1, 8),
    (v_bkl_id, v_atk2, 8);

  INSERT INTO public.log_mutasi_stok (id_barang, jenis_mutasi, jumlah_perubahan, stok_sebelum, stok_sesudah, referensi_dokumen, alasan, created_by_email, created_by_nama, created_at) VALUES
    (v_krt1, 'keluar', -10, 58, 48, 'BKL/2026/001', 'Diambil oleh Statistik Sosial — Rina Kusuma, S.ST', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '25 days'),
    (v_atk1, 'keluar', -8,  26, 18, 'BKL/2026/001', 'Diambil oleh Statistik Sosial — Rina Kusuma, S.ST', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '25 days'),
    (v_atk2, 'keluar', -8,  32, 24, 'BKL/2026/001', 'Diambil oleh Statistik Sosial — Rina Kusuma, S.ST', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '25 days');

  INSERT INTO public.barang_keluar (nomor_dokumen, tanggal, unit_penerima, nama_penerima, catatan, created_by_email, created_at)
  VALUES ('BKL/2026/002', (CURRENT_DATE - INTERVAL '5 days')::DATE, 'IPDS', 'Budi Santoso, S.Tr.Stat', 'Cetak publikasi Klaten Dalam Angka & perawatan LAN', 'admin@bpsklaten.go.id', NOW() - INTERVAL '5 days')
  RETURNING id INTO v_bkl_id;

  INSERT INTO public.detail_barang_keluar (id_barang_keluar, id_barang, jumlah) VALUES
    (v_bkl_id, v_krt1, 6),
    (v_bkl_id, v_krt3, 6),
    (v_bkl_id, v_it1, 2);

  INSERT INTO public.log_mutasi_stok (id_barang, jenis_mutasi, jumlah_perubahan, stok_sebelum, stok_sesudah, referensi_dokumen, alasan, created_by_email, created_by_nama, created_at) VALUES
    (v_krt1, 'keluar', -6, 48, 42, 'BKL/2026/002', 'Diambil oleh IPDS — Budi Santoso, S.Tr.Stat', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '5 days'),
    (v_krt3, 'keluar', -6, 12, 6,  'BKL/2026/002', 'Diambil oleh IPDS — Budi Santoso, S.Tr.Stat', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '5 days'),
    (v_it1,  'keluar', -2, 16, 14, 'BKL/2026/002', 'Diambil oleh IPDS — Budi Santoso, S.Tr.Stat', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '5 days');

  INSERT INTO public.log_mutasi_stok (id_barang, jenis_mutasi, jumlah_perubahan, stok_sebelum, stok_sesudah, referensi_dokumen, alasan, created_by_email, created_by_nama, created_at) VALUES
    (v_krt3, 'penyesuaian_manual', -2, 6, 4, 'OPN/2026/001', 'Barang Rusak — 2 botol tinta bocor saat pengecekan gudang bulanan', 'admin@bpsklaten.go.id', 'Admin Persediaan', NOW() - INTERVAL '2 days');
END;
$$;

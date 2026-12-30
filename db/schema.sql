-- ============================================================================
-- SKEMA DATABASE NEON POSTGRESQL — SISTEM PERSEDIAAN BARANG BPS KAB. KLATEN
-- ============================================================================
-- CARA PENGGUNAAN:
-- 1. Buka Neon Console -> SQL Editor pada project inventory-bps-klaten.
-- 2. Salin dan jalankan seluruh isi file ini (db/schema.sql).
-- 3. (Opsional untuk data awal) Jalankan isi file db/seed.sql.
-- 4. Isi DATABASE_URL, AUTH_SECRET, ADMIN_EMAIL, dan ADMIN_PASSWORD di
--    .env.local (lokal) atau Vercel -> Project Settings -> Environment Variables.
-- ============================================================================

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. TABEL ADMIN_USERS (Opsional — untuk menambah lebih dari 1 akun Admin)
--    Catatan: Akun admin utama juga bisa langsung dikonfigurasi lewat ENV
--    ADMIN_EMAIL dan ADMIN_PASSWORD tanpa perlu mengisi tabel ini.
CREATE TABLE IF NOT EXISTS public.admin_users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email TEXT NOT NULL UNIQUE,
  nama_lengkap TEXT NOT NULL DEFAULT 'Admin Persediaan BPS',
  jabatan TEXT NOT NULL DEFAULT 'Pengelola Persediaan — Subbag Umum',
  password_hash TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 2. TABEL KATEGORI BARANG
CREATE TABLE IF NOT EXISTS public.kategori_barang (
  id SERIAL PRIMARY KEY,
  nama_kategori TEXT NOT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. TABEL SUPPLIER
CREATE TABLE IF NOT EXISTS public.supplier (
  id SERIAL PRIMARY KEY,
  nama_supplier TEXT NOT NULL,
  kontak TEXT NOT NULL DEFAULT '',
  alamat TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. TABEL DAFTAR BARANG
CREATE TABLE IF NOT EXISTS public.barang (
  id SERIAL PRIMARY KEY,
  kode_barang TEXT NOT NULL UNIQUE,
  nama_barang TEXT NOT NULL,
  id_kategori INT NOT NULL REFERENCES public.kategori_barang(id) ON DELETE RESTRICT,
  satuan TEXT NOT NULL,
  stok_sekarang INT NOT NULL DEFAULT 0 CHECK (stok_sekarang >= 0),
  stok_minimum INT NOT NULL DEFAULT 5 CHECK (stok_minimum >= 0),
  lokasi_simpan TEXT NOT NULL DEFAULT '',
  keterangan TEXT NOT NULL DEFAULT '',
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. TABEL PENGADAAN (HEADER BARANG MASUK)
CREATE TABLE IF NOT EXISTS public.pengadaan (
  id SERIAL PRIMARY KEY,
  nomor_dokumen TEXT NOT NULL UNIQUE,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  id_supplier INT NOT NULL REFERENCES public.supplier(id) ON DELETE RESTRICT,
  catatan TEXT NOT NULL DEFAULT '',
  created_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. TABEL DETAIL PENGADAAN
CREATE TABLE IF NOT EXISTS public.detail_pengadaan (
  id SERIAL PRIMARY KEY,
  id_pengadaan INT NOT NULL REFERENCES public.pengadaan(id) ON DELETE CASCADE,
  id_barang INT NOT NULL REFERENCES public.barang(id) ON DELETE RESTRICT,
  jumlah INT NOT NULL CHECK (jumlah > 0),
  harga_satuan NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (harga_satuan >= 0)
);

-- 7. TABEL BARANG KELUAR (HEADER PEMAKAIAN UNIT)
CREATE TABLE IF NOT EXISTS public.barang_keluar (
  id SERIAL PRIMARY KEY,
  nomor_dokumen TEXT NOT NULL UNIQUE,
  tanggal DATE NOT NULL DEFAULT CURRENT_DATE,
  unit_penerima TEXT NOT NULL,
  nama_penerima TEXT NOT NULL,
  catatan TEXT NOT NULL DEFAULT '',
  created_by_email TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 8. TABEL DETAIL BARANG KELUAR
CREATE TABLE IF NOT EXISTS public.detail_barang_keluar (
  id SERIAL PRIMARY KEY,
  id_barang_keluar INT NOT NULL REFERENCES public.barang_keluar(id) ON DELETE CASCADE,
  id_barang INT NOT NULL REFERENCES public.barang(id) ON DELETE RESTRICT,
  jumlah INT NOT NULL CHECK (jumlah > 0)
);

-- 9. TABEL LOG MUTASI STOK (RIWAYAT OTOMATIS / AUDIT TRAIL)
CREATE TABLE IF NOT EXISTS public.log_mutasi_stok (
  id SERIAL PRIMARY KEY,
  id_barang INT NOT NULL REFERENCES public.barang(id) ON DELETE RESTRICT,
  jenis_mutasi TEXT NOT NULL CHECK (jenis_mutasi IN ('masuk', 'keluar', 'penyesuaian_manual')),
  jumlah_perubahan INT NOT NULL,
  stok_sebelum INT NOT NULL CHECK (stok_sebelum >= 0),
  stok_sesudah INT NOT NULL CHECK (stok_sesudah >= 0),
  referensi_dokumen TEXT NOT NULL DEFAULT '',
  alasan TEXT NOT NULL DEFAULT '',
  created_by_email TEXT,
  created_by_nama TEXT NOT NULL DEFAULT 'Admin Persediaan',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- INDEKS PERFORMA
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_barang_kategori ON public.barang(id_kategori);
CREATE INDEX IF NOT EXISTS idx_barang_stok ON public.barang(stok_sekarang, stok_minimum);
CREATE INDEX IF NOT EXISTS idx_pengadaan_tanggal ON public.pengadaan(tanggal DESC);
CREATE INDEX IF NOT EXISTS idx_detail_pengadaan_header ON public.detail_pengadaan(id_pengadaan);
CREATE INDEX IF NOT EXISTS idx_detail_pengadaan_barang ON public.detail_pengadaan(id_barang);
CREATE INDEX IF NOT EXISTS idx_barang_keluar_tanggal ON public.barang_keluar(tanggal DESC);
CREATE INDEX IF NOT EXISTS idx_detail_keluar_header ON public.detail_barang_keluar(id_barang_keluar);
CREATE INDEX IF NOT EXISTS idx_detail_keluar_barang ON public.detail_barang_keluar(id_barang);
CREATE INDEX IF NOT EXISTS idx_log_mutasi_created ON public.log_mutasi_stok(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_log_mutasi_barang ON public.log_mutasi_stok(id_barang);
CREATE INDEX IF NOT EXISTS idx_log_mutasi_jenis ON public.log_mutasi_stok(jenis_mutasi);

-- ============================================================================
-- TRIGGER OTOMATIS UPDATED_AT (SECURITY INVOKER + SEARCH_PATH AMAN)
-- ============================================================================
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
BEGIN
  NEW.updated_at := NOW();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_barang_updated_at ON public.barang;
CREATE TRIGGER trg_barang_updated_at
  BEFORE UPDATE ON public.barang
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

DROP TRIGGER IF EXISTS trg_admin_users_updated_at ON public.admin_users;
CREATE TRIGGER trg_admin_users_updated_at
  BEFORE UPDATE ON public.admin_users
  FOR EACH ROW
  EXECUTE FUNCTION public.set_updated_at();

-- ============================================================================
-- FUNGSI TRANSAKSI ATOMIK (BARANG MASUK, BARANG KELUAR, & KOREKSI STOK)
-- Berjalan penuh dalam 1 transaksi PostgreSQL dengan FOR UPDATE row locking.
-- ============================================================================

-- A. TRANSAKSI BARANG MASUK (PENGADAAN)
CREATE OR REPLACE FUNCTION public.create_pengadaan_transaksi(
  p_nomor_dokumen TEXT,
  p_tanggal DATE,
  p_id_supplier INT,
  p_catatan TEXT,
  p_items JSONB,
  p_actor_email TEXT DEFAULT NULL,
  p_actor_nama TEXT DEFAULT 'Admin Persediaan'
)
RETURNS INT
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_pengadaan_id INT;
  v_item JSONB;
  v_id_barang INT;
  v_jumlah INT;
  v_harga NUMERIC(14, 2);
  v_stok_sebelum INT;
  v_stok_sesudah INT;
  v_nama_supplier TEXT;
BEGIN
  IF p_nomor_dokumen IS NULL OR BTRIM(p_nomor_dokumen) = '' THEN
    RAISE EXCEPTION 'Nomor dokumen wajib diisi.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Daftar barang masuk tidak boleh kosong.';
  END IF;

  SELECT nama_supplier INTO v_nama_supplier
  FROM public.supplier
  WHERE id = p_id_supplier;

  IF v_nama_supplier IS NULL THEN
    RAISE EXCEPTION 'Supplier tidak ditemukan.';
  END IF;

  INSERT INTO public.pengadaan (nomor_dokumen, tanggal, id_supplier, catatan, created_by_email)
  VALUES (
    BTRIM(p_nomor_dokumen),
    COALESCE(p_tanggal, CURRENT_DATE),
    p_id_supplier,
    COALESCE(p_catatan, ''),
    p_actor_email
  )
  RETURNING id INTO v_pengadaan_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_id_barang := (v_item->>'id_barang')::INT;
    v_jumlah := (v_item->>'jumlah')::INT;
    v_harga := COALESCE((v_item->>'harga_satuan')::NUMERIC(14, 2), 0);

    IF v_jumlah IS NULL OR v_jumlah <= 0 THEN
      RAISE EXCEPTION 'Jumlah barang masuk harus lebih dari 0.';
    END IF;

    IF v_harga < 0 THEN
      RAISE EXCEPTION 'Harga satuan tidak boleh bernilai negatif.';
    END IF;

    SELECT stok_sekarang INTO v_stok_sebelum
    FROM public.barang
    WHERE id = v_id_barang
    FOR UPDATE;

    IF v_stok_sebelum IS NULL THEN
      RAISE EXCEPTION 'Barang dengan ID % tidak ditemukan.', v_id_barang;
    END IF;

    v_stok_sesudah := v_stok_sebelum + v_jumlah;

    INSERT INTO public.detail_pengadaan (id_pengadaan, id_barang, jumlah, harga_satuan)
    VALUES (v_pengadaan_id, v_id_barang, v_jumlah, v_harga);

    UPDATE public.barang
    SET stok_sekarang = v_stok_sesudah, updated_at = NOW()
    WHERE id = v_id_barang;

    INSERT INTO public.log_mutasi_stok (
      id_barang, jenis_mutasi, jumlah_perubahan, stok_sebelum, stok_sesudah,
      referensi_dokumen, alasan, created_by_email, created_by_nama
    ) VALUES (
      v_id_barang,
      'masuk',
      v_jumlah,
      v_stok_sebelum,
      v_stok_sesudah,
      BTRIM(p_nomor_dokumen),
      'Barang masuk dari ' || v_nama_supplier || CASE WHEN BTRIM(COALESCE(p_catatan, '')) <> '' THEN ' — ' || BTRIM(p_catatan) ELSE '' END,
      p_actor_email,
      COALESCE(NULLIF(BTRIM(p_actor_nama), ''), 'Admin Persediaan')
    );
  END LOOP;

  RETURN v_pengadaan_id;
END;
$$;

-- B. TRANSAKSI BARANG KELUAR (PEMAKAIAN UNIT)
CREATE OR REPLACE FUNCTION public.create_barang_keluar_transaksi(
  p_nomor_dokumen TEXT,
  p_tanggal DATE,
  p_unit_penerima TEXT,
  p_nama_penerima TEXT,
  p_catatan TEXT,
  p_items JSONB,
  p_actor_email TEXT DEFAULT NULL,
  p_actor_nama TEXT DEFAULT 'Admin Persediaan'
)
RETURNS INT
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_keluar_id INT;
  v_item JSONB;
  v_id_barang INT;
  v_jumlah INT;
  v_stok_sebelum INT;
  v_stok_sesudah INT;
  v_nama_barang TEXT;
BEGIN
  IF p_nomor_dokumen IS NULL OR BTRIM(p_nomor_dokumen) = '' THEN
    RAISE EXCEPTION 'Nomor bon barang keluar wajib diisi.';
  END IF;

  IF p_unit_penerima IS NULL OR BTRIM(p_unit_penerima) = '' OR p_nama_penerima IS NULL OR BTRIM(p_nama_penerima) = '' THEN
    RAISE EXCEPTION 'Tim penerima dan nama penerima wajib diisi.';
  END IF;

  IF p_items IS NULL OR jsonb_typeof(p_items) <> 'array' OR jsonb_array_length(p_items) = 0 THEN
    RAISE EXCEPTION 'Daftar barang keluar tidak boleh kosong.';
  END IF;

  INSERT INTO public.barang_keluar (
    nomor_dokumen, tanggal, unit_penerima, nama_penerima, catatan, created_by_email
  ) VALUES (
    BTRIM(p_nomor_dokumen),
    COALESCE(p_tanggal, CURRENT_DATE),
    BTRIM(p_unit_penerima),
    BTRIM(p_nama_penerima),
    COALESCE(p_catatan, ''),
    p_actor_email
  )
  RETURNING id INTO v_keluar_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items)
  LOOP
    v_id_barang := (v_item->>'id_barang')::INT;
    v_jumlah := (v_item->>'jumlah')::INT;

    IF v_jumlah IS NULL OR v_jumlah <= 0 THEN
      RAISE EXCEPTION 'Jumlah barang keluar harus lebih dari 0.';
    END IF;

    SELECT nama_barang, stok_sekarang INTO v_nama_barang, v_stok_sebelum
    FROM public.barang
    WHERE id = v_id_barang
    FOR UPDATE;

    IF v_stok_sebelum IS NULL THEN
      RAISE EXCEPTION 'Barang dengan ID % tidak ditemukan.', v_id_barang;
    END IF;

    IF v_jumlah > v_stok_sebelum THEN
      RAISE EXCEPTION 'Stok tidak mencukupi untuk "%": diminta %, tersedia %.', v_nama_barang, v_jumlah, v_stok_sebelum;
    END IF;

    v_stok_sesudah := v_stok_sebelum - v_jumlah;

    INSERT INTO public.detail_barang_keluar (id_barang_keluar, id_barang, jumlah)
    VALUES (v_keluar_id, v_id_barang, v_jumlah);

    UPDATE public.barang
    SET stok_sekarang = v_stok_sesudah, updated_at = NOW()
    WHERE id = v_id_barang;

    INSERT INTO public.log_mutasi_stok (
      id_barang, jenis_mutasi, jumlah_perubahan, stok_sebelum, stok_sesudah,
      referensi_dokumen, alasan, created_by_email, created_by_nama
    ) VALUES (
      v_id_barang,
      'keluar',
      -v_jumlah,
      v_stok_sebelum,
      v_stok_sesudah,
      BTRIM(p_nomor_dokumen),
      'Diambil oleh ' || BTRIM(p_unit_penerima) || ' — ' || BTRIM(p_nama_penerima) || CASE WHEN BTRIM(COALESCE(p_catatan, '')) <> '' THEN ' (' || BTRIM(p_catatan) || ')' ELSE '' END,
      p_actor_email,
      COALESCE(NULLIF(BTRIM(p_actor_nama), ''), 'Admin Persediaan')
    );
  END LOOP;

  RETURN v_keluar_id;
END;
$$;

-- C. KOREKSI STOK FISIK (STOCK OPNAME MANUAL)
CREATE OR REPLACE FUNCTION public.create_stock_opname(
  p_id_barang INT,
  p_stok_baru INT,
  p_alasan TEXT,
  p_catatan TEXT DEFAULT '',
  p_referensi TEXT DEFAULT NULL,
  p_actor_email TEXT DEFAULT NULL,
  p_actor_nama TEXT DEFAULT 'Admin Persediaan'
)
RETURNS INT
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  v_stok_sebelum INT;
  v_selisih INT;
  v_log_id INT;
  v_ref TEXT;
  v_alasan_lengkap TEXT;
BEGIN
  IF p_stok_baru IS NULL OR p_stok_baru < 0 THEN
    RAISE EXCEPTION 'Stok baru tidak boleh bernilai negatif.';
  END IF;

  IF p_alasan IS NULL OR BTRIM(p_alasan) = '' THEN
    RAISE EXCEPTION 'Alasan koreksi stok wajib diisi.';
  END IF;

  SELECT stok_sekarang INTO v_stok_sebelum
  FROM public.barang
  WHERE id = p_id_barang
  FOR UPDATE;

  IF v_stok_sebelum IS NULL THEN
    RAISE EXCEPTION 'Barang dengan ID % tidak ditemukan.', p_id_barang;
  END IF;

  v_selisih := p_stok_baru - v_stok_sebelum;
  IF v_selisih = 0 THEN
    RAISE EXCEPTION 'Stok baru sama dengan stok saat ini (%). Tidak ada perubahan dicatat.', v_stok_sebelum;
  END IF;

  v_ref := COALESCE(
    NULLIF(BTRIM(p_referensi), ''),
    'OPN/' || TO_CHAR(NOW(), 'YYYYMMDD') || '/' || LPAD(p_id_barang::TEXT, 3, '0')
  );

  v_alasan_lengkap := BTRIM(p_alasan) || CASE
    WHEN BTRIM(COALESCE(p_catatan, '')) <> '' THEN ' — ' || BTRIM(p_catatan)
    ELSE ''
  END;

  UPDATE public.barang
  SET stok_sekarang = p_stok_baru, updated_at = NOW()
  WHERE id = p_id_barang;

  INSERT INTO public.log_mutasi_stok (
    id_barang, jenis_mutasi, jumlah_perubahan, stok_sebelum, stok_sesudah,
    referensi_dokumen, alasan, created_by_email, created_by_nama
  ) VALUES (
    p_id_barang,
    'penyesuaian_manual',
    v_selisih,
    v_stok_sebelum,
    p_stok_baru,
    v_ref,
    v_alasan_lengkap,
    p_actor_email,
    COALESCE(NULLIF(BTRIM(p_actor_nama), ''), 'Admin Persediaan')
  )
  RETURNING id INTO v_log_id;

  RETURN v_log_id;
END;
$$;

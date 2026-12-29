"use client";

import React, { Suspense, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  AlertCircle,
  ArrowDownToLine,
  ArrowUpFromLine,
  ClipboardEdit,
  Edit3,
  MapPin,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import {
  ALASAN_OPNAME_LIST,
  SATUAN_UMUM,
  UNIT_PENERIMA_BPS,
  getStockStatus,
  type Barang,
  type StockStatus,
} from "@/types/inventory";
import {
  formatDateTimeID,
  formatNumber,
  generateDocNumber,
  toISODateLocal,
} from "@/lib/utils/format";
import { StockStatusBadge } from "@/components/ui/Badges";
import Modal from "@/components/ui/Modal";

type StatusFilter = "semua" | StockStatus | "perlu_perhatian";

function BarangPageContent() {
  const searchParams = useSearchParams();
  const { snapshot, actions } = useInventory();

  const initialStatusParam = searchParams.get("status") as StatusFilter | null;
  const [search, setSearch] = useState("");
  const [kategoriFilter, setKategoriFilter] = useState<string>("semua");
  const [statusFilter, setStatusFilter] = useState<StatusFilter>(
    initialStatusParam &&
      ["semua", "aman", "menipis", "habis", "perlu_perhatian"].includes(
        initialStatusParam
      )
      ? initialStatusParam
      : "semua"
  );

  // Modal Tambah / Edit Barang
  const [formOpen, setFormOpen] = useState(false);
  const [editingBarang, setEditingBarang] = useState<Barang | null>(null);
  const [kodeBarang, setKodeBarang] = useState("");
  const [namaBarang, setNamaBarang] = useState("");
  const [idKategori, setIdKategori] = useState<number>(0);
  const [satuan, setSatuan] = useState("Pcs");
  const [stokAwal, setStokAwal] = useState<number>(0);
  const [stokMinimum, setStokMinimum] = useState<number>(5);
  const [lokasiSimpan, setLokasiSimpan] = useState("");
  const [keterangan, setKeterangan] = useState("");
  const [savingForm, setSavingForm] = useState(false);

  // Modal Cepat: Barang Masuk (+ Masuk)
  const [quickMasukTarget, setQuickMasukTarget] = useState<Barang | null>(null);
  const [quickMasukQty, setQuickMasukQty] = useState<number>(5);
  const [quickMasukSupplier, setQuickMasukSupplier] = useState<number>(0);
  const [quickMasukHarga, setQuickMasukHarga] = useState<number>(0);
  const [quickMasukCatatan, setQuickMasukCatatan] = useState("");
  const [savingQuickMasuk, setSavingQuickMasuk] = useState(false);

  // Modal Cepat: Barang Keluar (- Keluar)
  const [quickKeluarTarget, setQuickKeluarTarget] = useState<Barang | null>(null);
  const [quickKeluarQty, setQuickKeluarQty] = useState<number>(1);
  const [quickKeluarUnit, setQuickKeluarUnit] = useState<string>(UNIT_PENERIMA_BPS[0]);
  const [quickKeluarPenerima, setQuickKeluarPenerima] = useState("");
  const [quickKeluarCatatan, setQuickKeluarCatatan] = useState("");
  const [savingQuickKeluar, setSavingQuickKeluar] = useState(false);

  // Modal Penyesuaian Stok Manual (Opname)
  const [opnameTarget, setOpnameTarget] = useState<Barang | null>(null);
  const [opnameMode, setOpnameMode] = useState<"fisik" | "selisih">("fisik");
  const [opnameInputVal, setOpnameInputVal] = useState<string>("0");
  const [opnameAlasan, setOpnameAlasan] = useState<string>(ALASAN_OPNAME_LIST[1]);
  const [opnameCatatan, setOpnameCatatan] = useState("");
  const [savingOpname, setSavingOpname] = useState(false);

  // Modal Konfirmasi Hapus
  const [deleteTarget, setDeleteTarget] = useState<Barang | null>(null);
  const [deleting, setDeleting] = useState(false);

  const statusCounts = useMemo(() => {
    const counts = { semua: snapshot.barang.length, aman: 0, menipis: 0, habis: 0 };
    for (const b of snapshot.barang) {
      counts[getStockStatus(b.stok_sekarang, b.stok_minimum)] += 1;
    }
    return counts;
  }, [snapshot.barang]);

  const filteredBarang = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.barang.filter((b) => {
      const status = getStockStatus(b.stok_sekarang, b.stok_minimum);
      if (statusFilter === "perlu_perhatian") {
        if (status === "aman") return false;
      } else if (statusFilter !== "semua" && status !== statusFilter) {
        return false;
      }
      if (kategoriFilter !== "semua" && String(b.id_kategori) !== kategoriFilter) {
        return false;
      }
      if (q) {
        const match =
          b.kode_barang.toLowerCase().includes(q) ||
          b.nama_barang.toLowerCase().includes(q) ||
          b.lokasi_simpan.toLowerCase().includes(q) ||
          (b.kategori_nama ?? "").toLowerCase().includes(q);
        if (!match) return false;
      }
      return true;
    });
  }, [snapshot.barang, search, kategoriFilter, statusFilter]);

  const openCreateModal = () => {
    setEditingBarang(null);
    setKodeBarang("");
    setNamaBarang("");
    setIdKategori(snapshot.kategori[0]?.id ?? 0);
    setSatuan("Pcs");
    setStokAwal(0);
    setStokMinimum(5);
    setLokasiSimpan("");
    setKeterangan("");
    setFormOpen(true);
  };

  const openEditModal = (barang: Barang) => {
    setEditingBarang(barang);
    setKodeBarang(barang.kode_barang);
    setNamaBarang(barang.nama_barang);
    setIdKategori(barang.id_kategori);
    setSatuan(barang.satuan);
    setStokAwal(barang.stok_sekarang);
    setStokMinimum(barang.stok_minimum);
    setLokasiSimpan(barang.lokasi_simpan);
    setKeterangan(barang.keterangan);
    setFormOpen(true);
  };

  const openQuickMasuk = (barang: Barang) => {
    setQuickMasukTarget(barang);
    setQuickMasukQty(
      Math.max(barang.stok_minimum * 2 - barang.stok_sekarang, 5)
    );
    setQuickMasukSupplier(snapshot.supplier[0]?.id ?? 0);
    setQuickMasukHarga(0);
    setQuickMasukCatatan("");
  };

  const openQuickKeluar = (barang: Barang) => {
    setQuickKeluarTarget(barang);
    setQuickKeluarQty(1);
    setQuickKeluarUnit(UNIT_PENERIMA_BPS[0]);
    setQuickKeluarPenerima("");
    setQuickKeluarCatatan("");
  };

  const openOpnameModal = (barang: Barang) => {
    setOpnameTarget(barang);
    setOpnameMode("fisik");
    setOpnameInputVal(String(barang.stok_sekarang));
    setOpnameAlasan(ALASAN_OPNAME_LIST[1]);
    setOpnameCatatan("");
  };

  const computedOpname = useMemo(() => {
    if (!opnameTarget) return { stokBaru: 0, selisih: 0, valid: false };
    const parsed = Number.parseInt(opnameInputVal, 10);
    if (Number.isNaN(parsed)) {
      return { stokBaru: opnameTarget.stok_sekarang, selisih: 0, valid: false };
    }
    const stokBaru =
      opnameMode === "fisik" ? parsed : opnameTarget.stok_sekarang + parsed;
    const selisih = stokBaru - opnameTarget.stok_sekarang;
    return {
      stokBaru,
      selisih,
      valid: stokBaru >= 0 && selisih !== 0,
    };
  }, [opnameTarget, opnameMode, opnameInputVal]);

  const handleSaveBarang = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingForm(true);
    const ok = editingBarang
      ? await actions.editBarang(editingBarang.id, {
          kode_barang: kodeBarang,
          nama_barang: namaBarang,
          id_kategori: idKategori,
          satuan,
          stok_minimum: stokMinimum,
          lokasi_simpan: lokasiSimpan,
          keterangan,
        })
      : await actions.addBarang({
          kode_barang: kodeBarang,
          nama_barang: namaBarang,
          id_kategori: idKategori,
          satuan,
          stok_sekarang: stokAwal,
          stok_minimum: stokMinimum,
          lokasi_simpan: lokasiSimpan,
          keterangan,
        });
    setSavingForm(false);
    if (ok) setFormOpen(false);
  };

  const handleQuickMasukSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickMasukTarget) return;
    setSavingQuickMasuk(true);
    const docNum = generateDocNumber(
      "PGD",
      snapshot.pengadaan.map((p) => p.nomor_dokumen)
    );
    const ok = await actions.submitPengadaan({
      nomor_dokumen: docNum,
      tanggal: toISODateLocal(),
      id_supplier: quickMasukSupplier || snapshot.supplier[0]?.id || 1,
      catatan: quickMasukCatatan,
      items: [
        {
          id_barang: quickMasukTarget.id,
          jumlah: quickMasukQty,
          harga_satuan: quickMasukHarga,
        },
      ],
    });
    setSavingQuickMasuk(false);
    if (ok) setQuickMasukTarget(null);
  };

  const handleQuickKeluarSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickKeluarTarget) return;
    setSavingQuickKeluar(true);
    const docNum = generateDocNumber(
      "BKL",
      snapshot.barangKeluar.map((k) => k.nomor_dokumen)
    );
    const ok = await actions.submitBarangKeluar({
      nomor_dokumen: docNum,
      tanggal: toISODateLocal(),
      unit_penerima: quickKeluarUnit,
      nama_penerima: quickKeluarPenerima,
      catatan: quickKeluarCatatan,
      items: [{ id_barang: quickKeluarTarget.id, jumlah: quickKeluarQty }],
    });
    setSavingQuickKeluar(false);
    if (ok) setQuickKeluarTarget(null);
  };

  const handleSaveOpname = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!opnameTarget || !computedOpname.valid) return;
    setSavingOpname(true);
    const ok = await actions.submitStockOpname({
      id_barang: opnameTarget.id,
      stok_baru: computedOpname.stokBaru,
      alasan: opnameAlasan,
      catatan: opnameCatatan,
    });
    setSavingOpname(false);
    if (ok) setOpnameTarget(null);
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    const ok = await actions.removeBarang(deleteTarget.id);
    setDeleting(false);
    if (ok) setDeleteTarget(null);
  };

  const quickKeluarOver =
    quickKeluarTarget !== null && quickKeluarQty > quickKeluarTarget.stok_sekarang;

  return (
    <div className="space-y-5">
      {/* Toolbar Pencarian, Filter & Tambah */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari kode barang, nama barang, atau lokasi..."
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition-colors focus:border-[#005BAA] focus:bg-white focus:ring-2 focus:ring-[#005BAA]/15"
              />
            </div>

            <select
              value={kategoriFilter}
              onChange={(e) => setKategoriFilter(e.target.value)}
              aria-label="Filter kategori barang"
              className="rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-sm text-slate-700 outline-none focus:border-[#005BAA]"
            >
              <option value="semua">Semua Kategori</option>
              {snapshot.kategori.map((k) => (
                <option key={k.id} value={String(k.id)}>
                  {k.nama_kategori}
                </option>
              ))}
            </select>
          </div>

          <button
            type="button"
            onClick={openCreateModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#005BAA] px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-[#004889]"
          >
            <Plus className="h-4 w-4" />
            Jenis Barang Baru
          </button>
        </div>

        {/* Filter Status Stok */}
        <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-slate-100 pt-3">
          {(
            [
              { id: "semua", label: "Semua", count: statusCounts.semua },
              { id: "aman", label: "Aman", count: statusCounts.aman },
              { id: "menipis", label: "Menipis", count: statusCounts.menipis },
              { id: "habis", label: "Habis", count: statusCounts.habis },
            ] as const
          ).map((tab) => {
            const active = statusFilter === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setStatusFilter(tab.id)}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                  active
                    ? "bg-[#0F2942] text-white"
                    : "bg-slate-100 text-slate-600 hover:bg-slate-200/80"
                }`}
              >
                <span>{tab.label}</span>
                <span
                  className={`rounded-full px-1.5 py-0.2 text-[11px] tabular-nums ${
                    active ? "bg-white/20 text-white" : "bg-white text-slate-700"
                  }`}
                >
                  {tab.count}
                </span>
              </button>
            );
          })}
          {statusFilter === "perlu_perhatian" && (
            <button
              type="button"
              onClick={() => setStatusFilter("semua")}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800"
            >
              Menipis &amp; Habis ({statusCounts.menipis + statusCounts.habis}) ×
            </button>
          )}
        </div>
      </div>

      {/* Daftar Barang — Kartu Mobile & Tabel Desktop (Aksi Vertikal Ringkas) */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        {/* Tampilan Kartu Khusus Mobile */}
        <div className="divide-y divide-slate-100 md:hidden">
          {filteredBarang.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-slate-400">
              Tidak ada barang yang cocok dengan filter pencarian.
            </div>
          ) : (
            filteredBarang.map((item) => {
              const status = getStockStatus(item.stok_sekarang, item.stok_minimum);
              return (
                <div key={item.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono-code rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                        {item.kode_barang}
                      </span>
                      <StockStatusBadge status={status} />
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label={`Edit ${item.nama_barang}`}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(item)}
                        aria-label={`Hapus ${item.nama_barang}`}
                        className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div>
                    <p className="text-sm font-bold leading-snug text-slate-900">
                      {item.nama_barang}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500">
                      {item.kategori_nama}
                      {item.lokasi_simpan ? ` • ${item.lokasi_simpan}` : ""}
                    </p>
                  </div>

                  <div className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-xs tabular-nums">
                    <span className="text-slate-500">Sisa Stok</span>
                    <div className="text-right">
                      <span
                        className={`text-sm font-bold ${
                          status === "habis"
                            ? "text-red-600"
                            : status === "menipis"
                              ? "text-amber-700"
                              : "text-slate-900"
                        }`}
                      >
                        {formatNumber(item.stok_sekarang)} {item.satuan}
                      </span>
                      <span className="ml-1.5 text-[11px] text-slate-400">
                        (Min. {formatNumber(item.stok_minimum)})
                      </span>
                    </div>
                  </div>

                  {/* Aksi Vertikal Rapi di Mobile */}
                  <div className="flex flex-col gap-1.5">
                    <button
                      type="button"
                      onClick={() => openQuickMasuk(item)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-700 active:bg-emerald-100"
                    >
                      <ArrowDownToLine className="h-3.5 w-3.5" />
                      + Stok (Barang Masuk)
                    </button>
                    <button
                      type="button"
                      disabled={item.stok_sekarang <= 0}
                      onClick={() => openQuickKeluar(item)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-semibold text-red-700 active:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ArrowUpFromLine className="h-3.5 w-3.5" />
                      - Keluar (Barang Diambil)
                    </button>
                    <button
                      type="button"
                      onClick={() => openOpnameModal(item)}
                      className="flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 active:bg-amber-100"
                    >
                      <ClipboardEdit className="h-3.5 w-3.5" />
                      Koreksi Stok Fisik
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Tampilan Tabel Khusus Tablet & Desktop dengan Kolom Aksi Stok & Kelola Terpisah */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[820px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3.5">Kode</th>
                <th className="min-w-[220px] px-4 py-3.5">Nama Barang &amp; Lokasi</th>
                <th className="px-4 py-3.5">Kategori</th>
                <th className="px-4 py-3.5 text-right">Sisa Stok</th>
                <th className="px-4 py-3.5">Status</th>
                <th className="w-40 px-4 py-3.5 text-center">Aksi Stok</th>
                <th className="w-32 border-l border-slate-200/70 px-5 py-3.5 text-center">
                  Kelola
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredBarang.length === 0 ? (
                <tr>
                  <td
                    colSpan={7}
                    className="px-5 py-12 text-center text-sm text-slate-400"
                  >
                    Tidak ada barang yang cocok dengan filter pencarian.
                  </td>
                </tr>
              ) : (
                filteredBarang.map((item) => {
                  const status = getStockStatus(
                    item.stok_sekarang,
                    item.stok_minimum
                  );
                  return (
                    <tr
                      key={item.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-5 py-4 align-top">
                        <span className="font-mono-code rounded-md bg-slate-100 px-2 py-1 text-xs font-semibold text-slate-700">
                          {item.kode_barang}
                        </span>
                      </td>
                      <td className="min-w-[220px] px-4 py-4 align-top">
                        <p className="font-semibold text-slate-900">
                          {item.nama_barang}
                        </p>
                        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs text-slate-500">
                          {item.lokasi_simpan && (
                            <span className="inline-flex items-center gap-1">
                              <MapPin className="h-3 w-3 text-slate-400" />
                              {item.lokasi_simpan}
                            </span>
                          )}
                          <span>Diperbarui {formatDateTimeID(item.updated_at)}</span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top text-xs font-medium text-slate-600">
                        {item.kategori_nama}
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top text-right tabular-nums">
                        <p>
                          <span
                            className={`text-base font-bold ${
                              status === "habis"
                                ? "text-red-600"
                                : status === "menipis"
                                  ? "text-amber-700"
                                  : "text-slate-900"
                            }`}
                          >
                            {formatNumber(item.stok_sekarang)}
                          </span>{" "}
                          <span className="text-xs text-slate-500">
                            {item.satuan}
                          </span>
                        </p>
                        <p className="text-[11px] text-slate-400">
                          Min. {formatNumber(item.stok_minimum)} {item.satuan}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-4 align-top">
                        <StockStatusBadge status={status} />
                      </td>
                      <td className="px-4 py-3.5 align-top">
                        <div className="mx-auto flex w-32 flex-col gap-2">
                          <button
                            type="button"
                            onClick={() => openQuickMasuk(item)}
                            title="Tambah stok (barang masuk)"
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                          >
                            <ArrowDownToLine className="h-3.5 w-3.5" />
                            + Stok
                          </button>
                          <button
                            type="button"
                            disabled={item.stok_sekarang <= 0}
                            onClick={() => openQuickKeluar(item)}
                            title="Kurangi stok (barang diambil)"
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 transition-colors hover:bg-red-100 disabled:cursor-not-allowed disabled:opacity-40"
                          >
                            <ArrowUpFromLine className="h-3.5 w-3.5" />
                            - Keluar
                          </button>
                          <button
                            type="button"
                            onClick={() => openOpnameModal(item)}
                            title="Koreksi stok fisik (rusak, hilang, atau selisih)"
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 transition-colors hover:bg-amber-100"
                          >
                            <ClipboardEdit className="h-3.5 w-3.5" />
                            Koreksi
                          </button>
                        </div>
                      </td>
                      <td className="border-l border-slate-100 px-5 py-3.5 align-top">
                        <div className="mx-auto flex w-24 flex-col gap-2">
                          <button
                            type="button"
                            onClick={() => openEditModal(item)}
                            title="Edit info barang"
                            aria-label={`Edit ${item.nama_barang}`}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-100 hover:text-slate-900"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(item)}
                            title="Hapus barang"
                            aria-label={`Hapus ${item.nama_barang}`}
                            className="inline-flex w-full items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 transition-colors hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Cepat: Barang Masuk */}
      <Modal
        open={Boolean(quickMasukTarget)}
        onClose={() => setQuickMasukTarget(null)}
        title="Catat Barang Masuk Cepat"
        subtitle="Stok langsung bertambah dan otomatis tercatat di Riwayat Stok."
        maxWidthClass="max-w-md"
      >
        {quickMasukTarget && (
          <form onSubmit={handleQuickMasukSubmit} className="space-y-4">
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/50 p-3.5">
              <p className="font-mono-code text-xs font-semibold text-emerald-700">
                {quickMasukTarget.kode_barang}
              </p>
              <p className="text-sm font-bold text-slate-900">
                {quickMasukTarget.nama_barang}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                Stok sekarang: <strong>{quickMasukTarget.stok_sekarang}</strong>{" "}
                &rarr; setelah ditambah:{" "}
                <strong className="text-emerald-700">
                  {quickMasukTarget.stok_sekarang + (quickMasukQty || 0)}{" "}
                  {quickMasukTarget.satuan}
                </strong>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jumlah Masuk ({quickMasukTarget.satuan}) *
                </label>
                <input
                  type="number"
                  min={1}
                  required
                  value={quickMasukQty}
                  onChange={(e) =>
                    setQuickMasukQty(Math.max(1, Number(e.target.value)))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm font-bold tabular-nums outline-none focus:border-[#005BAA]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Harga Satuan (Opsional)
                </label>
                <input
                  type="number"
                  min={0}
                  step={500}
                  value={quickMasukHarga}
                  onChange={(e) =>
                    setQuickMasukHarga(Math.max(0, Number(e.target.value)))
                  }
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm tabular-nums outline-none focus:border-[#005BAA]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Supplier *
              </label>
              <select
                required
                value={quickMasukSupplier}
                onChange={(e) => setQuickMasukSupplier(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#005BAA]"
              >
                {snapshot.supplier.map((s) => (
                  <option key={s.id} value={s.id}>
                    {s.nama_supplier}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Catatan (Opsional)
              </label>
              <input
                type="text"
                value={quickMasukCatatan}
                onChange={(e) => setQuickMasukCatatan(e.target.value)}
                placeholder="Mis. Restok rutin bulanan"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#005BAA]"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setQuickMasukTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingQuickMasuk}
                className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700 disabled:opacity-60"
              >
                {savingQuickMasuk ? "Menyimpan..." : "Simpan Barang Masuk"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Cepat: Barang Keluar */}
      <Modal
        open={Boolean(quickKeluarTarget)}
        onClose={() => setQuickKeluarTarget(null)}
        title="Catat Barang Keluar Cepat"
        subtitle="Stok langsung berkurang dan tercatat siapa tim penerimanya."
        maxWidthClass="max-w-md"
      >
        {quickKeluarTarget && (
          <form onSubmit={handleQuickKeluarSubmit} className="space-y-4">
            <div className="rounded-xl border border-red-200 bg-red-50/50 p-3.5">
              <p className="font-mono-code text-xs font-semibold text-red-700">
                {quickKeluarTarget.kode_barang}
              </p>
              <p className="text-sm font-bold text-slate-900">
                {quickKeluarTarget.nama_barang}
              </p>
              <p className="mt-0.5 text-xs text-slate-600 tabular-nums">
                Tersedia: <strong>{quickKeluarTarget.stok_sekarang}</strong>{" "}
                {quickKeluarTarget.satuan}
                {!quickKeluarOver && (
                  <>
                    {" "}
                    &rarr; sisa:{" "}
                    <strong className="text-slate-900">
                      {quickKeluarTarget.stok_sekarang - (quickKeluarQty || 0)}{" "}
                      {quickKeluarTarget.satuan}
                    </strong>
                  </>
                )}
              </p>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Jumlah Keluar ({quickKeluarTarget.satuan}) *
                </label>
                <input
                  type="number"
                  min={1}
                  max={quickKeluarTarget.stok_sekarang}
                  required
                  value={quickKeluarQty}
                  onChange={(e) =>
                    setQuickKeluarQty(Math.max(1, Number(e.target.value)))
                  }
                  className={`w-full rounded-xl border px-3 py-2 text-sm font-bold tabular-nums outline-none ${
                    quickKeluarOver
                      ? "border-red-400 bg-red-50 text-red-700"
                      : "border-slate-300 focus:border-[#005BAA]"
                  }`}
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tim / Unit Penerima *
                </label>
                <select
                  required
                  value={quickKeluarUnit}
                  onChange={(e) => setQuickKeluarUnit(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#005BAA]"
                >
                  {UNIT_PENERIMA_BPS.map((u) => (
                    <option key={u} value={u}>
                      {u}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {quickKeluarOver && (
              <p className="text-xs font-semibold text-red-600">
                Jumlah keluar melebihi sisa stok tersedia ({quickKeluarTarget.stok_sekarang}{" "}
                {quickKeluarTarget.satuan}).
              </p>
            )}

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Nama Pegawai Penerima *
              </label>
              <input
                type="text"
                required
                value={quickKeluarPenerima}
                onChange={(e) => setQuickKeluarPenerima(e.target.value)}
                placeholder="Nama pegawai yang mengambil barang"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#005BAA]"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Keperluan (Opsional)
              </label>
              <input
                type="text"
                value={quickKeluarCatatan}
                onChange={(e) => setQuickKeluarCatatan(e.target.value)}
                placeholder="Mis. Cetak kuesioner atau rapat tim"
                className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#005BAA]"
              />
            </div>

            <div className="flex justify-end gap-2 border-t border-slate-100 pt-3">
              <button
                type="button"
                onClick={() => setQuickKeluarTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingQuickKeluar || quickKeluarOver}
                className="rounded-xl bg-[#005BAA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004889] disabled:opacity-50"
              >
                {savingQuickKeluar ? "Menyimpan..." : "Simpan Barang Keluar"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Tambah / Edit Barang */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingBarang ? "Edit Informasi Barang" : "Daftarkan Jenis Barang Baru"}
        subtitle={
          editingBarang
            ? "Untuk mengubah jumlah stok, gunakan tombol + Stok, - Keluar, atau Koreksi."
            : "Tambahkan nama barang baru yang belum ada di daftar katalog kantor."
        }
        maxWidthClass="max-w-xl"
      >
        <form onSubmit={handleSaveBarang} className="space-y-4">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kode Barang *
              </label>
              <input
                type="text"
                required
                value={kodeBarang}
                onChange={(e) => setKodeBarang(e.target.value.toUpperCase())}
                placeholder="Mis. ATK-005"
                className="font-mono-code w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm uppercase outline-none focus:border-[#005BAA] focus:ring-2 focus:ring-[#005BAA]/15"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Kategori *
              </label>
              <select
                required
                value={idKategori}
                onChange={(e) => setIdKategori(Number(e.target.value))}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
              >
                {snapshot.kategori.map((k) => (
                  <option key={k.id} value={k.id}>
                    {k.nama_kategori}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nama Barang *
            </label>
            <input
              type="text"
              required
              value={namaBarang}
              onChange={(e) => setNamaBarang(e.target.value)}
              placeholder="Contoh: Kertas HVS A4 80gr (SiDU)"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#005BAA] focus:ring-2 focus:ring-[#005BAA]/15"
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Satuan *
              </label>
              <input
                type="text"
                required
                list="satuan-options"
                value={satuan}
                onChange={(e) => setSatuan(e.target.value)}
                placeholder="Rim / Pcs / Unit"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
              />
              <datalist id="satuan-options">
                {SATUAN_UMUM.map((s) => (
                  <option key={s} value={s} />
                ))}
              </datalist>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {editingBarang ? "Stok Saat Ini" : "Stok Awal"}
              </label>
              <input
                type="number"
                min={0}
                disabled={Boolean(editingBarang)}
                value={stokAwal}
                onChange={(e) => setStokAwal(Math.max(0, Number(e.target.value)))}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm tabular-nums outline-none focus:border-[#005BAA] disabled:bg-slate-100 disabled:text-slate-500"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Batas Minimum *
              </label>
              <input
                type="number"
                min={0}
                required
                value={stokMinimum}
                onChange={(e) =>
                  setStokMinimum(Math.max(0, Number(e.target.value)))
                }
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm tabular-nums outline-none focus:border-[#005BAA]"
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Lokasi Simpan
            </label>
            <input
              type="text"
              value={lokasiSimpan}
              onChange={(e) => setLokasiSimpan(e.target.value)}
              placeholder="Contoh: Gudang Utama Rak A-01"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
            />
          </div>

          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Keterangan
            </label>
            <textarea
              rows={2}
              value={keterangan}
              onChange={(e) => setKeterangan(e.target.value)}
              placeholder="Catatan ringkas..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
            />
          </div>

          <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingForm}
              className="rounded-xl bg-[#005BAA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004889] disabled:opacity-60"
            >
              {savingForm
                ? "Menyimpan..."
                : editingBarang
                  ? "Simpan Perubahan"
                  : "Simpan Barang"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Koreksi Stok Fisik */}
      <Modal
        open={Boolean(opnameTarget)}
        onClose={() => setOpnameTarget(null)}
        title="Koreksi Stok Fisik"
        subtitle="Gunakan jika jumlah barang asli di lemari/gudang berbeda dari catatan (mis. rusak, hilang, atau salah ketik)."
        maxWidthClass="max-w-lg"
      >
        {opnameTarget && (
          <form onSubmit={handleSaveOpname} className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <span className="font-mono-code text-xs font-semibold text-slate-500">
                    {opnameTarget.kode_barang}
                  </span>
                  <p className="text-sm font-bold text-slate-900">
                    {opnameTarget.nama_barang}
                  </p>
                </div>
                <div className="text-right">
                  <p className="text-[11px] font-medium text-slate-500">
                    Stok di Sistem
                  </p>
                  <p className="text-lg font-bold text-[#0F2942] tabular-nums">
                    {formatNumber(opnameTarget.stok_sekarang)}{" "}
                    <span className="text-xs font-medium text-slate-500">
                      {opnameTarget.satuan}
                    </span>
                  </p>
                </div>
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-slate-700">
                Cara Input
              </label>
              <div className="grid grid-cols-2 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-1 text-xs">
                <button
                  type="button"
                  onClick={() => {
                    setOpnameMode("fisik");
                    setOpnameInputVal(String(opnameTarget.stok_sekarang));
                  }}
                  className={`rounded-lg py-2 font-semibold transition-colors ${
                    opnameMode === "fisik"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Isi Jumlah Fisik Asli
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setOpnameMode("selisih");
                    setOpnameInputVal("0");
                  }}
                  className={`rounded-lg py-2 font-semibold transition-colors ${
                    opnameMode === "selisih"
                      ? "bg-white text-slate-900 shadow-2xs"
                      : "text-slate-500 hover:text-slate-800"
                  }`}
                >
                  Tambah / Kurang (+/-)
                </button>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                {opnameMode === "fisik"
                  ? `Stok Fisik Baru (${opnameTarget.satuan}) *`
                  : `Selisih (+/- ${opnameTarget.satuan}, mis. +5 atau -2) *`}
              </label>
              <input
                type="number"
                required
                min={opnameMode === "fisik" ? 0 : -opnameTarget.stok_sekarang}
                value={opnameInputVal}
                onChange={(e) => setOpnameInputVal(e.target.value)}
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-base font-bold tabular-nums outline-none focus:border-[#005BAA] focus:ring-2 focus:ring-[#005BAA]/15"
              />
            </div>

            <div
              className={`rounded-xl border p-3.5 text-xs ${
                computedOpname.stokBaru < 0
                  ? "border-red-200 bg-red-50 text-red-700"
                  : computedOpname.selisih === 0
                    ? "border-slate-200 bg-slate-50 text-slate-600"
                    : "border-amber-200 bg-amber-50/70 text-amber-950"
              }`}
            >
              {computedOpname.stokBaru < 0 ? (
                <p className="font-semibold">
                  Stok baru tidak boleh bernilai negatif.
                </p>
              ) : (
                <div className="flex items-center justify-between gap-2">
                  <span className="font-medium">Perubahan Tercatat:</span>
                  <div className="font-mono-code flex items-center gap-2 font-bold tabular-nums">
                    <span>{opnameTarget.stok_sekarang}</span>
                    <span>&rarr;</span>
                    <span
                      className={
                        computedOpname.selisih > 0
                          ? "text-emerald-700"
                          : computedOpname.selisih < 0
                            ? "text-red-700"
                            : "text-slate-500"
                      }
                    >
                      ({computedOpname.selisih > 0 ? "+" : ""}
                      {computedOpname.selisih})
                    </span>
                    <span>&rarr;</span>
                    <span className="text-slate-900">
                      {computedOpname.stokBaru} {opnameTarget.satuan}
                    </span>
                  </div>
                </div>
              )}
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Alasan Penyesuaian (Wajib) *
              </label>
              <select
                required
                value={opnameAlasan}
                onChange={(e) => setOpnameAlasan(e.target.value)}
                className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
              >
                {ALASAN_OPNAME_LIST.map((alasan) => (
                  <option key={alasan} value={alasan}>
                    {alasan}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Catatan Tambahan
              </label>
              <textarea
                rows={2}
                value={opnameCatatan}
                onChange={(e) => setOpnameCatatan(e.target.value)}
                placeholder="Mis. 2 botol tinta bocor saat cek gudang..."
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
              />
            </div>

            <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 pt-4">
              <button
                type="button"
                onClick={() => setOpnameTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="submit"
                disabled={savingOpname || !computedOpname.valid}
                className="rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {savingOpname ? "Menyimpan..." : "Simpan Koreksi Stok"}
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* Modal Konfirmasi Hapus */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Barang?"
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <p>
                Barang <strong>{deleteTarget.nama_barang}</strong> (
                {deleteTarget.kode_barang}) hanya dapat dihapus bila belum
                memiliki riwayat transaksi stok.
              </p>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => void handleConfirmDelete()}
                className="rounded-xl bg-red-600 px-4 py-2 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60"
              >
                {deleting ? "Menghapus..." : "Hapus"}
              </button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function BarangPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      }
    >
      <BarangPageContent />
    </Suspense>
  );
}

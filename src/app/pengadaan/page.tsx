"use client";

import React, { Suspense, useEffect, useMemo, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ArrowDownToLine,
  Eye,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import {
  formatDateID,
  formatNumber,
  formatRupiah,
  generateDocNumber,
  toISODateLocal,
} from "@/lib/utils/format";
import Modal from "@/components/ui/Modal";
import type { Pengadaan } from "@/types/inventory";

interface DraftItemRow {
  rowKey: string;
  id_barang: number;
  jumlah: number;
  harga_satuan: number;
}

function PengadaanPageContent() {
  const searchParams = useSearchParams();
  const preselectedBarangId = Number(searchParams.get("barangId") || 0);
  const { snapshot, actions } = useInventory();

  const [nomorDokumen, setNomorDokumen] = useState("");
  const [tanggal, setTanggal] = useState(() => toISODateLocal());
  const [idSupplier, setIdSupplier] = useState<number>(0);
  const [catatan, setCatatan] = useState("");
  const [rows, setRows] = useState<DraftItemRow[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [searchHistory, setSearchHistory] = useState("");
  const [detailModal, setDetailModal] = useState<Pengadaan | null>(null);

  // Auto-init default supplier, doc number, and optional preselected barang from Dashboard Low Stock Alert
  useEffect(() => {
    if (!nomorDokumen) {
      setNomorDokumen(
        generateDocNumber(
          "PGD",
          snapshot.pengadaan.map((p) => p.nomor_dokumen)
        )
      );
    }
    if (!idSupplier && snapshot.supplier.length > 0) {
      setIdSupplier(snapshot.supplier[0].id);
    }
    if (rows.length === 0 && snapshot.barang.length > 0) {
      const targetId =
        preselectedBarangId &&
        snapshot.barang.some((b) => b.id === preselectedBarangId)
          ? preselectedBarangId
          : snapshot.barang[0].id;
      const targetBarang = snapshot.barang.find((b) => b.id === targetId);
      const suggestedQty = targetBarang
        ? Math.max(targetBarang.stok_minimum * 2 - targetBarang.stok_sekarang, 5)
        : 10;

      setRows([
        {
          rowKey: `row-${Date.now()}`,
          id_barang: targetId,
          jumlah: suggestedQty,
          harga_satuan: 0,
        },
      ]);
    }
  }, [snapshot.supplier, snapshot.barang, snapshot.pengadaan, nomorDokumen, idSupplier, rows.length, preselectedBarangId]);

  const barangMap = useMemo(
    () => new Map(snapshot.barang.map((b) => [b.id, b])),
    [snapshot.barang]
  );

  const grandTotal = useMemo(
    () => rows.reduce((sum, r) => sum + r.jumlah * r.harga_satuan, 0),
    [rows]
  );

  const totalUnits = useMemo(
    () => rows.reduce((sum, r) => sum + (r.jumlah || 0), 0),
    [rows]
  );

  const filteredHistory = useMemo(() => {
    const q = searchHistory.trim().toLowerCase();
    if (!q) return snapshot.pengadaan;
    return snapshot.pengadaan.filter(
      (p) =>
        p.nomor_dokumen.toLowerCase().includes(q) ||
        (p.supplier_nama ?? "").toLowerCase().includes(q) ||
        p.catatan.toLowerCase().includes(q) ||
        p.items.some((i) => (i.nama_barang ?? "").toLowerCase().includes(q))
    );
  }, [snapshot.pengadaan, searchHistory]);

  const addRow = () => {
    const usedIds = new Set(rows.map((r) => r.id_barang));
    const nextBarang =
      snapshot.barang.find((b) => !usedIds.has(b.id)) ?? snapshot.barang[0];
    if (!nextBarang) return;
    setRows((prev) => [
      ...prev,
      {
        rowKey: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        id_barang: nextBarang.id,
        jumlah: 1,
        harga_satuan: 0,
      },
    ]);
  };

  const updateRow = (rowKey: string, patch: Partial<DraftItemRow>) => {
    setRows((prev) =>
      prev.map((r) => (r.rowKey === rowKey ? { ...r, ...patch } : r))
    );
  };

  const removeRow = (rowKey: string) => {
    setRows((prev) => prev.filter((r) => r.rowKey !== rowKey));
  };

  const regenerateDocNumber = () => {
    setNomorDokumen(
      generateDocNumber(
        "PGD",
        snapshot.pengadaan.map((p) => p.nomor_dokumen)
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rows.length) return;
    setSubmitting(true);
    const ok = await actions.submitPengadaan({
      nomor_dokumen: nomorDokumen,
      tanggal,
      id_supplier: idSupplier,
      catatan,
      items: rows.map((r) => ({
        id_barang: r.id_barang,
        jumlah: Number(r.jumlah),
        harga_satuan: Number(r.harga_satuan) || 0,
      })),
    });
    setSubmitting(false);

    if (ok) {
      setCatatan("");
      const nextNum = generateDocNumber("PGD", [
        nomorDokumen,
        ...snapshot.pengadaan.map((p) => p.nomor_dokumen),
      ]);
      setNomorDokumen(nextNum);
      if (snapshot.barang[0]) {
        setRows([
          {
            rowKey: `row-${Date.now()}`,
            id_barang: snapshot.barang[0].id,
            jumlah: 1,
            harga_satuan: 0,
          },
        ]);
      }
    }
  };

  return (
    <div className="space-y-6">
      {/* Form Catat Barang Masuk Multi-Item */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <ArrowDownToLine className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-slate-900">
                Catat Barang Masuk (Beli / Terima dari Supplier)
              </h2>
              <p className="text-xs text-slate-500">
                Stok di Daftar Barang otomatis bertambah dan langsung masuk ke Riwayat Stok.
              </p>
            </div>
          </div>
        </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            {/* Header Nota */}
            <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nomor Dokumen / Nota *
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    value={nomorDokumen}
                    onChange={(e) => setNomorDokumen(e.target.value)}
                    placeholder="PGD/202612/001"
                    className="font-mono-code w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#005BAA] focus:ring-2 focus:ring-[#005BAA]/15"
                  />
                  <button
                    type="button"
                    onClick={regenerateDocNumber}
                    title="Buat nomor otomatis"
                    className="shrink-0 rounded-xl border border-slate-200 bg-slate-50 px-2.5 text-slate-600 hover:bg-slate-100"
                  >
                    <Sparkles className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Tanggal Pengadaan *
                </label>
                <input
                  type="date"
                  required
                  value={tanggal}
                  onChange={(e) => setTanggal(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#005BAA]"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Rekanan Supplier *
                </label>
                <select
                  required
                  value={idSupplier}
                  onChange={(e) => setIdSupplier(Number(e.target.value))}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#005BAA]"
                >
                  {snapshot.supplier.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.nama_supplier}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Catatan Pengadaan
              </label>
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Mis. Pengadaan ATK triwulan IV / Nomor SPK / Keterangan penerimaan"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
              />
            </div>

            {/* Detail Baris Barang */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-wide text-slate-700">
                  Daftar Barang Masuk ({rows.length} baris)
                </h3>
                <button
                  type="button"
                  onClick={addRow}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#005BAA]/30 bg-[#005BAA]/6 px-3 py-1.5 text-xs font-semibold text-[#005BAA] transition-colors hover:bg-[#005BAA] hover:text-white"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Baris Barang
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[680px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-3.5 py-2.5">Pilih Barang</th>
                      <th className="w-28 px-3 py-2.5 text-right">Jumlah</th>
                      <th className="w-44 px-3 py-2.5 text-right">
                        Harga Satuan (Rp)
                      </th>
                      <th className="w-40 px-3 py-2.5 text-right">Subtotal</th>
                      <th className="w-12 px-2 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row) => {
                      const info = barangMap.get(row.id_barang);
                      const subtotal = (row.jumlah || 0) * (row.harga_satuan || 0);
                      return (
                        <tr key={row.rowKey}>
                          <td className="px-3.5 py-2.5">
                            <select
                              value={row.id_barang}
                              onChange={(e) =>
                                updateRow(row.rowKey, {
                                  id_barang: Number(e.target.value),
                                })
                              }
                              className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm outline-none focus:border-[#005BAA]"
                            >
                              {snapshot.barang.map((b) => (
                                <option key={b.id} value={b.id}>
                                  [{b.kode_barang}] {b.nama_barang} (Stok:{" "}
                                  {b.stok_sekarang} {b.satuan})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <input
                                type="number"
                                min={1}
                                required
                                value={row.jumlah}
                                onChange={(e) =>
                                  updateRow(row.rowKey, {
                                    jumlah: Math.max(1, Number(e.target.value)),
                                  })
                                }
                                className="w-20 rounded-lg border border-slate-200 px-2.5 py-1.5 text-right text-sm font-semibold tabular-nums outline-none focus:border-[#005BAA]"
                              />
                              <span className="text-xs text-slate-400">
                                {info?.satuan}
                              </span>
                            </div>
                          </td>
                          <td className="px-3 py-2.5">
                            <input
                              type="number"
                              min={0}
                              step={500}
                              value={row.harga_satuan}
                              onChange={(e) =>
                                updateRow(row.rowKey, {
                                  harga_satuan: Math.max(
                                    0,
                                    Number(e.target.value)
                                  ),
                                })
                              }
                              placeholder="Opsional"
                              className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-right text-sm tabular-nums outline-none focus:border-[#005BAA]"
                            />
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right text-sm font-semibold text-slate-800 tabular-nums">
                            {formatRupiah(subtotal)}
                          </td>
                          <td className="px-2 py-2.5 text-center">
                            <button
                              type="button"
                              disabled={rows.length <= 1}
                              onClick={() => removeRow(row.rowKey)}
                              aria-label="Hapus baris"
                              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-red-50 hover:text-red-600 disabled:opacity-30"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>

            <div className="flex flex-col items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50 px-4 py-3.5 sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-x-6 gap-y-1 text-sm">
                <div>
                  <span className="text-xs text-slate-500">Total Unit Masuk: </span>
                  <strong className="font-bold text-emerald-700 tabular-nums">
                    +{formatNumber(totalUnits)} unit
                  </strong>
                </div>
                <div>
                  <span className="text-xs text-slate-500">Estimasi Total Nilai: </span>
                  <strong className="font-bold text-slate-900 tabular-nums">
                    {formatRupiah(grandTotal)}
                  </strong>
                </div>
              </div>

              <button
                type="submit"
                disabled={submitting || rows.length === 0}
                className="w-full rounded-xl bg-emerald-600 px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60 sm:w-auto"
              >
                {submitting ? "Menyimpan..." : "Simpan Barang Masuk"}
              </button>
            </div>
          </form>
      </section>

      {/* Tabel Riwayat Pengadaan */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Riwayat Pengadaan (Barang Masuk)
            </h3>
            <p className="text-xs text-slate-500">
              {snapshot.pengadaan.length} dokumen pengadaan tercatat
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchHistory}
              onChange={(e) => setSearchHistory(e.target.value)}
              placeholder="Cari nomor nota, supplier, barang..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-xs text-slate-900 outline-none focus:border-[#005BAA] focus:bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Nomor Dokumen</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Supplier</th>
                <th className="px-4 py-3 text-right">Jml Jenis / Unit</th>
                <th className="px-4 py-3 text-right">Total Nilai</th>
                <th className="px-5 py-3 text-right">Detail</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredHistory.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-sm text-slate-400"
                  >
                    Belum ada riwayat pengadaan yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((p) => {
                  const sumUnits = p.items.reduce((s, i) => s + i.jumlah, 0);
                  const sumNilai = p.items.reduce(
                    (s, i) => s + i.jumlah * i.harga_satuan,
                    0
                  );
                  return (
                    <tr
                      key={p.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span className="font-mono-code rounded-md bg-emerald-50 px-2 py-1 text-xs font-semibold text-emerald-800">
                          {p.nomor_dokumen}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {formatDateID(p.tanggal)}
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {p.supplier_nama}
                        </p>
                        {p.catatan && (
                          <p className="max-w-xs truncate text-xs text-slate-500">
                            {p.catatan}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right text-xs tabular-nums">
                        <span className="font-semibold text-slate-900">
                          {p.items.length} jenis
                        </span>{" "}
                        <span className="text-emerald-700">
                          (+{formatNumber(sumUnits)} unit)
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(sumNilai)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setDetailModal(p)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Lihat Detail Nota
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>

      {/* Modal Detail Nota Pengadaan */}
      <Modal
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={`Detail Nota ${detailModal?.nomor_dokumen ?? ""}`}
        subtitle={
          detailModal
            ? `${detailModal.supplier_nama} • Tanggal ${formatDateID(detailModal.tanggal)}`
            : undefined
        }
        maxWidthClass="max-w-2xl"
      >
        {detailModal && (
          <div className="space-y-4">
            {detailModal.catatan && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <strong className="text-slate-800">Catatan:</strong>{" "}
                {detailModal.catatan}
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-2.5">Barang</th>
                    <th className="px-3 py-2.5 text-right">Jumlah</th>
                    <th className="px-3 py-2.5 text-right">Harga Satuan</th>
                    <th className="px-4 py-2.5 text-right">Subtotal</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {detailModal.items.map((item) => (
                    <tr key={item.id}>
                      <td className="px-4 py-2.5">
                        <p className="font-medium text-slate-900">
                          {item.nama_barang}
                        </p>
                        <p className="font-mono-code text-[11px] text-slate-500">
                          {item.kode_barang}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right font-semibold text-emerald-700 tabular-nums">
                        +{formatNumber(item.jumlah)} {item.satuan}
                      </td>
                      <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs text-slate-600 tabular-nums">
                        {formatRupiah(item.harga_satuan)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(item.jumlah * item.harga_satuan)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="flex items-center justify-between border-t border-slate-200 pt-3 text-sm">
              <span className="font-semibold text-slate-600">Total Nilai Nota</span>
              <span className="text-base font-bold text-[#0F2942] tabular-nums">
                {formatRupiah(
                  detailModal.items.reduce(
                    (s, i) => s + i.jumlah * i.harga_satuan,
                    0
                  )
                )}
              </span>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

export default function PengadaanPage() {
  return (
    <Suspense
      fallback={
        <div className="h-64 animate-pulse rounded-2xl border border-slate-200 bg-white" />
      }
    >
      <PengadaanPageContent />
    </Suspense>
  );
}

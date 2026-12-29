"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  AlertTriangle,
  ArrowUpFromLine,
  Eye,
  Plus,
  Search,
  Sparkles,
  Trash2,
} from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import { UNIT_PENERIMA_BPS, type BarangKeluar } from "@/types/inventory";
import {
  formatDateID,
  formatNumber,
  generateDocNumber,
  toISODateLocal,
} from "@/lib/utils/format";
import Modal from "@/components/ui/Modal";

interface DraftKeluarRow {
  rowKey: string;
  id_barang: number;
  jumlah: number;
}

export default function PengeluaranPage() {
  const { snapshot, actions } = useInventory();

  const [nomorDokumen, setNomorDokumen] = useState("");
  const [tanggal, setTanggal] = useState(() => toISODateLocal());
  const [unitPenerima, setUnitPenerima] = useState<string>(UNIT_PENERIMA_BPS[0]);
  const [namaPenerima, setNamaPenerima] = useState("");
  const [catatan, setCatatan] = useState("");
  const [rows, setRows] = useState<DraftKeluarRow[]>([]);
  const [submitting, setSubmitting] = useState(false);

  const [searchHistory, setSearchHistory] = useState("");
  const [detailModal, setDetailModal] = useState<BarangKeluar | null>(null);

  const availableBarang = useMemo(
    () => snapshot.barang.filter((b) => b.stok_sekarang > 0),
    [snapshot.barang]
  );

  const barangMap = useMemo(
    () => new Map(snapshot.barang.map((b) => [b.id, b])),
    [snapshot.barang]
  );

  useEffect(() => {
    if (!nomorDokumen) {
      setNomorDokumen(
        generateDocNumber(
          "BKL",
          snapshot.barangKeluar.map((k) => k.nomor_dokumen)
        )
      );
    }
    if (rows.length === 0 && availableBarang.length > 0) {
      setRows([
        {
          rowKey: `row-${Date.now()}`,
          id_barang: availableBarang[0].id,
          jumlah: 1,
        },
      ]);
    }
  }, [snapshot.barangKeluar, availableBarang, nomorDokumen, rows.length]);

  // Hitung total permintaan per id_barang (termasuk bila ada baris duplikat)
  const requestedByBarang = useMemo(() => {
    const map = new Map<number, number>();
    for (const r of rows) {
      map.set(r.id_barang, (map.get(r.id_barang) ?? 0) + (r.jumlah || 0));
    }
    return map;
  }, [rows]);

  const stockViolations = useMemo(() => {
    const errors: string[] = [];
    for (const [idBarang, totalQty] of requestedByBarang.entries()) {
      const b = barangMap.get(idBarang);
      if (!b) continue;
      if (totalQty > b.stok_sekarang) {
        errors.push(
          `${b.nama_barang}: diminta ${totalQty} ${b.satuan}, stok tersedia hanya ${b.stok_sekarang} ${b.satuan}.`
        );
      }
    }
    return errors;
  }, [requestedByBarang, barangMap]);

  const totalUnits = useMemo(
    () => rows.reduce((sum, r) => sum + (r.jumlah || 0), 0),
    [rows]
  );

  const filteredHistory = useMemo(() => {
    const q = searchHistory.trim().toLowerCase();
    if (!q) return snapshot.barangKeluar;
    return snapshot.barangKeluar.filter(
      (k) =>
        k.nomor_dokumen.toLowerCase().includes(q) ||
        k.unit_penerima.toLowerCase().includes(q) ||
        k.nama_penerima.toLowerCase().includes(q) ||
        k.catatan.toLowerCase().includes(q) ||
        k.items.some((i) => (i.nama_barang ?? "").toLowerCase().includes(q))
    );
  }, [snapshot.barangKeluar, searchHistory]);

  const addRow = () => {
    const usedIds = new Set(rows.map((r) => r.id_barang));
    const nextBarang =
      availableBarang.find((b) => !usedIds.has(b.id)) ?? availableBarang[0];
    if (!nextBarang) return;
    setRows((prev) => [
      ...prev,
      {
        rowKey: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        id_barang: nextBarang.id,
        jumlah: 1,
      },
    ]);
  };

  const updateRow = (rowKey: string, patch: Partial<DraftKeluarRow>) => {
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
        "BKL",
        snapshot.barangKeluar.map((k) => k.nomor_dokumen)
      )
    );
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!rows.length || stockViolations.length > 0) return;
    setSubmitting(true);
    const ok = await actions.submitBarangKeluar({
      nomor_dokumen: nomorDokumen,
      tanggal,
      unit_penerima: unitPenerima,
      nama_penerima: namaPenerima,
      catatan,
      items: rows.map((r) => ({
        id_barang: r.id_barang,
        jumlah: Number(r.jumlah),
      })),
    });
    setSubmitting(false);

    if (ok) {
      setNamaPenerima("");
      setCatatan("");
      const nextNum = generateDocNumber("BKL", [
        nomorDokumen,
        ...snapshot.barangKeluar.map((k) => k.nomor_dokumen),
      ]);
      setNomorDokumen(nextNum);
      setRows([]);
    }
  };

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-5 sm:p-6">
        <div className="mb-5 flex items-center gap-2.5 border-b border-slate-100 pb-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-red-50 text-red-600">
            <ArrowUpFromLine className="h-5 w-5" />
          </div>
          <div>
            <h2 className="text-base font-bold text-slate-900">
              Catat Barang Keluar (Pengambilan oleh Tim / Pegawai)
            </h2>
            <p className="text-xs text-slate-500">
              Jumlah keluar dicek otomatis agar tidak melebihi sisa stok yang tersedia.
            </p>
          </div>
        </div>

          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nomor Bon / Permintaan *
                </label>
                <div className="flex gap-1.5">
                  <input
                    type="text"
                    required
                    value={nomorDokumen}
                    onChange={(e) => setNomorDokumen(e.target.value)}
                    placeholder="BKL/202612/001"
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
                  Tanggal Pengeluaran *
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
                  Unit / Tim Penerima *
                </label>
                <select
                  required
                  value={unitPenerima}
                  onChange={(e) => setUnitPenerima(e.target.value)}
                  className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-[#005BAA]"
                >
                  {UNIT_PENERIMA_BPS.map((unit) => (
                    <option key={unit} value={unit}>
                      {unit}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">
                  Nama Penerima *
                </label>
                <input
                  type="text"
                  required
                  value={namaPenerima}
                  onChange={(e) => setNamaPenerima(e.target.value)}
                  placeholder="Nama pegawai penerima"
                  className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm outline-none focus:border-[#005BAA]"
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">
                Keperluan / Catatan
              </label>
              <input
                type="text"
                value={catatan}
                onChange={(e) => setCatatan(e.target.value)}
                placeholder="Mis. Kebutuhan rapat koordinasi, pencetakan publikasi, atau kegiatan survei"
                className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
              />
            </div>

            {/* Daftar Baris Barang Keluar */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold tracking-wide text-slate-700">
                  Daftar Barang Diminta ({rows.length} baris)
                </h3>
                <button
                  type="button"
                  disabled={availableBarang.length === 0}
                  onClick={addRow}
                  className="inline-flex items-center gap-1 rounded-lg border border-[#005BAA]/30 bg-[#005BAA]/6 px-3 py-1.5 text-xs font-semibold text-[#005BAA] transition-colors hover:bg-[#005BAA] hover:text-white disabled:opacity-40"
                >
                  <Plus className="h-3.5 w-3.5" />
                  Tambah Baris Barang
                </button>
              </div>

              {stockViolations.length > 0 && (
                <div className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs text-red-700">
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
                  <div className="space-y-1">
                    <p className="font-bold">Validasi Stok Tidak Memenuhi:</p>
                    <ul className="list-disc pl-4">
                      {stockViolations.map((err, i) => (
                        <li key={i}>{err}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}

              <div className="overflow-x-auto rounded-xl border border-slate-200">
                <table className="w-full min-w-[620px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                      <th className="px-3.5 py-2.5">Pilih Barang</th>
                      <th className="w-36 px-3 py-2.5 text-right">
                        Stok Tersedia
                      </th>
                      <th className="w-36 px-3 py-2.5 text-right">
                        Jumlah Keluar
                      </th>
                      <th className="w-36 px-3 py-2.5 text-right">Sisa Stok</th>
                      <th className="w-12 px-2 py-2.5" />
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {rows.map((row) => {
                      const b = barangMap.get(row.id_barang);
                      const available = b?.stok_sekarang ?? 0;
                      const totalReq = requestedByBarang.get(row.id_barang) ?? 0;
                      const overLimit = totalReq > available;
                      const sisa = available - totalReq;

                      return (
                        <tr
                          key={row.rowKey}
                          className={overLimit ? "bg-red-50/40" : undefined}
                        >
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
                              {snapshot.barang.map((item) => (
                                <option
                                  key={item.id}
                                  value={item.id}
                                  disabled={item.stok_sekarang <= 0}
                                >
                                  [{item.kode_barang}] {item.nama_barang} (Tersedia:{" "}
                                  {item.stok_sekarang} {item.satuan})
                                </option>
                              ))}
                            </select>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs font-semibold text-slate-700 tabular-nums">
                            {formatNumber(available)} {b?.satuan}
                          </td>
                          <td className="px-3 py-2.5">
                            <div className="flex items-center justify-end gap-1.5">
                              <input
                                type="number"
                                min={1}
                                max={Math.max(1, available)}
                                required
                                value={row.jumlah}
                                onChange={(e) =>
                                  updateRow(row.rowKey, {
                                    jumlah: Math.max(1, Number(e.target.value)),
                                  })
                                }
                                className={`w-20 rounded-lg border px-2.5 py-1.5 text-right text-sm font-semibold tabular-nums outline-none ${
                                  overLimit
                                    ? "border-red-400 bg-red-50 text-red-700"
                                    : "border-slate-200 focus:border-[#005BAA]"
                                }`}
                              />
                              <span className="text-xs text-slate-400">
                                {b?.satuan}
                              </span>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-3 py-2.5 text-right text-xs font-bold tabular-nums">
                            <span
                              className={
                                overLimit
                                  ? "text-red-600"
                                  : sisa <= (b?.stok_minimum ?? 0)
                                    ? "text-amber-700"
                                    : "text-emerald-700"
                              }
                            >
                              {overLimit
                                ? `Kurang ${Math.abs(sisa)}`
                                : `${formatNumber(sisa)} ${b?.satuan ?? ""}`}
                            </span>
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
              <div className="text-sm">
                <span className="text-xs text-slate-500">Total Unit Keluar: </span>
                <strong className="font-bold text-red-700 tabular-nums">
                  -{formatNumber(totalUnits)} unit
                </strong>
              </div>

              <button
                type="submit"
                disabled={
                  submitting || rows.length === 0 || stockViolations.length > 0
                }
                className="w-full rounded-xl bg-[#005BAA] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#004889] disabled:cursor-not-allowed disabled:opacity-50 sm:w-auto"
              >
                {submitting ? "Menyimpan..." : "Simpan Barang Keluar"}
              </button>
            </div>
          </form>
      </section>

      {/* Tabel Riwayat Barang Keluar */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h3 className="text-sm font-bold text-slate-900">
              Riwayat Pemakaian (Barang Keluar)
            </h3>
            <p className="text-xs text-slate-500">
              {snapshot.barangKeluar.length} dokumen bon permintaan tercatat
            </p>
          </div>
          <div className="relative w-full sm:w-72">
            <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchHistory}
              onChange={(e) => setSearchHistory(e.target.value)}
              placeholder="Cari nomor bon, unit, penerima..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-1.5 pr-3 pl-9 text-xs text-slate-900 outline-none focus:border-[#005BAA] focus:bg-white"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Nomor Bon</th>
                <th className="px-4 py-3">Tanggal</th>
                <th className="px-4 py-3">Unit / Tim Penerima</th>
                <th className="px-4 py-3">Nama Penerima</th>
                <th className="px-4 py-3 text-right">Jml Jenis / Unit</th>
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
                    Belum ada riwayat barang keluar yang sesuai.
                  </td>
                </tr>
              ) : (
                filteredHistory.map((k) => {
                  const sumUnits = k.items.reduce((s, i) => s + i.jumlah, 0);
                  return (
                    <tr
                      key={k.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5">
                        <span className="font-mono-code rounded-md bg-red-50 px-2 py-1 text-xs font-semibold text-red-700">
                          {k.nomor_dokumen}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-xs text-slate-600 tabular-nums">
                        {formatDateID(k.tanggal)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="rounded-md bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                          {k.unit_penerima}
                        </span>
                      </td>
                      <td className="px-4 py-3.5">
                        <p className="font-medium text-slate-900">
                          {k.nama_penerima}
                        </p>
                        {k.catatan && (
                          <p className="max-w-xs truncate text-xs text-slate-500">
                            {k.catatan}
                          </p>
                        )}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 text-right text-xs tabular-nums">
                        <span className="font-semibold text-slate-900">
                          {k.items.length} jenis
                        </span>{" "}
                        <span className="text-red-700">
                          (-{formatNumber(sumUnits)} unit)
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-5 py-3.5 text-right">
                        <button
                          type="button"
                          onClick={() => setDetailModal(k)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                        >
                          <Eye className="h-3.5 w-3.5" />
                          Lihat Detail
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

      {/* Modal Detail Bon Pengeluaran */}
      <Modal
        open={Boolean(detailModal)}
        onClose={() => setDetailModal(null)}
        title={`Detail Bon ${detailModal?.nomor_dokumen ?? ""}`}
        subtitle={
          detailModal
            ? `${detailModal.unit_penerima} • Penerima: ${detailModal.nama_penerima} • ${formatDateID(detailModal.tanggal)}`
            : undefined
        }
        maxWidthClass="max-w-xl"
      >
        {detailModal && (
          <div className="space-y-4">
            {detailModal.catatan && (
              <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-600">
                <strong className="text-slate-800">Keperluan:</strong>{" "}
                {detailModal.catatan}
              </div>
            )}

            <div className="overflow-x-auto rounded-xl border border-slate-200">
              <table className="w-full border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                    <th className="px-4 py-2.5">Barang</th>
                    <th className="px-4 py-2.5 text-right">Jumlah Keluar</th>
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
                      <td className="whitespace-nowrap px-4 py-2.5 text-right font-semibold text-red-700 tabular-nums">
                        -{formatNumber(item.jumlah)} {item.satuan}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}

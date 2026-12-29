"use client";

import React, { useMemo, useState } from "react";
import {
  FileSpreadsheet,
  FileText,
  RotateCcw,
} from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import { useToast } from "@/context/ToastContext";
import { getStockStatus } from "@/types/inventory";
import {
  formatDateID,
  formatDateTimeID,
  formatNumber,
  formatRupiah,
  toISODateLocal,
} from "@/lib/utils/format";
import {
  exportReportToExcel,
  exportReportToPDF,
  type ExportTableConfig,
} from "@/lib/utils/export";
import { MutasiBadge, StockStatusBadge } from "@/components/ui/Badges";

type ReportTab = "stok" | "pengadaan" | "mutasi";

export default function LaporanPage() {
  const { snapshot } = useInventory();
  const toast = useToast();

  const [activeTab, setActiveTab] = useState<ReportTab>("stok");
  const [kategoriId, setKategoriId] = useState<string>("semua");
  const [dateFrom, setDateFrom] = useState<string>("");
  const [dateTo, setDateTo] = useState<string>("");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [exportingExcel, setExportingExcel] = useState(false);

  const selectedKategoriLabel = useMemo(() => {
    if (kategoriId === "semua") return "Semua Kategori";
    return (
      snapshot.kategori.find((k) => String(k.id) === kategoriId)
        ?.nama_kategori ?? "Semua Kategori"
    );
  }, [kategoriId, snapshot.kategori]);

  const periodeLabel = useMemo(() => {
    if (dateFrom && dateTo) {
      return `Periode ${formatDateID(dateFrom)} s.d. ${formatDateID(dateTo)}`;
    }
    if (dateFrom) return `Mulai ${formatDateID(dateFrom)}`;
    if (dateTo) return `Sampai ${formatDateID(dateTo)}`;
    return "Seluruh Periode Tercatat";
  }, [dateFrom, dateTo]);

  // Data Tab 1: Stok Akhir Barang
  const stokRows = useMemo(() => {
    return snapshot.barang.filter((b) =>
      kategoriId === "semua" ? true : String(b.id_kategori) === kategoriId
    );
  }, [snapshot.barang, kategoriId]);

  // Data Tab 2: Rekap Pengadaan (Masuk) — flattened detail per baris
  const pengadaanFlatRows = useMemo(() => {
    const barangKatMap = new Map(
      snapshot.barang.map((b) => [b.id, b.id_kategori])
    );
    const result: Array<{
      key: string;
      tanggal: string;
      nomor_dokumen: string;
      supplier: string;
      kode_barang: string;
      nama_barang: string;
      jumlah: number;
      satuan: string;
      harga_satuan: number;
      subtotal: number;
    }> = [];

    for (const p of snapshot.pengadaan) {
      if (dateFrom && p.tanggal < dateFrom) continue;
      if (dateTo && p.tanggal > dateTo) continue;

      for (const item of p.items) {
        const itemKat = barangKatMap.get(item.id_barang);
        if (kategoriId !== "semua" && String(itemKat) !== kategoriId) continue;

        result.push({
          key: `${p.id}-${item.id}`,
          tanggal: p.tanggal,
          nomor_dokumen: p.nomor_dokumen,
          supplier: p.supplier_nama ?? "-",
          kode_barang: item.kode_barang ?? "-",
          nama_barang: item.nama_barang ?? "-",
          jumlah: item.jumlah,
          satuan: item.satuan ?? "Unit",
          harga_satuan: item.harga_satuan,
          subtotal: item.jumlah * item.harga_satuan,
        });
      }
    }
    return result;
  }, [snapshot.pengadaan, snapshot.barang, dateFrom, dateTo, kategoriId]);

  // Data Tab 3: Riwayat Mutasi Periode
  const mutasiRows = useMemo(() => {
    return snapshot.logMutasi.filter((log) => {
      const logDate = log.created_at.slice(0, 10);
      if (dateFrom && logDate < dateFrom) return false;
      if (dateTo && logDate > dateTo) return false;
      if (kategoriId !== "semua" && String(log.id_kategori) !== kategoriId) {
        return false;
      }
      return true;
    });
  }, [snapshot.logMutasi, dateFrom, dateTo, kategoriId]);

  const buildExportConfig = (): ExportTableConfig => {
    const stamp = toISODateLocal().replaceAll("-", "");

    if (activeTab === "stok") {
      const totalUnit = stokRows.reduce((s, b) => s + b.stok_sekarang, 0);
      const lowCount = stokRows.filter(
        (b) => getStockStatus(b.stok_sekarang, b.stok_minimum) !== "aman"
      ).length;

      return {
        filenameBase: `Laporan_Stok_Akhir_BPS_Klaten_${stamp}`,
        sheetName: "Stok Akhir Barang",
        title: "Laporan Stok Akhir Persediaan Barang",
        subtitle: `Kategori: ${selectedKategoriLabel}`,
        columns: [
          "No",
          "Kode",
          "Nama Barang",
          "Kategori",
          "Satuan",
          "Stok Akhir",
          "Stok Min.",
          "Status",
          "Lokasi Simpan",
        ],
        rows: stokRows.map((b, idx) => {
          const st = getStockStatus(b.stok_sekarang, b.stok_minimum);
          return [
            idx + 1,
            b.kode_barang,
            b.nama_barang,
            b.kategori_nama ?? "-",
            b.satuan,
            b.stok_sekarang,
            b.stok_minimum,
            st === "habis" ? "Habis" : st === "menipis" ? "Menipis" : "Aman",
            b.lokasi_simpan || "-",
          ];
        }),
        columnAlignments: {
          0: "center",
          4: "center",
          5: "center",
          6: "center",
          7: "center",
        },
        summaryLine: `Ringkasan: ${stokRows.length} jenis barang | Total ${formatNumber(totalUnit)} unit stok | ${lowCount} barang memerlukan pengadaan.`,
        orientation: "landscape",
      };
    }

    if (activeTab === "pengadaan") {
      const totalUnit = pengadaanFlatRows.reduce((s, r) => s + r.jumlah, 0);
      const totalNilai = pengadaanFlatRows.reduce((s, r) => s + r.subtotal, 0);

      return {
        filenameBase: `Laporan_Rekap_Pengadaan_BPS_Klaten_${stamp}`,
        sheetName: "Rekap Pengadaan",
        title: "Laporan Rekap Pengadaan Barang (Masuk)",
        subtitle: `${periodeLabel} | Kategori: ${selectedKategoriLabel}`,
        columns: [
          "No",
          "Tanggal",
          "No. Dokumen",
          "Supplier",
          "Kode",
          "Nama Barang",
          "Jumlah",
          "Harga Satuan",
          "Subtotal",
        ],
        rows: pengadaanFlatRows.map((r, idx) => [
          idx + 1,
          formatDateID(r.tanggal),
          r.nomor_dokumen,
          r.supplier,
          r.kode_barang,
          r.nama_barang,
          `${r.jumlah} ${r.satuan}`,
          formatRupiah(r.harga_satuan),
          formatRupiah(r.subtotal),
        ]),
        columnAlignments: {
          0: "center",
          1: "center",
          6: "center",
          7: "right",
          8: "right",
        },
        summaryLine: `Ringkasan: ${pengadaanFlatRows.length} baris pengadaan | Total ${formatNumber(totalUnit)} unit masuk | Total Nilai ${formatRupiah(totalNilai)}.`,
        orientation: "landscape",
      };
    }

    const totalMasuk = mutasiRows
      .filter((l) => l.jenis_mutasi === "masuk")
      .reduce((s, l) => s + l.jumlah_perubahan, 0);
    const totalKeluar = mutasiRows
      .filter((l) => l.jenis_mutasi === "keluar")
      .reduce((s, l) => s + Math.abs(l.jumlah_perubahan), 0);

    return {
      filenameBase: `Laporan_Mutasi_Stok_BPS_Klaten_${stamp}`,
      sheetName: "Riwayat Mutasi",
      title: "Laporan Riwayat Mutasi Stok & Audit Trail",
      subtitle: `${periodeLabel} | Kategori: ${selectedKategoriLabel}`,
      columns: [
        "No",
        "Waktu",
        "Kode",
        "Nama Barang",
        "Jenis",
        "Sebelum",
        "Perubahan",
        "Sesudah",
        "Referensi",
        "Alasan / Keterangan",
      ],
      rows: mutasiRows.map((l, idx) => [
        idx + 1,
        formatDateTimeID(l.created_at),
        l.kode_barang ?? "-",
        l.nama_barang ?? "-",
        l.jenis_mutasi === "masuk"
          ? "Masuk"
          : l.jenis_mutasi === "keluar"
            ? "Keluar"
            : "Koreksi Stok",
        l.stok_sebelum,
        l.jumlah_perubahan > 0
          ? `+${l.jumlah_perubahan}`
          : String(l.jumlah_perubahan),
        l.stok_sesudah,
        l.referensi_dokumen || "-",
        l.alasan || "-",
      ]),
      columnAlignments: {
        0: "center",
        4: "center",
        5: "center",
        6: "center",
        7: "center",
      },
      summaryLine: `Ringkasan: ${mutasiRows.length} catatan mutasi | Total Masuk +${formatNumber(totalMasuk)} unit | Total Keluar -${formatNumber(totalKeluar)} unit.`,
      orientation: "landscape",
    };
  };

  const handleExportPDF = async () => {
    setExportingPdf(true);
    try {
      await exportReportToPDF(buildExportConfig());
      toast.success("PDF berhasil diunduh", "Dokumen laporan resmi telah dibuat.");
    } catch (err) {
      toast.error(
        "Gagal mengekspor PDF",
        err instanceof Error ? err.message : "Silakan coba lagi."
      );
    } finally {
      setExportingPdf(false);
    }
  };

  const handleExportExcel = async () => {
    setExportingExcel(true);
    try {
      await exportReportToExcel(buildExportConfig());
      toast.success("Excel (.xlsx) berhasil diunduh");
    } catch (err) {
      toast.error(
        "Gagal mengekspor Excel",
        err instanceof Error ? err.message : "Silakan coba lagi."
      );
    } finally {
      setExportingExcel(false);
    }
  };

  return (
    <div className="space-y-5">
      {/* Tab Laporan + Tombol Ekspor */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4 sm:p-5">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          {/* 3 Tab Laporan */}
          <div className="flex flex-wrap gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
            {(
              [
                { id: "stok", label: "Stok Akhir Barang" },
                { id: "pengadaan", label: "Rekap Pengadaan (Masuk)" },
                { id: "mutasi", label: "Riwayat Mutasi Periode" },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                  activeTab === tab.id
                    ? "bg-[#0F2942] text-white shadow-2xs"
                    : "text-slate-600 hover:bg-white hover:text-slate-900"
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Tombol Ekspor PDF & Excel */}
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={exportingPdf}
              onClick={() => void handleExportPDF()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-red-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-red-700 disabled:opacity-60"
            >
              <FileText className="h-4 w-4" />
              {exportingPdf ? "Menyusun PDF..." : "Unduh PDF"}
            </button>
            <button
              type="button"
              disabled={exportingExcel}
              onClick={() => void handleExportExcel()}
              className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-700 disabled:opacity-60"
            >
              <FileSpreadsheet className="h-4 w-4" />
              {exportingExcel ? "Menyusun Excel..." : "Unduh Excel (.xlsx)"}
            </button>
          </div>
        </div>

        {/* Filter Periode & Kategori */}
        <div className="mt-4 grid grid-cols-1 items-end gap-3 border-t border-slate-100 pt-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Kategori Barang
            </label>
            <select
              value={kategoriId}
              onChange={(e) => setKategoriId(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none focus:border-[#005BAA]"
            >
              <option value="semua">Semua Kategori</option>
              {snapshot.kategori.map((k) => (
                <option key={k.id} value={String(k.id)}>
                  {k.nama_kategori}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Tanggal Mulai
            </label>
            <input
              type="date"
              disabled={activeTab === "stok"}
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#005BAA] disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-semibold text-slate-600">
              Tanggal Akhir
            </label>
            <input
              type="date"
              disabled={activeTab === "stok"}
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="h-10 w-full rounded-xl border border-slate-200 px-3 text-sm outline-none focus:border-[#005BAA] disabled:bg-slate-100 disabled:text-slate-400"
            />
          </div>

          <div>
            <button
              type="button"
              onClick={() => {
                setKategoriId("semua");
                setDateFrom("");
                setDateTo("");
              }}
              className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-slate-50 px-3 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Filter
            </button>
          </div>
        </div>
        {activeTab === "stok" && (
          <p className="mt-2 text-[11px] text-slate-400">
            Filter rentang tanggal hanya berlaku pada tab Rekap Pengadaan dan Riwayat Mutasi.
          </p>
        )}
      </div>

      {/* Pratinjau Tabel Laporan */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 bg-slate-50/70 px-5 py-3.5">
          <div>
            <p className="text-sm font-bold text-slate-900">
              {activeTab === "stok"
                ? "Pratinjau: Laporan Stok Akhir Barang"
                : activeTab === "pengadaan"
                  ? "Pratinjau: Laporan Rekap Pengadaan (Masuk)"
                  : "Pratinjau: Laporan Riwayat Mutasi Periode"}
            </p>
            <p className="text-xs text-slate-500">
              {activeTab === "stok"
                ? `Kategori: ${selectedKategoriLabel}`
                : `${periodeLabel} • Kategori: ${selectedKategoriLabel}`}
            </p>
          </div>
          <span className="rounded-lg bg-white px-2.5 py-1 text-xs font-semibold text-slate-600 ring-1 ring-slate-200">
            {activeTab === "stok"
              ? `${stokRows.length} barang`
              : activeTab === "pengadaan"
                ? `${pengadaanFlatRows.length} baris`
                : `${mutasiRows.length} catatan`}
          </span>
        </div>

        <div className="overflow-x-auto">
          {activeTab === "stok" && (
            <table className="w-full min-w-[780px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Kode</th>
                  <th className="px-4 py-3">Nama Barang</th>
                  <th className="px-4 py-3">Kategori</th>
                  <th className="px-4 py-3 text-right">Stok Akhir</th>
                  <th className="px-4 py-3 text-right">Minimum</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-5 py-3">Lokasi Simpan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {stokRows.map((b) => (
                  <tr key={b.id} className="hover:bg-slate-50/60">
                    <td className="font-mono-code whitespace-nowrap px-5 py-3 text-xs font-semibold text-slate-700">
                      {b.kode_barang}
                    </td>
                    <td className="px-4 py-3 font-medium text-slate-900">
                      {b.nama_barang}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-xs text-slate-600">
                      {b.kategori_nama}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                      {formatNumber(b.stok_sekarang)} {b.satuan}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-slate-500 tabular-nums">
                      {formatNumber(b.stok_minimum)} {b.satuan}
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <StockStatusBadge
                        status={getStockStatus(b.stok_sekarang, b.stok_minimum)}
                      />
                    </td>
                    <td className="px-5 py-3 text-xs text-slate-600">
                      {b.lokasi_simpan || "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {activeTab === "pengadaan" && (
            <table className="w-full min-w-[860px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Tanggal</th>
                  <th className="px-4 py-3">No. Dokumen</th>
                  <th className="px-4 py-3">Supplier</th>
                  <th className="px-4 py-3">Barang</th>
                  <th className="px-4 py-3 text-right">Jumlah</th>
                  <th className="px-4 py-3 text-right">Harga Satuan</th>
                  <th className="px-5 py-3 text-right">Subtotal</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {pengadaanFlatRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={7}
                      className="px-5 py-10 text-center text-sm text-slate-400"
                    >
                      Tidak ada transaksi pengadaan pada periode/kategori ini.
                    </td>
                  </tr>
                ) : (
                  pengadaanFlatRows.map((r) => (
                    <tr key={r.key} className="hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-600 tabular-nums">
                        {formatDateID(r.tanggal)}
                      </td>
                      <td className="font-mono-code whitespace-nowrap px-4 py-3 text-xs font-semibold text-emerald-800">
                        {r.nomor_dokumen}
                      </td>
                      <td className="px-4 py-3 text-xs text-slate-700">
                        {r.supplier}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {r.nama_barang}
                        </p>
                        <p className="font-mono-code text-[11px] text-slate-500">
                          {r.kode_barang}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-semibold text-emerald-700 tabular-nums">
                        +{formatNumber(r.jumlah)} {r.satuan}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-slate-600 tabular-nums">
                        {formatRupiah(r.harga_satuan)}
                      </td>
                      <td className="whitespace-nowrap px-5 py-3 text-right font-semibold text-slate-900 tabular-nums">
                        {formatRupiah(r.subtotal)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}

          {activeTab === "mutasi" && (
            <table className="w-full min-w-[880px] border-collapse text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-xs font-semibold text-slate-600">
                  <th className="px-5 py-3">Waktu</th>
                  <th className="px-4 py-3">Barang</th>
                  <th className="px-4 py-3">Jenis</th>
                  <th className="px-4 py-3 text-right">Sebelum</th>
                  <th className="px-4 py-3 text-right">Perubahan</th>
                  <th className="px-4 py-3 text-right">Sesudah</th>
                  <th className="px-4 py-3">Referensi</th>
                  <th className="px-5 py-3">Alasan</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {mutasiRows.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-5 py-10 text-center text-sm text-slate-400"
                    >
                      Tidak ada riwayat mutasi pada periode/kategori ini.
                    </td>
                  </tr>
                ) : (
                  mutasiRows.map((l) => (
                    <tr key={l.id} className="hover:bg-slate-50/60">
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-500 tabular-nums">
                        {formatDateTimeID(l.created_at)}
                      </td>
                      <td className="px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {l.nama_barang}
                        </p>
                        <p className="font-mono-code text-[11px] text-slate-500">
                          {l.kode_barang}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <MutasiBadge jenis={l.jenis_mutasi} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right text-xs text-slate-500 tabular-nums">
                        {formatNumber(l.stok_sebelum)}
                      </td>
                      <td className="font-mono-code whitespace-nowrap px-4 py-3 text-right text-xs font-bold tabular-nums">
                        <span
                          className={
                            l.jumlah_perubahan > 0
                              ? "text-emerald-700"
                              : "text-red-700"
                          }
                        >
                          {l.jumlah_perubahan > 0
                            ? `+${l.jumlah_perubahan}`
                            : l.jumlah_perubahan}
                        </span>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-bold text-slate-900 tabular-nums">
                        {formatNumber(l.stok_sesudah)}
                      </td>
                      <td className="font-mono-code whitespace-nowrap px-4 py-3 text-xs text-slate-700">
                        {l.referensi_dokumen}
                      </td>
                      <td className="max-w-xs truncate px-5 py-3 text-xs text-slate-600">
                        {l.alasan}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          )}
        </div>
      </div>
    </div>
  );
}

"use client";

import React, { useMemo, useState } from "react";
import { ArrowRight, Filter, RotateCcw, Search } from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import type { JenisMutasi } from "@/types/inventory";
import { formatDateTimeID, formatNumber } from "@/lib/utils/format";
import { MutasiBadge } from "@/components/ui/Badges";

export default function MutasiPage() {
  const { snapshot } = useInventory();

  const [search, setSearch] = useState("");
  const [jenisFilter, setJenisFilter] = useState<"semua" | JenisMutasi>("semua");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return snapshot.logMutasi.filter((log) => {
      if (jenisFilter !== "semua" && log.jenis_mutasi !== jenisFilter) {
        return false;
      }
      const logDate = log.created_at.slice(0, 10);
      if (dateFrom && logDate < dateFrom) return false;
      if (dateTo && logDate > dateTo) return false;
      if (q) {
        const hit =
          (log.nama_barang ?? "").toLowerCase().includes(q) ||
          (log.kode_barang ?? "").toLowerCase().includes(q) ||
          log.referensi_dokumen.toLowerCase().includes(q) ||
          log.alasan.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [snapshot.logMutasi, search, jenisFilter, dateFrom, dateTo]);

  const summary = useMemo(() => {
    let masuk = 0;
    let keluar = 0;
    let opnameCount = 0;
    for (const l of filteredLogs) {
      if (l.jenis_mutasi === "masuk") masuk += Math.abs(l.jumlah_perubahan);
      else if (l.jenis_mutasi === "keluar") keluar += Math.abs(l.jumlah_perubahan);
      else opnameCount += 1;
    }
    return { masuk, keluar, opnameCount };
  }, [filteredLogs]);

  const resetFilters = () => {
    setSearch("");
    setJenisFilter("semua");
    setDateFrom("");
    setDateTo("");
  };

  return (
    <div className="space-y-5">
      {/* Kartu Ringkasan Filter Aktif */}
      <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-3">
        <div className="rounded-xl border border-emerald-200/80 bg-white px-4 py-3.5">
          <p className="text-xs font-semibold text-slate-500">
            Total Unit Masuk (Filter)
          </p>
          <p className="mt-1 text-2xl font-bold text-emerald-700 tabular-nums">
            +{formatNumber(summary.masuk)}
          </p>
        </div>
        <div className="rounded-xl border border-red-200/80 bg-white px-4 py-3.5">
          <p className="text-xs font-semibold text-slate-500">
            Total Unit Keluar (Filter)
          </p>
          <p className="mt-1 text-2xl font-bold text-red-700 tabular-nums">
            -{formatNumber(summary.keluar)}
          </p>
        </div>
        <div className="rounded-xl border border-amber-200/80 bg-white px-4 py-3.5">
          <p className="text-xs font-semibold text-slate-500">
            Koreksi Stok Fisik
          </p>
          <p className="mt-1 text-2xl font-bold text-amber-700 tabular-nums">
            {formatNumber(summary.opnameCount)}{" "}
            <span className="text-xs font-medium text-slate-500">catatan</span>
          </p>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200 bg-white p-4">
        <div className="grid grid-cols-1 gap-3 md:grid-cols-12">
          <div className="relative md:col-span-4">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari nama barang, kode, dokumen, alasan..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50/70 py-2 pr-3 pl-10 text-sm outline-none focus:border-[#005BAA] focus:bg-white"
            />
          </div>

          <div className="md:col-span-3">
            <div className="relative">
              <Filter className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <select
                value={jenisFilter}
                onChange={(e) =>
                  setJenisFilter(e.target.value as "semua" | JenisMutasi)
                }
                aria-label="Filter jenis mutasi"
                className="w-full rounded-xl border border-slate-200 bg-white py-2 pr-3 pl-9 text-sm outline-none focus:border-[#005BAA]"
              >
                <option value="semua">Semua Jenis Mutasi</option>
                <option value="masuk">Barang Masuk</option>
                <option value="keluar">Barang Keluar</option>
                <option value="penyesuaian_manual">Koreksi Stok Fisik</option>
              </select>
            </div>
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              aria-label="Tanggal mulai"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#005BAA]"
            />
          </div>

          <div className="md:col-span-2">
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              aria-label="Tanggal akhir"
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-700 outline-none focus:border-[#005BAA]"
            />
          </div>

          <div className="md:col-span-1">
            <button
              type="button"
              onClick={resetFilters}
              title="Reset filter"
              className="flex h-full w-full items-center justify-center gap-1 rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span className="md:hidden">Reset Filter</span>
            </button>
          </div>
        </div>
      </div>

      {/* Riwayat Mutasi — Kartu Mobile & Tabel Desktop */}
      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="border-b border-slate-200 px-4 py-3.5 text-xs font-medium text-slate-500 sm:px-5">
          Menampilkan
          <strong className="mx-1.5 font-bold text-slate-900 tabular-nums">
            {filteredLogs.length}
          </strong>
          catatan mutasi stok kronologis (terbaru di atas)
        </div>

        {/* Kartu Khusus Mobile */}
        <div className="divide-y divide-slate-100 md:hidden">
          {filteredLogs.length === 0 ? (
            <div className="px-4 py-12 text-center text-sm text-slate-400">
              Tidak ada riwayat mutasi untuk filter yang dipilih.
            </div>
          ) : (
            filteredLogs.map((log) => {
              const isPos = log.jumlah_perubahan > 0;
              return (
                <div key={log.id} className="space-y-2.5 p-4">
                  <div className="flex items-start justify-between gap-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold leading-snug text-slate-900">
                        {log.nama_barang}
                      </p>
                      <p className="font-mono-code mt-0.5 text-[11px] text-slate-500">
                        {log.kode_barang} • {formatDateTimeID(log.created_at)}
                      </p>
                    </div>
                    <div className="shrink-0">
                      <MutasiBadge jenis={log.jenis_mutasi} />
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-slate-50 px-3 py-2 text-xs tabular-nums">
                    <div className="inline-flex items-center gap-1.5">
                      <span className="text-slate-500">
                        {formatNumber(log.stok_sebelum)}
                      </span>
                      <ArrowRight className="h-3 w-3 text-slate-400" />
                      <span
                        className={`font-mono-code rounded px-1.5 py-0.5 font-bold ${
                          log.jenis_mutasi === "penyesuaian_manual"
                            ? "bg-amber-100 text-amber-800"
                            : isPos
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-red-100 text-red-700"
                        }`}
                      >
                        {isPos
                          ? `+${formatNumber(log.jumlah_perubahan)}`
                          : formatNumber(log.jumlah_perubahan)}
                      </span>
                      <ArrowRight className="h-3 w-3 text-slate-400" />
                      <span className="font-bold text-slate-900">
                        {formatNumber(log.stok_sesudah)} {log.satuan}
                      </span>
                    </div>
                    {log.referensi_dokumen && (
                      <span className="font-mono-code rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                        {log.referensi_dokumen}
                      </span>
                    )}
                  </div>

                  <div className="text-xs leading-relaxed text-slate-600">
                    <p>{log.alasan || "-"}</p>
                    {log.created_by_nama && (
                      <p className="mt-0.5 text-[11px] text-slate-400">
                        Oleh: {log.created_by_nama}
                      </p>
                    )}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Tabel Khusus Tablet & Desktop */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[880px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3.5">Waktu</th>
                <th className="min-w-[210px] px-4 py-3.5">Barang</th>
                <th className="px-4 py-3.5">Jenis Mutasi</th>
                <th className="px-4 py-3.5">Alur Stok (Sebelum &rarr; Sesudah)</th>
                <th className="px-4 py-3.5">Referensi</th>
                <th className="px-5 py-3.5">Alasan / Keterangan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-12 text-center text-sm text-slate-400"
                  >
                    Tidak ada riwayat mutasi untuk filter yang dipilih.
                  </td>
                </tr>
              ) : (
                filteredLogs.map((log) => {
                  const isPos = log.jumlah_perubahan > 0;
                  return (
                    <tr
                      key={log.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-5 py-3.5 text-xs text-slate-500 tabular-nums">
                        {formatDateTimeID(log.created_at)}
                      </td>
                      <td className="min-w-[210px] px-4 py-3.5">
                        <p className="font-semibold text-slate-900">
                          {log.nama_barang}
                        </p>
                        <p className="font-mono-code text-[11px] text-slate-500">
                          {log.kode_barang}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <MutasiBadge jenis={log.jenis_mutasi} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 tabular-nums">
                        <div className="inline-flex items-center gap-1.5 text-xs">
                          <span className="rounded bg-slate-100 px-2 py-0.5 font-medium text-slate-600">
                            {formatNumber(log.stok_sebelum)}
                          </span>
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <span
                            className={`font-mono-code rounded px-2 py-0.5 font-bold ${
                              log.jenis_mutasi === "penyesuaian_manual"
                                ? "bg-amber-50 text-amber-800"
                                : isPos
                                  ? "bg-emerald-50 text-emerald-700"
                                  : "bg-red-50 text-red-700"
                            }`}
                          >
                            {isPos
                              ? `+${formatNumber(log.jumlah_perubahan)}`
                              : formatNumber(log.jumlah_perubahan)}
                          </span>
                          <ArrowRight className="h-3 w-3 text-slate-400" />
                          <span className="font-bold text-slate-900">
                            {formatNumber(log.stok_sesudah)} {log.satuan}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span className="font-mono-code rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {log.referensi_dokumen || "-"}
                        </span>
                      </td>
                      <td className="max-w-sm px-5 py-3.5 text-xs leading-relaxed text-slate-600">
                        <p>{log.alasan || "-"}</p>
                        {log.created_by_nama && (
                          <p className="mt-0.5 text-[11px] text-slate-400">
                            Oleh: {log.created_by_nama}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

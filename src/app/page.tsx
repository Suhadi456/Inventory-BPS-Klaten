"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import {
  AlertTriangle,
  ArrowDownToLine,
  ArrowRight,
  ArrowUpFromLine,
  Boxes,
  CheckCircle2,
  ClipboardCheck,
  FileSpreadsheet,
  Package,
  Repeat,
} from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import { getStockStatus } from "@/types/inventory";
import {
  formatDateTimeID,
  formatNumber,
  getMonthKey,
  getMonthShortLabel,
} from "@/lib/utils/format";
import { MutasiBadge, StockStatusBadge } from "@/components/ui/Badges";
import type { MonthlyChartPoint } from "@/components/dashboard/MonthlyFlowChart";

const MonthlyFlowChart = dynamic(
  () => import("@/components/dashboard/MonthlyFlowChart"),
  {
    ssr: false,
    loading: () => (
      <div className="h-[275px] w-full animate-pulse rounded-xl bg-slate-100/80" />
    ),
  }
);

export default function DashboardPage() {
  const { snapshot, loadingData } = useInventory();
  const [chartRange, setChartRange] = useState<6 | 12>(6);

  const metrics = useMemo(() => {
    const totalJenis = snapshot.barang.length;
    const totalUnit = snapshot.barang.reduce((sum, b) => sum + b.stok_sekarang, 0);

    const lowStockItems = snapshot.barang
      .filter((b) => getStockStatus(b.stok_sekarang, b.stok_minimum) !== "aman")
      .sort((a, b) => {
        if (a.stok_sekarang === 0 && b.stok_sekarang > 0) return -1;
        if (b.stok_sekarang === 0 && a.stok_sekarang > 0) return 1;
        return a.stok_sekarang - a.stok_minimum - (b.stok_sekarang - b.stok_minimum);
      });

    const habisCount = lowStockItems.filter((b) => b.stok_sekarang <= 0).length;
    const menipisCount = lowStockItems.length - habisCount;

    const currentMonthKey = getMonthKey(new Date().toISOString());
    const pgdBulanIni = snapshot.pengadaan.filter(
      (p) => getMonthKey(p.tanggal) === currentMonthKey
    ).length;
    const bklBulanIni = snapshot.barangKeluar.filter(
      (k) => getMonthKey(k.tanggal) === currentMonthKey
    ).length;
    const opnameBulanIni = snapshot.logMutasi.filter(
      (l) =>
        l.jenis_mutasi === "penyesuaian_manual" &&
        getMonthKey(l.created_at) === currentMonthKey
    ).length;

    return {
      totalJenis,
      totalUnit,
      lowStockItems,
      habisCount,
      menipisCount,
      transaksiBulanIni: pgdBulanIni + bklBulanIni + opnameBulanIni,
      pgdBulanIni,
      bklBulanIni,
    };
  }, [snapshot]);

  const monthlyChartData: MonthlyChartPoint[] = useMemo(() => {
    const buckets = new Map<string, MonthlyChartPoint>();
    const now = new Date();
    for (let i = chartRange - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      buckets.set(key, {
        monthKey: key,
        label: getMonthShortLabel(key),
        masuk: 0,
        keluar: 0,
      });
    }

    for (const p of snapshot.pengadaan) {
      const key = getMonthKey(p.tanggal);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.masuk += p.items.reduce((sum, item) => sum + item.jumlah, 0);
      }
    }

    for (const k of snapshot.barangKeluar) {
      const key = getMonthKey(k.tanggal);
      const bucket = buckets.get(key);
      if (bucket) {
        bucket.keluar += k.items.reduce((sum, item) => sum + item.jumlah, 0);
      }
    }

    return Array.from(buckets.values());
  }, [snapshot.pengadaan, snapshot.barangKeluar, chartRange]);

  const recentMutations = useMemo(
    () => snapshot.logMutasi.slice(0, 5),
    [snapshot.logMutasi]
  );

  return (
    <div className="space-y-6">
      {/* Pintasan Cepat Khusus Admin */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            Ringkasan Persediaan Kantor
          </h2>
          <p className="text-xs text-slate-500">
            Pantau ketersediaan stok, peringatan menipis, dan pergerakan barang harian.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            href="/pengadaan"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:border-emerald-300 hover:bg-emerald-50/50"
          >
            <ArrowDownToLine className="h-3.5 w-3.5 text-emerald-600" />
            Catat Barang Masuk
          </Link>
          <Link
            href="/pengeluaran"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:border-red-300 hover:bg-red-50/50"
          >
            <ArrowUpFromLine className="h-3.5 w-3.5 text-red-600" />
            Catat Barang Keluar
          </Link>
          <Link
            href="/barang"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-800 shadow-2xs transition-colors hover:border-amber-300 hover:bg-amber-50/50"
          >
            <ClipboardCheck className="h-3.5 w-3.5 text-amber-600" />
            Daftar Barang
          </Link>
          <Link
            href="/laporan"
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0F2942] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#173a5c]"
          >
            <FileSpreadsheet className="h-3.5 w-3.5" />
            Unduh Laporan
          </Link>
        </div>
      </div>

      {/* 4 Kartu KPI Utama */}
      <section className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Link
          href="/barang"
          className="group rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Total Jenis Barang
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {loadingData ? "—" : formatNumber(metrics.totalJenis)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                Tersebar di {snapshot.kategori.length} kategori aktif
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-sky-50 text-[#005BAA]">
              <Package className="h-5 w-5" />
            </div>
          </div>
        </Link>

        <Link
          href="/barang"
          className="group rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Total Unit Stok
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {loadingData ? "—" : formatNumber(metrics.totalUnit)}
              </p>
              <p className="mt-1.5 text-xs text-emerald-700">
                {metrics.totalJenis - metrics.lowStockItems.length} item dalam kondisi aman
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600">
              <Boxes className="h-5 w-5" />
            </div>
          </div>
        </Link>

        <Link
          href="/barang?status=perlu_perhatian"
          className={`group rounded-2xl border p-5 transition-colors ${
            metrics.habisCount > 0
              ? "border-red-200 bg-red-50/40 hover:border-red-300"
              : metrics.menipisCount > 0
                ? "border-amber-200 bg-amber-50/40 hover:border-amber-300"
                : "border-slate-200 bg-white hover:border-slate-300"
          }`}
        >
          <div className="flex items-start justify-between">
            <div>
              <p
                className={`text-xs font-semibold ${
                  metrics.habisCount > 0
                    ? "text-red-700"
                    : metrics.menipisCount > 0
                      ? "text-amber-800"
                      : "text-slate-500"
                }`}
              >
                Stok Menipis / Habis
              </p>
              <p
                className={`mt-2 text-3xl font-bold tracking-tight tabular-nums ${
                  metrics.habisCount > 0
                    ? "text-red-700"
                    : metrics.menipisCount > 0
                      ? "text-amber-700"
                      : "text-slate-900"
                }`}
              >
                {loadingData ? "—" : formatNumber(metrics.lowStockItems.length)}
              </p>
              <p className="mt-1.5 text-xs text-slate-600">
                {metrics.habisCount} habis, {metrics.menipisCount} menipis
              </p>
            </div>
            <div
              className={`flex h-10 w-10 items-center justify-center rounded-xl ${
                metrics.habisCount > 0
                  ? "bg-red-100 text-red-600"
                  : metrics.menipisCount > 0
                    ? "bg-amber-100 text-amber-700"
                    : "bg-slate-100 text-slate-600"
              }`}
            >
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
        </Link>

        <Link
          href="/mutasi"
          className="group rounded-2xl border border-slate-200 bg-white p-5 transition-colors hover:border-slate-300"
        >
          <div className="flex items-start justify-between">
            <div>
              <p className="text-xs font-semibold text-slate-500">
                Total Transaksi Bulan Ini
              </p>
              <p className="mt-2 text-3xl font-bold tracking-tight text-slate-900 tabular-nums">
                {loadingData ? "—" : formatNumber(metrics.transaksiBulanIni)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {metrics.pgdBulanIni} pengadaan, {metrics.bklBulanIni} pemakaian
              </p>
            </div>
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
              <Repeat className="h-5 w-5" />
            </div>
          </div>
        </Link>
      </section>

      {/* Grafik Perbandingan & Panel Peringatan Stok Menipis */}
      <section className="grid grid-cols-1 gap-5 xl:grid-cols-12">
        {/* Grafik Batang Recharts */}
        <div className="rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-sm font-bold text-slate-900">
                Perbandingan Barang Masuk vs Barang Keluar
              </h3>
              <p className="text-xs text-slate-500">
                Akumulasi total unit persediaan masuk dan keluar per bulan
              </p>
            </div>
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-xs">
              <button
                type="button"
                onClick={() => setChartRange(6)}
                className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                  chartRange === 6
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                6 Bulan
              </button>
              <button
                type="button"
                onClick={() => setChartRange(12)}
                className={`rounded-md px-2.5 py-1 font-semibold transition-colors ${
                  chartRange === 12
                    ? "bg-white text-slate-900 shadow-2xs"
                    : "text-slate-500 hover:text-slate-800"
                }`}
              >
                12 Bulan
              </button>
            </div>
          </div>

          <MonthlyFlowChart data={monthlyChartData} />
        </div>

        {/* Panel Peringatan Stok Menipis */}
        <div className="flex flex-col rounded-2xl border border-slate-200 bg-white p-5 xl:col-span-5">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-bold text-slate-900">
                Peringatan Stok Menipis
                {metrics.lowStockItems.length > 0 && (
                  <span className="rounded-full bg-red-100 px-2 py-0.5 text-xs font-bold text-red-700 tabular-nums">
                    {metrics.lowStockItems.length}
                  </span>
                )}
              </h3>
              <p className="text-xs text-slate-500">
                Barang dengan stok saat ini &le; batas minimum
              </p>
            </div>
            <Link
              href="/barang?status=perlu_perhatian"
              className="text-xs font-semibold text-[#005BAA] hover:underline"
            >
              Lihat semua
            </Link>
          </div>

          {metrics.lowStockItems.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-emerald-200 bg-emerald-50/40 px-4 py-10 text-center">
              <CheckCircle2 className="h-9 w-9 text-emerald-600" />
              <p className="mt-2 text-sm font-semibold text-emerald-900">
                Semua stok dalam batas aman
              </p>
              <p className="mt-0.5 text-xs text-emerald-700">
                Tidak ada barang yang berada di bawah batas minimum saat ini.
              </p>
            </div>
          ) : (
            <div className="flex-1 divide-y divide-slate-100 overflow-y-auto pr-1">
              {metrics.lowStockItems.slice(0, 6).map((item) => {
                const status = getStockStatus(item.stok_sekarang, item.stok_minimum);
                return (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-3 py-3 first:pt-0 last:pb-0"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-mono-code text-[11px] font-semibold text-slate-500">
                          {item.kode_barang}
                        </span>
                        <StockStatusBadge status={status} />
                      </div>
                      <p className="mt-0.5 truncate text-sm font-semibold text-slate-900">
                        {item.nama_barang}
                      </p>
                      <p className="text-xs text-slate-500 tabular-nums">
                        Sisa{" "}
                        <span
                          className={`font-bold ${
                            status === "habis" ? "text-red-600" : "text-amber-700"
                          }`}
                        >
                          {item.stok_sekarang} {item.satuan}
                        </span>{" "}
                        (min. {item.stok_minimum} {item.satuan})
                      </p>
                    </div>

                    <Link
                      href={`/pengadaan?barangId=${item.id}`}
                      className="shrink-0 rounded-lg border border-[#005BAA]/25 bg-[#005BAA]/6 px-2.5 py-1.5 text-xs font-semibold text-[#005BAA] transition-colors hover:bg-[#005BAA] hover:text-white"
                    >
                      + Tambah Stok
                    </Link>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

      {/* 5 Aktivitas Mutasi Stok Terbaru */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 px-4 py-4 sm:px-5">
          <div className="min-w-0">
            <h3 className="text-sm font-bold text-slate-900">
              5 Aktivitas Mutasi Stok Terbaru
            </h3>
            <p className="text-xs text-slate-500">
              Catatan perubahan stok terbaru dari barang masuk, keluar, dan koreksi stok
            </p>
          </div>
          <Link
            href="/mutasi"
            className="inline-flex shrink-0 items-center gap-1 text-xs font-semibold text-[#005BAA] hover:underline"
          >
            Lihat semua
            <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>

        {/* Tampilan Kartu Rapi Khusus Mobile */}
        <div className="divide-y divide-slate-100 md:hidden">
          {recentMutations.length === 0 ? (
            <div className="px-4 py-10 text-center text-sm text-slate-400">
              Belum ada riwayat mutasi stok.
            </div>
          ) : (
            recentMutations.map((log) => {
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
                    <div className="flex items-center gap-1.5">
                      <span className="text-slate-500">{log.stok_sebelum}</span>
                      <span className="text-slate-400">&rarr;</span>
                      <span
                        className={`font-mono-code rounded px-1.5 py-0.5 font-bold ${
                          log.jenis_mutasi === "penyesuaian_manual"
                            ? "bg-amber-100 text-amber-800"
                            : isPos
                              ? "bg-emerald-100 text-emerald-700"
                              : "bg-red-100 text-red-700"
                        }`}
                      >
                        {isPos ? `+${log.jumlah_perubahan}` : log.jumlah_perubahan}
                      </span>
                      <span className="text-slate-400">&rarr;</span>
                      <span className="font-bold text-slate-900">
                        {log.stok_sesudah} {log.satuan}
                      </span>
                    </div>
                    {log.referensi_dokumen && (
                      <span className="font-mono-code rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-600 ring-1 ring-slate-200">
                        {log.referensi_dokumen}
                      </span>
                    )}
                  </div>

                  {log.alasan && (
                    <p className="text-xs leading-relaxed text-slate-600">
                      {log.alasan}
                    </p>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Tampilan Tabel Khusus Tablet & Desktop */}
        <div className="hidden overflow-x-auto md:block">
          <table className="w-full min-w-[780px] border-collapse text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-semibold text-slate-600">
                <th className="px-5 py-3">Waktu</th>
                <th className="min-w-[210px] px-4 py-3">Barang</th>
                <th className="px-4 py-3">Jenis</th>
                <th className="px-4 py-3">Perubahan Stok</th>
                <th className="px-4 py-3">Referensi</th>
                <th className="px-5 py-3">Keterangan / Alasan</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentMutations.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-5 py-10 text-center text-sm text-slate-400"
                  >
                    Belum ada riwayat mutasi stok.
                  </td>
                </tr>
              ) : (
                recentMutations.map((log) => {
                  const isPos = log.jumlah_perubahan > 0;
                  return (
                    <tr
                      key={log.id}
                      className="transition-colors hover:bg-slate-50/70"
                    >
                      <td className="whitespace-nowrap px-5 py-3 text-xs text-slate-500 tabular-nums">
                        {formatDateTimeID(log.created_at)}
                      </td>
                      <td className="min-w-[210px] px-4 py-3">
                        <p className="font-medium text-slate-900">
                          {log.nama_barang}
                        </p>
                        <p className="font-mono-code text-[11px] text-slate-500">
                          {log.kode_barang}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <MutasiBadge jenis={log.jenis_mutasi} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 tabular-nums">
                        <div className="flex items-center gap-2 text-xs">
                          <span className="text-slate-500">
                            {log.stok_sebelum}
                          </span>
                          <span
                            className={`font-mono-code rounded px-1.5 py-0.5 font-bold ${
                              isPos
                                ? "bg-emerald-50 text-emerald-700"
                                : "bg-red-50 text-red-700"
                            }`}
                          >
                            {isPos
                              ? `+${log.jumlah_perubahan}`
                              : log.jumlah_perubahan}
                          </span>
                          <span className="font-bold text-slate-900">
                            {log.stok_sesudah} {log.satuan}
                          </span>
                        </div>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span className="font-mono-code rounded bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-700">
                          {log.referensi_dokumen || "-"}
                        </span>
                      </td>
                      <td className="max-w-xs truncate px-5 py-3 text-xs text-slate-600">
                        {log.alasan || "-"}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}

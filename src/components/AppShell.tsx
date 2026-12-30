"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  FileSpreadsheet,
  History,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  RefreshCw,
  Settings,
  X,
} from "lucide-react";
import { useInventory } from "@/context/InventoryContext";

interface NavItem {
  href: string;
  label: string;
  shortLabel: string;
  icon: React.ComponentType<{ className?: string }>;
}

const NAV_ITEMS: NavItem[] = [
  { href: "/", label: "Beranda", shortLabel: "Beranda", icon: LayoutDashboard },
  { href: "/barang", label: "Daftar Barang", shortLabel: "Barang", icon: Package },
  {
    href: "/pengadaan",
    label: "Barang Masuk",
    shortLabel: "Masuk",
    icon: ArrowDownToLine,
  },
  {
    href: "/pengeluaran",
    label: "Barang Keluar",
    shortLabel: "Keluar",
    icon: ArrowUpFromLine,
  },
  { href: "/mutasi", label: "Riwayat Stok", shortLabel: "Riwayat", icon: History },
  {
    href: "/laporan",
    label: "Laporan",
    shortLabel: "Laporan",
    icon: FileSpreadsheet,
  },
  { href: "/master", label: "Pengaturan", shortLabel: "Atur", icon: Settings },
];

const PAGE_META: Record<string, { title: string; subtitle: string }> = {
  "/": {
    title: "Beranda",
    subtitle: "Ringkasan stok, peringatan barang menipis, dan arus keluar-masuk",
  },
  "/barang": {
    title: "Daftar Barang",
    subtitle: "Lihat sisa stok, catat cepat barang masuk/keluar, atau sesuaikan stok fisik",
  },
  "/pengadaan": {
    title: "Barang Masuk",
    subtitle: "Catat pembelian atau penerimaan barang dari supplier (bisa banyak barang sekaligus)",
  },
  "/pengeluaran": {
    title: "Barang Keluar",
    subtitle: "Catat pengambilan barang oleh tim/pegawai dengan cek stok otomatis",
  },
  "/mutasi": {
    title: "Riwayat Stok",
    subtitle: "Catatan otomatis seluruh barang masuk, keluar, dan penyesuaian fisik",
  },
  "/laporan": {
    title: "Laporan",
    subtitle: "Unduh laporan resmi format PDF berkop BPS Klaten dan Excel (.xlsx)",
  },
  "/master": {
    title: "Pengaturan",
    subtitle: "Kelola daftar kategori barang, supplier rekanan, dan info akun",
  },
};

export default function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const {
    profile,
    loadingAuth,
    loadingData,
    dbReady,
    refreshData,
    signOut,
  } = useInventory();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  if (pathname === "/login") {
    return <>{children}</>;
  }

  const meta = PAGE_META[pathname] ?? {
    title: "Persediaan BPS",
    subtitle: "BPS Kabupaten Klaten",
  };

  const initials = (profile?.nama_lengkap || "AD")
    .split(" ")
    .slice(0, 2)
    .map((s) => s[0])
    .join("")
    .toUpperCase();

  const renderNavLinks = (onNavigate?: () => void) => (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4" aria-label="Menu utama">
      {NAV_ITEMS.map((item) => {
        const active =
          item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        const Icon = item.icon;
        return (
          <Link
            key={item.href}
            href={item.href}
            prefetch={true}
            onClick={onNavigate}
            className={`group relative flex items-center justify-between rounded-lg px-3 py-2.5 text-sm font-medium transition-colors ${
              active
                ? "bg-white/12 text-white shadow-xs"
                : "text-slate-300 hover:bg-white/6 hover:text-white"
            }`}
          >
            {active && (
              <span className="absolute left-0 top-1.5 bottom-1.5 w-1 rounded-r-full bg-sky-400" />
            )}
            <span className="flex items-center gap-3">
              <Icon
                className={`h-[18px] w-[18px] shrink-0 ${
                  active
                    ? "text-sky-300"
                    : "text-slate-400 group-hover:text-slate-200"
                }`}
              />
              <span>{item.label}</span>
            </span>
          </Link>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-dvh bg-[#F8FAFC]">
      {/* Sidebar Desktop */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col bg-[#0F2942] text-white lg:flex">
        <div className="flex items-center gap-3 border-b border-white/10 px-5 py-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-white p-1.5 shadow-xs">
            <Image
              src="/images/logo-bps.png"
              alt="Logo BPS"
              width={32}
              height={32}
              className="h-full w-full object-contain"
              priority
            />
          </div>
          <div className="min-w-0">
            <p className="truncate text-sm font-bold tracking-tight text-white">
              Persediaan BPS
            </p>
            <p className="truncate text-xs text-sky-200/80">Kabupaten Klaten</p>
          </div>
        </div>

        {/* Status Koneksi */}
        <div className="px-4 pt-3">
          <div
            className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs ${
              dbReady
                ? "border-emerald-400/25 bg-emerald-500/10 text-emerald-200"
                : "border-amber-400/25 bg-amber-500/10 text-amber-200"
            }`}
          >
            <span
              className={`h-2 w-2 shrink-0 rounded-full ${
                dbReady ? "bg-emerald-400" : "bg-amber-400"
              }`}
            />
            <span className="truncate font-medium">
              {dbReady ? "Neon Terhubung" : "Mode Demo Lokal"}
            </span>
          </div>
        </div>

        {renderNavLinks()}

        {/* Profil Admin & Keluar */}
        <div className="border-t border-white/10 p-3.5">
          <div className="flex items-center gap-3 rounded-xl bg-white/6 px-3 py-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#005BAA] text-xs font-bold text-white">
              {initials}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs font-semibold text-white">
                {profile?.nama_lengkap || "Admin Persediaan"}
              </p>
              <p className="truncate text-[11px] text-sky-200/80">Admin</p>
            </div>
            <button
              type="button"
              onClick={() => void signOut()}
              title="Keluar"
              aria-label="Keluar dari aplikasi"
              className="rounded-lg p-1.5 text-slate-300 transition-colors hover:bg-white/10 hover:text-white"
            >
              <LogOut className="h-4 w-4" />
            </button>
          </div>
        </div>
      </aside>

      {/* Drawer Mobile */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-[1px]"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col bg-[#0F2942] text-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-white/10 px-4 py-4">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-lg bg-white p-1">
                  <Image
                    src="/images/logo-bps.png"
                    alt="Logo BPS"
                    width={28}
                    height={28}
                    className="h-full w-full object-contain"
                  />
                </div>
                <div>
                  <p className="text-sm font-bold text-white">Persediaan BPS</p>
                  <p className="text-xs text-sky-200/80">Kabupaten Klaten</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                aria-label="Tutup menu"
                className="rounded-lg p-1.5 text-slate-300 hover:bg-white/10 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {renderNavLinks(() => setMobileMenuOpen(false))}

            <div className="border-t border-white/10 p-4">
              <p className="text-xs font-semibold text-white">
                {profile?.nama_lengkap}
              </p>
              <p className="mb-3 text-[11px] text-slate-300">{profile?.email}</p>
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  void signOut();
                }}
                className="flex w-full items-center justify-center gap-2 rounded-lg bg-white/10 px-3 py-2 text-xs font-semibold text-white hover:bg-white/15"
              >
                <LogOut className="h-4 w-4" />
                Keluar Aplikasi
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Area Konten Utama */}
      <div className="flex min-w-0 flex-1 flex-col lg:pl-64">
        <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white/95 px-4 backdrop-blur-xs sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileMenuOpen(true)}
              aria-label="Buka menu"
              className="rounded-lg border border-slate-200 p-2 text-slate-600 hover:bg-slate-50 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div className="min-w-0">
              <h1 className="truncate text-base font-bold tracking-tight text-slate-900 sm:text-lg">
                {meta.title}
              </h1>
              <p className="hidden truncate text-xs text-slate-500 sm:block">
                {meta.subtitle}
              </p>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <button
              type="button"
              onClick={() => void refreshData()}
              disabled={loadingData}
              title="Muat ulang data"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 transition-colors hover:bg-slate-50 disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${loadingData ? "animate-spin" : ""}`} />
              <span className="hidden sm:inline">Segarkan</span>
            </button>
            <Link
              href="/pengadaan"
              className="hidden items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 transition-colors hover:bg-emerald-100 sm:inline-flex"
            >
              <ArrowDownToLine className="h-3.5 w-3.5 text-emerald-600" />
              Barang Masuk
            </Link>
            <Link
              href="/pengeluaran"
              className="hidden items-center gap-1.5 rounded-lg bg-[#005BAA] px-3 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-[#004889] sm:inline-flex"
            >
              <ArrowUpFromLine className="h-3.5 w-3.5" />
              Barang Keluar
            </Link>
          </div>
        </header>

        <main className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-5 pb-24 sm:px-6 lg:pb-8">
          {loadingAuth ? (
            <div className="space-y-4">
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {[1, 2, 3, 4].map((n) => (
                  <div
                    key={n}
                    className="h-28 animate-pulse rounded-xl border border-slate-200 bg-white"
                  />
                ))}
              </div>
              <div className="h-72 animate-pulse rounded-xl border border-slate-200 bg-white" />
            </div>
          ) : (
            children
          )}
        </main>
      </div>

      {/* Bottom Navigation Khusus Mobile */}
      <nav
        aria-label="Navigasi cepat mobile"
        className="fixed inset-x-0 bottom-0 z-30 grid grid-cols-5 border-t border-slate-200 bg-white/98 px-1 py-1.5 backdrop-blur-xs lg:hidden"
      >
        {[
          NAV_ITEMS[0],
          NAV_ITEMS[1],
          NAV_ITEMS[2],
          NAV_ITEMS[3],
          NAV_ITEMS[5],
        ].map((item) => {
          const active =
            item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
          const Icon = item.icon;
          return (
            <Link
              key={item.href}
              href={item.href}
              prefetch={true}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-lg py-1 text-[11px] font-medium ${
                active ? "text-[#005BAA]" : "text-slate-500"
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{item.shortLabel}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

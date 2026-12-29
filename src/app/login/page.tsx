"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  ChevronRight,
  ClipboardCheck,
  Eye,
  EyeOff,
  FileSpreadsheet,
  Loader2,
  Lock,
  Mail,
  PackageCheck,
  Play,
  ShieldAlert,
  X,
} from "lucide-react";
import { createSupabaseBrowserClient } from "@/lib/supabase/client";
import { useInventory } from "@/context/InventoryContext";
import { useToast } from "@/context/ToastContext";

const SAVED_ACCOUNTS_KEY = "bps_inv_saved_accounts_v1";

interface SavedAccount {
  email: string;
  displayName: string;
  lastUsedAt: string;
}

interface BrowserPasswordCredential {
  type?: string;
  id?: string;
  password?: string;
}

function getSafeRedirectTarget(): string {
  if (typeof window === "undefined") return "/";
  const param = new URLSearchParams(window.location.search).get("redirectTo");
  return param && param.startsWith("/") && !param.startsWith("//") ? param : "/";
}

function readSavedAccounts(): SavedAccount[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(SAVED_ACCOUNTS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw) as SavedAccount[];
    return Array.isArray(parsed)
      ? parsed.filter((a) => typeof a?.email === "string" && a.email.includes("@"))
      : [];
  } catch {
    return [];
  }
}

function writeSavedAccounts(accounts: SavedAccount[]) {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(SAVED_ACCOUNTS_KEY, JSON.stringify(accounts));
  } catch {
    // Abaikan jika storage penuh/dibatasi
  }
}

function buildDisplayNameFromEmail(email: string): string {
  const local = email.split("@")[0] || "Admin";
  return local
    .split(/[._-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getInitials(label: string): string {
  const parts = label.trim().split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return (parts[0][0] + parts[1][0]).toUpperCase();
  }
  return (label.slice(0, 2) || "AD").toUpperCase();
}

export default function LoginPage() {
  const router = useRouter();
  const { supabaseReady } = useInventory();
  const toast = useToast();

  const passwordInputRef = useRef<HTMLInputElement | null>(null);

  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberAccount, setRememberAccount] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [quickLoginEmail, setQuickLoginEmail] = useState<string | null>(null);
  const [demoLoading, setDemoLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [infoHint, setInfoHint] = useState<string | null>(null);
  const [savedAccounts, setSavedAccounts] = useState<SavedAccount[]>([]);

  useEffect(() => {
    const list = readSavedAccounts();
    setSavedAccounts(list);
    if (list.length > 0) {
      setEmail(list[0].email);
    }
  }, []);

  const persistAccount = async (cleanEmail: string, rawPassword: string) => {
    const displayName = buildDisplayNameFromEmail(cleanEmail);
    const updated: SavedAccount[] = [
      {
        email: cleanEmail,
        displayName,
        lastUsedAt: new Date().toISOString(),
      },
      ...readSavedAccounts().filter(
        (a) => a.email.toLowerCase() !== cleanEmail.toLowerCase()
      ),
    ].slice(0, 3);

    writeSavedAccounts(updated);
    setSavedAccounts(updated);

    // Simpan kredensial secara terenkripsi ke Password Manager bawaan browser (Chrome/Edge)
    try {
      const win = window as unknown as {
        PasswordCredential?: new (data: {
          id: string;
          password: string;
          name?: string;
        }) => Credential;
      };
      if (win.PasswordCredential && navigator.credentials?.store) {
        const cred = new win.PasswordCredential({
          id: cleanEmail,
          password: rawPassword,
          name: displayName,
        });
        await navigator.credentials.store(cred);
      }
    } catch {
      // Browser tidak mendukung atau user menolak penyimpanan sandi
    }
  };

  const signInWithCredentials = async (
    targetEmail: string,
    targetPassword: string,
    shouldRemember: boolean
  ) => {
    const supabase = createSupabaseBrowserClient();
    if (!supabase) throw new Error("Konfigurasi Supabase belum aktif.");

    const cleanEmail = targetEmail.trim();
    const { error } = await supabase.auth.signInWithPassword({
      email: cleanEmail,
      password: targetPassword,
    });

    if (error) {
      throw new Error(
        error.message === "Invalid login credentials"
          ? "Email atau kata sandi tidak sesuai."
          : error.message
      );
    }

    if (shouldRemember) {
      await persistAccount(cleanEmail, targetPassword);
    }

    toast.success("Berhasil masuk", "Selamat datang di Sistem Persediaan BPS Klaten.");
    router.replace(getSafeRedirectTarget());
    router.refresh();
  };

  const handleSupabaseLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setInfoHint(null);

    if (!supabaseReady) {
      setErrorMsg(
        "Variabel Supabase (.env.local) belum diisi. Klik tombol Mode Demo Lokal di bawah untuk langsung mencoba aplikasi."
      );
      return;
    }

    if (!email.trim() || !password) {
      setErrorMsg("Email dan kata sandi wajib diisi.");
      return;
    }

    setSubmitting(true);
    try {
      await signInWithCredentials(email, password, rememberAccount);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal masuk ke akun.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleQuickAccountClick = async (account: SavedAccount) => {
    setErrorMsg(null);
    setInfoHint(null);
    setEmail(account.email);

    if (!supabaseReady) {
      return;
    }

    // Coba masuk 1-klik menggunakan kredensial terenkripsi di Password Manager browser
    setQuickLoginEmail(account.email);
    try {
      if (typeof navigator !== "undefined" && navigator.credentials?.get) {
        const cred = (await navigator.credentials.get({
          password: true,
          mediation: "optional",
        } as CredentialRequestOptions)) as BrowserPasswordCredential | null;

        if (
          cred?.password &&
          cred.id &&
          cred.id.toLowerCase() === account.email.toLowerCase()
        ) {
          await signInWithCredentials(account.email, cred.password, true);
          return;
        }
      }

      // Fallback aman bila sandi belum tersimpan di browser
      setInfoHint(
        `Akun ${account.email} dipilih. Masukkan kata sandi lalu klik Simpan di browser agar login berikutnya cukup 1 klik.`
      );
      window.setTimeout(() => passwordInputRef.current?.focus(), 30);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : "Gagal masuk cepat.");
    } finally {
      setQuickLoginEmail(null);
    }
  };

  const handleRemoveSavedAccount = (
    e: React.MouseEvent,
    targetEmail: string
  ) => {
    e.stopPropagation();
    const next = savedAccounts.filter((a) => a.email !== targetEmail);
    writeSavedAccounts(next);
    setSavedAccounts(next);
    if (email === targetEmail) {
      setEmail(next[0]?.email ?? "");
    }
  };

  const handleDemoLogin = async () => {
    setErrorMsg(null);
    setInfoHint(null);
    setDemoLoading(true);
    try {
      const res = await fetch("/api/demo-auth", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "login" }),
      });

      if (!res.ok) {
        const err = (await res.json().catch(() => ({}))) as { error?: string };
        throw new Error(err.error || "Gagal mengaktifkan Mode Demo Lokal.");
      }

      toast.success(
        "Masuk Mode Demo Lokal",
        "Data simulasi tersimpan otomatis di peramban Anda."
      );
      router.replace(getSafeRedirectTarget());
      router.refresh();
    } catch (err) {
      setErrorMsg(
        err instanceof Error ? err.message : "Tidak dapat memulai sesi demo."
      );
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="grid min-h-dvh grid-cols-1 bg-[#F8FAFC] lg:grid-cols-12">
      {/* Panel Kiri Identitas BPS Klaten */}
      <section className="login-heritage-panel relative flex flex-col justify-between px-6 py-10 text-white sm:px-10 lg:col-span-5 lg:px-12 lg:py-12">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-white p-2 shadow-sm">
            <img
              src="/images/logo-bps.png"
              alt="Logo Badan Pusat Statistik"
              className="h-full w-full object-contain"
            />
          </div>
          <div>
            <p className="text-sm font-bold tracking-tight text-white">
              Badan Pusat Statistik
            </p>
            <p className="text-xs text-sky-200/85">Kabupaten Klaten</p>
          </div>
        </div>

        <div className="my-10 space-y-6 lg:my-0">
          <div className="space-y-3">
            <h1 className="text-2xl font-bold leading-tight tracking-tight text-white sm:text-3xl">
              Sistem Pencatatan Persediaan Barang
            </h1>
            <p className="max-w-md text-sm leading-relaxed text-slate-200/90">
              Kelola stok ATK, kertas, perangkat IT, dan perlengkapan kantor
              dengan pencatatan masuk-keluar otomatis, peringatan stok menipis,
              dan laporan siap cetak.
            </p>
          </div>

          <div className="space-y-3 pt-2">
            <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/6 p-3.5">
              <PackageCheck className="mt-0.5 h-5 w-5 shrink-0 text-sky-300" />
              <div>
                <p className="text-sm font-semibold text-white">
                  Pantau Stok &amp; Peringatan Menipis
                </p>
                <p className="text-xs text-slate-300">
                  Langsung terlihat barang mana yang menipis atau habis beserta tombol tambah stok.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/6 p-3.5">
              <ClipboardCheck className="mt-0.5 h-5 w-5 shrink-0 text-emerald-300" />
              <div>
                <p className="text-sm font-semibold text-white">
                  Catat Masuk, Keluar &amp; Koreksi Stok
                </p>
                <p className="text-xs text-slate-300">
                  Stok terhitung otomatis dan riwayat perubahan tersimpan rapi.
                </p>
              </div>
            </div>

            <div className="flex items-start gap-3 rounded-xl border border-white/10 bg-white/6 p-3.5">
              <FileSpreadsheet className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
              <div>
                <p className="text-sm font-semibold text-white">
                  Ekspor PDF Berkop &amp; Excel (.xlsx)
                </p>
                <p className="text-xs text-slate-300">
                  Unduh laporan persediaan kapan saja dalam sekali klik.
                </p>
              </div>
            </div>
          </div>
        </div>

        <div className="flex items-center justify-between border-t border-white/10 pt-5 text-xs text-slate-300/80">
          <span>Jl. Veteran No. 78, Klaten</span>
          <span>Aplikasi Internal BPS</span>
        </div>
      </section>

      {/* Panel Kanan Form Masuk */}
      <section className="flex items-center justify-center px-4 py-10 sm:px-8 lg:col-span-7">
        <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-xs sm:p-8">
          <div className="mb-5">
            <h2 className="text-xl font-bold tracking-tight text-slate-900">
              Masuk Admin Persediaan
            </h2>
            <p className="mt-1 text-sm text-slate-500">
              Masuk menggunakan akun pengelola BPS Kabupaten Klaten.
            </p>
          </div>

          {/* Kartu Akun Tersimpan (Muncul Otomatis Setelah Pernah Login) */}
          {supabaseReady && savedAccounts.length > 0 && (
            <div className="mb-5 space-y-2">
              <p className="text-xs font-semibold text-slate-600">
                Akun tersimpan di perangkat ini
              </p>
              <div className="space-y-2">
                {savedAccounts.map((acc) => {
                  const isBusy = quickLoginEmail === acc.email;
                  const isSelected = email === acc.email;
                  return (
                    <div
                      key={acc.email}
                      role="button"
                      tabIndex={0}
                      onClick={() => void handleQuickAccountClick(acc)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          void handleQuickAccountClick(acc);
                        }
                      }}
                      className={`group flex w-full cursor-pointer items-center justify-between gap-3 rounded-xl border p-3 transition-colors ${
                        isSelected
                          ? "border-[#005BAA]/40 bg-sky-50/50"
                          : "border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50"
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-3">
                        <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-[#0F2942] text-xs font-bold text-white">
                          {getInitials(acc.displayName)}
                        </div>
                        <div className="min-w-0">
                          <p className="truncate text-sm font-semibold text-slate-900">
                            {acc.displayName}
                          </p>
                          <p className="truncate text-xs text-slate-500">
                            {acc.email}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1">
                        {isBusy ? (
                          <Loader2 className="h-4 w-4 animate-spin text-[#005BAA]" />
                        ) : (
                          <span className="inline-flex items-center gap-0.5 text-xs font-semibold text-[#005BAA]">
                            Masuk
                            <ChevronRight className="h-3.5 w-3.5" />
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={(e) => handleRemoveSavedAccount(e, acc.email)}
                          title="Hapus akun dari daftar ini"
                          aria-label={`Hapus ${acc.email} dari daftar`}
                          className="ml-1 rounded-md p-1 text-slate-400 transition-colors hover:bg-slate-200/70 hover:text-slate-700"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="relative flex items-center py-2">
                <div className="flex-1 border-t border-slate-200" />
                <span className="px-3 text-[11px] font-medium text-slate-400">
                  atau masuk manual
                </span>
                <div className="flex-1 border-t border-slate-200" />
              </div>
            </div>
          )}

          {errorMsg && (
            <div className="mb-4 flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 p-3.5 text-xs leading-relaxed text-red-700">
              <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{errorMsg}</span>
            </div>
          )}

          {infoHint && (
            <div className="mb-4 rounded-xl border border-sky-200 bg-sky-50 px-3.5 py-2.5 text-xs leading-relaxed text-sky-900">
              {infoHint}
            </div>
          )}

          <form
            onSubmit={handleSupabaseLogin}
            autoComplete="on"
            className="space-y-4"
          >
            <div>
              <label
                htmlFor="email"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Alamat Email
              </label>
              <div className="relative">
                <Mail className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  id="email"
                  name="email"
                  type="email"
                  autoComplete="username email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="admin@ipds.id"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-3.5 pl-10 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#005BAA] focus:ring-2 focus:ring-[#005BAA]/15"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="password"
                className="mb-1.5 block text-xs font-semibold text-slate-700"
              >
                Kata Sandi
              </label>
              <div className="relative">
                <Lock className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  ref={passwordInputRef}
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="Masukkan kata sandi"
                  className="w-full rounded-xl border border-slate-300 bg-white py-2.5 pr-10 pl-10 text-sm text-slate-900 outline-none transition-colors placeholder:text-slate-400 focus:border-[#005BAA] focus:ring-2 focus:ring-[#005BAA]/15"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? "Sembunyikan sandi" : "Tampilkan sandi"}
                  className="absolute top-1/2 right-3 -translate-y-1/2 rounded p-1 text-slate-400 hover:text-slate-700"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            <label className="flex cursor-pointer items-start gap-2.5 text-xs text-slate-600 select-none">
              <input
                type="checkbox"
                checked={rememberAccount}
                onChange={(e) => setRememberAccount(e.target.checked)}
                className="mt-0.5 h-4 w-4 rounded border-slate-300 text-[#005BAA] focus:ring-[#005BAA]"
              />
              <span>
                <span className="font-semibold text-slate-700">
                  Ingat akun di perangkat ini
                </span>
                <span className="block text-[11px] text-slate-400">
                  Tampilkan kartu akun untuk masuk cepat &amp; simpan di browser.
                </span>
              </span>
            </label>

            <button
              type="submit"
              disabled={submitting || !supabaseReady}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#005BAA] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#004889] disabled:cursor-not-allowed disabled:opacity-50"
            >
              {submitting ? "Memverifikasi..." : "Masuk"}
              {!submitting && <ArrowRight className="h-4 w-4" />}
            </button>
          </form>

          {!supabaseReady && (
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50/70 p-4">
              <div className="mb-3 flex items-start gap-2.5">
                <span className="mt-1 h-2 w-2 shrink-0 rounded-full bg-amber-500" />
                <div>
                  <p className="text-xs font-bold text-amber-950">
                    Koneksi Supabase belum diaktifkan
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-amber-900/80">
                    Langsung coba seluruh fitur aplikasi menggunakan data contoh
                    lokal sebelum menghubungkan ke Supabase.
                  </p>
                </div>
              </div>

              <button
                type="button"
                onClick={() => void handleDemoLogin()}
                disabled={demoLoading}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#0F2942] px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#173a5c] disabled:opacity-60"
              >
                <Play className="h-4 w-4 fill-current" />
                {demoLoading ? "Membuka aplikasi..." : "Masuk Mode Demo Lokal (Admin)"}
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}

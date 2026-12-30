"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname, useRouter } from "next/navigation";
import {
  createBarang,
  createBarangKeluar,
  createPengadaan,
  createStockOpname,
  deleteBarang,
  deleteKategori,
  deleteSupplier,
  loadInventorySnapshot,
  resetDemoInventory,
  saveKategori,
  saveSupplier,
  updateBarang,
} from "@/lib/data/repository";
import { useToast } from "@/context/ToastContext";
import type {
  BarangInput,
  BarangKeluarInput,
  InventorySnapshot,
  PengadaanInput,
  StockOpnameInput,
  UserProfile,
} from "@/types/inventory";

const EMPTY_SNAPSHOT: InventorySnapshot = {
  kategori: [],
  supplier: [],
  barang: [],
  pengadaan: [],
  barangKeluar: [],
  logMutasi: [],
};

interface InventoryContextValue {
  dbReady: boolean;
  profile: UserProfile | null;
  loadingAuth: boolean;
  loadingData: boolean;
  snapshot: InventorySnapshot;
  refreshData: () => Promise<void>;
  signOut: () => Promise<void>;
  resetDemoData: () => void;
  actions: {
    addBarang: (input: BarangInput) => Promise<boolean>;
    editBarang: (id: number, input: Omit<BarangInput, "stok_sekarang">) => Promise<boolean>;
    removeBarang: (id: number) => Promise<boolean>;
    submitStockOpname: (input: StockOpnameInput) => Promise<boolean>;
    submitPengadaan: (input: PengadaanInput) => Promise<boolean>;
    submitBarangKeluar: (input: BarangKeluarInput) => Promise<boolean>;
    upsertKategori: (payload: { id?: number; nama_kategori: string }) => Promise<boolean>;
    removeKategori: (id: number) => Promise<boolean>;
    upsertSupplier: (payload: {
      id?: number;
      nama_supplier: string;
      kontak: string;
      alamat: string;
    }) => Promise<boolean>;
    removeSupplier: (id: number) => Promise<boolean>;
  };
}

const InventoryContext = createContext<InventoryContextValue | null>(null);

export function InventoryProvider({
  children,
  dbReady: initialDbReady,
}: {
  children: React.ReactNode;
  dbReady: boolean;
}) {
  const pathname = usePathname();
  const router = useRouter();
  const toast = useToast();

  const [dbReady, setDbReady] = useState(initialDbReady);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [loadingAuth, setLoadingAuth] = useState(true);
  const [loadingData, setLoadingData] = useState(false);
  const [snapshot, setSnapshot] = useState<InventorySnapshot>(EMPTY_SNAPSHOT);

  // Penanda agar sesi & data cukup dimuat sekali, tidak reload ulang tiap pindah menu
  const initializedRef = useRef(false);
  const fetchingRef = useRef(false);

  const isLoginRoute = pathname === "/login";

  useEffect(() => {
    if (!isLoginRoute) return;
    let cancelled = false;
    fetch("/api/auth/status", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((json: { dbReady?: boolean } | null) => {
        if (!cancelled && json && typeof json.dbReady === "boolean") {
          setDbReady(json.dbReady);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isLoginRoute]);

  useEffect(() => {
    if (isLoginRoute) {
      setLoadingAuth(false);
      return;
    }

    if (initializedRef.current || fetchingRef.current) {
      setLoadingAuth(false);
      return;
    }

    let cancelled = false;
    fetchingRef.current = true;
    setLoadingAuth(true);

    (async () => {
      try {
        const res = await fetch("/api/auth/me", { cache: "no-store" });
        if (cancelled) return;

        const json = (await res.json()) as {
          authenticated?: boolean;
          mode?: "neon" | "demo";
          profile?: UserProfile | null;
        };

        if (!json.authenticated || !json.profile) {
          setProfile(null);
          setLoadingAuth(false);
          router.replace("/login");
          return;
        }

        const isDemo = json.mode !== "neon" || json.profile.isDemo;
        setDbReady(json.mode === "neon");
        const data = await loadInventorySnapshot(isDemo);
        if (cancelled) return;

        setProfile(json.profile);
        setSnapshot(data);
        initializedRef.current = true;
      } catch (err) {
        if (!cancelled) {
          toast.error(
            "Gagal memuat data persediaan",
            err instanceof Error
              ? err.message
              : "Periksa koneksi atau konfigurasi Neon PostgreSQL."
          );
        }
      } finally {
        fetchingRef.current = false;
        if (!cancelled) {
          setLoadingAuth(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [isLoginRoute, router, toast]);

  const refreshData = useCallback(async () => {
    if (!profile) return;
    setLoadingData(true);
    try {
      const data = await loadInventorySnapshot(profile.isDemo);
      setSnapshot(data);
    } catch (err) {
      toast.error(
        "Gagal menyegarkan data",
        err instanceof Error ? err.message : "Terjadi kesalahan."
      );
    } finally {
      setLoadingData(false);
    }
  }, [profile, toast]);

  const signOut = useCallback(async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      initializedRef.current = false;
      fetchingRef.current = false;
      setProfile(null);
      setSnapshot(EMPTY_SNAPSHOT);
      toast.info("Berhasil keluar", "Sesi Anda telah diakhiri.");
      router.replace("/login");
      router.refresh();
    } catch {
      toast.error("Gagal keluar", "Silakan coba lagi.");
    }
  }, [router, toast]);

  const resetDemoData = useCallback(() => {
    if (dbReady) return;
    const fresh = resetDemoInventory();
    setSnapshot(fresh);
    toast.success("Data demo direset", "Seluruh data kembali ke kondisi awal.");
  }, [dbReady, toast]);

  const runMutation = useCallback(
    async (
      fn: () => Promise<InventorySnapshot>,
      successTitle: string,
      successDesc?: string
    ): Promise<boolean> => {
      try {
        const updated = await fn();
        setSnapshot(updated);
        toast.success(successTitle, successDesc);
        return true;
      } catch (err) {
        toast.error(
          "Gagal menyimpan",
          err instanceof Error ? err.message : "Terjadi kesalahan saat menyimpan data."
        );
        return false;
      }
    },
    [toast]
  );

  const actions = useMemo(
    () => ({
      addBarang: (input: BarangInput) =>
        runMutation(
          () => createBarang(input, profile),
          "Jenis barang baru ditambahkan",
          `${input.kode_barang.toUpperCase()} — ${input.nama_barang} tersimpan.`
        ),
      editBarang: (id: number, input: Omit<BarangInput, "stok_sekarang">) =>
        runMutation(
          () => updateBarang(id, input, profile),
          "Info barang diperbarui",
          `Perubahan pada ${input.nama_barang} berhasil disimpan.`
        ),
      removeBarang: (id: number) =>
        runMutation(() => deleteBarang(id, profile), "Barang dihapus"),
      submitStockOpname: (input: StockOpnameInput) =>
        runMutation(
          () => createStockOpname(input, profile),
          "Koreksi stok tersimpan",
          `Alasan "${input.alasan}" tercatat di riwayat stok.`
        ),
      submitPengadaan: (input: PengadaanInput) =>
        runMutation(
          () => createPengadaan(input, profile),
          "Barang masuk tercatat",
          `Dokumen ${input.nomor_dokumen} otomatis menambah stok.`
        ),
      submitBarangKeluar: (input: BarangKeluarInput) =>
        runMutation(
          () => createBarangKeluar(input, profile),
          "Barang keluar tercatat",
          `Bon ${input.nomor_dokumen} untuk tim ${input.unit_penerima} telah mengurangi stok.`
        ),
      upsertKategori: (payload: { id?: number; nama_kategori: string }) =>
        runMutation(
          () => saveKategori(payload, profile),
          payload.id ? "Kategori diperbarui" : "Kategori ditambahkan"
        ),
      removeKategori: (id: number) =>
        runMutation(() => deleteKategori(id, profile), "Kategori dihapus"),
      upsertSupplier: (payload: {
        id?: number;
        nama_supplier: string;
        kontak: string;
        alamat: string;
      }) =>
        runMutation(
          () => saveSupplier(payload, profile),
          payload.id ? "Supplier diperbarui" : "Supplier ditambahkan"
        ),
      removeSupplier: (id: number) =>
        runMutation(() => deleteSupplier(id, profile), "Supplier dihapus"),
    }),
    [profile, runMutation]
  );

  const value = useMemo<InventoryContextValue>(
    () => ({
      dbReady,
      profile,
      loadingAuth,
      loadingData,
      snapshot,
      refreshData,
      signOut,
      resetDemoData,
      actions,
    }),
    [
      dbReady,
      profile,
      loadingAuth,
      loadingData,
      snapshot,
      refreshData,
      signOut,
      resetDemoData,
      actions,
    ]
  );

  return (
    <InventoryContext.Provider value={value}>{children}</InventoryContext.Provider>
  );
}

export function useInventory() {
  const ctx = useContext(InventoryContext);
  if (!ctx) throw new Error("useInventory harus dipakai di dalam InventoryProvider.");
  return ctx;
}

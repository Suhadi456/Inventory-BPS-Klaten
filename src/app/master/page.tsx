"use client";

import React, { useState } from "react";
import {
  Building2,
  Edit3,
  FolderKanban,
  MapPin,
  Phone,
  Plus,
  RotateCcw,
  ShieldCheck,
  Trash2,
} from "lucide-react";
import { useInventory } from "@/context/InventoryContext";
import type { KategoriBarang, Supplier } from "@/types/inventory";
import Modal from "@/components/ui/Modal";

export default function MasterPage() {
  const { snapshot, profile, supabaseReady, actions, resetDemoData } =
    useInventory();

  const [activeTab, setActiveTab] = useState<"kategori" | "supplier">("kategori");

  const [katModalOpen, setKatModalOpen] = useState(false);
  const [editingKat, setEditingKat] = useState<KategoriBarang | null>(null);
  const [namaKategori, setNamaKategori] = useState("");
  const [savingKat, setSavingKat] = useState(false);

  const [supModalOpen, setSupModalOpen] = useState(false);
  const [editingSup, setEditingSup] = useState<Supplier | null>(null);
  const [namaSupplier, setNamaSupplier] = useState("");
  const [kontakSupplier, setKontakSupplier] = useState("");
  const [alamatSupplier, setAlamatSupplier] = useState("");
  const [savingSup, setSavingSup] = useState(false);

  const openKatCreate = () => {
    setEditingKat(null);
    setNamaKategori("");
    setKatModalOpen(true);
  };

  const openKatEdit = (k: KategoriBarang) => {
    setEditingKat(k);
    setNamaKategori(k.nama_kategori);
    setKatModalOpen(true);
  };

  const handleSaveKat = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingKat(true);
    const ok = await actions.upsertKategori({
      id: editingKat?.id,
      nama_kategori: namaKategori,
    });
    setSavingKat(false);
    if (ok) setKatModalOpen(false);
  };

  const openSupCreate = () => {
    setEditingSup(null);
    setNamaSupplier("");
    setKontakSupplier("");
    setAlamatSupplier("");
    setSupModalOpen(true);
  };

  const openSupEdit = (s: Supplier) => {
    setEditingSup(s);
    setNamaSupplier(s.nama_supplier);
    setKontakSupplier(s.kontak);
    setAlamatSupplier(s.alamat);
    setSupModalOpen(true);
  };

  const handleSaveSup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSup(true);
    const ok = await actions.upsertSupplier({
      id: editingSup?.id,
      nama_supplier: namaSupplier,
      kontak: kontakSupplier,
      alamat: alamatSupplier,
    });
    setSavingSup(false);
    if (ok) setSupModalOpen(false);
  };

  return (
    <div className="space-y-6">
      {/* Info Akun & Status Koneksi */}
      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-start gap-3.5">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#0F2942] text-white">
              <ShieldCheck className="h-5 w-5 text-sky-300" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-sm font-bold text-slate-900">
                  {profile?.nama_lengkap || "Admin Persediaan"}
                </h2>
                <span className="rounded-full bg-sky-50 px-2.5 py-0.5 text-xs font-semibold text-[#005BAA]">
                  Admin
                </span>
                <span
                  className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                    supabaseReady
                      ? "bg-emerald-50 text-emerald-700"
                      : "bg-amber-50 text-amber-800"
                  }`}
                >
                  {supabaseReady ? "Supabase Live" : "Mode Demo Lokal"}
                </span>
              </div>
              <p className="mt-0.5 text-xs text-slate-500">
                {profile?.jabatan} • {profile?.email}
              </p>
            </div>
          </div>

          {!supabaseReady && (
            <button
              type="button"
              onClick={resetDemoData}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-900 hover:bg-amber-100"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset Data Demo
            </button>
          )}
        </div>
      </section>

      {/* Tab Kategori Barang & Supplier */}
      <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 px-5 py-4">
          <div className="flex gap-1.5 rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setActiveTab("kategori")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === "kategori"
                  ? "bg-[#0F2942] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FolderKanban className="h-3.5 w-3.5" />
              Kategori ({snapshot.kategori.length})
            </button>
            <button
              type="button"
              onClick={() => setActiveTab("supplier")}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3.5 py-2 text-xs font-semibold transition-colors ${
                activeTab === "supplier"
                  ? "bg-[#0F2942] text-white"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <Building2 className="h-3.5 w-3.5" />
              Supplier ({snapshot.supplier.length})
            </button>
          </div>

          <button
            type="button"
            onClick={activeTab === "kategori" ? openKatCreate : openSupCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#005BAA] px-4 py-2 text-xs font-semibold text-white hover:bg-[#004889]"
          >
            <Plus className="h-4 w-4" />
            {activeTab === "kategori" ? "Tambah Kategori" : "Tambah Supplier"}
          </button>
        </div>

        {activeTab === "kategori" ? (
          <div className="divide-y divide-slate-100">
            {snapshot.kategori.map((k) => {
              const itemCount = snapshot.barang.filter(
                (b) => b.id_kategori === k.id
              ).length;
              return (
                <div
                  key={k.id}
                  className="flex items-center justify-between gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70"
                >
                  <div>
                    <p className="text-sm font-semibold text-slate-900">
                      {k.nama_kategori}
                    </p>
                    <p className="text-xs text-slate-500">
                      {itemCount} jenis barang
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openKatEdit(k)}
                      aria-label={`Edit kategori ${k.nama_kategori}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void actions.removeKategori(k.id)}
                      aria-label={`Hapus kategori ${k.nama_kategori}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        ) : (
          <div className="divide-y divide-slate-100">
            {snapshot.supplier.map((s) => {
              const txCount = snapshot.pengadaan.filter(
                (p) => p.id_supplier === s.id
              ).length;
              return (
                <div
                  key={s.id}
                  className="flex flex-col justify-between gap-3 px-5 py-4 transition-colors hover:bg-slate-50/70 sm:flex-row sm:items-center"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="text-sm font-semibold text-slate-900">
                        {s.nama_supplier}
                      </p>
                      <span className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-medium text-slate-600">
                        {txCount} transaksi
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                      {s.kontak && (
                        <span className="inline-flex items-center gap-1">
                          <Phone className="h-3.5 w-3.5 text-slate-400" />
                          {s.kontak}
                        </span>
                      )}
                      {s.alamat && (
                        <span className="inline-flex items-center gap-1">
                          <MapPin className="h-3.5 w-3.5 text-slate-400" />
                          {s.alamat}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openSupEdit(s)}
                      aria-label={`Edit supplier ${s.nama_supplier}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-600 hover:bg-slate-100 hover:text-slate-900"
                    >
                      <Edit3 className="h-4 w-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => void actions.removeSupplier(s.id)}
                      aria-label={`Hapus supplier ${s.nama_supplier}`}
                      className="rounded-lg border border-slate-200 p-1.5 text-slate-500 hover:border-red-200 hover:bg-red-50 hover:text-red-600"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal Kategori */}
      <Modal
        open={katModalOpen}
        onClose={() => setKatModalOpen(false)}
        title={editingKat ? "Edit Kategori" : "Tambah Kategori"}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleSaveKat} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nama Kategori *
            </label>
            <input
              type="text"
              required
              value={namaKategori}
              onChange={(e) => setNamaKategori(e.target.value)}
              placeholder="Contoh: Alat Kebersihan"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setKatModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingKat}
              className="rounded-xl bg-[#005BAA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004889] disabled:opacity-60"
            >
              {savingKat ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Supplier */}
      <Modal
        open={supModalOpen}
        onClose={() => setSupModalOpen(false)}
        title={editingSup ? "Edit Supplier" : "Tambah Supplier"}
        maxWidthClass="max-w-lg"
      >
        <form onSubmit={handleSaveSup} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Nama Supplier / Toko *
            </label>
            <input
              type="text"
              required
              value={namaSupplier}
              onChange={(e) => setNamaSupplier(e.target.value)}
              placeholder="Contoh: CV Karya Mandiri Klaten"
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Kontak (Telepon / WA)
            </label>
            <input
              type="text"
              value={kontakSupplier}
              onChange={(e) => setKontakSupplier(e.target.value)}
              placeholder="(0272) ... / 0812-..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">
              Alamat
            </label>
            <textarea
              rows={2}
              value={alamatSupplier}
              onChange={(e) => setAlamatSupplier(e.target.value)}
              placeholder="Alamat lengkap supplier..."
              className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm outline-none focus:border-[#005BAA]"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setSupModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingSup}
              className="rounded-xl bg-[#005BAA] px-4 py-2 text-sm font-semibold text-white hover:bg-[#004889] disabled:opacity-60"
            >
              {savingSup ? "Menyimpan..." : "Simpan"}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}

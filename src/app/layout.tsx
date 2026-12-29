import type { Metadata } from "next";
import "./globals.css";
import { isSupabaseConfigured } from "@/lib/supabase/config";
import { ToastProvider } from "@/context/ToastContext";
import { InventoryProvider } from "@/context/InventoryContext";
import AppShell from "@/components/AppShell";

export const metadata: Metadata = {
  title: {
    default: "Sistem Pencatatan Persediaan — BPS Kabupaten Klaten",
    template: "%s | Persediaan BPS Klaten",
  },
  description:
    "Aplikasi internal pencatatan persediaan, barang masuk, barang keluar, koreksi stok, dan pelaporan BPS Kabupaten Klaten.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const supabaseReady = isSupabaseConfigured();

  return (
    <html lang="id">
      <body className="min-h-dvh bg-[#F8FAFC] text-slate-900">
        <ToastProvider>
          <InventoryProvider supabaseReady={supabaseReady}>
            <AppShell>{children}</AppShell>
          </InventoryProvider>
        </ToastProvider>
      </body>
    </html>
  );
}

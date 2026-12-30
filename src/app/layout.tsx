import type { Metadata } from "next";
import "./globals.css";
import { isDatabaseConfigured } from "@/lib/session";
import { ToastProvider } from "@/context/ToastContext";
import { InventoryProvider } from "@/context/InventoryContext";
import AppShell from "@/components/AppShell";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: {
    default: "Sistem Pencatatan Persediaan — BPS Kabupaten Klaten",
    template: "%s | Persediaan BPS Klaten",
  },
  description:
    "Aplikasi internal pencatatan persediaan, barang masuk, barang keluar, koreksi stok, dan pelaporan BPS Kabupaten Klaten.",
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/icon.png", type: "image/png", sizes: "256x256" },
    ],
    shortcut: "/favicon.ico",
    apple: "/apple-icon.png",
  },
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
  const dbReady = isDatabaseConfigured();

  return (
    <html lang="id">
      <body className="min-h-dvh bg-[#F8FAFC] text-slate-900">
        <ToastProvider>
          <InventoryProvider dbReady={dbReady}>
            <AppShell>{children}</AppShell>
          </InventoryProvider>
        </ToastProvider>
      </body>
    </html>
  );
}

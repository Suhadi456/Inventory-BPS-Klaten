import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function nextConfig(phase: string): NextConfig {
  const isDev = phase === PHASE_DEVELOPMENT_SERVER;

  return {
    // Pisahkan cache server dev (.next-dev) dari output build produksi (.next)
    // supaya menjalankan `npm run build` tidak merusak `npm run dev` yang sedang aktif,
    // sementara Vercel tetap menerima folder `.next` standar.
    distDir: isDev ? ".next-dev" : ".next",
    images: {
      unoptimized: true,
    },
  };
}

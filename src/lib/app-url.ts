import "server-only";

import { headers } from "next/headers";

// Host request yang boleh dipakai saat APP_URL kosong (pengembangan).
// Header Host / X-Forwarded-Host bisa diisi bebas oleh klien, jadi host lain
// tidak dipercaya: tanpa APP_URL, redirect setelah bayar tidak dikirim dan
// Midtrans memakai finish URL dari dashboard-nya.
function hostDiizinkan(host: string): boolean {
  const nama = host.toLowerCase().replace(/:\d+$/, "");
  if (nama === "localhost" || nama === "127.0.0.1") return true;
  if (/^[a-z0-9-]+\.ngrok-free\.(dev|app)$/.test(nama)) return true;
  const vercel = process.env.VERCEL_URL?.toLowerCase();
  return !!vercel && nama === vercel;
}

// URL dasar aplikasi untuk redirect setelah pembayaran Midtrans.
// APP_URL (mis. https://kala.vercel.app) diutamakan dan WAJIB diisi di produksi.
export async function urlAplikasi(): Promise<string | null> {
  const dariEnv = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (dariEnv) return dariEnv;
  const h = await headers();
  const host = (h.get("x-forwarded-host") ?? h.get("host") ?? "").split(",")[0].trim();
  if (!host || !hostDiizinkan(host)) return null;
  const lokal = /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(host);
  return `${lokal ? "http" : "https"}://${host}`;
}

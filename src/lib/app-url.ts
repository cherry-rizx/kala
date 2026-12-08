import "server-only";

import { headers } from "next/headers";

// URL dasar aplikasi untuk redirect setelah pembayaran Midtrans.
// APP_URL (mis. https://kala.vercel.app) diutamakan; tanpa itu dipakai host
// request, termasuk domain ngrok saat pengembangan.
export async function urlAplikasi(): Promise<string | null> {
  const dariEnv = process.env.APP_URL?.trim().replace(/\/+$/, "");
  if (dariEnv) return dariEnv;
  const h = await headers();
  const host = h.get("x-forwarded-host") ?? h.get("host");
  if (!host) return null;
  const lokal = /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host);
  const proto = h.get("x-forwarded-proto") ?? (lokal ? "http" : "https");
  return `${proto}://${host}`;
}

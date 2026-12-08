import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";

// Paksa HTTPS (upgrade-insecure-requests + HSTS) hanya bila deploy memang
// HTTPS. Gating pada NODE_ENV saja akan memutus `next start` yang dibuka
// lewat http (mis. http://192.168.x.x:3000 dari HP di jaringan lokal):
// browser menulis ulang aset /_next ke https yang tidak dilayani.
const httpsSaja =
  process.env.APP_URL?.trim().startsWith("https://") === true || process.env.VERCEL === "1";

// Login berjalan di browser lewat supabase-js, jadi domain Supabase harus
// diizinkan di connect-src. Pembayaran Midtrans memakai redirect halaman
// penuh (bukan iframe/skrip), sehingga tidak perlu diizinkan di sini.
const supabaseOrigin = (() => {
  try {
    return new URL(process.env.NEXT_PUBLIC_SUPABASE_URL ?? "").origin;
  } catch {
    return "";
  }
})();

// CSP tanpa nonce: nonce memaksa semua halaman dirender dinamis dan
// mematikan static shell dari cacheComponents. Lihat
// node_modules/next/dist/docs/01-app/02-guides/content-security-policy.md
const csp = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' blob: data:",
  "font-src 'self'",
  // http -> ws, https -> wss (Realtime); juga berlaku untuk Supabase lokal.
  `connect-src 'self' ${supabaseOrigin} ${supabaseOrigin.replace(/^http/, "ws")}`.trim(),
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(httpsSaja ? ["upgrade-insecure-requests"] : []),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: csp },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  ...(httpsSaja
    ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }]
    : []),
];

const nextConfig: NextConfig = {
  allowedDevOrigins: ["antitoxic-nutmeg-ranting.ngrok-free.dev"],
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  async headers() {
    return [{ source: "/(.*)", headers: securityHeaders }];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

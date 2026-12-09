import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/supabase/session";
import { logout } from "@/app/auth-actions";
import NavLink from "./nav-link";

const MENU_TAMU = [
  { href: "/", label: "Beranda" },
  { href: "/booking", label: "Katalog" },
  { href: "/#tentang", label: "Tentang Kami" },
  { href: "/#kontak", label: "Kontak" },
];

function MenuTamu() {
  return (
    <>
      <div className="flex items-center gap-1 overflow-x-auto max-md:order-last max-md:w-full">
        {MENU_TAMU.map((m) => <NavLink key={m.href} href={m.href}>{m.label}</NavLink>)}
      </div>
      <Link href="/login" className="shrink-0 rounded-full bg-kala px-5 py-1.5 text-sm font-semibold text-white hover:bg-kala-tua">
        Masuk
      </Link>
    </>
  );
}

// Membaca cookie sesi membuat komponen ini dinamis. Dengan cacheComponents,
// akses itu harus berada di dalam <Suspense> agar route lain tetap bisa
// diprerender (termasuk /_not-found).
async function MenuNavbar() {
  // Tandai render ini sebagai request-time. Tanpa ini, prerender (termasuk
  // partial prefetch yang sudah punya cookie) ikut menjalankan getUser(),
  // yang memanggil Date.now() di dalam Supabase dan memicu error
  // "blocking-prerender-current-time".
  await connection();
  const user = await getCurrentUser();
  if (!user) return <MenuTamu />;

  const isAdmin = user.app_metadata?.role === "admin";
  const menu = isAdmin
    ? [
        { href: "/", label: "Beranda" },
        { href: "/admin", label: "Dashboard Admin" },
      ]
    : [
        { href: "/", label: "Beranda" },
        { href: "/dashboard", label: "Dashboard" },
        { href: "/booking", label: "Katalog" },
      ];

  return (
    <>
      <div className="flex items-center gap-1 overflow-x-auto max-md:order-last max-md:w-full">
        {menu.map((m) => <NavLink key={m.href} href={m.href}>{m.label}</NavLink>)}
      </div>
      <form action={logout} className="shrink-0">
        <button
          type="submit"
          title={user.email ?? undefined}
          className="rounded-full border border-kala px-5 py-1.5 text-sm font-semibold text-kala-tua hover:bg-kala-muda"
        >
          Keluar
        </button>
      </form>
    </>
  );
}

export default function Navbar() {
  return (
    <nav aria-label="Navigasi utama" className="sticky top-0 z-30 border-b border-stone-100 bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-x-6 gap-y-2 px-4 py-3 sm:px-8">
        <Link href="/" className="shrink-0" aria-label="KALA Outdoor Rentals, ke beranda">
          <Image src="/images/logo-kala.png" alt="KALA Outdoor Rentals" width={205} height={76} className="h-11 w-auto" loading="eager" />
        </Link>
        <Suspense fallback={<div className="h-8" />}>
          <MenuNavbar />
        </Suspense>
      </div>
    </nav>
  );
}

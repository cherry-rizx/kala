import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/supabase/session";
import NavLink from "./nav-link";
import MenuMobile from "./menu-mobile";
import MenuAkun from "./menu-akun";
import { peranDari } from "@/lib/auth/peran";
import { namaTampilan } from "@/lib/auth/profil";

const MENU_TAMU = [
  { href: "/", label: "Beranda" },
  { href: "/booking", label: "Katalog" },
  { href: "/#tentang", label: "Tentang Kami" },
  { href: "/#kontak", label: "Kontak" },
];

function MenuTamu() {
  return (
    <>
      <div className="flex flex-1 items-center gap-1 max-md:hidden">
        {MENU_TAMU.map((m) => <NavLink key={m.href} href={m.href}>{m.label}</NavLink>)}
      </div>
      <Link href="/login" className="shrink-0 rounded-lg bg-kala-lime px-5 py-2 text-sm font-bold text-stone-900 hover:brightness-95 max-md:hidden">
        Masuk
      </Link>
      <MenuMobile menu={MENU_TAMU} sudahLogin={false} />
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

  const peran = peranDari(user);
  const menu = peran === "admin"
    ? [
        { href: "/", label: "Beranda" },
        { href: "/admin", label: "Dashboard Admin" },
        { href: "/gudang", label: "Gudang" },
      ]
    : peran === "gudang"
    ? [
        { href: "/", label: "Beranda" },
        { href: "/gudang", label: "Dashboard Gudang" },
      ]
    : [
        { href: "/", label: "Beranda" },
        { href: "/booking", label: "Katalog" },
        { href: "/riwayat", label: "Booking Saya" },
        { href: "/#tentang", label: "Tentang Kami" },
        { href: "/#kontak", label: "Kontak" },
      ];
  const menuAkun = peran === "pelanggan"
    ? [
        { href: "/dashboard", label: "Dashboard" },
        { href: "/riwayat", label: "Booking Saya" },
        { href: "/profil", label: "Profil Saya" },
      ]
    : [{ href: peran === "admin" ? "/admin" : "/gudang", label: "Dashboard" }];

  return (
    <>
      <div className="flex flex-1 items-center gap-1 max-md:hidden">
        {menu.map((m) => <NavLink key={m.href} href={m.href}>{m.label}</NavLink>)}
      </div>
      <div className="max-md:hidden">
        <MenuAkun nama={namaTampilan(user)} email={user.email ?? ""} menu={menuAkun} />
      </div>
      <MenuMobile menu={[...menu, ...menuAkun.filter((m) => !menu.some((x) => x.href === m.href))]} sudahLogin />
    </>
  );
}

export default function Navbar() {
  return (
    <nav aria-label="Navigasi utama" className="sticky top-0 z-30 bg-kala text-kala-krem shadow-sm">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-x-6 px-4 py-2.5 sm:px-8">
        <Link href="/" className="shrink-0 overflow-hidden rounded-lg bg-[#fdf6e7]" aria-label="KALA Outdoor Rentals, ke beranda">
          <Image src="/images/logo-kala-emblem.jpg" alt="KALA Outdoor Rentals" width={360} height={460} className="h-12 w-auto" loading="eager" />
        </Link>
        <Suspense fallback={<div className="h-10 flex-1" />}>
          <MenuNavbar />
        </Suspense>
      </div>
    </nav>
  );
}

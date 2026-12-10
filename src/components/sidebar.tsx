"use client";

import { Suspense, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/auth-actions";

export type IkonMenu = "beranda" | "katalog" | "booking" | "alat" | "denda" | "profil" | "pembayaran" | "pengguna" | "laporan";
export type ItemMenu = { href: string; label: string; ikon: IkonMenu; tepat?: boolean };

function Ikon({ nama }: { nama: IkonMenu | "keluar" }) {
  const umum = { viewBox: "0 0 24 24", className: "size-5 shrink-0", fill: "none", stroke: "currentColor", strokeWidth: 2, strokeLinecap: "round" as const, strokeLinejoin: "round" as const, "aria-hidden": true };
  switch (nama) {
    case "beranda":
      return <svg {...umum}><path d="m3 10 9-7 9 7v10a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z" /></svg>;
    case "katalog":
      return <svg {...umum}><rect x="5" y="3" width="14" height="18" rx="2" /><path d="M9 3v3h6V3M9 11h6M9 15h4" /></svg>;
    case "booking":
      return <svg {...umum}><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18M8 14h2M14 14h2M8 17h2" /></svg>;
    case "alat":
      return <svg {...umum}><path d="M3 20h18L14 6l-3 5-2-3z" /><path d="M10 14h4" /></svg>;
    case "denda":
      return <svg {...umum}><rect x="3" y="6" width="18" height="12" rx="2" /><circle cx="12" cy="12" r="2.5" /><path d="M6 9v.01M18 15v.01" /></svg>;
    case "profil":
      return <svg {...umum}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" /></svg>;
    case "pembayaran":
      return <svg {...umum}><rect x="2" y="5" width="20" height="14" rx="2" /><path d="M2 10h20M6 15h4" /></svg>;
    case "pengguna":
      return <svg {...umum}><circle cx="9" cy="8" r="3.5" /><path d="M2 20c0-3.5 3-5.5 7-5.5s7 2 7 5.5M16 4.5a3.5 3.5 0 0 1 0 7M18 14.6c2.4.6 4 2.4 4 5.4" /></svg>;
    case "laporan":
      return <svg {...umum}><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></svg>;
    case "keluar":
      return <svg {...umum}><path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4M10 17l-5-5 5-5M5 12h11" /></svg>;
  }
}

// Hiasan pegunungan di dasar sidebar, seperti pada desain.
function HiasanGunung() {
  return (
    <svg aria-hidden viewBox="0 0 240 120" preserveAspectRatio="none" className="pointer-events-none absolute inset-x-0 bottom-0 h-28 w-full text-kala">
      <path fill="currentColor" d="M0 120V78l34-40 28 34 34-50 40 52 26-28 30 30 22-24 26 30v38z" />
      <path fill="#1f4a33" d="M0 120v-18l34-34 28 30 34-42 40 46 26-22 30 26 22-18 26 26v6z" opacity=".55" />
    </svg>
  );
}

function DaftarMenu({ menu, pathname, onPilih }: { menu: ItemMenu[]; pathname: string | null; onPilih?: () => void }) {
  const aktif = (m: ItemMenu) =>
    pathname !== null && (m.tepat ? pathname === m.href : pathname === m.href || pathname.startsWith(`${m.href}/`));
  return (
    <>
      {menu.map((m) => (
        <Link
          key={m.href}
          href={m.href}
          onClick={onPilih}
          aria-current={aktif(m) ? "page" : undefined}
          className={`flex shrink-0 items-center gap-3 rounded-full px-4 py-2 text-sm font-medium transition ${
            aktif(m) ? "bg-kala text-white shadow" : "text-white/90 hover:bg-white/10"
          }`}
        >
          <Ikon nama={m.ikon} />
          {m.label}
        </Link>
      ))}
    </>
  );
}

// usePathname() di route dinamis hanya tersedia saat request, jadi penanda
// menu aktif dibaca di dalam <Suspense>; fallback-nya menu yang sama tanpa penanda.
function DaftarMenuAktif({ menu, onPilih }: { menu: ItemMenu[]; onPilih?: () => void }) {
  return <DaftarMenu menu={menu} pathname={usePathname()} onPilih={onPilih} />;
}

export default function Sidebar({ menu, judul }: { menu: ItemMenu[]; judul?: string }) {
  // Di HP menu disembunyikan di balik tombol hamburger; di desktop selalu tampil.
  const [buka, setBuka] = useState(false);
  return (
    <aside className="sticky top-0 z-30 shrink-0 bg-[#1f4a33] text-white print:hidden md:flex md:h-screen md:w-60 md:flex-col md:overflow-y-auto">
      {/* HP: bilah atas dengan menu yang bisa digeser. Desktop: sidebar penuh. */}
      <div className="flex items-center gap-3 px-4 py-2.5 md:flex-col md:px-6 md:py-8">
        <Link href="/" aria-label="KALA Outdoor Rentals, ke beranda" className="shrink-0 overflow-hidden rounded-md bg-[#fdf6e7] md:rounded-lg">
          <Image src="/images/logo-kala-emblem.jpg" alt="KALA Outdoor Rentals" width={360} height={460} className="h-11 w-auto md:h-28" loading="eager" />
        </Link>
        {judul && <p className="text-xs font-semibold uppercase tracking-[0.2em] text-kala-lime md:mt-1">{judul}</p>}
        <button
          type="button"
          onClick={() => setBuka((b) => !b)}
          aria-expanded={buka}
          aria-controls="menu-sidebar"
          aria-label={buka ? "Tutup menu" : "Buka menu"}
          className="ml-auto flex size-10 items-center justify-center rounded-full hover:bg-white/10 md:hidden"
        >
          <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
            {buka ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
          </svg>
        </button>
      </div>
      <nav
        id="menu-sidebar"
        aria-label="Menu"
        className={`${buka ? "flex" : "hidden"} flex-col gap-1 border-t border-white/10 px-3 pb-4 pt-2 md:flex md:gap-2 md:border-0 md:px-4 md:pb-36 md:pt-0`}
      >
        <Suspense fallback={<DaftarMenu menu={menu} pathname={null} />}>
          <DaftarMenuAktif menu={menu} onPilih={() => setBuka(false)} />
        </Suspense>
        <form action={logout} className="md:mt-2">
          <button type="submit" className="flex w-full items-center gap-3 rounded-full px-4 py-2 text-sm font-medium text-white/90 hover:bg-white/10">
            <Ikon nama="keluar" />
            Logout
          </button>
        </form>
      </nav>
      <div className="hidden md:block">
        <HiasanGunung />
      </div>
    </aside>
  );
}

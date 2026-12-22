"use client";

import { useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { logout } from "@/app/auth-actions";

// Menu hamburger navbar untuk layar kecil (< md). Di desktop menu tampil inline.
export default function MenuMobile({ menu, sudahLogin }: { menu: { href: string; label: string }[]; sudahLogin: boolean }) {
  const [buka, setBuka] = useState(false);
  const pathname = usePathname();

  return (
    <div className="flex items-center gap-2 md:hidden">
      {!sudahLogin && (
        <Link href="/login" className="rounded-lg bg-kala-lime px-4 py-1.5 text-sm font-bold text-stone-900 hover:brightness-95">
          Masuk
        </Link>
      )}
      <button
        type="button"
        onClick={() => setBuka((b) => !b)}
        aria-expanded={buka}
        aria-controls="menu-navbar-mobile"
        aria-label={buka ? "Tutup menu" : "Buka menu"}
        className="flex size-10 items-center justify-center rounded-full text-kala-krem hover:bg-white/10"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          {buka ? <path d="M6 6l12 12M18 6 6 18" /> : <path d="M4 7h16M4 12h16M4 17h16" />}
        </svg>
      </button>
      {buka && (
        <div id="menu-navbar-mobile" className="absolute inset-x-0 top-full border-b border-kala-garis bg-white px-4 pb-4 pt-2 shadow-lg">
          <nav aria-label="Menu" className="flex flex-col gap-1">
            {menu.map((m) => {
              const aktif = !m.href.includes("#") && pathname === m.href;
              return (
                <Link
                  key={m.href}
                  href={m.href}
                  onClick={() => setBuka(false)}
                  aria-current={aktif ? "page" : undefined}
                  className={`rounded-xl px-4 py-2.5 text-sm font-medium ${aktif ? "bg-kala text-white" : "text-stone-900 hover:bg-kala-muda"}`}
                >
                  {m.label}
                </Link>
              );
            })}
            {sudahLogin && (
              <form action={logout}>
                <button type="submit" className="w-full rounded-xl px-4 py-2.5 text-left text-sm font-semibold text-red-600 hover:bg-red-50">
                  Keluar
                </button>
              </form>
            )}
          </nav>
        </div>
      )}
    </div>
  );
}

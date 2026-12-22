"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { logout } from "@/app/auth-actions";

// Tombol akun oranye di navbar (sesuai Figma) dengan menu tarik-turun.
export default function MenuAkun({ nama, email, menu }: { nama: string; email: string; menu: { href: string; label: string }[] }) {
  const [buka, setBuka] = useState(false);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!buka) return;
    const tutup = (e: MouseEvent | KeyboardEvent) => {
      if (e instanceof KeyboardEvent ? e.key === "Escape" : !ref.current?.contains(e.target as Node)) setBuka(false);
    };
    document.addEventListener("mousedown", tutup);
    document.addEventListener("keydown", tutup);
    return () => {
      document.removeEventListener("mousedown", tutup);
      document.removeEventListener("keydown", tutup);
    };
  }, [buka]);

  return (
    <div ref={ref} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setBuka((b) => !b)}
        aria-expanded={buka}
        aria-haspopup="menu"
        className="flex max-w-48 items-center gap-2 rounded-lg bg-kala-lime px-4 py-2 text-sm font-bold text-stone-900 shadow-sm hover:brightness-95"
      >
        <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <circle cx="12" cy="8" r="4" />
          <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
        </svg>
        <span className="truncate">{nama}</span>
      </button>
      {buka && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-56 overflow-hidden rounded-xl bg-white py-1 shadow-lg ring-1 ring-kala-garis">
          <p className="truncate border-b border-kala-garis px-4 py-2 text-xs text-stone-500">{email}</p>
          {menu.map((m) => (
            <Link key={m.href} role="menuitem" href={m.href} onClick={() => setBuka(false)} className="block px-4 py-2 text-sm text-stone-800 hover:bg-kala-muda">
              {m.label}
            </Link>
          ))}
          <form action={logout}>
            <button type="submit" role="menuitem" className="w-full px-4 py-2 text-left text-sm font-semibold text-red-600 hover:bg-red-50">
              Keluar
            </button>
          </form>
        </div>
      )}
    </div>
  );
}

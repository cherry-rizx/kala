"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";

// Menu navbar: halaman aktif ditandai pill terang di atas navbar hijau.
export default function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const path = href.split("#")[0] || "/";
  const aktif = !href.includes("#") && (path === "/" ? pathname === "/" : pathname === path || pathname.startsWith(`${path}/`));
  return (
    <Link
      href={href}
      aria-current={aktif ? "page" : undefined}
      className={`whitespace-nowrap rounded-full px-4 py-1.5 text-sm font-medium transition ${
        aktif ? "bg-kala-krem/15 text-white" : "text-kala-krem hover:bg-white/10 hover:text-white"
      }`}
    >
      {children}
    </Link>
  );
}

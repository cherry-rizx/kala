"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

// Memuat ulang data halaman (router.refresh) secara berkala selama tab
// terlihat, agar pesanan/pembayaran baru muncul tanpa refresh manual.
// Ditunda saat admin sedang mengisi form supaya isian tidak hilang.
export default function AutoRefresh({ detik = 15 }: { detik?: number }) {
  const router = useRouter();
  const [terakhir, setTerakhir] = useState<Date | null>(null);

  useEffect(() => {
    const sedangMengisi = () => {
      const el = document.activeElement;
      return !!el && (el.closest("form, fieldset, [role='dialog']") !== null || ["INPUT", "TEXTAREA", "SELECT"].includes(el.tagName));
    };
    const segarkan = () => {
      if (document.visibilityState !== "visible" || sedangMengisi()) return;
      router.refresh();
      setTerakhir(new Date());
    };
    const id = window.setInterval(segarkan, detik * 1000);
    document.addEventListener("visibilitychange", segarkan);
    window.addEventListener("focus", segarkan);
    return () => {
      window.clearInterval(id);
      document.removeEventListener("visibilitychange", segarkan);
      window.removeEventListener("focus", segarkan);
    };
  }, [router, detik]);

  return (
    <p className="flex items-center gap-2 text-xs text-stone-500" aria-live="off">
      <span className="relative flex size-2">
        <span className="absolute inline-flex size-full animate-ping rounded-full bg-kala opacity-60" />
        <span className="relative inline-flex size-2 rounded-full bg-kala" />
      </span>
      Live · diperbarui otomatis tiap {detik} detik
      {terakhir && ` · terakhir ${terakhir.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}`}
    </p>
  );
}

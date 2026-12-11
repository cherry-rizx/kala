"use client";

import { useCallback, useEffect, useRef, useState } from "react";

type Ketentuan = { id: string; versi: string; isi: string };

// Popup ketentuan sewa: pelanggan wajib menggulir isi sampai bawah sebelum
// checkbox persetujuan bisa dicentang. Persetujuan tetap divalidasi di server.
export default function PopupKetentuan({
  ketentuan,
  sudahSetuju,
  onSetuju,
  onCabut,
  onTutup,
}: {
  ketentuan: Ketentuan;
  sudahSetuju: boolean;
  onSetuju: () => void;
  onCabut: () => void;
  onTutup: () => void;
}) {
  const isiRef = useRef<HTMLDivElement>(null);
  const judulRef = useRef<HTMLHeadingElement>(null);
  const [sampaiBawah, setSampaiBawah] = useState(sudahSetuju);
  const [centang, setCentang] = useState(sudahSetuju);
  // Menutup popup setelah mencabut centang = persetujuan dibatalkan.
  const tutup = useCallback(() => {
    if (sudahSetuju && !centang) onCabut();
    onTutup();
  }, [sudahSetuju, centang, onCabut, onTutup]);

  const cekBawah = useCallback(() => {
    const el = isiRef.current;
    if (el && el.scrollTop + el.clientHeight >= el.scrollHeight - 8) setSampaiBawah(true);
  }, []);

  useEffect(() => {
    judulRef.current?.focus({ preventScroll: true });
    // Teks pendek yang tidak perlu digulir langsung dianggap terbaca; dicek ulang
    // saat ukuran jendela/isi berubah (mis. layar diputar atau jendela diperbesar).
    cekBawah();
    window.addEventListener("resize", cekBawah);
    const pengamat = typeof ResizeObserver !== "undefined" && isiRef.current ? new ResizeObserver(cekBawah) : null;
    if (pengamat && isiRef.current) pengamat.observe(isiRef.current);
    return () => {
      window.removeEventListener("resize", cekBawah);
      pengamat?.disconnect();
    };
  }, [cekBawah]);

  useEffect(() => {
    const escape = (e: KeyboardEvent) => { if (e.key === "Escape") tutup(); };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, [tutup]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 sm:items-center sm:p-6" onClick={tutup}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-ketentuan"
        onClick={(e) => e.stopPropagation()}
        className="flex max-h-[92vh] w-full max-w-2xl flex-col rounded-t-3xl bg-white shadow-2xl sm:rounded-3xl"
      >
        <div className="flex items-start justify-between gap-4 border-b border-stone-200 px-5 py-4 sm:px-7">
          <div>
            <h2 id="judul-ketentuan" ref={judulRef} tabIndex={-1} className="text-xl font-bold text-stone-950 outline-none">
              Ketentuan Sewa
            </h2>
            <p className="text-xs text-stone-500">Versi {ketentuan.versi}</p>
          </div>
          <button type="button" onClick={tutup} aria-label="Tutup" className="flex size-9 shrink-0 items-center justify-center rounded-full text-stone-700 hover:bg-stone-100">
            <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M6 6l12 12M18 6 6 18" /></svg>
          </button>
        </div>

        <div
          ref={isiRef}
          onScroll={cekBawah}
          tabIndex={0}
          aria-label="Isi ketentuan sewa"
          className="min-h-0 flex-1 overflow-y-auto whitespace-pre-line px-5 py-4 text-sm leading-6 text-stone-800 outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-kala/30 sm:px-7"
        >
          {ketentuan.isi.trim()}
        </div>

        <div className="space-y-3 border-t border-stone-200 px-5 py-4 sm:px-7">
          {!sampaiBawah && (
            <p role="status" className="flex items-center gap-2 rounded-xl bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
              <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 5v14M6 13l6 6 6-6" /></svg>
              Gulir sampai bawah untuk bisa menyetujui ketentuan.
            </p>
          )}
          <label className={`flex items-start gap-2 text-sm leading-5 ${sampaiBawah ? "text-stone-800" : "text-stone-400"}`}>
            <input
              type="checkbox"
              checked={centang}
              disabled={!sampaiBawah}
              onChange={(e) => setCentang(e.target.checked)}
              className="mt-0.5 size-4 accent-kala-tua disabled:cursor-not-allowed"
            />
            <span>Saya sudah membaca dan menyetujui ketentuan sewa, refund, dan denda.</span>
          </label>
          <div className="flex flex-col gap-2 sm:flex-row-reverse">
            <button
              type="button"
              disabled={!sampaiBawah || !centang}
              onClick={() => { onSetuju(); onTutup(); }}
              className="rounded-xl bg-kala px-5 py-3 font-semibold text-white hover:bg-kala-tua disabled:cursor-not-allowed disabled:opacity-45 sm:flex-1"
            >
              Setuju &amp; Lanjutkan
            </button>
            <button type="button" onClick={tutup} className="rounded-xl border border-stone-300 px-5 py-3 font-semibold text-stone-900 hover:bg-stone-50 sm:flex-1">
              Tutup
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

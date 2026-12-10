"use client";

import { useRef, useState } from "react";
import Image from "next/image";
import type { FotoGaleri } from "@/lib/foto-alat";

// Slide foto alat dari berbagai sudut: panah, titik penanda, thumbnail,
// swipe di layar sentuh, dan tombol panah keyboard saat galeri difokus.
export default function GaleriFoto({ foto, alt }: { foto: FotoGaleri[]; alt: string }) {
  const [aktif, setAktif] = useState(0);
  const awalGeser = useRef<number | null>(null);
  const banyak = foto.length > 1;

  if (foto.length === 0) {
    return <div className="aspect-square rounded-2xl bg-kala-muda/60 ring-1 ring-stone-100" />;
  }

  const pindah = (arah: number) => setAktif((i) => (i + arah + foto.length) % foto.length);
  const sekarang = foto[aktif];

  return (
    <figure
      tabIndex={banyak ? 0 : undefined}
      aria-roledescription={banyak ? "galeri foto" : undefined}
      aria-label={banyak ? `Foto ${alt}` : undefined}
      onKeyDown={(e) => {
        if (!banyak) return;
        if (e.key === "ArrowLeft") { e.preventDefault(); pindah(-1); }
        if (e.key === "ArrowRight") { e.preventDefault(); pindah(1); }
      }}
      className="outline-none focus-visible:rounded-2xl focus-visible:ring-2 focus-visible:ring-kala/40"
    >
      <div
        className="relative aspect-square touch-pan-y select-none overflow-hidden rounded-2xl bg-white shadow-[0_2px_12px_rgba(0,0,0,0.12)] ring-1 ring-stone-100"
        onPointerDown={(e) => { awalGeser.current = e.clientX; }}
        onPointerUp={(e) => {
          if (awalGeser.current === null || !banyak) return;
          const jarak = e.clientX - awalGeser.current;
          awalGeser.current = null;
          if (Math.abs(jarak) > 40) pindah(jarak < 0 ? 1 : -1);
        }}
        onPointerCancel={() => { awalGeser.current = null; }}
      >
        <Image
          key={sekarang.src}
          src={sekarang.src}
          alt={banyak ? `${alt}, foto ${aktif + 1} dari ${foto.length}` : alt}
          fill
          sizes="(min-width: 640px) 400px, 90vw"
          draggable={false}
          className="object-contain p-4"
        />
        {banyak && (
          <>
            <button
              type="button"
              onClick={() => pindah(-1)}
              aria-label="Foto sebelumnya"
              className="absolute left-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-stone-900 shadow ring-1 ring-stone-200 hover:bg-white"
            >
              <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m15 6-6 6 6 6" /></svg>
            </button>
            <button
              type="button"
              onClick={() => pindah(1)}
              aria-label="Foto berikutnya"
              className="absolute right-2 top-1/2 flex size-9 -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-stone-900 shadow ring-1 ring-stone-200 hover:bg-white"
            >
              <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="m9 6 6 6-6 6" /></svg>
            </button>
            <div className="absolute inset-x-0 bottom-2 flex justify-center gap-1.5">
              {foto.map((f, i) => (
                <button
                  key={f.src}
                  type="button"
                  onClick={() => setAktif(i)}
                  aria-label={`Tampilkan foto ${i + 1}`}
                  aria-current={i === aktif ? "true" : undefined}
                  className={`h-2 rounded-full transition-all ${i === aktif ? "w-5 bg-kala" : "w-2 bg-stone-300 hover:bg-stone-400"}`}
                />
              ))}
            </div>
          </>
        )}
      </div>

      {banyak && (
        <div className="mt-3 flex gap-2 overflow-x-auto pb-1">
          {foto.map((f, i) => (
            <button
              key={f.src}
              type="button"
              onClick={() => setAktif(i)}
              aria-label={`Pilih foto ${i + 1}`}
              aria-current={i === aktif ? "true" : undefined}
              className={`relative size-16 shrink-0 overflow-hidden rounded-lg bg-white ring-1 transition ${
                i === aktif ? "ring-2 ring-kala" : "ring-stone-200 opacity-70 hover:opacity-100"
              }`}
            >
              <Image src={f.src} alt="" fill sizes="64px" className="object-contain p-1" />
            </button>
          ))}
        </div>
      )}

      {sekarang.kredit && (
        <figcaption className="mt-2 text-[11px] leading-4 text-stone-500">
          Foto ilustrasi:{" "}
          <a href={sekarang.kredit.sumber} target="_blank" rel="noopener noreferrer" className="underline hover:text-stone-700">{sekarang.kredit.pembuat}</a>
          {" · "}
          {sekarang.kredit.urlLisensi ? (
            <a href={sekarang.kredit.urlLisensi} target="_blank" rel="noopener noreferrer" className="underline hover:text-stone-700">{sekarang.kredit.lisensi}</a>
          ) : sekarang.kredit.lisensi}
          {" · Wikimedia Commons, dipotong"}
        </figcaption>
      )}
    </figure>
  );
}

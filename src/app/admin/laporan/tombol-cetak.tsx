"use client";

// Cetak halaman laporan; pilih "Simpan sebagai PDF" di dialog cetak browser.
export default function TombolCetak() {
  return (
    <button type="button" onClick={() => window.print()} className="flex-1 rounded-lg border border-white/80 px-4 py-2 text-sm font-semibold text-white hover:bg-white/10">
      PDF / Cetak
    </button>
  );
}

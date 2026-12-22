"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { LABEL_JAMINAN } from "@/lib/gudang";
import { serahTerima, type JenisJaminan } from "./actions";

const kelasInput = "w-full rounded-lg border border-stone-300 px-2 py-1.5 text-sm outline-none focus:border-kala-tua focus:ring-2 focus:ring-kala-tua/10";

export default function FormSerahTerima({ bookingId, estimasiSewa, bisaDiambil, sewaBerakhir = false }: { bookingId: string; estimasiSewa: number; bisaDiambil: boolean; sewaBerakhir?: boolean }) {
  const router = useRouter();
  const [jenis, setJenis] = useState<JenisJaminan | "">("");
  const [lokasi, setLokasi] = useState("");
  const [sisa, setSisa] = useState(String(estimasiSewa));
  const [via, setVia] = useState<"tunai" | "qris">("tunai");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    if (!jenis) return setError("Pilih jenis kartu jaminan");
    const jumlah = Number(sisa);
    if (!confirm(`Serahkan alat ke pelanggan?\n\nJaminan: ${LABEL_JAMINAN[jenis]} (disimpan di ${lokasi.trim()})\nSisa sewa: Rp${jumlah.toLocaleString("id-ID")} via ${via === "qris" ? "QRIS" : "tunai"}`)) return;
    setLoading(true);
    setError(null);
    try {
      const hasil = await serahTerima(bookingId, { jaminanJenis: jenis, jaminanLokasi: lokasi, sisaJumlah: jumlah, sisaVia: via });
      if (!hasil.ok) setError(hasil.error);
      else router.refresh();
    } catch {
      setError("Terjadi error, coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  if (sewaBerakhir) {
    return <p className="mt-2 text-xs font-medium text-red-700">Masa sewa sudah berakhir. Alat tidak bisa diserahkan; minta admin menandai booking ini no-show.</p>;
  }
  if (!bisaDiambil) return <p className="mt-2 text-xs text-stone-500">Serah terima bisa dilakukan mulai tanggal ambil.</p>;

  return (
    <form onSubmit={simpan} className="mt-3 grid gap-2 rounded-lg bg-stone-50 p-3 sm:grid-cols-2">
      <label className="text-xs font-semibold text-stone-700">
        Kartu jaminan
        <select required value={jenis} onChange={(e) => setJenis(e.target.value as JenisJaminan)} className={`${kelasInput} mt-1`}>
          <option value="">Pilih...</option>
          {Object.entries(LABEL_JAMINAN).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
        </select>
      </label>
      <label className="text-xs font-semibold text-stone-700">
        Disimpan di
        <input required maxLength={60} value={lokasi} onChange={(e) => setLokasi(e.target.value)} placeholder="mis. Laci A-3" className={`${kelasInput} mt-1`} />
      </label>
      <label className="text-xs font-semibold text-stone-700">
        Sisa sewa dibayar (Rp)
        <input required type="number" min={0} step={1000} value={sisa} onChange={(e) => setSisa(e.target.value)} className={`${kelasInput} mt-1`} />
      </label>
      <fieldset className="text-xs font-semibold text-stone-700">
        <legend>Cara bayar</legend>
        <div className="mt-2 flex gap-3 font-normal">
          {(["tunai", "qris"] as const).map((v) => (
            <label key={v} className="flex items-center gap-1">
              <input type="radio" name={`via-${bookingId}`} checked={via === v} onChange={() => setVia(v)} />
              {v === "tunai" ? "Tunai" : "QRIS toko"}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="sm:col-span-2">
        <button type="submit" disabled={loading} className="rounded-full bg-kala-tua px-4 py-1.5 text-xs font-semibold text-white hover:bg-kala disabled:opacity-50">
          {loading ? "Menyimpan..." : "Serahkan alat"}
        </button>
        {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
      </div>
    </form>
  );
}

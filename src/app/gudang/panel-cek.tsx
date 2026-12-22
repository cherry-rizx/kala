"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { ambilKandidatPengganti, batalkanTanpaPengganti, gantiAlat, tandaiDicek, type Kandidat } from "./actions";

export type ItemCek = { id: string; nama: string; jumlah: number; varian: string; bisaDiganti: boolean; diganti: string | null };

const kelasTombol = "rounded-full px-3 py-1 text-xs font-semibold disabled:opacity-50";
const kelasInput = "w-full rounded-lg border border-stone-300 px-2 py-1.5 text-sm outline-none focus:border-kala-tua focus:ring-2 focus:ring-kala-tua/10";

function FormGanti({ item, onSelesai }: { item: ItemCek; onSelesai: (pesan: string) => void }) {
  const router = useRouter();
  const [kandidat, setKandidat] = useState<Kandidat[] | null>(null);
  const [pilihan, setPilihan] = useState("");
  const [catatan, setCatatan] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [buka, setBuka] = useState(false);

  async function bukaForm() {
    setBuka(true);
    setError(null);
    if (kandidat) return;
    const hasil = await ambilKandidatPengganti(item.id);
    if (hasil.ok) setKandidat(hasil.kandidat);
    else setError(hasil.error);
  }

  async function simpan() {
    const k = kandidat?.find((x) => x.alatId === pilihan);
    if (!k) return setError("Pilih alat pengganti");
    if (!confirm(`Ganti ${item.nama} dengan ${k.nama}? Harga sewa pelanggan tidak berubah.`)) return;
    setLoading(true);
    setError(null);
    try {
      const hasil = await gantiAlat(item.id, pilihan, catatan);
      if (!hasil.ok) return setError(hasil.error);
      setBuka(false);
      onSelesai(hasil.pesan ?? "Alat diganti");
      router.refresh();
    } catch {
      setError("Terjadi error, coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  if (!item.bisaDiganti) return null;
  if (!buka) {
    return (
      <button type="button" onClick={bukaForm} className={`${kelasTombol} border border-amber-600 text-amber-800 hover:bg-amber-50`}>
        Rusak/hilang? Ganti
      </button>
    );
  }
  const tersedia = (kandidat ?? []).filter((k) => k.sisa === null || k.sisa >= item.jumlah);
  return (
    <fieldset className="mt-2 w-full space-y-2 rounded-lg bg-amber-50 p-3">
      <legend className="sr-only">Ganti {item.nama}</legend>
      {kandidat === null && !error && <p className="text-xs text-stone-600">Mencari alat setara...</p>}
      {kandidat && tersedia.length === 0 && (
        <p className="text-xs text-red-700">Tidak ada alat setara dengan stok cukup. Batalkan booking dengan refund penuh di bawah.</p>
      )}
      {tersedia.length > 0 && (
        <>
          <label className="block text-xs font-semibold text-stone-700">
            Alat pengganti (sejenis)
            <select value={pilihan} onChange={(e) => setPilihan(e.target.value)} className={`${kelasInput} mt-1`}>
              <option value="">Pilih alat...</option>
              {tersedia.map((k) => (
                <option key={k.alatId} value={k.alatId}>{k.nama}{k.sisa !== null ? ` (sisa ${k.sisa})` : ""}</option>
              ))}
            </select>
          </label>
          <label className="block text-xs font-semibold text-stone-700">
            Alasan
            <input value={catatan} onChange={(e) => setCatatan(e.target.value)} maxLength={200} placeholder="mis. frame tenda patah" className={`${kelasInput} mt-1`} />
          </label>
        </>
      )}
      <div className="flex gap-2">
        {tersedia.length > 0 && (
          <button type="button" disabled={loading} onClick={simpan} className={`${kelasTombol} bg-amber-600 text-white hover:bg-amber-700`}>
            {loading ? "Menyimpan..." : "Simpan penggantian"}
          </button>
        )}
        <button type="button" onClick={() => setBuka(false)} className={`${kelasTombol} border border-stone-300 text-stone-700`}>Batal</button>
      </div>
      {error && <p role="alert" className="text-xs text-red-700">{error}</p>}
    </fieldset>
  );
}

export default function PanelCek({ bookingId, items }: { bookingId: string; items: ItemCek[] }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const [bukaBatal, setBukaBatal] = useState(false);
  const [alasan, setAlasan] = useState("");

  async function jalankan(aksi: () => Promise<{ ok: true; pesan?: string } | { ok: false; error: string }>) {
    setLoading(true);
    setPesan(null);
    try {
      const hasil = await aksi();
      if (!hasil.ok) setPesan({ ok: false, teks: hasil.error });
      else {
        if (hasil.pesan) setPesan({ ok: true, teks: hasil.pesan });
        router.refresh();
      }
    } catch {
      setPesan({ ok: false, teks: "Terjadi error, coba lagi." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-2 space-y-3">
      <ul className="space-y-2 text-sm text-stone-800">
        {items.map((item) => (
          <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
            <span>
              {item.jumlah}× {item.nama}
              {item.varian && <span className="text-stone-500"> ({item.varian})</span>}
              {item.diganti && <span className="block text-xs text-amber-800">Pengganti dari {item.diganti}</span>}
            </span>
            <FormGanti item={item} onSelesai={(teks) => setPesan({ ok: true, teks })} />
          </li>
        ))}
      </ul>
      <div className="flex flex-wrap gap-2 border-t border-stone-100 pt-3">
        <button
          type="button"
          disabled={loading}
          onClick={() => confirm("Semua alat sudah dicek fisik dan siap diambil?") && jalankan(() => tandaiDicek(bookingId))}
          className={`${kelasTombol} bg-kala-tua text-white hover:bg-kala`}
        >
          ✓ Semua alat siap
        </button>
        <button type="button" onClick={() => setBukaBatal((v) => !v)} className={`${kelasTombol} border border-red-300 text-red-700 hover:bg-red-50`}>
          Tidak ada pengganti
        </button>
      </div>
      {bukaBatal && (
        <fieldset className="space-y-2 rounded-lg bg-red-50 p-3">
          <legend className="sr-only">Batalkan booking</legend>
          <p className="text-xs text-red-900">Booking dibatalkan dan uang booking dikembalikan penuh. Alasan ini tampil ke pelanggan.</p>
          <input value={alasan} onChange={(e) => setAlasan(e.target.value)} maxLength={200} placeholder="mis. Tenda 4P rusak dan tidak ada pengganti" className={kelasInput} />
          <button
            type="button"
            disabled={loading}
            onClick={() => confirm("Batalkan booking ini dengan refund penuh?") && jalankan(() => batalkanTanpaPengganti(bookingId, alasan))}
            className={`${kelasTombol} bg-red-700 text-white hover:bg-red-800`}
          >
            Batalkan & refund penuh
          </button>
        </fieldset>
      )}
      {pesan && <p role={pesan.ok ? "status" : "alert"} className={`text-sm ${pesan.ok ? "text-kala-tua" : "text-red-700"}`}>{pesan.teks}</p>}
    </div>
  );
}

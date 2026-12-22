"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import type { Profil } from "@/lib/auth/profil";
import { simpanProfil } from "./actions";
import GantiPassword from "./ganti-password";

const kelasInput = "mt-1.5 w-full rounded-lg border border-kala-garis bg-white px-3 py-2.5 text-sm font-normal text-stone-900 outline-none placeholder:text-stone-400 focus:border-kala focus:ring-2 focus:ring-kala/15 read-only:bg-stone-50 read-only:text-stone-500";

export default function FormProfil({ awal, email }: { awal: Profil; email: string }) {
  const router = useRouter();
  const [isian, setIsian] = useState(awal);
  const [loading, setLoading] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const [gantiSandi, setGantiSandi] = useState(false);

  const ubah = (k: keyof Profil) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setIsian((p) => ({ ...p, [k]: e.target.value }));

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setPesan(null);
    try {
      const hasil = await simpanProfil(isian);
      if (!hasil.ok) setPesan({ ok: false, teks: hasil.error });
      else {
        setPesan({ ok: true, teks: "Profil tersimpan." });
        router.refresh();
      }
    } catch {
      setPesan({ ok: false, teks: "Terjadi error, coba lagi." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <form onSubmit={simpan} className="mt-6 rounded-2xl bg-white p-5 ring-1 ring-kala-garis sm:p-6">
        <h2 className="text-base font-bold text-kala-tua">Data diri</h2>
        <div className="mt-4 space-y-4">
          <label className="block text-sm font-semibold text-stone-800">
            Nama
            <input required minLength={2} maxLength={80} autoComplete="name" value={isian.nama} onChange={ubah("nama")} placeholder="Sesuai kartu identitas" className={kelasInput} />
          </label>
          <label className="block text-sm font-semibold text-stone-800">
            Email
            <input readOnly value={email} className={kelasInput} />
          </label>
          <label className="block text-sm font-semibold text-stone-800">
            No. WhatsApp
            <input type="tel" inputMode="tel" autoComplete="tel" maxLength={20} value={isian.noWa} onChange={ubah("noWa")} placeholder="0812-0000-0000" className={kelasInput} />
          </label>
          <label className="block text-sm font-semibold text-stone-800">
            Alamat
            <textarea rows={2} maxLength={200} autoComplete="street-address" value={isian.alamat} onChange={ubah("alamat")} placeholder="Alamat pelanggan" className={kelasInput} />
          </label>
        </div>
        <div className="mt-5 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={loading} className="rounded-lg bg-kala px-5 py-2 text-sm font-semibold text-white hover:bg-kala-tua disabled:opacity-50">
            {loading ? "Menyimpan..." : "Simpan"}
          </button>
          <button type="button" onClick={() => setGantiSandi((v) => !v)} aria-expanded={gantiSandi} className="rounded-lg border border-kala px-5 py-2 text-sm font-semibold text-kala hover:bg-kala-muda">
            Ubah kata sandi
          </button>
          {pesan && <p role={pesan.ok ? "status" : "alert"} className={`text-sm ${pesan.ok ? "text-kala" : "text-red-600"}`}>{pesan.teks}</p>}
        </div>
      </form>
      {gantiSandi && <div className="mt-6"><GantiPassword /></div>}
    </>
  );
}

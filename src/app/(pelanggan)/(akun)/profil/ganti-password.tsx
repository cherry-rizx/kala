"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

export default function GantiPassword() {
  const [baru, setBaru] = useState("");
  const [ulang, setUlang] = useState("");
  const [loading, setLoading] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setPesan(null);
    if (baru.length < 8) return setPesan({ ok: false, teks: "Password minimal 8 karakter." });
    if (baru !== ulang) return setPesan({ ok: false, teks: "Konfirmasi password tidak sama." });
    setLoading(true);
    try {
      const { error } = await createClient().auth.updateUser({ password: baru });
      if (error) {
        setPesan({
          ok: false,
          teks: error.code === "same_password"
            ? "Password baru harus berbeda dari password lama."
            : error.code === "weak_password"
              ? "Password terlalu lemah. Gunakan kombinasi huruf dan angka."
              : error.code === "reauthentication_needed"
                ? "Demi keamanan, silakan logout lalu login ulang sebelum mengganti password."
                : "Password belum berhasil diganti. Coba lagi.",
        });
        return;
      }
      setBaru("");
      setUlang("");
      setPesan({ ok: true, teks: "Password berhasil diganti." });
    } catch {
      setPesan({ ok: false, teks: "Tidak dapat menghubungi layanan login. Periksa koneksi." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={simpan} className="rounded-2xl bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.12)] ring-1 ring-stone-100">
      <h2 className="text-lg font-bold text-stone-950">Ganti Password</h2>
      <label className="mt-5 block text-sm font-semibold text-stone-700">
        Password baru
        <input type="password" autoComplete="new-password" minLength={8} required value={baru} onChange={(e) => setBaru(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-stone-300 px-4 py-3 text-base font-normal outline-none focus:border-kala focus:ring-2 focus:ring-kala/20" />
      </label>
      <label className="mt-4 block text-sm font-semibold text-stone-700">
        Ulangi password baru
        <input type="password" autoComplete="new-password" minLength={8} required value={ulang} onChange={(e) => setUlang(e.target.value)}
          className="mt-1.5 w-full rounded-xl border border-stone-300 px-4 py-3 text-base font-normal outline-none focus:border-kala focus:ring-2 focus:ring-kala/20" />
      </label>
      {pesan && <p role="status" className={`mt-4 rounded-xl px-4 py-2.5 text-sm ${pesan.ok ? "bg-kala-muda text-stone-900" : "bg-red-50 text-red-700"}`}>{pesan.teks}</p>}
      <button type="submit" disabled={loading} className="mt-5 w-full rounded-xl bg-kala py-3 font-semibold text-white hover:bg-kala-tua disabled:opacity-50">
        {loading ? "Menyimpan..." : "Simpan Password"}
      </button>
    </form>
  );
}

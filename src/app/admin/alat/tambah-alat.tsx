"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { tambahAlat } from "./actions";

const KOSONG = { nama: "", kategori: "", skemaHarga: "harian" as "harian" | "sekali_sewa", durasiHari: "", hargaSewa: "", hargaBarang: "", stokTotal: "10", deskripsi: "" };

export default function TambahAlat({ kategori }: { kategori: string[] }) {
  const router = useRouter();
  const [buka, setBuka] = useState(false);
  const [isian, setIsian] = useState(KOSONG);
  const [loading, setLoading] = useState(false);
  const [pesan, setPesan] = useState<{ ok: boolean; teks: string } | null>(null);
  const ubah = (kunci: keyof typeof KOSONG) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) =>
    setIsian((x) => ({ ...x, [kunci]: e.target.value }));

  async function simpan(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setPesan(null);
    try {
      const hasil = await tambahAlat({
        nama: isian.nama,
        kategori: isian.kategori,
        skemaHarga: isian.skemaHarga,
        durasiHari: isian.skemaHarga === "sekali_sewa" && isian.durasiHari ? Number(isian.durasiHari) : null,
        hargaSewa: Number(isian.hargaSewa || 0),
        hargaBarang: Number(isian.hargaBarang || 0),
        stokTotal: Number(isian.stokTotal || 0),
        deskripsi: isian.deskripsi,
      });
      if (!hasil.ok) return setPesan({ ok: false, teks: hasil.error });
      setPesan({ ok: true, teks: `${isian.nama.trim()} ditambahkan ke katalog.` });
      setIsian(KOSONG);
      router.refresh();
    } catch {
      setPesan({ ok: false, teks: "Terjadi error, coba lagi." });
    } finally {
      setLoading(false);
    }
  }

  const kelasInput = "mt-1 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm font-normal text-stone-900 outline-none focus:border-kala focus:ring-2 focus:ring-kala/20";

  return (
    <div className="mt-6">
      <button type="button" onClick={() => setBuka((b) => !b)} aria-expanded={buka} className="rounded-full bg-kala px-5 py-2 text-sm font-semibold text-white hover:bg-kala-tua">
        {buka ? "Tutup form" : "+ Tambah Alat"}
      </button>
      {pesan && !buka && <p role="status" className="mt-3 rounded-xl bg-kala-muda px-4 py-2.5 text-sm text-stone-900">{pesan.teks}</p>}
      {buka && (
        <form onSubmit={simpan} className="mt-4 grid gap-4 rounded-2xl bg-[#2f5f45] p-5 text-sm font-semibold text-white sm:grid-cols-2 lg:grid-cols-4">
          <label className="sm:col-span-2">Nama alat
            <input required minLength={2} maxLength={120} value={isian.nama} onChange={ubah("nama")} className={kelasInput} placeholder="mis. Headlamp LED" />
          </label>
          <label>Kategori
            <input list="daftar-kategori" maxLength={60} value={isian.kategori} onChange={ubah("kategori")} className={kelasInput} placeholder="mis. Penerangan" />
            <datalist id="daftar-kategori">{kategori.map((k) => <option key={k} value={k} />)}</datalist>
          </label>
          <label>Skema harga
            <select value={isian.skemaHarga} onChange={ubah("skemaHarga")} className={kelasInput}>
              <option value="harian">Per hari</option>
              <option value="sekali_sewa">Sekali sewa</option>
            </select>
          </label>
          <label>Harga sewa (Rp)
            <input required type="number" min={0} max={100_000_000} step={1000} value={isian.hargaSewa} onChange={ubah("hargaSewa")} className={kelasInput} />
          </label>
          <label>Harga barang (Rp)
            <input type="number" min={0} max={100_000_000} step={1000} value={isian.hargaBarang} onChange={ubah("hargaBarang")} className={kelasInput} placeholder="dasar denda" />
          </label>
          <label>Stok
            <input required type="number" min={0} max={10_000} value={isian.stokTotal} onChange={ubah("stokTotal")} className={kelasInput} />
          </label>
          {isian.skemaHarga === "sekali_sewa" ? (
            <label>Maks. hari per tarif
              <input type="number" min={1} max={30} value={isian.durasiHari} onChange={ubah("durasiHari")} className={kelasInput} placeholder="opsional" />
            </label>
          ) : <span className="max-lg:hidden" />}
          <label className="sm:col-span-2 lg:col-span-4">Deskripsi
            <textarea maxLength={300} rows={2} value={isian.deskripsi} onChange={ubah("deskripsi")} className={kelasInput} placeholder="Tampil di detail alat pada katalog" />
          </label>
          <div className="flex flex-wrap items-center gap-3 sm:col-span-2 lg:col-span-4">
            <button type="submit" disabled={loading} className="rounded-full bg-kala-lime px-6 py-2 font-semibold text-stone-900 hover:brightness-95 disabled:opacity-50">
              {loading ? "Menyimpan..." : "Simpan Alat"}
            </button>
            {pesan && <p role="status" className={pesan.ok ? "text-kala-lime" : "text-red-200"}>{pesan.teks}</p>}
          </div>
        </form>
      )}
    </div>
  );
}

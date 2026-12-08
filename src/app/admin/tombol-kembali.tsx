"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { kembalikanAlat } from "./actions";

type ItemKembali = {
  id: string;
  nama: string;
  jumlah: number;
  hargaBarang: number;
};

type ModeDenda = "persen" | "nominal";
type IsianDenda = { mode: ModeDenda; nilai: string; catatan: string };

function rupiah(n: number) {
  return `Rp${n.toLocaleString("id-ID")}`;
}

// Estimasi di layar sama dengan rumus di database (catat_pengembalian_atomik).
function hitungDenda(item: ItemKembali, isian: IsianDenda): number {
  const nilai = Number(isian.nilai || 0);
  if (!Number.isFinite(nilai)) return 0;
  return isian.mode === "nominal"
    ? Math.round(nilai)
    : item.jumlah * Math.round((item.hargaBarang * nilai) / 100);
}

export default function TombolKembali({
  bookingId,
  items,
}: {
  bookingId: string;
  items: ItemKembali[];
}) {
  const router = useRouter();
  // Alat tanpa harga barang tidak bisa dihitung dari persen: default nominal.
  const [isian, setIsian] = useState<Record<string, IsianDenda>>(
    Object.fromEntries(
      items.map((item) => [item.id, { mode: item.hargaBarang > 0 ? "persen" : "nominal", nilai: "0", catatan: "" }])
    )
  );
  const [loading, setLoading] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);

  const ubah = (id: string, perubahan: Partial<IsianDenda>) =>
    setIsian((prev) => ({ ...prev, [id]: { ...prev[id], ...perubahan } }));

  const totalDenda = items.reduce((total, item) => total + hitungDenda(item, isian[item.id]), 0);

  async function konfirmasi() {
    const ringkasan = items
      .map((item) => {
        const x = isian[item.id];
        const cara = x.mode === "persen" ? `rusak ${x.nilai || 0}%` : "nominal";
        return `${item.nama} (${item.jumlah}): ${cara} → ${rupiah(hitungDenda(item, x))}${x.catatan.trim() ? ` (${x.catatan.trim()})` : ""}`;
      })
      .join("\n");
    if (!confirm(`Konfirmasi pengembalian dengan denda berikut?\n\n${ringkasan}\n\nTotal denda: ${rupiah(totalDenda)}`)) return;

    setLoading(true);
    setPesan(null);
    try {
      const hasil = await kembalikanAlat(
        bookingId,
        items.map((item) => {
          const x = isian[item.id];
          const angka = Number(x.nilai || 0);
          return {
            bookingItemId: item.id,
            ...(x.mode === "persen" ? { persenRusak: angka } : { nominalDenda: angka }),
            ...(x.catatan.trim() ? { catatan: x.catatan.trim() } : {}),
          };
        })
      );
      if (!hasil.ok) {
        setPesan(hasil.error);
        return;
      }
      if (hasil.denda && hasil.denda > 0) {
        setPesan(`Total denda ${rupiah(hasil.denda)} kini tampil di akun pelanggan: bisa dibayar via QRIS atau tunai di toko.`);
      }
      router.refresh();
    } catch {
      setPesan("Terjadi error, coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-3 flex flex-col gap-3">
      {items.map((item) => {
        const x = isian[item.id];
        const persenBisa = item.hargaBarang > 0;
        return (
          <fieldset key={item.id} className="rounded-lg border border-stone-200 p-3 text-sm">
            <legend className="px-1 font-medium">
              {item.nama} × {item.jumlah}
            </legend>
            <p className="text-xs text-stone-500">
              {persenBisa
                ? `Harga barang ${rupiah(item.hargaBarang)} per unit`
                : "Harga barang belum diisi: gunakan nominal Rp, atau isi harga di menu Alat"}
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-center">
              <div className="flex gap-1" role="radiogroup" aria-label={`Cara hitung denda ${item.nama}`}>
                {(["persen", "nominal"] as const).map((mode) => (
                  <button
                    key={mode}
                    type="button"
                    role="radio"
                    aria-checked={x.mode === mode}
                    disabled={mode === "persen" && !persenBisa}
                    onClick={() => ubah(item.id, { mode, nilai: "0" })}
                    className={`rounded border px-2 py-1 text-xs disabled:opacity-40 ${x.mode === mode ? "border-emerald-900 bg-emerald-900 text-white" : "border-stone-300"}`}
                  >
                    {mode === "persen" ? "Persen" : "Nominal Rp"}
                  </button>
                ))}
              </div>
              <div className="flex items-center gap-1">
                <input
                  aria-label={x.mode === "persen" ? `Persen kerusakan ${item.nama}` : `Nominal denda ${item.nama}`}
                  type="number"
                  min={0}
                  max={x.mode === "persen" ? 100 : 100_000_000}
                  step={x.mode === "persen" ? 1 : 1000}
                  value={x.nilai}
                  onChange={(e) => ubah(item.id, { nilai: e.target.value })}
                  className="w-28 rounded border p-1"
                />
                <span className="text-xs text-stone-600">{x.mode === "persen" ? "% rusak" : "total untuk alat ini"}</span>
              </div>
              <span className="text-xs font-semibold text-stone-700 sm:ml-auto">{rupiah(hitungDenda(item, x))}</span>
            </div>
            <input
              aria-label={`Catatan kerusakan ${item.nama}`}
              type="text"
              maxLength={200}
              placeholder="Catatan kerusakan (opsional), mis. tiang tenda patah"
              value={x.catatan}
              onChange={(e) => ubah(item.id, { catatan: e.target.value })}
              className="mt-2 w-full rounded border p-1 text-xs"
            />
          </fieldset>
        );
      })}
      <p className="text-sm">
        Total denda: <span className="font-semibold">{rupiah(totalDenda)}</span>
      </p>
      <button
        type="button"
        disabled={loading || items.length === 0}
        onClick={konfirmasi}
        className="w-fit rounded border px-3 py-1 text-sm disabled:opacity-50"
      >
        {loading ? "Memproses..." : "Alat dikembalikan"}
      </button>
      {pesan && <p className="text-sm text-gray-700">{pesan}</p>}
    </div>
  );
}

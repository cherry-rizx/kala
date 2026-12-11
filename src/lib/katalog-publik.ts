import "server-only";

import { cacheLife } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";

export type AlatPublik = {
  id: string;
  nama: string;
  kategori: string | null;
  hargaSewa: number;
  satuanHarga: string;
  tersedia: boolean;
};

export type KatalogPublik = { rekomendasi: AlatPublik[]; kategori: string[] };

const SATUAN: Record<string, string> = { harian: "/hari", sekali_sewa: "/sewa", paket: "/paket" };
// Urutan rekomendasi mengikuti desain: tenda, carrier, sleeping bag, matras.
const PRIORITAS = [/tenda/i, /carrier/i, /sleeping/i, /matras/i];

// Katalog alat aktif untuk halaman publik (pengunjung belum login). RLS tabel
// alat hanya untuk user login, jadi dibaca di server dan hanya kolom yang
// memang ditampilkan ke publik. Di-cache 1 jam agar beranda tidak query tiap kunjungan.
export async function ambilKatalogPublik(): Promise<KatalogPublik> {
  "use cache";
  cacheLife("hours");

  const { data, error } = await createAdminClient()
    .from("alat")
    .select("id, nama, kategori, jenis_barang, skema_harga, harga_sewa, stok_total, stok_dikelola")
    .eq("aktif", true)
    .order("nama");
  // Error dilempar (bukan mengembalikan katalog kosong) agar hasil gagal tidak
  // ikut tersimpan di cache selama satu jam.
  if (error || !data) throw new Error(`Gagal memuat katalog publik: ${error?.message ?? "tanpa data"}`);

  const sewa = data.filter((a) => a.jenis_barang !== "add_on" && a.skema_harga !== "jual_putus");
  const dipilih: typeof sewa = [];
  for (const pola of PRIORITAS) {
    const cocok = sewa.find((a) => pola.test(a.nama) && !dipilih.includes(a));
    if (cocok) dipilih.push(cocok);
  }
  for (const a of sewa) {
    if (dipilih.length >= 4) break;
    if (!dipilih.includes(a) && a.jenis_barang === "satuan") dipilih.push(a);
  }

  return {
    rekomendasi: dipilih.slice(0, 4).map((a) => ({
      id: a.id,
      nama: a.nama,
      kategori: a.kategori,
      hargaSewa: Number(a.harga_sewa),
      satuanHarga: SATUAN[a.skema_harga] ?? "",
      tersedia: !a.stok_dikelola || Number(a.stok_total) > 0,
    })),
    kategori: [...new Set(sewa.map((a) => a.kategori).filter((k): k is string => !!k))],
  };
}

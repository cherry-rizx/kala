import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSessionClient, getCurrentUser } from "@/lib/supabase/session";
import BookingForm from "./booking-form";
import { profilDari } from "@/lib/auth/profil";
import { halamanAwal, peranDari } from "@/lib/auth/peran";

async function FormBooking() {
  await connection();

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  // Halaman pelanggan; admin dan petugas gudang diarahkan ke halaman mereka.
  if (peranDari(user) !== "pelanggan") redirect(halamanAwal(peranDari(user)));
  const hariIni = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

  const supabase = await createSessionClient();
  const { data: ketentuanAktif } = await supabase
    .from("ketentuan")
    .select("id, versi, isi")
    .lte("berlaku_sejak", new Date().toISOString())
    .order("berlaku_sejak", { ascending: false })
    .limit(1)
    .maybeSingle();
  const ketentuan = ketentuanAktif ?? null;

  const { data: katalog, error } = await supabase
    .from("alat")
    .select("id, nama, harga_sewa, stok_total, jenis_barang, tipe_paket, minimal_peserta, maksimal_peserta, deskripsi, kategori, skema_harga, stok_dikelola, durasi_hari, opsi_varian")
    .eq("aktif", true)
    .order("nama");

  if (error) {
    // Tetap tampilkan katalog satuan ketika kolom paket belum dimigrasikan.
    const fallback = await supabase
      .from("alat")
      .select("id, nama, harga_sewa, stok_total")
      .eq("aktif", true)
      .order("nama");
    if (fallback.error) {
      console.error("Gagal memuat daftar alat:", fallback.error.message);
      return <p className="text-red-600">Daftar alat belum dapat dimuat. Coba muat ulang halaman.</p>;
    }
    const alatSatuan = (fallback.data ?? []).map((item) => ({
      ...item,
      jenis_barang: "satuan" as const,
      tipe_paket: null,
      minimal_peserta: 1,
      maksimal_peserta: null,
      deskripsi: null,
      kategori: null,
      skema_harga: "harian" as const,
      stok_dikelola: true,
      durasi_hari: null,
      opsi_varian: {} as Record<string, string[]>,
    }));
    return <BookingForm alat={alatSatuan} paketKatalogAktif={false} hariIni={hariIni} ketentuan={ketentuan} namaAwal={profilDari(user).nama} />;
  }

  return <BookingForm alat={katalog ?? []} paketKatalogAktif hariIni={hariIni} ketentuan={ketentuan} namaAwal={profilDari(user).nama} />;
}

export default function BookingPage() {
  return (
    <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8 lg:py-10">
      <h1 className="text-2xl font-bold text-stone-950 sm:text-3xl">Katalog Alat</h1>
      <p className="mt-1 text-sm text-stone-600">
        Pilih perlengkapan dan tanggal sewa. Uang booking Rp20.000 dibayar online; pelunasan sewa dilakukan di toko.
      </p>
      <Suspense fallback={<p className="mt-6 text-gray-600">Memuat daftar alat...</p>}>
        <FormBooking />
      </Suspense>
    </main>
  );
}

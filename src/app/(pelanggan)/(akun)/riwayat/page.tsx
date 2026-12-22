import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSessionClient, getCurrentUser } from "@/lib/supabase/session";
import RiwayatList from "./riwayat-list";
import { sinkronkanBookingMenunggu } from "@/lib/midtrans/status";
import { halamanAwal, peranDari } from "@/lib/auth/peran";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function DaftarRiwayat({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const { tab } = await searchParams;

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  // Halaman pelanggan; admin dan petugas gudang diarahkan ke halaman mereka.
  if (peranDari(user) !== "pelanggan") redirect(halamanAwal(peranDari(user)));
  await sinkronkanBookingMenunggu(user.id);

  // RLS memastikan hanya booking milik user ini yang terambil. Semua kolom
  // diambil dalam satu query (dulu 5 query berurutan).
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("booking")
    .select("id, nama_pelanggan, status, tanggal_mulai, tanggal_selesai, batas_bayar, created_at, refund_jumlah, denda_jumlah, denda_dibayar_via, jenis_paket, jumlah_peserta, total_sewa, items:booking_item(id, jumlah, denda_jumlah, denda_persen, denda_catatan, alat:alat_id(nama))")
    .order("created_at", { ascending: false });

  if (error) {
    // Detail error database hanya dicatat di server, tidak ditampilkan ke pelanggan.
    console.error("Gagal memuat riwayat:", error.message);
    return <p className="text-red-600">Riwayat belum dapat dimuat. Coba muat ulang halaman.</p>;
  }

  type ItemRiwayat = {
    id: string;
    jumlah: number;
    denda_jumlah: number | null;
    denda_persen: number | null;
    denda_catatan: string | null;
    alat: { nama: string } | null;
  };
  const JENIS_PAKET = ["alat_satuan", "tektok", "rombongan", "camp"] as const;
  type JenisPaket = (typeof JENIS_PAKET)[number];
  const bookings = (data ?? []).map((booking) => {
    const itemMentah = (booking.items ?? []) as unknown as ItemRiwayat[];
    const jenis = (JENIS_PAKET as readonly string[]).includes(booking.jenis_paket) ? (booking.jenis_paket as JenisPaket) : undefined;
    return {
      id: booking.id,
      nama_pelanggan: booking.nama_pelanggan,
      status: booking.status,
      tanggal_mulai: booking.tanggal_mulai,
      tanggal_selesai: booking.tanggal_selesai,
      batas_bayar: booking.batas_bayar,
      created_at: booking.created_at,
      items: itemMentah.map((item) => ({ id: item.id, jumlah: item.jumlah, nama: item.alat?.nama ?? "Alat tidak lagi tersedia" })),
      denda_jumlah: Number(booking.denda_jumlah ?? 0),
      denda_dibayar_via: booking.denda_dibayar_via ?? null,
      denda_rincian: itemMentah
        .filter((item) => Number(item.denda_jumlah ?? 0) > 0)
        .map((item) => ({
          id: item.id,
          nama: item.alat?.nama ?? "Alat",
          jumlah: Number(item.denda_jumlah),
          persen: item.denda_persen,
          catatan: item.denda_catatan ?? null,
        })),
      total_sewa: Number(booking.total_sewa ?? 0),
      refund_jumlah: Number(booking.refund_jumlah ?? 0),
      jenis_paket: jenis,
      jumlah_peserta: jenis ? Number(booking.jumlah_peserta ?? 1) : undefined,
    };
  });

  return (
    <>
      <RiwayatList bookings={bookings} tabAwal={typeof tab === "string" ? tab : undefined} />
    </>
  );
}

export default function RiwayatPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto w-full max-w-3xl px-4 py-6 sm:px-8 lg:py-10">
      <h1 className="text-2xl font-bold text-stone-950 sm:text-3xl">Riwayat Booking Saya</h1>
      <p className="mt-1 text-sm text-stone-600">Lihat semua riwayat pemesanan kamu di sini.</p>
      <Suspense fallback={<p className="mt-6 text-gray-600">Memuat riwayat...</p>}>
        <DaftarRiwayat searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

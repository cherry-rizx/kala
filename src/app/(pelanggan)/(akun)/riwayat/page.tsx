import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSessionClient, getCurrentUser } from "@/lib/supabase/session";
import RiwayatList from "./riwayat-list";
import { sinkronkanBookingMenunggu } from "@/lib/midtrans/status";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

async function DaftarRiwayat({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const { tab } = await searchParams;

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  await sinkronkanBookingMenunggu(user.id);

  // RLS memastikan hanya booking milik user ini yang terambil
  const supabase = await createSessionClient();
  const { data, error } = await supabase
    .from("booking")
    .select("id, nama_pelanggan, status, tanggal_mulai, tanggal_selesai, batas_bayar, created_at, items:booking_item(id, jumlah, alat:alat_id(nama))")
    .order("created_at", { ascending: false });

  if (error) {
    // Detail error database hanya dicatat di server, tidak ditampilkan ke pelanggan.
    console.error("Gagal memuat riwayat:", error.message);
    return <p className="text-red-600">Riwayat belum dapat dimuat. Coba muat ulang halaman.</p>;
  }

  // Kolom tambahan dibaca terpisah. Jika gagal, daftar tetap tampil, tetapi
  // pelanggan diberi tahu bahwa nominal refund/sewa belum lengkap alih-alih
  // diam-diam melihat Rp0.
  let detailTidakLengkap = false;
  const refundById = new Map<string, number>();
  const dendaById = new Map<string, number>();
  if (data?.length) {
    const { data: refundRows, error: errRefund } = await supabase
      .from("booking")
      .select("id, refund_jumlah, denda_jumlah")
      .in("id", data.map((booking) => booking.id));
    if (errRefund) {
      detailTidakLengkap = true;
      console.error("Gagal memuat nominal refund riwayat:", errRefund.message);
    }
    for (const item of refundRows ?? []) {
      refundById.set(item.id, Number(item.refund_jumlah ?? 0));
      dendaById.set(item.id, Number(item.denda_jumlah ?? 0));
    }
  }

  // Rincian denda hanya untuk booking yang kena denda. Kolom catatan dan
  // metode bayar berasal dari migrasi-denda.sql; tanpa itu rincian tetap
  // tampil tanpa catatan/metode.
  type ItemDenda = { id: string; booking_id: string; denda_jumlah: number; denda_persen: number | null; denda_catatan?: string | null };
  const idDenda = [...dendaById].filter(([, jumlah]) => jumlah > 0).map(([id]) => id);
  const rincianDenda = new Map<string, ItemDenda[]>();
  const metodeDenda = new Map<string, string | null>();
  if (idDenda.length) {
    const kolomItem = "id, booking_id, denda_jumlah, denda_persen";
    const awal = await supabase.from("booking_item").select(`${kolomItem}, denda_catatan`).in("booking_id", idDenda).gt("denda_jumlah", 0);
    let itemDenda = awal.data as ItemDenda[] | null;
    if (awal.error) {
      const ulang = await supabase.from("booking_item").select(kolomItem).in("booking_id", idDenda).gt("denda_jumlah", 0);
      itemDenda = ulang.data as ItemDenda[] | null;
      if (ulang.error) {
        detailTidakLengkap = true;
        console.error("Gagal memuat rincian denda:", ulang.error.message);
      }
    }
    for (const item of itemDenda ?? []) {
      rincianDenda.set(item.booking_id, [...(rincianDenda.get(item.booking_id) ?? []), item]);
    }
    const { data: metodeRows } = await supabase.from("booking").select("id, denda_dibayar_via").in("id", idDenda);
    for (const item of metodeRows ?? []) metodeDenda.set(item.id, item.denda_dibayar_via ?? null);
  }
  const paketById = new Map<string, { jenis: "alat_satuan" | "tektok" | "rombongan" | "camp"; peserta: number; totalSewa: number }>();
  if (data?.length) {
    const { data: paketRows, error: errPaket } = await supabase
      .from("booking")
      .select("id, jenis_paket, jumlah_peserta, total_sewa")
      .in("id", data.map((booking) => booking.id));
    if (errPaket) {
      detailTidakLengkap = true;
      console.error("Gagal memuat detail paket riwayat:", errPaket.message);
    }
    for (const item of paketRows ?? []) {
      if (["alat_satuan", "tektok", "rombongan", "camp"].includes(item.jenis_paket)) {
        paketById.set(item.id, {
          jenis: item.jenis_paket as "alat_satuan" | "tektok" | "rombongan" | "camp",
          peserta: Number(item.jumlah_peserta ?? 1),
          totalSewa: Number(item.total_sewa ?? 0),
        });
      }
    }
  }
  type ItemRiwayat = { id: string; jumlah: number; alat: { nama: string } | null };
  const bookings = (data ?? []).map((booking) => {
    const items = ((booking.items ?? []) as unknown as ItemRiwayat[]).map((item) => ({
      id: item.id,
      jumlah: item.jumlah,
      nama: item.alat?.nama ?? "Alat tidak lagi tersedia",
    }));
    const namaItem = new Map(items.map((item) => [item.id, item.nama]));
    return {
    ...booking,
    items,
    denda_jumlah: dendaById.get(booking.id) ?? 0,
    denda_dibayar_via: metodeDenda.get(booking.id) ?? null,
    denda_rincian: (rincianDenda.get(booking.id) ?? []).map((item) => ({
      id: item.id,
      nama: namaItem.get(item.id) ?? "Alat",
      jumlah: Number(item.denda_jumlah),
      persen: item.denda_persen,
      catatan: item.denda_catatan ?? null,
    })),
    total_sewa: paketById.get(booking.id)?.totalSewa ?? 0,
    refund_jumlah: refundById.get(booking.id) ?? 0,
    jenis_paket: paketById.get(booking.id)?.jenis,
    jumlah_peserta: paketById.get(booking.id)?.peserta,
    };
  });

  return (
    <>
      {detailTidakLengkap && (
        <p className="mt-6 rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-900">
          Sebagian detail (nominal sewa, paket, refund, atau denda) belum dapat dimuat. Muat ulang halaman untuk mencoba lagi.
        </p>
      )}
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

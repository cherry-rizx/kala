import { Suspense } from "react";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/supabase/session";
import { createAdminClient } from "@/lib/supabase/server";
import { sinkronkanBookingMenunggu } from "@/lib/midtrans/status";
import { kodeBooking, rentangTanggal, rupiah } from "@/lib/format";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

// order_id kiriman Midtrans: <uuid booking>-<timestamp>.
const ORDER_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}-\d{10,16}$/i;

function IkonHasil({ jenis }: { jenis: "berhasil" | "menunggu" | "gagal" }) {
  const warna = jenis === "berhasil" ? "bg-kala" : jenis === "menunggu" ? "bg-amber-500" : "bg-red-500";
  return (
    <span className={`mx-auto flex size-24 items-center justify-center rounded-full ${warna}`} aria-hidden>
      <svg viewBox="0 0 24 24" className="size-12" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
        {jenis === "berhasil" ? <path d="m5 12.5 4.5 4.5L19 7.5" /> : jenis === "menunggu" ? <path d="M12 7v5l3 2" /> : <path d="M7 7l10 10M17 7 7 17" />}
      </svg>
    </span>
  );
}

async function HasilPembayaran({ searchParams }: { searchParams: SearchParams }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const { order_id: orderParam } = await searchParams;
  const orderId = typeof orderParam === "string" && ORDER_RE.test(orderParam) ? orderParam : null;

  // Webhook bisa terlambat; sinkronkan dulu order milik pelanggan ini.
  await sinkronkanBookingMenunggu(user.id);

  const admin = createAdminClient();
  const { data: pembayaran } = orderId
    ? await admin.from("booking_pembayaran").select("order_id, booking_id, jumlah, status, jenis, redirect_url").eq("order_id", orderId).maybeSingle()
    : { data: null };
  // Data hanya ditampilkan bila booking-nya milik user yang sedang login.
  const { data: booking } = pembayaran
    ? await admin.from("booking").select("id, pelanggan_id, status, tanggal_mulai, tanggal_selesai").eq("id", pembayaran.booking_id).maybeSingle()
    : { data: null };

  if (!pembayaran || !booking || booking.pelanggan_id !== user.id) {
    return (
      <div className="text-center">
        <h1 className="text-3xl font-extrabold text-stone-950">Status pembayaran</h1>
        <p className="mt-3 text-stone-700">Detail transaksi tidak ditemukan. Cek status terbaru di halaman Booking Saya.</p>
        <Link href="/riwayat" className="mt-8 inline-block rounded-xl bg-kala px-8 py-3 font-semibold text-white hover:bg-kala-tua">Buka Booking Saya</Link>
      </div>
    );
  }

  const denda = (pembayaran.jenis ?? "booking") === "denda";
  // Pembayaran yang sudah masuk tetapi akan/sudah direfund bukan "gagal":
  // jangan sampai pelanggan disuruh membayar lagi.
  const direfund = ["refund", "partial_refund"].includes(pembayaran.status);
  const perluRefund = pembayaran.status === "perlu_refund";
  const hasil: "berhasil" | "menunggu" | "gagal" =
    pembayaran.status === "berhasil" || direfund || perluRefund
      ? "berhasil"
      : ["dibuat", "pending"].includes(pembayaran.status) ? "menunggu" : "gagal";
  const judul = direfund
    ? "Pembayaran Sudah Direfund"
    : perluRefund
      ? "Pembayaran Diterima"
      : hasil === "berhasil" ? "Pembayaran Berhasil!" : hasil === "menunggu" ? "Menunggu Pembayaran" : "Pembayaran Belum Berhasil";
  const sub = direfund
    ? "Dana pembayaran ini sudah dikembalikan ke kamu. Tidak perlu membayar lagi."
    : perluRefund
      ? "Tagihan ini ternyata sudah lunas sebelumnya, jadi pembayaran ini akan direfund oleh admin. Tidak perlu membayar lagi."
      : hasil === "berhasil"
      ? denda
        ? "Denda kamu sudah lunas. Terima kasih!"
        : booking.status === "terkonfirmasi"
          ? "Booking kamu telah dikonfirmasi."
          : booking.status === "menunggu_refund"
            ? "Pembayaran masuk setelah booking dibatalkan; uang booking akan direfund admin."
            : "Pembayaran sudah kami terima."
      : hasil === "menunggu"
        ? "Pembayaran belum kami terima. Selesaikan pembayaran, lalu muat ulang halaman ini."
        : "Transaksi kedaluwarsa atau dibatalkan. Kamu bisa mencoba membayar lagi dari halaman detail booking.";

  return (
    <div className="text-center">
      <IkonHasil jenis={hasil} />
      <h1 className="mt-8 text-3xl font-extrabold text-stone-950 sm:text-4xl">{judul}</h1>
      <p className="mt-3 text-lg font-medium text-stone-900">{sub}</p>

      <dl className="mx-auto mt-10 grid max-w-xl gap-5 rounded-2xl bg-white p-7 text-left shadow-[0_4px_16px_rgba(0,0,0,0.12)] ring-1 ring-stone-100 sm:grid-cols-2">
        <div>
          <dt className="text-sm font-semibold text-stone-700">Kode Booking</dt>
          <dd className="text-lg font-medium text-stone-950">{kodeBooking(booking.id)}</dd>
        </div>
        <div>
          <dt className="text-sm font-semibold text-stone-700">{denda ? "Pembayaran Denda" : "Uang Booking"}</dt>
          <dd className="text-lg font-medium text-stone-950">{rupiah(Number(pembayaran.jumlah))}</dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-sm font-semibold text-stone-700">Tanggal Sewa</dt>
          <dd className="text-lg font-medium text-stone-950">{rentangTanggal(booking.tanggal_mulai, booking.tanggal_selesai)}</dd>
        </div>
      </dl>

      <div className="mx-auto mt-8 flex max-w-xl flex-col gap-3 sm:flex-row">
        {hasil === "menunggu" && pembayaran.redirect_url ? (
          <a href={pembayaran.redirect_url} className="flex-1 rounded-xl bg-kala px-6 py-3 font-semibold text-white hover:bg-kala-tua">Lanjutkan Pembayaran</a>
        ) : (
          <Link href={`/riwayat/${booking.id}`} className="flex-1 rounded-xl bg-kala px-6 py-3 font-semibold text-white hover:bg-kala-tua">Lihat Detail Booking</Link>
        )}
        <Link href="/dashboard" className="flex-1 rounded-xl border-2 border-kala px-6 py-3 font-semibold text-kala-tua hover:bg-white">Kembali ke Dashboard</Link>
      </div>
    </div>
  );
}

export default function PembayaranSelesaiPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-background px-4 py-12">
      <div className="w-full max-w-3xl">
        <Suspense fallback={<p className="text-center text-stone-600">Memeriksa status pembayaran...</p>}>
          <HasilPembayaran searchParams={searchParams} />
        </Suspense>
      </div>
    </main>
  );
}

import "server-only";

import { createAdminClient } from "@/lib/supabase/server";
import { ambilSemuaBaris } from "@/lib/supabase/paginasi";

export type BookingRingkas = {
  id: string;
  nama_pelanggan: string;
  status: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  created_at: string;
  denda_jumlah: number | null;
  denda_dibayar_via: string | null;
  sisa_dibayar_jumlah: number | null;
  sisa_dibayar_via: string | null;
  diserahkan_at: string | null;
};

export type PembayaranRingkas = {
  order_id: string;
  booking_id: string;
  jumlah: number;
  status: string;
  jenis: string | null;
  created_at: string;
  updated_at: string;
};

export const STATUS_AKTIF = ["terkonfirmasi", "sedang_disewa", "menunggu_denda"];

export function hariIniWIB() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
}

// Sama dengan filter "Perlu tindakan" di Kelola Booking.
export function perluTindakan(b: Pick<BookingRingkas, "status" | "tanggal_mulai" | "tanggal_selesai">, hariIni = hariIniWIB()) {
  return b.status === "menunggu_refund"
    || b.status === "menunggu_denda"
    || (b.status === "terkonfirmasi" && b.tanggal_mulai <= hariIni)
    || (b.status === "sedang_disewa" && b.tanggal_selesai <= hariIni);
}

// Data dasar untuk dashboard dan laporan admin. Hanya dipanggil dari
// halaman yang sudah lolos wajibAdmin().
export async function ambilDataAdmin() {
  const admin = createAdminClient();
  const [bookingRes, bayarRes] = await Promise.all([
    ambilSemuaBaris((dari, sampai) =>
      admin
        .from("booking")
        .select("id, nama_pelanggan, status, tanggal_mulai, tanggal_selesai, created_at, denda_jumlah, denda_dibayar_via, sisa_dibayar_jumlah, sisa_dibayar_via, diserahkan_at")
        .order("created_at", { ascending: false })
        .order("id")
        .range(dari, sampai)),
    ambilSemuaBaris((dari, sampai) =>
      admin
        .from("booking_pembayaran")
        .select("order_id, booking_id, jumlah, status, jenis, created_at, updated_at")
        .order("created_at", { ascending: false })
        .order("order_id")
        .range(dari, sampai)),
  ]);
  if (bookingRes.error || bayarRes.error) {
    console.error("Gagal memuat data admin:", bookingRes.error?.message ?? bayarRes.error?.message);
    return null;
  }
  const bookings = (bookingRes.data ?? []) as BookingRingkas[];
  const pembayaran = (bayarRes.data ?? []) as PembayaranRingkas[];

  const berhasil = pembayaran.filter((p) => p.status === "berhasil");
  const pendapatanBooking = berhasil.filter((p) => (p.jenis ?? "booking") === "booking").reduce((t, p) => t + Number(p.jumlah), 0);
  const dendaQris = berhasil.filter((p) => p.jenis === "denda").reduce((t, p) => t + Number(p.jumlah), 0);
  const dendaTunai = bookings.filter((b) => b.denda_dibayar_via === "tunai").reduce((t, b) => t + Number(b.denda_jumlah ?? 0), 0);
  // Sisa sewa yang diterima gudang saat serah terima (tunai atau QRIS toko).
  const sisaSewa = bookings.reduce((t, b) => t + Number(b.sisa_dibayar_jumlah ?? 0), 0);

  return {
    bookings,
    pembayaran,
    pendapatanBooking,
    dendaQris,
    dendaTunai,
    sisaSewa,
    totalPendapatan: pendapatanBooking + dendaQris + dendaTunai + sisaSewa,
  };
}

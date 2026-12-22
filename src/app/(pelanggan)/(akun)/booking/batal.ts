"use server";

import { createSessionClient, getCurrentUser } from "@/lib/supabase/session";
import { createAdminClient } from "@/lib/supabase/server";
import { hitungRefund } from "@/lib/booking/rules";
import { kedaluwarsakanTransaksiMidtrans } from "@/lib/midtrans/status";
import { peranDari } from "@/lib/auth/peran";

type HasilBatal =
  | { ok: true; status: "dibatalkan" | "hangus" | "menunggu_refund"; refund: number }
  | { ok: false; error: string };

export async function batalkanBooking(bookingId: string): Promise<HasilBatal> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Silakan login terlebih dahulu" };
  if (peranDari(user) !== "pelanggan") return { ok: false, error: "Pembatalan dari akun staf dilakukan lewat panel admin" };

  const supabase = await createSessionClient();
  const { data: booking, error } = await supabase
    .from("booking")
    .select("id, status, tanggal_mulai, jumlah_booking")
    .eq("id", bookingId)
    .eq("pelanggan_id", user.id)
    .single();

  if (error || !booking) return { ok: false, error: "Booking tidak ditemukan" };

  if (booking.status !== "menunggu_bayar" && booking.status !== "terkonfirmasi") {
    return { ok: false, error: "Booking ini tidak bisa dibatalkan" };
  }
  // Masa sewa yang sudah dimulai tidak bisa dibatalkan sendiri oleh pelanggan
  // (alat mungkin sudah diambil); penyelesaiannya lewat admin di toko.
  const hariIni = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  if (booking.status === "terkonfirmasi" && booking.tanggal_mulai < hariIni) {
    return { ok: false, error: "Masa sewa sudah dimulai, pembatalan tidak bisa dilakukan. Hubungi admin." };
  }

  const refund =
    booking.status === "menunggu_bayar"
      ? 0
      : hitungRefund(
          new Date(`${booking.tanggal_mulai}T00:00:00Z`),
          new Date(`${hariIni}T00:00:00Z`),
          booking.jumlah_booking
        );

  let statusBaru: "dibatalkan" | "hangus" | "menunggu_refund";
  if (booking.status === "menunggu_bayar") statusBaru = "dibatalkan";
  else if (refund > 0) statusBaru = "menunggu_refund";
  else statusBaru = "hangus";

  const admin = createAdminClient();
  const { data: updated, error: errUpdate } = await admin
    .from("booking")
    .update({
      status: statusBaru,
      refund_jumlah: refund,
      updated_at: new Date().toISOString(),
    })
    .eq("id", booking.id)
    .eq("status", booking.status)
    .select("id");

  if (errUpdate) return { ok: false, error: "Gagal membatalkan booking" };
  if (!updated || updated.length === 0) {
    return { ok: false, error: "Booking tidak berubah, muat ulang halaman" };
  }

  if (booking.status === "menunggu_bayar") {
    const { data: pending } = await admin
      .from("booking_pembayaran")
      .select("order_id")
      .eq("booking_id", booking.id)
      .eq("status", "pending");
    await Promise.all((pending ?? []).map((p) => kedaluwarsakanTransaksiMidtrans(p.order_id)));
  }

  return { ok: true, status: statusBaru, refund };
}

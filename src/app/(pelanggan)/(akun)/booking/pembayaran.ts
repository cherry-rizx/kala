"use server";

import { createSessionClient, getCurrentUser } from "@/lib/supabase/session";
import { createAdminClient } from "@/lib/supabase/server";
import { buatTransaksiSnap } from "@/lib/midtrans/snap";
import { urlAplikasi } from "@/lib/app-url";
import { peranDari } from "@/lib/auth/peran";

type HasilBayar = { ok: true; redirectUrl: string } | { ok: false; error: string };

export async function bayarBooking(bookingId: string): Promise<HasilBayar> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Silakan login terlebih dahulu" };
  // Policy RLS admin bisa membaca semua booking; pembayaran hanya untuk pemilik akun pelanggan.
  if (peranDari(user) !== "pelanggan") return { ok: false, error: "Pembayaran hanya bisa dilakukan dari akun pelanggan" };

  const supabase = await createSessionClient();
  const { data: booking, error } = await supabase
    .from("booking")
    .select("id, status, jumlah_booking, batas_bayar, nama_pelanggan")
    .eq("id", bookingId)
    .eq("pelanggan_id", user.id)
    .single();

  if (error || !booking) return { ok: false, error: "Booking tidak ditemukan" };
  if (booking.status !== "menunggu_bayar") {
    return { ok: false, error: "Booking ini sudah tidak menunggu pembayaran" };
  }
  // Snap berlaku dalam satuan menit (dibulatkan ke bawah); sisa < 1 menit berarti
  // halaman bayar akan kedaluwarsa sebelum pelanggan sempat membayar.
  if (booking.batas_bayar && new Date(booking.batas_bayar).getTime() - Date.now() < 60_000) {
    return { ok: false, error: "Batas waktu pembayaran sudah lewat atau kurang dari 1 menit lagi" };
  }

  const orderId = `${booking.id}-${Date.now()}`;

  const admin = createAdminClient();
  const { data: pembayaranAktif } = await admin
    .from("booking_pembayaran")
    .select("status, redirect_url, created_at")
    .eq("booking_id", booking.id)
    .in("status", ["dibuat", "pending"])
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();

  if (pembayaranAktif) {
    if (pembayaranAktif.redirect_url) return { ok: true, redirectUrl: pembayaranAktif.redirect_url };
    // Percobaan "dibuat" tanpa redirect lebih dari 10 menit berarti pembuatan
    // Snap terputus. Biarkan RPC menandainya gagal dan membuat percobaan baru,
    // agar pelanggan tidak terkunci sampai batas bayar habis.
    const umurMs = Date.now() - new Date(pembayaranAktif.created_at).getTime();
    if (pembayaranAktif.status !== "dibuat" || umurMs < 10 * 60 * 1000) {
      return { ok: false, error: "Transaksi sedang dibuat. Tunggu sebentar lalu coba lagi." };
    }
  }

  const { error: errAttempt } = await admin.rpc("buat_percobaan_pembayaran", {
    p_booking_id: booking.id,
    p_order_id: orderId,
  });
  if (errAttempt) {
    const { data: existing } = await admin
      .from("booking_pembayaran")
      .select("redirect_url")
      .eq("booking_id", booking.id)
      .in("status", ["dibuat", "pending"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (existing?.redirect_url) return { ok: true, redirectUrl: existing.redirect_url };
    return { ok: false, error: "Batas pembayaran sudah lewat atau booking sudah berubah. Muat ulang halaman." };
  }

  try {
    const { redirectUrl } = await buatTransaksiSnap({
      orderId,
      jumlah: booking.jumlah_booking,
      namaPelanggan: booking.nama_pelanggan,
      email: user.email ?? "",
      batasBayar: booking.batas_bayar ? new Date(booking.batas_bayar) : null,
      finishUrl: (await urlAplikasi())?.concat("/pembayaran/selesai") ?? null,
    });

    await admin
      .from("booking_pembayaran")
      .update({ status: "pending", redirect_url: redirectUrl, updated_at: new Date().toISOString() })
      .eq("order_id", orderId);

    return { ok: true, redirectUrl };
  } catch {
    await admin
      .from("booking_pembayaran")
      .update({ status: "gagal_membuat", updated_at: new Date().toISOString() })
      .eq("order_id", orderId);
    return { ok: false, error: "Transaksi pembayaran gagal dibuat. Silakan coba lagi." };
  }
}

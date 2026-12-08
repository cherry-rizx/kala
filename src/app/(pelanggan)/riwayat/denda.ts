"use server";

import { createSessionClient, getCurrentUser } from "@/lib/supabase/session";
import { createAdminClient } from "@/lib/supabase/server";
import { buatTransaksiSnap } from "@/lib/midtrans/snap";
import { urlAplikasi } from "@/lib/app-url";

type HasilBayar = { ok: true; redirectUrl: string } | { ok: false; error: string };

// Pelanggan membayar denda kerusakan lewat QRIS. Nominal selalu diambil dari
// booking.denda_jumlah yang ditetapkan admin, bukan dari input pelanggan.
export async function bayarDenda(bookingId: string): Promise<HasilBayar> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Silakan login terlebih dahulu" };

  // Session client: RLS memastikan hanya booking milik user ini yang terbaca.
  const supabase = await createSessionClient();
  const { data: booking, error } = await supabase
    .from("booking")
    .select("id, status, denda_jumlah, nama_pelanggan")
    .eq("id", bookingId)
    .maybeSingle();

  if (error || !booking) return { ok: false, error: "Booking tidak ditemukan" };
  if (booking.status !== "menunggu_denda" || !(Number(booking.denda_jumlah) > 0)) {
    return { ok: false, error: "Booking ini tidak memiliki denda yang perlu dibayar" };
  }

  const admin = createAdminClient();
  const cariPercobaanAktif = () =>
    admin
      .from("booking_pembayaran")
      .select("status, redirect_url, created_at")
      .eq("booking_id", booking.id)
      .eq("jenis", "denda")
      .in("status", ["dibuat", "pending"])
      .order("created_at", { ascending: false })
      .limit(1)
      .maybeSingle();

  const { data: aktif, error: errAktif } = await cariPercobaanAktif();
  if (errAktif) {
    // Kolom "jenis" baru ada setelah migrasi-denda.sql dijalankan.
    console.error("Gagal memeriksa pembayaran denda:", errAktif.message);
    return { ok: false, error: "Pembayaran denda online belum tersedia. Silakan bayar tunai di toko." };
  }
  if (aktif) {
    if (aktif.redirect_url) return { ok: true, redirectUrl: aktif.redirect_url };
    const umurMs = Date.now() - new Date(aktif.created_at).getTime();
    if (aktif.status !== "dibuat" || umurMs < 10 * 60 * 1000) {
      return { ok: false, error: "Transaksi sedang dibuat. Tunggu sebentar lalu coba lagi." };
    }
  }

  // Panjang order_id maksimal 50: uuid (36) + "-" + timestamp (13).
  const orderId = `${booking.id}-${Date.now()}`;
  const { error: errAttempt } = await admin.rpc("buat_percobaan_pembayaran_denda", {
    p_booking_id: booking.id,
    p_order_id: orderId,
  });
  if (errAttempt) {
    const { data: existing } = await cariPercobaanAktif();
    if (existing?.redirect_url) return { ok: true, redirectUrl: existing.redirect_url };
    if (errAttempt.code === "PGRST202") {
      return { ok: false, error: "Pembayaran denda online belum tersedia. Silakan bayar tunai di toko." };
    }
    return { ok: false, error: "Denda sudah lunas atau berubah. Muat ulang halaman." };
  }

  try {
    const { redirectUrl } = await buatTransaksiSnap({
      orderId,
      jumlah: Number(booking.denda_jumlah),
      namaPelanggan: booking.nama_pelanggan,
      email: user.email ?? "",
      idItem: "DENDA",
      namaItem: "Denda kerusakan KALA",
      finishUrl: (await urlAplikasi())?.concat("/riwayat") ?? null,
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
    return { ok: false, error: "Transaksi pembayaran denda gagal dibuat. Silakan coba lagi." };
  }
}

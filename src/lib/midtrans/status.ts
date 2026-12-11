import { midtransConfig } from "./config";
import { createAdminClient } from "@/lib/supabase/server";

const BASE = midtransConfig.isProduction
  ? "https://api.midtrans.com"
  : "https://api.sandbox.midtrans.com";

export type StatusMidtrans = {
  status_code?: string | number;
  order_id?: string;
  transaction_id?: string;
  payment_type?: string;
  transaction_status: string;
  refund_amount?: string | number;
  gross_amount?: string | number;
  transaction_time?: string;
  settlement_time?: string;
};

// Midtrans mengirim waktu dalam format "YYYY-MM-DD HH:mm:ss" zona WIB (GMT+7).
function parseWaktuMidtrans(nilai: string | undefined): number | null {
  if (!nilai || !/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(nilai)) return null;
  const waktu = Date.parse(`${nilai.replace(" ", "T")}+07:00`);
  return Number.isFinite(waktu) ? waktu : null;
}

export type HasilCekMidtrans =
  | { jenis: "ada"; status: StatusMidtrans }
  // Order belum punya transaksi di Midtrans, mis. halaman Snap dibuka tetapi
  // pelanggan belum memilih metode bayar.
  | { jenis: "tidak_ada" }
  // Status tidak bisa dipastikan (jaringan, timeout, konfigurasi).
  | { jenis: "gagal" };

export async function cekStatusMidtransDetail(orderId: string): Promise<HasilCekMidtrans> {
  if (!midtransConfig.serverKey) return { jenis: "gagal" };
  const auth = Buffer.from(`${midtransConfig.serverKey}:`).toString("base64");
  try {
    const res = await fetch(`${BASE}/v2/${encodeURIComponent(orderId)}/status`, {
      headers: { Accept: "application/json", Authorization: `Basic ${auth}` },
      cache: "no-store",
      // Halaman riwayat menunggu pemanggilan ini; jangan biarkan menggantung.
      signal: AbortSignal.timeout(8000),
    });
    if (res.status === 404) return { jenis: "tidak_ada" };
    if (!res.ok) return { jenis: "gagal" };

    const body = (await res.json()) as StatusMidtrans;
    // status_code di body bukan selalu "200": pending memakai "201", deny
    // "202", expire "407". Order tidak ditemukan dibungkus "404" dalam HTTP 200.
    if (String(body.status_code) === "404") return { jenis: "tidak_ada" };
    if (typeof body.transaction_status !== "string") return { jenis: "gagal" };
    return { jenis: "ada", status: body };
  } catch {
    return { jenis: "gagal" };
  }
}

export async function cekStatusMidtrans(orderId: string): Promise<StatusMidtrans | null> {
  const hasil = await cekStatusMidtransDetail(orderId);
  return hasil.jenis === "ada" ? hasil.status : null;
}

// Menutup transaksi pending agar QR tidak bisa dibayar lagi, misalnya
// setelah pelanggan membatalkan booking. Gagal di sini tidak fatal:
// pembayaran yang tetap masuk akan diarahkan ke antrian refund.
export async function kedaluwarsakanTransaksiMidtrans(orderId: string): Promise<boolean> {
  if (!midtransConfig.serverKey) return false;
  const auth = Buffer.from(`${midtransConfig.serverKey}:`).toString("base64");
  try {
    const res = await fetch(`${BASE}/v2/${encodeURIComponent(orderId)}/expire`, {
      method: "POST",
      headers: { Accept: "application/json", Authorization: `Basic ${auth}` },
      cache: "no-store",
      signal: AbortSignal.timeout(8000),
    });
    return res.ok;
  } catch {
    return false;
  }
}

export async function terapkanStatusMidtrans(orderId: string, status: StatusMidtrans) {
  const admin = createAdminClient();
  // Kolom "jenis" baru ada setelah migrasi-denda.sql. Sebelum itu semua
  // percobaan adalah uang booking, jadi jangan sampai webhook berhenti total.
  const kolom = "order_id, booking_id, jumlah, status, transaction_status";
  const hasilAwal = await admin
    .from("booking_pembayaran")
    .select(`${kolom}, jenis`)
    .eq("order_id", orderId)
    .maybeSingle<{ order_id: string; booking_id: string; jumlah: number; status: string; transaction_status: string | null; jenis?: string }>();
  let pembayaran = hasilAwal.data;
  if (hasilAwal.error) {
    // Hanya "kolom tidak ada" (42703) yang boleh jatuh ke mode lama. Error lain
    // jangan sampai membuat pembayaran denda diproses sebagai uang booking.
    if (hasilAwal.error.code !== "42703") {
      throw new Error(`Gagal memuat percobaan pembayaran ${orderId}: ${hasilAwal.error.message}`);
    }
    ({ data: pembayaran } = await admin
      .from("booking_pembayaran")
      .select(kolom)
      .eq("order_id", orderId)
      .maybeSingle());
  }
  if (!pembayaran) return;
  const jenisPembayaran = pembayaran.jenis ?? "booking";
  if (status.gross_amount !== undefined) {
    const nominalTransaksi = Number(status.gross_amount);
    if (!Number.isFinite(nominalTransaksi) || Math.round(nominalTransaksi) !== pembayaran.jumlah) return;
  }

  const { data: booking, error: errBooking } = await admin
    .from("booking")
    .select("id, status, jumlah_booking, batas_bayar, refund_jumlah, updated_at")
    .eq("id", pembayaran.booking_id)
    .maybeSingle();
  if (errBooking) throw new Error(`Gagal memuat booking ${pembayaran.booking_id}: ${errBooking.message}`);
  if (!booking) return;

  const sekarang = new Date().toISOString();
  const transactionStatus = status.transaction_status;
  const statusPercobaan =
    transactionStatus === "settlement" || transactionStatus === "capture"
      ? "berhasil"
      : transactionStatus === "refund"
        ? "refund"
        : transactionStatus === "partial_refund"
          ? "partial_refund"
          : ["expire", "deny", "cancel", "failure"].includes(transactionStatus)
            ? "gagal"
            : "pending";

  // Notifikasi bisa datang tidak berurutan atau dikirim ulang oleh Midtrans.
  // "pending" yang terlambat tidak boleh menimpa percobaan yang sudah final,
  // dan "settlement" duplikat tidak boleh menimpa percobaan yang sudah di-refund.
  const statusSebelumnya = pembayaran.status as string;
  const sudahFinal = !["dibuat", "pending"].includes(statusSebelumnya);
  const sudahDibayar = ["berhasil", "refund", "partial_refund"].includes(statusSebelumnya);
  if (statusPercobaan === "berhasil" && ["refund", "partial_refund", "perlu_refund"].includes(statusSebelumnya)) {
    return;
  }
  const settlement = transactionStatus === "settlement" || transactionStatus === "capture";
  const dendaSettlement = jenisPembayaran === "denda" && settlement;
  // Notifikasi yang sama persis (dikirim ulang) tidak perlu ditulis lagi, agar
  // updated_at (dipakai sebagai waktu bayar di timeline & laporan) tidak bergeser.
  const duplikat = statusPercobaan === statusSebelumnya && pembayaran.transaction_status === transactionStatus;
  // Settlement denda: hanya satu proses (webhook vs sinkron) yang boleh memenangkan
  // transisi ke "berhasil"; yang kalah berhenti, bukan mengira ada bayar ganda.
  let menangTransisi = true;
  if (!(statusPercobaan === "pending" && sudahFinal) && !duplikat) {
    let ubah = admin
      .from("booking_pembayaran")
      .update({ status: statusPercobaan, transaction_status: transactionStatus, updated_at: sekarang })
      .eq("order_id", orderId);
    if (dendaSettlement) ubah = ubah.in("status", ["dibuat", "pending", "gagal"]);
    const { data: diubah, error: errUbah } = await ubah.select("order_id");
    // Error dilempar agar webhook membalas 5xx dan Midtrans mengirim ulang.
    if (errUbah) throw new Error(`Gagal mencatat status pembayaran ${orderId}: ${errUbah.message}`);
    if (dendaSettlement) menangTransisi = (diubah?.length ?? 0) > 0;
  }

  // Pembayaran denda punya alur sendiri: hanya settlement yang melunasi denda.
  // Status lain (expire, refund, cancel) cukup dicatat pada percobaan di atas;
  // logika uang booking di bawah tidak boleh menyentuh booking ini.
  if (jenisPembayaran === "denda") {
    if (dendaSettlement) {
      // Proses lain sudah memproses settlement ini lebih dulu.
      if (!menangTransisi) return;
      const { data: dilunasi, error: errLunas } = await admin
        .from("booking")
        .update({ status: "selesai", denda_dibayar_via: "qris", denda_lunas_at: sekarang, updated_at: sekarang })
        .eq("id", booking.id)
        .eq("status", "menunggu_denda")
        .select("id");
      if (errLunas) throw new Error(`Gagal melunasi denda booking ${booking.id}: ${errLunas.message}`);
      // Booking sudah tidak menunggu denda (mis. lebih dulu dilunasi tunai atau
      // lewat QRIS lain) padahal order ini baru pertama kali tercatat dibayar:
      // pelanggan membayar dua kali. Tandai agar admin me-refund-nya; notifikasi
      // refund dari Midtrans nanti mengubah status ini menjadi "refund".
      if (!dilunasi?.length && statusSebelumnya !== "berhasil") {
        await admin
          .from("booking_pembayaran")
          .update({ status: "perlu_refund", updated_at: sekarang })
          .eq("order_id", orderId);
        console.error(`Denda booking ${booking.id} terbayar ganda lewat order ${orderId}; perlu refund.`);
      }
    }
    return;
  }

  if (settlement) {
    // Settlement untuk order ini sudah pernah diproses. Booking yang sejak itu
    // berubah (mis. hangus karena batal < H-8 atau no-show) jangan dipindah
    // ke antrian refund hanya karena notifikasi yang sama datang lagi.
    if (sudahDibayar && booking.status !== "menunggu_bayar") return;

    // Tepat waktu atau tidak ditentukan dari waktu pembayaran di Midtrans,
    // bukan waktu notifikasi diterima: webhook bisa terlambat berjam-jam.
    const batas = booking.batas_bayar ? new Date(booking.batas_bayar).getTime() : null;
    const waktuBayar = parseWaktuMidtrans(status.settlement_time ?? status.transaction_time);
    const batasLewat = batas !== null && batas <= Date.now();
    const dibayarTepatWaktu = batas === null || (waktuBayar ?? Date.now()) <= batas;
    // Dibatalkan cron (bukan oleh pelanggan): pembatalan tercatat setelah batas bayar.
    const dibatalkanOtomatis =
      booking.status === "dibatalkan"
      && Number(booking.refund_jumlah ?? 0) === 0
      && batas !== null
      && new Date(booking.updated_at).getTime() >= batas;

    if (booking.status === "menunggu_bayar" && !batasLewat) {
      const { error: errKonfirmasi } = await admin
        .from("booking")
        .update({ status: "terkonfirmasi", updated_at: sekarang })
        .eq("id", booking.id)
        .eq("status", "menunggu_bayar");
      if (errKonfirmasi) throw new Error(`Gagal mengonfirmasi booking ${booking.id}: ${errKonfirmasi.message}`);
      return;
    }

    if (dibayarTepatWaktu && (booking.status === "menunggu_bayar" || dibatalkanOtomatis)) {
      // Stok booking ini sudah dilepas; pulihkan hanya jika stok masih cukup.
      const { data: pulih, error: errPulih } = await admin.rpc("pulihkan_booking_terbayar", {
        p_booking_id: booking.id,
      });
      if (errPulih) throw new Error(`Gagal memulihkan booking ${booking.id}: ${errPulih.message}`);
      if (pulih === true) return;
    }

    if (["menunggu_bayar", "dibatalkan", "hangus"].includes(booking.status)) {
      // Pembayaran yang masuk setelah pembatalan harus dikembalikan, bukan
      // menghidupkan kembali reservasi alat yang sudah dilepas.
      const { error: errRefund } = await admin
        .from("booking")
        .update({
          status: "menunggu_refund",
          refund_jumlah: booking.jumlah_booking,
          midtrans_order_id: orderId,
          updated_at: sekarang,
        })
        .eq("id", booking.id)
        .in("status", ["menunggu_bayar", "dibatalkan", "hangus"]);
      if (errRefund) throw new Error(`Gagal memindahkan booking ${booking.id} ke antrian refund: ${errRefund.message}`);
    }
    return;
  }

  if (transactionStatus === "refund" || transactionStatus === "partial_refund") {
    const refundJumlah = Number(status.refund_amount);
    if (!Number.isFinite(refundJumlah) || refundJumlah <= 0 || refundJumlah > booking.jumlah_booking) return;

    await admin
      .from("booking")
      .update({
        status: "dibatalkan",
        refund_jumlah: Math.round(refundJumlah),
        refund_at: sekarang,
        midtrans_order_id: orderId,
        updated_at: sekarang,
      })
      .eq("id", booking.id)
      .in("status", ["terkonfirmasi", "menunggu_refund", "dibatalkan"]);
    return;
  }

  if (["expire", "deny", "cancel", "failure"].includes(transactionStatus)
      && booking.status === "menunggu_bayar"
      && booking.batas_bayar
      && new Date(booking.batas_bayar).getTime() <= Date.now()) {
    await admin
      .from("booking")
      .update({ status: "dibatalkan", updated_at: sekarang })
      .eq("id", booking.id)
      .eq("status", "menunggu_bayar");
  }

  if (transactionStatus === "cancel" && pembayaran.transaction_status === "capture"
      && ["terkonfirmasi", "menunggu_refund"].includes(booking.status)) {
    await admin
      .from("booking")
      .update({ status: "dibatalkan", refund_jumlah: 0, refund_at: null, updated_at: sekarang })
      .eq("id", booking.id)
      .in("status", ["terkonfirmasi", "menunggu_refund"]);
  }
}

// Versi untuk server action: error DB dikembalikan sebagai false (dan dicatat)
// agar aksi bisa menampilkan pesan yang jelas, bukan error umum.
export async function terapkanStatusAman(orderId: string, status: StatusMidtrans): Promise<boolean> {
  try {
    await terapkanStatusMidtrans(orderId, status);
    return true;
  } catch (e) {
    console.error("Gagal menerapkan status Midtrans:", e instanceof Error ? e.message : e);
    return false;
  }
}

// Halaman Snap paling lama berlaku 24 jam (default Midtrans), plus margin.
const BATAS_SNAP_MATI_MS = 25 * 60 * 60 * 1000;

// Cadangan bila webhook Midtrans tidak sampai (mis. server/ngrok mati).
// Dengan pelangganId: hanya order milik pelanggan yang membuka Riwayat, agar
// satu kunjungan tidak memicu puluhan panggilan API untuk user lain.
// Tanpa pelangganId (dashboard admin): semua order, yang TERBARU dulu (order
// lama yang ditinggalkan tidak boleh menutupi order baru yang sudah dibayar),
// supaya pembayaran yang sudah masuk tetap tercatat walau pelanggannya tidak kembali.
// Juga mengulang percobaan "berhasil" yang booking-nya masih menunggu_bayar
// (mis. update booking sempat gagal saat webhook diproses).
// Pembatas frekuensi per server: dashboard admin auto-refresh tiap 15 detik,
// jadi sinkron global cukup sekali per menit. Per pelanggan dibuat singkat
// agar halaman hasil pembayaran tetap cepat menangkap status terbaru.
const sinkronTerakhir = new Map<string, number>();
const JEDA_SINKRON_ADMIN_MS = 60_000;
const JEDA_SINKRON_PELANGGAN_MS = 10_000;

export async function sinkronkanBookingMenunggu(pelangganId?: string) {
  const kunci = pelangganId ?? "*admin*";
  const jeda = pelangganId ? JEDA_SINKRON_PELANGGAN_MS : JEDA_SINKRON_ADMIN_MS;
  const sekarang = Date.now();
  if (sekarang - (sinkronTerakhir.get(kunci) ?? 0) < jeda) return;
  sinkronTerakhir.set(kunci, sekarang);
  if (sinkronTerakhir.size > 1000) sinkronTerakhir.clear();

  const admin = createAdminClient();
  let query = admin
    .from("booking_pembayaran")
    .select("order_id, created_at, booking:booking_id!inner(pelanggan_id)")
    .in("status", ["dibuat", "pending"]);
  let queryTertunda = admin
    .from("booking_pembayaran")
    .select("order_id, created_at, booking:booking_id!inner(pelanggan_id, status)")
    .eq("status", "berhasil")
    .eq("booking.status", "menunggu_bayar");
  if (pelangganId) {
    query = query.eq("booking.pelanggan_id", pelangganId);
    queryTertunda = queryTertunda.eq("booking.pelanggan_id", pelangganId);
  }
  const [{ data: menunggu, error }, { data: tertunda }] = await Promise.all([
    query.order("created_at", { ascending: false }).limit(20),
    queryTertunda.order("created_at", { ascending: false }).limit(10),
  ]);
  if (error) return;
  const daftar = [...(tertunda ?? []), ...(menunggu ?? [])];

  await Promise.all(
    daftar.map(async (pembayaran) => {
      const hasil = await cekStatusMidtransDetail(pembayaran.order_id);
      if (hasil.jenis === "ada") {
        // Satu order yang gagal diproses tidak boleh menggagalkan halaman.
        try {
          await terapkanStatusMidtrans(pembayaran.order_id, hasil.status);
        } catch (e) {
          console.error("Sinkron pembayaran gagal:", e instanceof Error ? e.message : e);
        }
        return;
      }
      // Tidak pernah ada transaksi dan halaman bayarnya sudah pasti mati
      // (Snap berlaku paling lama 24 jam): tutup agar tidak dicek terus.
      if (hasil.jenis === "tidak_ada"
          && Date.now() - new Date(pembayaran.created_at).getTime() > BATAS_SNAP_MATI_MS) {
        await admin
          .from("booking_pembayaran")
          .update({ status: "gagal", updated_at: new Date().toISOString() })
          .eq("order_id", pembayaran.order_id)
          .in("status", ["dibuat", "pending"]);
      }
    })
  );
}

import { NextResponse } from "next/server";
import crypto from "crypto";
import { midtransConfig } from "@/lib/midtrans/config";
import {
  cekStatusMidtransDetail,
  terapkanStatusMidtrans,
  type StatusMidtrans,
} from "@/lib/midtrans/status";
import { createAdminClient } from "@/lib/supabase/server";

type NotifikasiMidtrans = StatusMidtrans & {
  order_id: string;
  status_code: string | number;
  gross_amount: string | number;
  signature_key: string;
};

export async function POST(req: Request) {
  if (!midtransConfig.serverKey) {
    return NextResponse.json({ error: "Konfigurasi Midtrans belum lengkap" }, { status: 503 });
  }

  let body: NotifikasiMidtrans;
  try {
    body = (await req.json()) as NotifikasiMidtrans;
  } catch {
    return NextResponse.json({ error: "Body JSON tidak valid" }, { status: 400 });
  }

  if (
    !body ||
    typeof body.order_id !== "string" ||
    (typeof body.status_code !== "string" && typeof body.status_code !== "number") ||
    (typeof body.gross_amount !== "string" && typeof body.gross_amount !== "number") ||
    typeof body.signature_key !== "string" ||
    typeof body.transaction_status !== "string"
  ) {
    return NextResponse.json({ error: "Field notifikasi tidak lengkap" }, { status: 400 });
  }

  const expected = crypto
    .createHash("sha512")
    .update(body.order_id + body.status_code + body.gross_amount + midtransConfig.serverKey)
    .digest();
  const received = Buffer.from(body.signature_key, "hex");
  const signatureCocok =
    received.length === expected.length && crypto.timingSafeEqual(expected, received);

  let status: StatusMidtrans = body;
  if (!signatureCocok) {
    // Signature dari Midtrans tidak selalu cocok dengan server key kita (terjadi
    // di sandbox). Jangan percaya isi notifikasi: tanyakan sendiri status order
    // ke Midtrans memakai server key, dan pakai jawaban itu.
    // Hanya untuk order yang memang kita buat, agar notifikasi palsu tidak
    // memicu panggilan API untuk order_id sembarang.
    const supabase = createAdminClient();
    const { data: pembayaran, error } = await supabase
      .from("booking_pembayaran")
      .select("order_id")
      .eq("order_id", body.order_id)
      .maybeSingle();
    if (error) {
      return NextResponse.json({ error: "Gagal memeriksa order" }, { status: 500 });
    }
    if (!pembayaran) {
      return NextResponse.json({ error: "Order tidak dikenal" }, { status: 404 });
    }

    const hasil = await cekStatusMidtransDetail(body.order_id);
    if (hasil.jenis === "gagal") {
      // 5xx agar Midtrans mengirim ulang notifikasi nanti.
      return NextResponse.json({ error: "Status Midtrans belum bisa dipastikan" }, { status: 503 });
    }
    if (hasil.jenis === "tidak_ada" || hasil.status.order_id !== body.order_id) {
      return NextResponse.json({ error: "Transaksi tidak ditemukan di Midtrans" }, { status: 404 });
    }
    status = hasil.status;
  }

  try {
    await terapkanStatusMidtrans(body.order_id, status);
  } catch (e) {
    // 5xx membuat Midtrans mengirim ulang notifikasi, sehingga pembayaran yang
    // gagal dicatat karena error sesaat tidak hilang.
    console.error("Webhook Midtrans gagal diproses:", e instanceof Error ? e.message : e);
    return NextResponse.json({ error: "Gagal memproses notifikasi" }, { status: 500 });
  }
  return NextResponse.json({ ok: true });
}

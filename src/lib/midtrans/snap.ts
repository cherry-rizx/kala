import midtransClient from "midtrans-client";
import { midtransConfig } from "./config";

const snap = new midtransClient.Snap({
  isProduction: midtransConfig.isProduction,
  serverKey: midtransConfig.serverKey,
  clientKey: midtransConfig.clientKey,
});

type ParamTransaksi = {
  orderId: string;
  jumlah: number;
  namaPelanggan: string;
  email: string;
  // Transaksi tidak boleh bisa dibayar setelah batas bayar booking lewat.
  batasBayar?: Date | null;
  // Halaman tujuan setelah pelanggan selesai di halaman pembayaran Midtrans.
  finishUrl?: string | null;
  // Item yang tampil di halaman Midtrans; default uang booking.
  idItem?: string;
  namaItem?: string;
};

export async function buatTransaksiSnap(p: ParamTransaksi) {
  if (p.batasBayar && p.batasBayar.getTime() - Date.now() < 60_000) {
    throw new Error("Sisa waktu bayar kurang dari 1 menit");
  }
  const params = {
    transaction_details: {
      order_id: p.orderId,
      gross_amount: p.jumlah,
    },
    customer_details: {
      first_name: p.namaPelanggan,
      email: p.email,
    },
    item_details: [
      { id: p.idItem ?? "BOOKING", price: p.jumlah, quantity: 1, name: p.namaItem ?? "Uang booking KALA" },
    ],
    ...(p.batasBayar
      ? {
          expiry: {
            unit: "minute",
            // Dibulatkan ke bawah agar Snap tidak pernah berlaku melewati batas bayar.
            duration: Math.floor((p.batasBayar.getTime() - Date.now()) / 60000),
          },
        }
      : {}),
    ...(p.finishUrl ? { callbacks: { finish: p.finishUrl } } : {}),
  };

  const transaksi = await snap.createTransaction(
    params as Parameters<typeof snap.createTransaction>[0]
  );

  return {
    token: transaksi.token as string,
    redirectUrl: transaksi.redirect_url as string,
  };
}
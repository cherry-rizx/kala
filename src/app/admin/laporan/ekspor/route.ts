import { getCurrentUser } from "@/lib/supabase/session";
import { ambilDataAdmin } from "@/lib/admin/statistik";
import { kodeBooking } from "@/lib/format";
import { labelStatus } from "@/lib/booking/status";
import { peranDari } from "@/lib/auth/peran";

// Sel CSV: dikutip dan diamankan dari formula injection saat dibuka di Excel.
function sel(nilai: string | number | null | undefined) {
  let teks = nilai === null || nilai === undefined ? "" : String(nilai);
  if (/^[=+\-@\t\r]/.test(teks)) teks = `'${teks}`;
  return `"${teks.replace(/"/g, '""')}"`;
}

export async function GET() {
  const user = await getCurrentUser();
  if (!user || peranDari(user) !== "admin") {
    return new Response("Hanya admin yang bisa mengunduh laporan", { status: 403 });
  }
  const data = await ambilDataAdmin();
  if (!data) return new Response("Data laporan belum dapat dimuat", { status: 500 });

  const dibayar = new Map<string, number>();
  for (const p of data.pembayaran) {
    if (p.status === "berhasil" && (p.jenis ?? "booking") === "booking") {
      dibayar.set(p.booking_id, (dibayar.get(p.booking_id) ?? 0) + Number(p.jumlah));
    }
  }

  const baris = [
    ["Kode Booking", "Pelanggan", "Status", "Mulai Sewa", "Selesai Sewa", "Dibuat (WIB)", "Uang Booking Dibayar", "Sisa Sewa Dibayar", "Sisa Sewa Via", "Denda", "Denda Dibayar Via"],
    ...data.bookings.map((b) => [
      kodeBooking(b.id),
      b.nama_pelanggan,
      labelStatus(b.status),
      b.tanggal_mulai,
      b.tanggal_selesai,
      new Date(b.created_at).toLocaleString("sv-SE", { timeZone: "Asia/Jakarta" }),
      dibayar.get(b.id) ?? 0,
      Number(b.sisa_dibayar_jumlah ?? 0),
      b.sisa_dibayar_via ?? "",
      Number(b.denda_jumlah ?? 0),
      b.denda_dibayar_via ?? "",
    ]),
  ];
  // BOM agar Excel membaca UTF-8 dengan benar; pemisah titik koma untuk locale Indonesia.
  const csv = "﻿" + baris.map((r) => r.map(sel).join(";")).join("\r\n");
  const tanggal = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="laporan-kala-${tanggal}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

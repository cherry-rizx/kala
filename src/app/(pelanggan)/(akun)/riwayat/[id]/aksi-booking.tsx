"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { bayarBooking } from "../../booking/pembayaran";
import { batalkanBooking } from "../../booking/batal";
import { bayarDenda } from "../denda";
import { rupiah } from "@/lib/format";

// Tombol aksi di halaman detail booking: bayar uang booking, bayar denda
// via QRIS, atau batalkan. Semua validasi tetap di server action.
export default function AksiBooking({ bookingId, status, denda, tanggalMulai }: { bookingId: string; status: string; denda: number; tanggalMulai: string }) {
  // Masa sewa yang sudah dimulai tidak bisa dibatalkan pelanggan (dicek juga di server).
  const bisaBatal = status === "menunggu_bayar"
    || (status === "terkonfirmasi" && tanggalMulai >= new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }));
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);

  async function jalankan(aksi: () => Promise<void>) {
    setLoading(true);
    setPesan(null);
    try {
      await aksi();
    } catch {
      setPesan("Terjadi kendala. Silakan coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  const bayar = () => jalankan(async () => {
    const hasil = await bayarBooking(bookingId);
    if (!hasil.ok) { setPesan(hasil.error); router.refresh(); return; }
    window.location.assign(hasil.redirectUrl);
  });

  const lunasiDenda = () => jalankan(async () => {
    const hasil = await bayarDenda(bookingId);
    if (!hasil.ok) { setPesan(hasil.error); router.refresh(); return; }
    window.location.assign(hasil.redirectUrl);
  });

  const batal = () => {
    const teks = status === "menunggu_bayar"
      ? "Batalkan booking yang belum dibayar?"
      : "Ajukan pembatalan booking ini? Ketentuan refund H-8 tetap berlaku.";
    if (!confirm(teks)) return;
    jalankan(async () => {
      const hasil = await batalkanBooking(bookingId);
      if (!hasil.ok) { setPesan(hasil.error); return; }
      setPesan(
        hasil.status === "menunggu_refund"
          ? `Pembatalan diterima. Refund ${rupiah(hasil.refund)} menunggu konfirmasi admin.`
          : hasil.status === "dibatalkan" ? "Booking dibatalkan." : "Booking hangus, tidak ada refund karena pembatalan kurang dari H-8."
      );
      router.refresh();
    });
  };

  const adaAksi = status === "menunggu_bayar" || bisaBatal || (status === "menunggu_denda" && denda > 0);
  if (!adaAksi && !pesan) return null;

  return (
    <div className="mt-6 flex flex-wrap items-center gap-3">
      {status === "menunggu_bayar" && (
        <button type="button" onClick={bayar} disabled={loading} className="rounded-full bg-kala px-6 py-2.5 font-semibold text-white hover:bg-kala-tua disabled:opacity-50">
          {loading ? "Memproses..." : "Bayar uang booking"}
        </button>
      )}
      {status === "menunggu_denda" && denda > 0 && (
        <button type="button" onClick={lunasiDenda} disabled={loading} className="rounded-full bg-[#1f4a33] px-6 py-2.5 font-semibold text-white hover:bg-kala-tua disabled:opacity-50">
          {loading ? "Memproses..." : `Bayar denda ${rupiah(denda)} via QRIS`}
        </button>
      )}
      {bisaBatal && (
        <button type="button" onClick={batal} disabled={loading} className="rounded-full border border-red-500 px-6 py-2.5 font-semibold text-red-600 hover:bg-red-50 disabled:opacity-50">
          Batalkan booking
        </button>
      )}
      {pesan && <p role="status" className="basis-full rounded-xl bg-kala-muda px-4 py-2.5 text-sm text-stone-900">{pesan}</p>}
    </div>
  );
}

import { Suspense } from "react";
import Link from "next/link";
import { wajibAdmin } from "@/lib/auth/admin";
import AutoRefresh from "@/components/auto-refresh";
import { sinkronkanBookingMenunggu } from "@/lib/midtrans/status";
import { ambilDataAdmin } from "@/lib/admin/statistik";
import { kodeBooking, rupiah, waktuWIB } from "@/lib/format";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

const LABEL_STATUS: Record<string, { label: string; warna: string }> = {
  berhasil: { label: "Berhasil", warna: "bg-kala-lime text-stone-900" },
  pending: { label: "Menunggu bayar", warna: "bg-amber-100 text-amber-900" },
  dibuat: { label: "Dibuat", warna: "bg-amber-50 text-amber-900" },
  gagal: { label: "Gagal / kedaluwarsa", warna: "bg-stone-200 text-stone-700" },
  gagal_membuat: { label: "Gagal dibuat", warna: "bg-stone-200 text-stone-700" },
  refund: { label: "Direfund", warna: "bg-sky-100 text-sky-900" },
  partial_refund: { label: "Refund sebagian", warna: "bg-sky-100 text-sky-900" },
  perlu_refund: { label: "Perlu refund", warna: "bg-red-100 text-red-800" },
};

const FILTER = [
  { id: "semua", label: "Semua" },
  { id: "berhasil", label: "Berhasil" },
  { id: "menunggu", label: "Menunggu" },
  { id: "refund", label: "Refund" },
  { id: "gagal", label: "Gagal" },
] as const;

function cocok(filter: string, status: string) {
  if (filter === "berhasil") return status === "berhasil";
  if (filter === "menunggu") return status === "pending" || status === "dibuat";
  if (filter === "refund") return ["refund", "partial_refund", "perlu_refund"].includes(status);
  if (filter === "gagal") return status === "gagal" || status === "gagal_membuat";
  return true;
}

async function DaftarPembayaran({ searchParams }: { searchParams: SearchParams }) {
  await wajibAdmin();
  await sinkronkanBookingMenunggu();
  const data = await ambilDataAdmin();
  if (!data) return <p className="mt-6 text-red-600">Data pembayaran belum dapat dimuat.</p>;

  const { status: statusParam } = await searchParams;
  const filter = FILTER.some((f) => f.id === statusParam) ? (statusParam as string) : "semua";
  const namaPerBooking = new Map(data.bookings.map((b) => [b.id, b.nama_pelanggan]));
  const daftar = data.pembayaran.filter((p) => cocok(filter, p.status));
  const menunggu = data.pembayaran.filter((p) => cocok("menunggu", p.status));
  const perluRefund = data.pembayaran.filter((p) => p.status === "perlu_refund");

  return (
    <>
      <section aria-label="Ringkasan pembayaran" className="mt-6 grid gap-4 @3xl:grid-cols-3">
        {[
          { label: "Pendapatan online", nilai: rupiah(data.pendapatanBooking + data.dendaQris), sub: "uang booking + denda QRIS" },
          { label: "Menunggu pembayaran", nilai: String(menunggu.length), sub: rupiah(menunggu.reduce((t, p) => t + Number(p.jumlah), 0)) },
          { label: "Perlu refund", nilai: String(perluRefund.length), sub: "denda terbayar dua kali" },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl bg-[#2f5f45] p-5 text-white shadow-sm">
            <p className="text-sm text-white/80">{k.label}</p>
            <p className="mt-1 text-2xl font-bold">{k.nilai}</p>
            <p className="text-xs text-white/70">{k.sub}</p>
          </div>
        ))}
      </section>

      <nav aria-label="Filter status pembayaran" className="mt-6 flex flex-wrap gap-2">
        {FILTER.map((f) => (
          <Link
            key={f.id}
            href={f.id === "semua" ? "/admin/pembayaran" : `/admin/pembayaran?status=${f.id}`}
            aria-current={filter === f.id ? "page" : undefined}
            className={`rounded-full border px-4 py-1 text-xs font-semibold ${filter === f.id ? "border-kala bg-kala text-white" : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"}`}
          >
            {f.label}
          </Link>
        ))}
      </nav>

      <div className="mt-4 overflow-x-auto rounded-2xl bg-[#2f5f45] p-3 shadow-sm sm:p-4">
        {daftar.length === 0 ? (
          <p className="p-4 text-sm text-white/85">Tidak ada transaksi pada filter ini.</p>
        ) : (
          <>
          {/* HP: kartu per transaksi. */}
          <ul className="flex flex-col gap-2 @4xl:hidden">
            {daftar.map((p) => {
              const st = LABEL_STATUS[p.status] ?? { label: p.status, warna: "bg-stone-200 text-stone-700" };
              return (
                <li key={p.order_id} className="rounded-xl bg-white p-3 text-sm">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="truncate font-semibold text-stone-900">{namaPerBooking.get(p.booking_id) ?? "-"}</p>
                      <p className="font-mono text-xs text-stone-500">{kodeBooking(p.booking_id)} · {(p.jenis ?? "booking") === "denda" ? "Denda" : "Uang booking"}</p>
                    </div>
                    <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.warna}`}>{st.label}</span>
                  </div>
                  <div className="mt-2 flex justify-between text-xs text-stone-600">
                    <span>{waktuWIB(p.updated_at)}</span>
                    <span className="text-sm font-bold text-stone-950">{rupiah(Number(p.jumlah))}</span>
                  </div>
                </li>
              );
            })}
          </ul>
          <table className="w-full min-w-[720px] text-left text-sm text-white @max-4xl:hidden">
            <thead className="text-xs text-white/70">
              <tr className="border-b border-white/15">
                <th className="px-3 py-2 font-semibold">Kode Booking</th>
                <th className="px-3 py-2 font-semibold">Pelanggan</th>
                <th className="px-3 py-2 font-semibold">Jenis</th>
                <th className="px-3 py-2 font-semibold">Jumlah</th>
                <th className="px-3 py-2 font-semibold">Status</th>
                <th className="px-3 py-2 font-semibold">Diperbarui</th>
              </tr>
            </thead>
            <tbody>
              {daftar.map((p) => {
                const st = LABEL_STATUS[p.status] ?? { label: p.status, warna: "bg-stone-200 text-stone-700" };
                return (
                  <tr key={p.order_id} className="border-b border-white/10 last:border-0">
                    <td className="px-3 py-2.5 font-mono text-xs" title={`Order ID: ${p.order_id}`}>{kodeBooking(p.booking_id)}</td>
                    <td className="px-3 py-2.5">{namaPerBooking.get(p.booking_id) ?? "-"}</td>
                    <td className="px-3 py-2.5">{(p.jenis ?? "booking") === "denda" ? "Denda" : "Uang booking"}</td>
                    <td className="px-3 py-2.5 font-semibold">{rupiah(Number(p.jumlah))}</td>
                    <td className="px-3 py-2.5"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${st.warna}`}>{st.label}</span></td>
                    <td className="px-3 py-2.5 text-white/80">{waktuWIB(p.updated_at)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          </>
        )}
      </div>
      <p className="mt-3 text-xs text-stone-500">
        Konfirmasi pembayaran dan refund tetap dilakukan dari halaman Kelola Booking. Arahkan kursor ke kode booking untuk melihat Order ID Midtrans.
      </p>
    </>
  );
}

export default function KelolaPembayaranPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 lg:py-10">
      <h1 className="text-2xl font-bold text-stone-950">Kelola Pembayaran</h1>
      <p className="mt-1 text-sm text-stone-600">Riwayat transaksi uang booking dan denda dari Midtrans.</p>
      <div className="mt-2"><AutoRefresh /></div>
      <Suspense fallback={<p className="mt-6 text-stone-600">Memuat pembayaran...</p>}>
        <DaftarPembayaran searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

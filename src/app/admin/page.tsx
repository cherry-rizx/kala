import { Suspense } from "react";
import Link from "next/link";
import BadgeStatus from "@/components/badge-status";
import { wajibAdmin } from "@/lib/auth/admin";
import AutoRefresh from "@/components/auto-refresh";
import { sinkronkanBookingMenunggu } from "@/lib/midtrans/status";
import { ambilDataAdmin, perluTindakan, STATUS_AKTIF } from "@/lib/admin/statistik";
import { kodeBooking, rupiah, tanggalID } from "@/lib/format";
import { namaTampilan } from "@/lib/auth/profil";

function Statistik({ label, nilai, ikon }: { label: string; nilai: string; ikon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
      <span className="flex size-11 items-center justify-center rounded-full bg-kala-muda text-kala-tua">{ikon}</span>
      <div>
        <p className="text-xs font-semibold text-stone-500">{label}</p>
        <p className="text-xl font-bold text-stone-950">{nilai}</p>
      </div>
    </div>
  );
}

const ikon = (d: string) => (
  <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

async function IsiDashboard() {
  const user = await wajibAdmin();
  // Catat pembayaran yang webhook-nya tidak sampai sebelum angka dihitung.
  await sinkronkanBookingMenunggu();
  const data = await ambilDataAdmin();
  if (!data) return <p className="mt-6 text-red-600">Data dashboard belum dapat dimuat. Coba muat ulang halaman.</p>;

  const { bookings, totalPendapatan } = data;
  const perlu = bookings.filter((b) => perluTindakan(b)).length;
  const aktif = bookings.filter((b) => STATUS_AKTIF.includes(b.status)).length;
  const terbaru = bookings.slice(0, 6);
  const nama = namaTampilan(user);

  return (
    <>
      <section className="relative mt-4 overflow-hidden rounded-3xl bg-gradient-to-r from-kala-tua via-kala to-[#4f7a52] px-6 py-8 text-white sm:px-10">
        <svg aria-hidden viewBox="0 0 400 120" className="absolute bottom-0 right-0 h-28 w-80 text-white/10" fill="currentColor"><path d="M0 120 90 40l50 45 70-75 80 70 40-30 70 70z" /></svg>
        <span aria-hidden className="absolute right-12 top-6 size-12 rounded-full bg-amber-300/80" />
        <div className="relative">
          <h2 className="text-2xl font-extrabold">Halo, {nama} 👋</h2>
          <p className="mt-1 text-sm text-white/85">Ada {perlu} booking yang perlu ditindaklanjuti hari ini.</p>
          <Link href="/admin/booking?status=perlu" className="mt-5 inline-block rounded-full bg-white px-5 py-2 text-sm font-semibold text-kala-tua hover:bg-kala-muda">
            Lihat booking
          </Link>
        </div>
      </section>

      <section aria-label="Ringkasan" className="mt-6 grid gap-4 @xl:grid-cols-2 @5xl:grid-cols-4">
        <Statistik label="Total Booking" nilai={String(bookings.length)} ikon={ikon("M3 5h18v16H3zM16 3v4M8 3v4M3 10h18")} />
        <Statistik label="Perlu Tindakan" nilai={String(perlu)} ikon={ikon("M12 8v5M12 17h.01M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z")} />
        <Statistik label="Booking Aktif" nilai={String(aktif)} ikon={ikon("m5 12.5 4.5 4.5L19 7.5")} />
        <Statistik label="Total Pendapatan" nilai={rupiah(totalPendapatan)} ikon={ikon("M2 6h20v12H2zM12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z")} />
      </section>

      <section aria-labelledby="booking-terbaru" className="mt-8 rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
        <div className="flex items-center justify-between gap-3">
          <h2 id="booking-terbaru" className="font-bold text-stone-950">Booking Terbaru</h2>
          <Link href="/admin/booking" className="rounded-full border border-stone-300 px-4 py-1 text-xs font-semibold text-stone-800 hover:bg-stone-50">Lihat Semua</Link>
        </div>
        {terbaru.length === 0 ? (
          <p className="mt-4 text-sm text-stone-500">Belum ada booking.</p>
        ) : (
          <>
          {/* HP: daftar ringkas. */}
          <ul className="mt-4 divide-y divide-stone-100 @2xl:hidden">
            {terbaru.map((b) => (
              <li key={b.id} className="flex items-start justify-between gap-3 py-3 text-sm">
                <div className="min-w-0">
                  <p className="truncate font-medium text-stone-900">{b.nama_pelanggan}</p>
                  <p className="text-xs text-stone-500">{kodeBooking(b.id)} · {tanggalID(b.tanggal_mulai)} – {tanggalID(b.tanggal_selesai)}</p>
                </div>
                <BadgeStatus status={b.status} />
              </li>
            ))}
          </ul>
          <div className="mt-4 overflow-x-auto @max-2xl:hidden">
            <table className="w-full min-w-[560px] text-left text-sm">
              <thead className="text-xs text-stone-500">
                <tr className="border-b border-stone-200">
                  <th className="py-2 pr-3 font-semibold">Kode</th>
                  <th className="py-2 pr-3 font-semibold">Pelanggan</th>
                  <th className="py-2 pr-3 font-semibold">Tanggal Sewa</th>
                  <th className="py-2 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody>
                {terbaru.map((b) => (
                  <tr key={b.id} className="border-b border-stone-100 last:border-0">
                    <td className="py-2.5 pr-3 font-mono text-xs">{kodeBooking(b.id)}</td>
                    <td className="py-2.5 pr-3 font-medium text-stone-900">{b.nama_pelanggan}</td>
                    <td className="py-2.5 pr-3 text-stone-700">{tanggalID(b.tanggal_mulai)} – {tanggalID(b.tanggal_selesai)}</td>
                    <td className="py-2.5"><BadgeStatus status={b.status} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          </>
        )}
      </section>
    </>
  );
}

export default function DashboardAdminPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 lg:py-10">
      <h1 className="text-2xl font-bold text-stone-950">Dashboard Admin</h1>
      <p className="mt-1 text-sm text-stone-600">Ringkasan aktivitas penyewaan KALA.</p>
      <div className="mt-2"><AutoRefresh /></div>
      <Suspense fallback={<p className="mt-6 text-stone-600">Memuat dashboard...</p>}>
        <IsiDashboard />
      </Suspense>
    </main>
  );
}

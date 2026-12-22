import { Suspense } from "react";
import { wajibAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { ambilDataAdmin } from "@/lib/admin/statistik";
import { ambilSemuaBaris } from "@/lib/supabase/paginasi";
import { rupiah } from "@/lib/format";
import TombolCetak from "./tombol-cetak";

const STATUS_TERPAKAI = ["terkonfirmasi", "sedang_disewa", "menunggu_denda", "selesai"];

function bulanWIB(iso: string) {
  return new Date(iso).toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" }).slice(0, 7);
}

async function IsiLaporan() {
  await wajibAdmin();
  const data = await ambilDataAdmin();
  if (!data) return <p className="mt-6 text-red-600">Data laporan belum dapat dimuat.</p>;

  // Pendapatan per bulan (6 bulan terakhir, WIB) dari pembayaran berhasil.
  // Bulan berjalan menurut WIB (bukan UTC) agar tanggal 1 pagi tidak ikut bulan lalu.
  const [tahunIni, bulanIni] = bulanWIB(new Date().toISOString()).split("-").map(Number);
  const bulan: string[] = [];
  for (let i = 5; i >= 0; i--) {
    bulan.push(new Date(Date.UTC(tahunIni, bulanIni - 1 - i, 15)).toISOString().slice(0, 7));
  }
  const perBulan = new Map(bulan.map((b) => [b, 0]));
  for (const p of data.pembayaran) {
    if (p.status !== "berhasil") continue;
    const b = bulanWIB(p.updated_at);
    if (perBulan.has(b)) perBulan.set(b, (perBulan.get(b) ?? 0) + Number(p.jumlah));
  }
  // Sisa sewa dicatat pada bulan alat diserahkan.
  for (const bk of data.bookings) {
    if (!bk.diserahkan_at || !bk.sisa_dibayar_jumlah) continue;
    const b = bulanWIB(bk.diserahkan_at);
    if (perBulan.has(b)) perBulan.set(b, (perBulan.get(b) ?? 0) + Number(bk.sisa_dibayar_jumlah));
  }
  const maks = Math.max(1, ...perBulan.values());

  // Alat paling sering disewa (booking yang benar-benar berjalan).
  const admin = createAdminClient();
  const { data: items } = await ambilSemuaBaris((dari, sampai) =>
    admin.from("booking_item").select("jumlah, booking:booking_id(status), alat:alat_id(nama)").order("id").range(dari, sampai));
  const perAlat = new Map<string, number>();
  for (const it of (items ?? []) as unknown as { jumlah: number; booking: { status: string } | null; alat: { nama: string } | null }[]) {
    if (!it.booking || !STATUS_TERPAKAI.includes(it.booking.status) || !it.alat) continue;
    perAlat.set(it.alat.nama, (perAlat.get(it.alat.nama) ?? 0) + it.jumlah);
  }
  const terlaris = [...perAlat].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const kartu = [
    { label: "Total Booking", nilai: String(data.bookings.length) },
    { label: "Total Pendapatan", nilai: rupiah(data.totalPendapatan) },
    { label: "Sisa Sewa di Toko", nilai: rupiah(data.sisaSewa) },
    { label: "Total Denda", nilai: rupiah(data.dendaQris + data.dendaTunai) },
    { label: "Alat Terlaris", nilai: terlaris[0]?.[0] ?? "-" },
  ];

  return (
    <>
      <section aria-label="Ringkasan laporan" className="mt-6 grid gap-4 @xl:grid-cols-2 @5xl:grid-cols-5">
        {kartu.map((k) => (
          <div key={k.label} className="rounded-2xl bg-kala p-5 text-white shadow-sm print:border print:border-stone-300 print:bg-white print:text-black">
            <p className="text-sm opacity-80">{k.label}</p>
            <p className="mt-1 truncate text-xl font-bold" title={k.nilai}>{k.nilai}</p>
          </div>
        ))}
      </section>

      <div className="mt-6 grid gap-6 @4xl:grid-cols-[minmax(0,2fr)_minmax(0,1fr)]">
        <section aria-labelledby="grafik-pendapatan" className="rounded-2xl bg-kala p-5 text-white shadow-sm print:bg-white print:text-black">
          <h2 id="grafik-pendapatan" className="font-bold">Pendapatan per bulan</h2>
          <p className="text-xs opacity-75">Uang booking dan denda QRIS yang berhasil, ditambah sisa sewa yang dibayar di toko</p>
          <div className="mt-6 flex h-52 items-end gap-3" role="img" aria-label="Grafik pendapatan per bulan">
            {[...perBulan].map(([b, nilai]) => (
              <div key={b} className="flex flex-1 flex-col items-center gap-2">
                <span className="text-[10px] font-semibold opacity-90">{nilai ? rupiah(nilai).replace("Rp", "") : ""}</span>
                <div className="w-full rounded-t-md bg-kala print:bg-stone-500" style={{ height: `${Math.max(2, (nilai / maks) * 160)}px` }} />
                <span className="text-xs opacity-80">
                  {new Date(`${b}-15T00:00:00Z`).toLocaleDateString("id-ID", { month: "short", timeZone: "UTC" })}
                </span>
              </div>
            ))}
          </div>
        </section>

        <div className="flex flex-col gap-6">
          <section aria-labelledby="alat-terlaris" className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
            <h2 id="alat-terlaris" className="font-bold text-stone-950">Alat paling sering disewa</h2>
            {terlaris.length === 0 ? (
              <p className="mt-3 text-sm text-stone-500">Belum ada data.</p>
            ) : (
              <ol className="mt-3 space-y-2 text-sm">
                {terlaris.map(([nama, jumlah], i) => (
                  <li key={nama} className="flex justify-between gap-3">
                    <span className="text-stone-800">{i + 1}. {nama}</span>
                    <span className="font-semibold text-stone-950">{jumlah} unit</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section aria-labelledby="ekspor" className="rounded-2xl bg-kala p-5 text-white shadow-sm print:hidden">
            <h2 id="ekspor" className="font-bold">Ekspor Laporan</h2>
            <p className="text-xs text-white/75">Unduh data booking atau cetak halaman ini.</p>
            <div className="mt-4 flex gap-3">
              <TombolCetak />
              <a href="/admin/laporan/ekspor" className="flex-1 rounded-lg bg-kala px-4 py-2 text-center text-sm font-semibold text-white hover:bg-kala-tua">
                Excel (CSV)
              </a>
            </div>
          </section>
        </div>
      </div>
    </>
  );
}

export default function LaporanPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 lg:py-10">
      <h1 className="text-2xl font-bold text-stone-950">Laporan</h1>
      <p className="mt-1 text-sm text-stone-600">Ringkasan pendapatan dan penyewaan.</p>
      <Suspense fallback={<p className="mt-6 text-stone-600">Memuat laporan...</p>}>
        <IsiLaporan />
      </Suspense>
    </main>
  );
}

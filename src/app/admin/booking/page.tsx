import { Suspense } from "react";
import Link from "next/link";
import BadgeStatus from "@/components/badge-status";
import { DAFTAR_STATUS, isBookingStatus, labelStatus } from "@/lib/booking/status";
import { createAdminClient } from "@/lib/supabase/server";
import { wajibAdmin } from "@/lib/auth/admin";
import { sinkronkanBookingMenunggu } from "@/lib/midtrans/status";
import TombolRefund from "../tombol-refund";
import TombolKembali from "../tombol-kembali";
import TombolLunasiDenda from "../tombol-lunasi-denda";
import TombolNoShow from "../tombol-no-show";
import TombolKonfirmasiPembayaran from "../tombol-konfirmasi-pembayaran";
import AutoRefresh from "@/components/auto-refresh";
import { kodeBooking, waktuWIB } from "@/lib/format";
import { lamaSewaHari } from "@/lib/booking/rules";
import { LABEL_JAMINAN } from "@/lib/gudang";
import { ambilSemuaBaris } from "@/lib/supabase/paginasi";

type SearchParams = Promise<{ [key: string]: string | string[] | undefined }>;

function ambilParam(nilai: string | string[] | undefined) {
  return (Array.isArray(nilai) ? nilai[0] : nilai)?.trim() ?? "";
}

async function DaftarBooking({ searchParams }: { searchParams: SearchParams }) {
  await wajibAdmin();
  // Catat pembayaran yang webhook-nya tidak sampai sebelum daftar dimuat.
  await sinkronkanBookingMenunggu();
  const params = await searchParams;
  const filterParam = ambilParam(params.status);
  const filter = filterParam === "perlu" || isBookingStatus(filterParam) ? filterParam : "semua";
  const cari = ambilParam(params.q).slice(0, 80);

  // Satu query untuk semua data kartu (dulu 5 query berurutan). Urut dari
  // booking yang paling baru masuk agar pesanan baru mudah ditemukan.
  const admin = createAdminClient();
  const { data, error } = await ambilSemuaBaris((dari, sampai) =>
    admin
      .from("booking")
      .select("id, nama_pelanggan, status, tanggal_mulai, tanggal_selesai, created_at, total_sewa, dicek_at, batal_alasan, jaminan_jenis, jaminan_lokasi, jaminan_dikembalikan_at, refund_jumlah, denda_jumlah, jenis_paket, jumlah_peserta, items:booking_item(id, jumlah, harga_satuan, harga_barang_satuan, skema_harga, alat:alat_id(nama, harga_barang))")
      .order("created_at", { ascending: false })
      .order("id")
      .range(dari, sampai));

  if (error) return <p className="text-red-600">Gagal memuat data: {error.message}</p>;
  if (!data || data.length === 0) return <p className="mt-6 text-gray-600">Belum ada booking.</p>;

  type ItemMentah = { id: string; skema_harga: string | null; harga_barang_satuan: number | null };
  const semuaItem = data.flatMap((booking) => (booking.items ?? []) as unknown as ItemMentah[]);
  const skemaPerItem = new Map(semuaItem.map((item) => [item.id, (item.skema_harga ?? "harian") as string]));
  const hargaPerItem = new Map(semuaItem.map((item) => [item.id, Number(item.harga_barang_satuan ?? 0)]));
  const nilaiPerBooking = new Map(data.map((booking) => [booking.id, booking]));
  const paketPerBooking = new Map(data.map((booking) => [booking.id, booking]));
  type ItemAdmin = { id: string; jumlah: number; harga_satuan: number; alat: { nama: string; harga_barang: number } };
  type BookingAdmin = {
    id: string;
    nama_pelanggan: string;
    status: string;
    tanggal_mulai: string;
    tanggal_selesai: string;
    created_at: string;
    total_sewa: number | null;
    dicek_at: string | null;
    batal_alasan: string | null;
    jaminan_jenis: string | null;
    jaminan_lokasi: string | null;
    jaminan_dikembalikan_at: string | null;
    items: ItemAdmin[] | null;
    jenis_paket?: string;
    jumlah_peserta?: number;
  };
  const semua = data as unknown as BookingAdmin[];
  const hariIniWIB = new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });

  // "Perlu tindakan": antrian yang menunggu keputusan admin hari ini.
  const perluTindakan = (b: BookingAdmin) =>
    b.status === "menunggu_refund"
    || b.status === "menunggu_denda"
    || (b.status === "terkonfirmasi" && b.tanggal_mulai <= hariIniWIB)
    || (b.status === "sedang_disewa" && b.tanggal_selesai <= hariIniWIB);

  const kataKunci = cari.toLowerCase();
  const cocokCari = (b: BookingAdmin) => !kataKunci || b.nama_pelanggan.toLowerCase().includes(kataKunci);
  const hasilCari = semua.filter(cocokCari);
  const jumlahPerStatus = new Map<string, number>();
  for (const b of hasilCari) jumlahPerStatus.set(b.status, (jumlahPerStatus.get(b.status) ?? 0) + 1);
  const daftar = hasilCari.filter((b) =>
    filter === "semua" ? true : filter === "perlu" ? perluTindakan(b) : b.status === filter
  );

  const tab = (nilai: string, label: string, jumlah: number) => {
    const query = new URLSearchParams();
    if (nilai !== "semua") query.set("status", nilai);
    if (cari) query.set("q", cari);
    const aktif = filter === nilai;
    return (
      <Link
        key={nilai}
        href={`/admin/booking${query.size ? `?${query}` : ""}`}
        aria-current={aktif ? "page" : undefined}
        className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs font-semibold ${aktif ? "border-kala bg-kala text-white" : "border-stone-300 bg-white text-stone-700 hover:bg-stone-100"}`}
      >
        {label} <span className="tabular-nums opacity-70">{jumlah}</span>
      </Link>
    );
  };

  return (
    <>
      <form action="/admin/booking" className="mt-6 flex gap-2">
        {filter !== "semua" && <input type="hidden" name="status" value={filter} />}
        <input
          type="search"
          name="q"
          defaultValue={cari}
          placeholder="Cari nama pelanggan..."
          className="w-full rounded-full border border-stone-300 bg-white px-4 py-2 text-sm outline-none focus:border-kala focus:ring-2 focus:ring-kala/20"
        />
        <button type="submit" className="rounded-full bg-kala px-5 py-2 text-sm font-semibold text-white hover:bg-kala-tua">Cari</button>
      </form>
      <nav aria-label="Filter status booking" className="mt-3 flex flex-wrap gap-2">
        {tab("semua", "Semua", hasilCari.length)}
        {tab("perlu", "Perlu tindakan", hasilCari.filter(perluTindakan).length)}
        {DAFTAR_STATUS.filter((st) => jumlahPerStatus.has(st)).map((st) => tab(st, labelStatus(st), jumlahPerStatus.get(st) ?? 0))}
      </nav>
      {daftar.length === 0 && <p className="mt-6 text-sm text-gray-600">Tidak ada booking pada filter ini.</p>}
      <div className="mt-4 flex flex-col gap-3 rounded-2xl bg-[#2f5f45] p-3 sm:p-4">
        {daftar.map((b) => {
        // Total tersimpan saat booking dibuat; hitung ulang hanya untuk data lama tanpa total.
        const lamaSewa = lamaSewaHari(b.tanggal_mulai, b.tanggal_selesai);
        const estimasiSewa = b.total_sewa != null ? Number(b.total_sewa) : (b.items ?? []).reduce((total, item) => {
          const skema = skemaPerItem.get(item.id) ?? "harian";
          const hari = skema === "harian" ? lamaSewa : 1;
          return total + Number(item.harga_satuan ?? 0) * item.jumlah * hari;
        }, 0);
        const nilaiGantiBelumDiatur = (b.items ?? []).some((item) => !hargaPerItem.get(item.id));
        const adaTarifBelumDiatur = (b.items ?? []).some((item) => Number(item.harga_satuan) === 0);
        const nilai = nilaiPerBooking.get(b.id) as { refund_jumlah?: number; denda_jumlah?: number } | undefined;
        const paket = paketPerBooking.get(b.id) as { jenis_paket?: string; jumlah_peserta?: number } | undefined;
        const refund = Number(nilai?.refund_jumlah ?? 0);
        const denda = Number(nilai?.denda_jumlah ?? 0);
        return (
        <div key={b.id} className="rounded-xl bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-3">
            <p className="font-semibold text-stone-900">{b.nama_pelanggan}</p>
            <p className="text-xs text-stone-500">
              <span className="font-mono">{kodeBooking(b.id)}</span> · Masuk {waktuWIB(b.created_at)} WIB
            </p>
          </div>
          {paket?.jenis_paket && paket.jenis_paket !== "alat_satuan" && (
            <p className="text-sm text-gray-600">
              Paket {paket.jenis_paket === "camp" ? "Camp" : paket.jenis_paket === "rombongan" ? "Rombongan" : "Tektok"}
              {paket.jumlah_peserta ? ` · ${paket.jumlah_peserta} pendaki` : ""}
            </p>
          )}
          <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-600">
            <span>{b.tanggal_mulai} s/d {b.tanggal_selesai}</span>
            <BadgeStatus status={b.status} />
            {b.status === "sedang_disewa" && b.tanggal_selesai < hariIniWIB && (
              <span className="text-xs font-semibold text-red-700">Terlambat dikembalikan</span>
            )}
          </div>
          <p className="text-sm text-gray-600">
            Estimasi sewa barang bertarif: Rp{estimasiSewa.toLocaleString("id-ID")}
          </p>
          {nilaiGantiBelumDiatur && <p className="text-sm text-amber-700">Harga barang belum diisi: denda persen tidak tersedia. Gunakan denda nominal Rp, atau lengkapi harga barang di menu Alat.</p>}
          {adaTarifBelumDiatur && <p className="text-sm text-amber-700">Ada barang paket yang tarifnya dikonfirmasi di toko.</p>}
          {b.status === "menunggu_bayar" && <TombolKonfirmasiPembayaran bookingId={b.id} />}
          {b.batal_alasan && <p className="text-sm text-red-700">Dibatalkan gudang: {b.batal_alasan}</p>}
          {b.jaminan_jenis && (
            <p className="text-sm text-gray-600">
              Jaminan: {LABEL_JAMINAN[b.jaminan_jenis] ?? b.jaminan_jenis} · {b.jaminan_lokasi}
              {b.jaminan_dikembalikan_at ? " · sudah dikembalikan" : ""}
            </p>
          )}
          {refund > 0 ? (
            <p className="text-sm text-gray-600">Refund: Rp{refund.toLocaleString("id-ID")}</p>
          ) : null}
          {denda > 0 ? (
            <p className="text-sm text-gray-600">Denda: Rp{denda.toLocaleString("id-ID")}</p>
          ) : null}
          {b.status === "terkonfirmasi" && (
            <>
              <p className="mt-2 text-sm text-stone-600">
                {b.dicek_at ? "Alat sudah dicek gudang, siap diambil." : "Menunggu cek fisik oleh gudang."}{" "}
                <Link href="/gudang" className="font-semibold text-kala-tua hover:underline">Serah terima di halaman Gudang →</Link>
              </p>
              {b.tanggal_mulai < hariIniWIB && <TombolNoShow bookingId={b.id} />}
            </>
          )}
          {b.status === "sedang_disewa" && (
            <TombolKembali
              bookingId={b.id}
              items={((b.items ?? []) as unknown as {
                id: string;
                jumlah: number;
                alat: { nama: string; harga_barang: number };
              }[]).map((item) => ({
                id: item.id,
                nama: item.alat.nama,
                jumlah: item.jumlah,
                hargaBarang: hargaPerItem.get(item.id) ?? Number(item.alat.harga_barang),
              }))}
            />
          )}
          {b.status === "menunggu_denda" && (
            denda > 0
              ? <TombolLunasiDenda bookingId={b.id} jumlahDenda={denda} />
              : <p className="text-sm text-amber-700">Nominal denda belum dapat dimuat; perbarui migrasi database.</p>
          )}
          {b.status === "menunggu_refund" && <TombolRefund bookingId={b.id} jumlahRefund={refund} />}
        </div>
        );})}
      </div>
    </>
  );
}

export default function KelolaBookingPage({ searchParams }: { searchParams: SearchParams }) {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 lg:py-10">
      <h1 className="text-2xl font-bold text-stone-950">Kelola Booking</h1>
      <p className="mt-1 text-sm text-stone-600">Pantau dan proses pesanan pelanggan, termasuk antrian refund.</p>
      <div className="mt-2"><AutoRefresh /></div>
      <Suspense fallback={<p className="mt-6 text-gray-600">Memuat...</p>}>
        <DaftarBooking searchParams={searchParams} />
      </Suspense>
    </main>
  );
}

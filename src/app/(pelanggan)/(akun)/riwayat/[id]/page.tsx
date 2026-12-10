import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { createSessionClient, getCurrentUser } from "@/lib/supabase/session";
import { createAdminClient } from "@/lib/supabase/server";
import { sinkronkanBookingMenunggu } from "@/lib/midtrans/status";
import BadgeStatus from "@/components/badge-status";
import { fotoAlat } from "@/lib/foto-alat";
import { kodeBooking, rentangTanggal, rupiah, tanggalID, waktuWIB } from "@/lib/format";
import AksiBooking from "./aksi-booking";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ItemDetail = {
  id: string;
  jumlah: number;
  denda_jumlah: number | null;
  denda_persen: number | null;
  denda_catatan: string | null;
  alat: { nama: string } | null;
};

type Langkah = { judul: string; keterangan?: string; selesai: boolean; gagal?: boolean };

const BANNER: Record<string, { teks: string; sub: string; warna: string }> = {
  menunggu_bayar: { teks: "Menunggu pembayaran uang booking", sub: "Selesaikan pembayaran sebelum batas waktu agar booking tidak dibatalkan otomatis.", warna: "bg-amber-50 text-amber-950" },
  terkonfirmasi: { teks: "Booking kamu telah dikonfirmasi!", sub: "Terima kasih telah memilih KALA. Ambil alat di toko pada tanggal mulai sewa.", warna: "bg-[#c4eccf] text-[#1f4a33]" },
  sedang_disewa: { teks: "Penyewaan sedang berlangsung", sub: "Kembalikan alat ke toko paling lambat pada tanggal selesai sewa.", warna: "bg-sky-50 text-sky-950" },
  menunggu_denda: { teks: "Ada denda kerusakan yang perlu dibayar", sub: "Bayar via QRIS di bawah, atau bayar tunai di toko.", warna: "bg-rose-50 text-rose-950" },
  selesai: { teks: "Penyewaan selesai", sub: "Terima kasih telah menggunakan layanan KALA.", warna: "bg-kala-muda text-stone-900" },
  menunggu_refund: { teks: "Refund sedang diproses", sub: "Admin akan memproses pengembalian uang booking.", warna: "bg-orange-50 text-orange-950" },
  dibatalkan: { teks: "Booking dibatalkan", sub: "Booking ini tidak lagi aktif.", warna: "bg-stone-100 text-stone-800" },
  hangus: { teks: "Booking hangus", sub: "Booking dibatalkan kurang dari H-8 atau alat tidak diambil.", warna: "bg-stone-100 text-stone-800" },
};

async function DetailBooking({ params }: { params: Promise<{ id: string }> }) {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  await sinkronkanBookingMenunggu(user.id);

  // RLS memastikan booking orang lain tidak terbaca (hasilnya kosong -> 404).
  const supabase = await createSessionClient();
  const { data: b, error } = await supabase
    .from("booking")
    .select("id, status, tanggal_mulai, tanggal_selesai, batas_bayar, created_at, jumlah_booking, total_sewa, refund_jumlah, refund_at, denda_jumlah, denda_dibayar_via, denda_lunas_at, items:booking_item(id, jumlah, denda_jumlah, denda_persen, denda_catatan, alat:alat_id(nama))")
    .eq("id", id)
    .maybeSingle();
  if (error) {
    console.error("Gagal memuat detail booking:", error.message);
    return <p className="mt-6 text-red-600">Detail booking belum dapat dimuat. Coba muat ulang halaman.</p>;
  }
  if (!b) notFound();

  const items = (b.items ?? []) as unknown as ItemDetail[];
  const foto = items.map((i) => fotoAlat(i.alat?.nama ?? "")).find(Boolean) ?? null;

  // Waktu pembayaran berhasil dibaca di server (tabel pembayaran tidak
  // terbuka untuk pelanggan); booking sudah dipastikan milik user di atas.
  const { data: bayar } = await createAdminClient()
    .from("booking_pembayaran")
    .select("jenis, jumlah, status, updated_at")
    .eq("booking_id", b.id)
    .in("status", ["berhasil", "refund", "partial_refund"])
    .order("updated_at", { ascending: true });
  const bayarBooking = (bayar ?? []).find((p) => (p.jenis ?? "booking") === "booking");

  const status = b.status as string;
  const sudahBayar = Boolean(bayarBooking) || ["terkonfirmasi", "sedang_disewa", "menunggu_denda", "selesai"].includes(status);
  const sudahDiambil = ["sedang_disewa", "menunggu_denda", "selesai"].includes(status);
  const denda = Number(b.denda_jumlah ?? 0);

  const langkah: Langkah[] = [
    { judul: "Booking Dibuat", keterangan: `${waktuWIB(b.created_at)} WIB`, selesai: true },
    {
      judul: "Pembayaran Berhasil",
      keterangan: bayarBooking ? `${waktuWIB(bayarBooking.updated_at)} WIB` : status === "menunggu_bayar" && b.batas_bayar ? `Bayar sebelum ${waktuWIB(b.batas_bayar)} WIB` : undefined,
      selesai: sudahBayar,
    },
  ];
  if (status === "dibatalkan" || status === "hangus" || status === "menunggu_refund") {
    langkah.push({
      judul: status === "hangus" ? "Hangus" : status === "menunggu_refund" ? "Menunggu Refund" : "Dibatalkan",
      keterangan: Number(b.refund_jumlah) > 0
        ? `Refund ${rupiah(Number(b.refund_jumlah))}${b.refund_at ? ` · ${waktuWIB(b.refund_at)} WIB` : ""}`
        : undefined,
      selesai: true,
      gagal: true,
    });
  } else {
    langkah.push(
      { judul: "Siap Diambil", keterangan: `Mulai ${tanggalID(b.tanggal_mulai)}`, selesai: sudahBayar },
      { judul: "Sedang Disewa", keterangan: `Kembali paling lambat ${tanggalID(b.tanggal_selesai)}`, selesai: sudahDiambil },
    );
    if (denda > 0) {
      langkah.push({
        judul: status === "selesai" ? "Denda Lunas" : "Menunggu Pelunasan Denda",
        keterangan: status === "selesai" && b.denda_lunas_at
          ? `${b.denda_dibayar_via === "qris" ? "QRIS" : "Tunai"} · ${waktuWIB(b.denda_lunas_at)} WIB`
          : rupiah(denda),
        selesai: status === "selesai",
      });
    }
    langkah.push({ judul: "Selesai", selesai: status === "selesai" });
  }

  const banner = BANNER[status];

  return (
    <>
      {banner && (
        <div className={`mt-6 flex items-center gap-3 rounded-2xl px-5 py-4 ${banner.warna}`}>
          <svg aria-hidden viewBox="0 0 24 24" className="size-8 shrink-0"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="m7.5 12.5 3 3 6-6.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
          <div>
            <p className="font-bold">{banner.teks}</p>
            <p className="text-sm opacity-90">{banner.sub}</p>
          </div>
        </div>
      )}

      <div className="mt-6 grid gap-6 @3xl:grid-cols-2 @5xl:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)_minmax(0,0.9fr)]">
        <div className="relative aspect-square overflow-hidden rounded-2xl bg-white shadow-[0_2px_12px_rgba(0,0,0,0.12)] ring-1 ring-stone-100 @max-3xl:mx-auto @max-3xl:w-full @max-3xl:max-w-xs">
          {foto ? <Image src={foto} alt="" fill sizes="320px" className="object-contain p-6" /> : <div className="h-full bg-kala-muda/60" />}
        </div>

        <dl className="overflow-hidden rounded-2xl bg-[#8db89c] text-[#14301f] shadow-[0_2px_12px_rgba(0,0,0,0.12)]">
          <div className="flex items-start justify-between gap-3 border-b border-[#6f9c80] px-5 py-4">
            <div>
              <dt className="text-sm">Kode Booking</dt>
              <dd className="font-bold">{kodeBooking(b.id)}</dd>
            </div>
            <BadgeStatus status={status} />
          </div>
          <div className="border-b border-[#6f9c80] px-5 py-4">
            <dt className="text-sm">Item</dt>
            <dd>
              <ul className="font-bold">
                {items.map((i) => <li key={i.id}>{i.alat?.nama ?? "Alat tidak lagi tersedia"} ({i.jumlah} unit)</li>)}
              </ul>
            </dd>
          </div>
          <div className="border-b border-[#6f9c80] px-5 py-4">
            <dt className="text-sm">Tanggal Sewa</dt>
            <dd className="font-bold">{rentangTanggal(b.tanggal_mulai, b.tanggal_selesai)}</dd>
          </div>
          <div className="space-y-1 px-5 py-4">
            <div className="flex justify-between gap-3">
              <dt className="text-sm">Uang booking (online)</dt>
              <dd className="font-bold">{rupiah(Number(b.jumlah_booking))}</dd>
            </div>
            {Number(b.total_sewa) > 0 && (
              <div className="flex justify-between gap-3">
                <dt className="text-sm">Estimasi sewa (di toko)</dt>
                <dd className="font-bold">{rupiah(Number(b.total_sewa))}</dd>
              </div>
            )}
            {denda > 0 && (
              <div className="flex justify-between gap-3">
                <dt className="text-sm">Denda kerusakan</dt>
                <dd className="font-bold">{rupiah(denda)}</dd>
              </div>
            )}
          </div>
          {items.some((i) => Number(i.denda_jumlah) > 0) && (
            <div className="border-t border-[#6f9c80] px-5 py-4 text-sm">
              <dt className="font-semibold">Rincian denda</dt>
              <dd>
                <ul className="mt-1 space-y-0.5">
                  {items.filter((i) => Number(i.denda_jumlah) > 0).map((i) => (
                    <li key={i.id}>
                      {i.alat?.nama ?? "Alat"}: {rupiah(Number(i.denda_jumlah))}
                      {i.denda_persen !== null ? ` (rusak ${i.denda_persen}%)` : ""}
                      {i.denda_catatan ? ` · ${i.denda_catatan}` : ""}
                    </li>
                  ))}
                </ul>
              </dd>
            </div>
          )}
        </dl>

        <ol aria-label="Status booking" className="relative ml-3 space-y-6 border-l-2 border-stone-300 pl-7 @3xl:col-span-2 @5xl:col-span-1 @5xl:mt-4">
          {langkah.map((l) => (
            <li key={l.judul} className="relative">
              <span
                aria-hidden
                className={`absolute -left-[39px] top-0 flex size-6 items-center justify-center rounded-full ${l.selesai ? (l.gagal ? "bg-red-500" : "bg-kala") : "border-2 border-stone-300 bg-white"}`}
              >
                {l.selesai && (
                  <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
                    {l.gagal ? <path d="M7 7l10 10M17 7 7 17" /> : <path d="m6 12.5 4 4 8-9" />}
                  </svg>
                )}
              </span>
              <p className={`font-semibold ${l.selesai ? "text-stone-950" : "text-stone-400"}`}>{l.judul}</p>
              {l.keterangan && <p className={`text-sm ${l.selesai ? "text-stone-700" : "text-stone-400"}`}>{l.keterangan}</p>}
            </li>
          ))}
        </ol>
      </div>

      <AksiBooking bookingId={b.id} status={status} denda={denda} />
    </>
  );
}

export default function DetailBookingPage({ params }: { params: Promise<{ id: string }> }) {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 lg:py-10">
      <div className="flex flex-wrap items-center gap-4">
        <Link href="/riwayat" className="rounded-full border border-stone-300 px-5 py-1.5 font-semibold text-stone-900 hover:bg-stone-50">
          ← Kembali
        </Link>
        <h1 className="text-2xl font-bold text-stone-950 sm:text-3xl">Detail Booking</h1>
      </div>
      <Suspense fallback={<p className="mt-6 text-stone-600">Memuat detail booking...</p>}>
        <DetailBooking params={params} />
      </Suspense>
    </main>
  );
}

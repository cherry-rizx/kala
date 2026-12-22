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
import { halamanAwal, peranDari } from "@/lib/auth/peran";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

type ItemDetail = {
  id: string;
  jumlah: number;
  denda_jumlah: number | null;
  denda_persen: number | null;
  denda_catatan: string | null;
  diganti_catatan: string | null;
  alat: { nama: string } | null;
  alat_awal: { nama: string } | null;
};

// selesai = hijau ✓, menunggu = kuning (tahap aktif yang belum kelar),
// batal_refund = merah ✓ (dibatalkan, refund diproses), batal = merah ✕ (tanpa refund), belum = abu.
type Keadaan = "selesai" | "menunggu" | "batal_refund" | "batal" | "belum";
type Langkah = { judul: string; keterangan?: string; keadaan: Keadaan };

const GAYA_LANGKAH: Record<Keadaan, { lingkaran: string; judul: string; ket: string }> = {
  selesai: { lingkaran: "bg-kala", judul: "text-stone-950", ket: "text-stone-700" },
  menunggu: { lingkaran: "bg-amber-400", judul: "text-stone-950", ket: "text-amber-800" },
  batal_refund: { lingkaran: "bg-red-500", judul: "text-red-700", ket: "text-stone-700" },
  batal: { lingkaran: "bg-red-500", judul: "text-red-700", ket: "text-stone-700" },
  belum: { lingkaran: "border-2 border-stone-300 bg-white", judul: "text-stone-400", ket: "text-stone-400" },
};

function IkonLangkah({ keadaan }: { keadaan: Keadaan }) {
  if (keadaan === "belum") return null;
  if (keadaan === "menunggu") {
    return (
      <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="7" /><path d="M12 8.5V12l2.5 1.5" />
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 24 24" className="size-4" fill="none" stroke="#fff" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
      {keadaan === "batal" ? <path d="M7 7l10 10M17 7 7 17" /> : <path d="m6 12.5 4 4 8-9" />}
    </svg>
  );
}

const BANNER: Record<string, { teks: string; sub: string; warna: string }> = {
  menunggu_bayar: { teks: "Menunggu pembayaran uang booking", sub: "Selesaikan pembayaran sebelum batas waktu agar booking tidak dibatalkan otomatis.", warna: "bg-amber-50 text-amber-950" },
  terkonfirmasi: { teks: "Booking kamu telah dikonfirmasi!", sub: "Terima kasih telah memilih KALA. Ambil alat di toko pada tanggal mulai sewa.", warna: "bg-[#c4eccf] text-kala-tua" },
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
  // Halaman pelanggan; admin dan petugas gudang diarahkan ke halaman mereka.
  if (peranDari(user) !== "pelanggan") redirect(halamanAwal(peranDari(user)));
  const { id } = await params;
  if (!UUID_RE.test(id)) notFound();
  await sinkronkanBookingMenunggu(user.id);

  // RLS memastikan booking orang lain tidak terbaca (hasilnya kosong -> 404).
  // Waktu pembayaran dibaca paralel lewat server (tabel pembayaran tidak
  // terbuka untuk pelanggan) dan hanya dipakai bila booking lolos RLS.
  const supabase = await createSessionClient();
  const [{ data: b, error }, { data: bayar }] = await Promise.all([
    supabase
      .from("booking")
      .select("id, status, tanggal_mulai, tanggal_selesai, batas_bayar, created_at, jumlah_booking, total_sewa, refund_jumlah, refund_at, batal_alasan, dicek_at, diserahkan_at, jaminan_jenis, jaminan_dikembalikan_at, denda_jumlah, denda_dibayar_via, denda_lunas_at, items:booking_item(id, jumlah, denda_jumlah, denda_persen, denda_catatan, diganti_catatan, alat:alat_id(nama), alat_awal:alat_awal_id(nama))")
      .eq("id", id)
      .maybeSingle(),
    createAdminClient()
      .from("booking_pembayaran")
      .select("jenis, jumlah, status, updated_at")
      .eq("booking_id", id)
      .in("status", ["berhasil", "refund", "partial_refund"])
      .order("updated_at", { ascending: true }),
  ]);
  if (error) {
    console.error("Gagal memuat detail booking:", error.message);
    return <p className="mt-6 text-red-600">Detail booking belum dapat dimuat. Coba muat ulang halaman.</p>;
  }
  if (!b) notFound();

  const items = (b.items ?? []) as unknown as ItemDetail[];
  const foto = items.map((i) => fotoAlat(i.alat?.nama ?? "")).find(Boolean) ?? null;
  const bayarBooking = (bayar ?? []).find((p) => (p.jenis ?? "booking") === "booking");

  const status = b.status as string;
  const sudahBayar = Boolean(bayarBooking) || ["terkonfirmasi", "sedang_disewa", "menunggu_denda", "selesai"].includes(status);
  const sudahDiambil = ["sedang_disewa", "menunggu_denda", "selesai"].includes(status);
  const denda = Number(b.denda_jumlah ?? 0);

  const refund = Number(b.refund_jumlah ?? 0);
  const langkah: Langkah[] = [
    { judul: "Booking Dibuat", keterangan: `${waktuWIB(b.created_at)} WIB`, keadaan: "selesai" },
    sudahBayar
      ? { judul: "Pembayaran Berhasil", keterangan: bayarBooking ? `${waktuWIB(bayarBooking.updated_at)} WIB` : undefined, keadaan: "selesai" }
      : status === "menunggu_bayar"
        ? { judul: "Menunggu Pembayaran", keterangan: b.batas_bayar ? `Bayar sebelum ${waktuWIB(b.batas_bayar)} WIB` : undefined, keadaan: "menunggu" }
        : { judul: "Pembayaran", keadaan: "belum" },
  ];
  if (status === "dibatalkan" || status === "hangus" || status === "menunggu_refund") {
    const infoRefund = refund > 0 ? `Refund ${rupiah(refund)}${b.refund_at ? ` · ${waktuWIB(b.refund_at)} WIB` : ""}` : undefined;
    langkah.push(
      status === "menunggu_refund"
        ? { judul: "Dibatalkan · Menunggu Refund", keterangan: [b.batal_alasan, infoRefund].filter(Boolean).join(" · ") || undefined, keadaan: "menunggu" }
        : status === "dibatalkan" && refund > 0
          ? { judul: "Dibatalkan · Refund Diproses", keterangan: [b.batal_alasan, infoRefund].filter(Boolean).join(" · ") || undefined, keadaan: "batal_refund" }
          : { judul: status === "hangus" ? "Hangus · Tanpa Refund" : "Dibatalkan · Tanpa Refund", keadaan: "batal" },
    );
  } else {
    langkah.push(
      {
        judul: "Siap Diambil",
        keterangan: sudahDiambil && b.diserahkan_at
          ? `Diambil ${waktuWIB(b.diserahkan_at)} WIB`
          : `Mulai ${tanggalID(b.tanggal_mulai)}${b.dicek_at ? " · alat sudah disiapkan gudang" : ""}`,
        keadaan: sudahDiambil ? "selesai" : status === "terkonfirmasi" ? "menunggu" : "belum",
      },
      {
        judul: "Sedang Disewa",
        keterangan: `Kembali paling lambat ${tanggalID(b.tanggal_selesai)}`,
        keadaan: status === "sedang_disewa" ? "menunggu" : ["menunggu_denda", "selesai"].includes(status) ? "selesai" : "belum",
      },
    );
    if (denda > 0) {
      langkah.push({
        judul: status === "selesai" ? "Denda Lunas" : "Menunggu Pelunasan Denda",
        keterangan: status === "selesai" && b.denda_lunas_at
          ? `${b.denda_dibayar_via === "qris" ? "QRIS" : "Tunai"} · ${waktuWIB(b.denda_lunas_at)} WIB`
          : rupiah(denda),
        keadaan: status === "selesai" ? "selesai" : status === "menunggu_denda" ? "menunggu" : "belum",
      });
    }
    langkah.push({
      judul: "Selesai",
      keterangan: status === "selesai" && b.jaminan_jenis
        ? b.jaminan_dikembalikan_at ? "Kartu jaminan sudah dikembalikan" : "Ambil kembali kartu jaminan di toko"
        : undefined,
      keadaan: status === "selesai" ? "selesai" : "belum",
    });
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

        <dl className="overflow-hidden rounded-2xl bg-white text-stone-900 ring-1 ring-kala-garis shadow-[0_2px_12px_rgba(0,0,0,0.12)]">
          <div className="flex items-start justify-between gap-3 border-b border-kala-garis px-5 py-4">
            <div>
              <dt className="text-sm">Kode Booking</dt>
              <dd className="font-bold">{kodeBooking(b.id)}</dd>
            </div>
            <BadgeStatus status={status} />
          </div>
          <div className="border-b border-kala-garis px-5 py-4">
            <dt className="text-sm">Item</dt>
            <dd>
              <ul className="font-bold">
                {items.map((i) => (
                  <li key={i.id}>
                    {i.alat?.nama ?? "Alat tidak lagi tersedia"} ({i.jumlah} unit)
                    {i.alat_awal && (
                      <span className="block text-xs font-normal">
                        Pengganti {i.alat_awal.nama}{i.diganti_catatan ? ` (${i.diganti_catatan})` : ""}, harga sewa tetap
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            </dd>
          </div>
          <div className="border-b border-kala-garis px-5 py-4">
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
            <div className="border-t border-kala-garis px-5 py-4 text-sm">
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
          {langkah.map((l) => {
            const gaya = GAYA_LANGKAH[l.keadaan];
            return (
              <li key={l.judul} className="relative" aria-current={l.keadaan === "menunggu" ? "step" : undefined}>
                <span aria-hidden className={`absolute -left-[39px] top-0 flex size-6 items-center justify-center rounded-full ${gaya.lingkaran}`}>
                  <IkonLangkah keadaan={l.keadaan} />
                </span>
                <p className={`font-semibold ${gaya.judul}`}>{l.judul}</p>
                {l.keterangan && <p className={`text-sm ${gaya.ket}`}>{l.keterangan}</p>}
              </li>
            );
          })}
        </ol>
      </div>

      <AksiBooking bookingId={b.id} status={status} denda={denda} tanggalMulai={b.tanggal_mulai} />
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

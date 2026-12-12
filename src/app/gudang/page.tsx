import { Suspense } from "react";
import Link from "next/link";
import { peranDari } from "@/lib/auth/peran";
import AutoRefresh from "@/components/auto-refresh";
import { wajibGudang } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { kodeBooking, rentangTanggal } from "@/lib/format";

type Item = { id: string; jumlah: number; opsi_pilihan: Record<string, string> | null; alat: { nama: string } | null };
type BookingGudang = {
  id: string;
  nama_pelanggan: string;
  status: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  items: Item[] | null;
};

function hariIniWIB() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

function KartuBooking({ b, catatan }: { b: BookingGudang; catatan: string }) {
  return (
    <li className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-semibold text-stone-900">{b.nama_pelanggan}</p>
        <p className="font-mono text-xs text-stone-500">{kodeBooking(b.id)}</p>
      </div>
      <p className="mt-0.5 text-sm text-stone-600">{rentangTanggal(b.tanggal_mulai, b.tanggal_selesai)}</p>
      <p className="text-xs font-semibold text-kala-tua">{catatan}</p>
      <ul className="mt-2 space-y-0.5 text-sm text-stone-800">
        {(b.items ?? []).map((item) => {
          const varian = Object.entries(item.opsi_pilihan ?? {}).map(([k, v]) => `${k}: ${v}`).join(", ");
          return (
            <li key={item.id}>
              {item.jumlah}× {item.alat?.nama ?? "Alat dihapus"}
              {varian && <span className="text-stone-500"> ({varian})</span>}
            </li>
          );
        })}
      </ul>
    </li>
  );
}

async function DaftarGudang() {
  const user = await wajibGudang();
  const admin = createAdminClient();
  const { data, error } = await admin
    .from("booking")
    .select("id, nama_pelanggan, status, tanggal_mulai, tanggal_selesai, items:booking_item(id, jumlah, opsi_pilihan, alat:alat_id(nama))")
    .in("status", ["terkonfirmasi", "sedang_disewa"])
    .order("tanggal_mulai")
    .order("id")
    .limit(500)
    .returns<BookingGudang[]>();
  if (error || !data) {
    console.error("Gagal memuat data gudang:", error?.message);
    return <p className="mt-6 text-red-600">Data gudang belum dapat dimuat. Coba muat ulang halaman.</p>;
  }

  const hariIni = hariIniWIB();
  const disiapkan = data.filter((b) => b.status === "terkonfirmasi");
  const disewa = [...data.filter((b) => b.status === "sedang_disewa")].sort((a, b) => a.tanggal_selesai.localeCompare(b.tanggal_selesai));

  return (
    <>
    {peranDari(user) === "admin" && (
      <Link href="/admin" className="mt-2 inline-block text-sm font-semibold text-kala-tua hover:underline">← Kembali ke panel admin</Link>
    )}
    <div className="mt-6 grid gap-6 @4xl:grid-cols-2">
      <section aria-labelledby="judul-siapkan">
        <h2 id="judul-siapkan" className="text-lg font-bold text-stone-950">Perlu disiapkan ({disiapkan.length})</h2>
        <p className="text-sm text-stone-600">Sudah dibayar dan menunggu diambil. Cek fisik alatnya sebelum tanggal ambil.</p>
        {disiapkan.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500">Tidak ada pesanan yang perlu disiapkan.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {disiapkan.map((b) => (
              <KartuBooking key={b.id} b={b} catatan={b.tanggal_mulai === hariIni ? "Diambil hari ini" : b.tanggal_mulai < hariIni ? "Lewat tanggal ambil" : "Akan diambil"} />
            ))}
          </ul>
        )}
      </section>
      <section aria-labelledby="judul-disewa">
        <h2 id="judul-disewa" className="text-lg font-bold text-stone-950">Sedang disewa ({disewa.length})</h2>
        <p className="text-sm text-stone-600">Alat di tangan pelanggan, urut dari yang paling cepat kembali.</p>
        {disewa.length === 0 ? (
          <p className="mt-3 text-sm text-stone-500">Tidak ada alat yang sedang disewa.</p>
        ) : (
          <ul className="mt-3 flex flex-col gap-3">
            {disewa.map((b) => (
              <KartuBooking key={b.id} b={b} catatan={b.tanggal_selesai === hariIni ? "Kembali hari ini" : b.tanggal_selesai < hariIni ? "Terlambat kembali" : "Belum waktunya kembali"} />
            ))}
          </ul>
        )}
      </section>
    </div>
    </>
  );
}

export default function GudangPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 lg:py-10">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-bold text-stone-950">Dashboard Gudang</h1>
        <AutoRefresh />
      </div>
      <Suspense fallback={<p className="mt-6 text-stone-600">Memuat data gudang...</p>}>
        <DaftarGudang />
      </Suspense>
    </main>
  );
}

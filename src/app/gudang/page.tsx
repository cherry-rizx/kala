import { Suspense } from "react";
import Link from "next/link";
import AutoRefresh from "@/components/auto-refresh";
import TombolKembali from "@/app/admin/tombol-kembali";
import { wajibGudang } from "@/lib/auth/admin";
import { peranDari } from "@/lib/auth/peran";
import { createAdminClient } from "@/lib/supabase/server";
import { kodeBooking, rentangTanggal, rupiah, waktuWIB } from "@/lib/format";
import { LABEL_JAMINAN } from "@/lib/gudang";
import { profilDari } from "@/lib/auth/profil";
import { ambilSemuaAkun } from "@/lib/supabase/akun";
import PanelCek from "./panel-cek";
import FormSerahTerima from "./form-serah-terima";
import TombolJaminan from "./tombol-jaminan";

type Item = {
  id: string;
  jumlah: number;
  opsi_pilihan: Record<string, string> | null;
  harga_barang_satuan: number | null;
  alat: { nama: string; jenis_barang: string; harga_barang: number | null } | null;
  alat_awal: { nama: string } | null;
};
type BookingGudang = {
  id: string;
  pelanggan_id: string;
  nama_pelanggan: string;
  status: string;
  tanggal_mulai: string;
  tanggal_selesai: string;
  total_sewa: number | null;
  dicek_at: string | null;
  diserahkan_at: string | null;
  jaminan_jenis: string | null;
  jaminan_lokasi: string | null;
  denda_jumlah: number | null;
  items: Item[] | null;
};

const KOLOM =
  "id, pelanggan_id, nama_pelanggan, status, tanggal_mulai, tanggal_selesai, total_sewa, dicek_at, diserahkan_at, jaminan_jenis, jaminan_lokasi, denda_jumlah, " +
  "items:booking_item(id, jumlah, opsi_pilihan, harga_barang_satuan, alat:alat_id(nama, jenis_barang, harga_barang), alat_awal:alat_awal_id(nama))";

function hariIniWIB() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Jakarta" }).format(new Date());
}

function varian(item: Item) {
  return Object.entries(item.opsi_pilihan ?? {}).map(([k, v]) => `${k}: ${v}`).join(", ");
}

// Nomor WhatsApp pelanggan dari profil akun, untuk menghubungi saat alat diganti/terlambat.
const NomorWa = ({ no }: { no?: string }) =>
  no ? (
    <a href={`https://wa.me/62${no.replace(/^0/, "")}`} target="_blank" rel="noopener noreferrer" className="text-xs font-semibold text-kala hover:underline">
      WA {no}
    </a>
  ) : null;

function Kartu({ b, wa, catatan, children }: { b: BookingGudang; wa?: string; catatan?: { teks: string; tegas?: boolean }; children: React.ReactNode }) {
  return (
    <li className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-stone-200">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <p className="font-semibold text-stone-900">{b.nama_pelanggan}</p>
        <p className="font-mono text-xs text-stone-500">{kodeBooking(b.id)}</p>
      </div>
      <p className="mt-0.5 flex flex-wrap items-center gap-x-3 text-sm text-stone-600">
        {rentangTanggal(b.tanggal_mulai, b.tanggal_selesai)}
        <NomorWa no={wa} />
      </p>
      {catatan && <p className={`text-xs font-semibold ${catatan.tegas ? "text-red-700" : "text-kala-tua"}`}>{catatan.teks}</p>}
      {children}
    </li>
  );
}

function DaftarItem({ items }: { items: Item[] }) {
  return (
    <ul className="mt-2 space-y-0.5 text-sm text-stone-800">
      {items.map((item) => (
        <li key={item.id}>
          {item.jumlah}× {item.alat?.nama ?? "Alat dihapus"}
          {varian(item) && <span className="text-stone-500"> ({varian(item)})</span>}
          {item.alat_awal && <span className="text-xs text-amber-800"> · pengganti {item.alat_awal.nama}</span>}
        </li>
      ))}
    </ul>
  );
}

function Bagian({ id, judul, keterangan, jumlah, kosong, children }: { id: string; judul: string; keterangan: string; jumlah: number; kosong: string; children: React.ReactNode }) {
  return (
    <section id={id} aria-labelledby={`judul-${id}`} className="scroll-mt-6">
      <h2 id={`judul-${id}`} className="text-lg font-bold text-stone-950">{judul} ({jumlah})</h2>
      <p className="text-sm text-stone-600">{keterangan}</p>
      {jumlah === 0 ? <p className="mt-3 text-sm text-stone-500">{kosong}</p> : <ul className="mt-3 flex flex-col gap-3">{children}</ul>}
    </section>
  );
}

async function DaftarGudang() {
  const user = await wajibGudang();
  const admin = createAdminClient();
  const [aktif, jaminan] = await Promise.all([
    admin
      .from("booking")
      .select(KOLOM)
      .in("status", ["terkonfirmasi", "sedang_disewa", "menunggu_denda"])
      .order("tanggal_mulai")
      .order("id")
      .limit(500)
      .returns<BookingGudang[]>(),
    admin
      .from("booking")
      .select(KOLOM)
      .eq("status", "selesai")
      .not("jaminan_jenis", "is", null)
      .is("jaminan_dikembalikan_at", null)
      .order("tanggal_selesai")
      .limit(200)
      .returns<BookingGudang[]>(),
  ]);
  if (aktif.error || jaminan.error || !aktif.data || !jaminan.data) {
    console.error("Gagal memuat data gudang:", aktif.error?.message ?? jaminan.error?.message);
    return <p className="mt-6 text-red-600">Data gudang belum dapat dimuat. Coba muat ulang halaman.</p>;
  }

  const hariIni = hariIniWIB();
  const data = aktif.data;
  // Satu panggilan per 1000 akun (bukan per pelanggan), karena halaman ini diperbarui tiap 15 detik.
  const perluWa = new Set([...data, ...jaminan.data].map((b) => b.pelanggan_id));
  const akun = perluWa.size > 0 ? await ambilSemuaAkun(admin) : { users: [], error: null };
  if (akun.error) console.error("Gagal memuat nomor WhatsApp pelanggan:", akun.error.message);
  const waPelanggan = new Map((akun.users ?? []).filter((u) => perluWa.has(u.id)).map((u) => [u.id, profilDari(u).noWa]));
  const perluCek = data.filter((b) => b.status === "terkonfirmasi" && !b.dicek_at);
  const siap = data.filter((b) => b.status === "terkonfirmasi" && b.dicek_at);
  const disewa = data.filter((b) => b.status === "sedang_disewa").sort((a, b) => a.tanggal_selesai.localeCompare(b.tanggal_selesai));
  const ditahan = data.filter((b) => b.status === "menunggu_denda");
  const kembalikanJaminan = jaminan.data;

  const ringkas = [
    { id: "cek", label: "Perlu dicek", n: perluCek.length },
    { id: "siap", label: "Siap diambil", n: siap.length },
    { id: "disewa", label: "Sedang disewa", n: disewa.length },
    { id: "jaminan", label: "Jaminan", n: kembalikanJaminan.length + ditahan.length },
  ];

  return (
    <>
      {peranDari(user) === "admin" && (
        <Link href="/admin" className="mt-2 inline-block text-sm font-semibold text-kala-tua hover:underline">← Kembali ke panel admin</Link>
      )}
      <nav aria-label="Ringkasan gudang" className="mt-4 grid grid-cols-2 gap-3 @3xl:grid-cols-4">
        {ringkas.map((r) => (
          <a key={r.id} href={`#${r.id}`} className="rounded-2xl bg-white p-4 shadow-sm ring-1 ring-stone-200 hover:ring-kala-tua">
            <p className="text-xs font-semibold text-stone-500">{r.label}</p>
            <p className="text-2xl font-bold text-stone-950">{r.n}</p>
          </a>
        ))}
      </nav>

      <div className="mt-8 grid gap-10 @5xl:grid-cols-2">
        <Bagian id="cek" judul="1. Perlu dicek" keterangan="Sudah dibayar. Cek fisik alat sebelum tanggal ambil; ganti alat yang rusak dengan alat sejenis." jumlah={perluCek.length} kosong="Semua pesanan sudah dicek.">
          {perluCek.map((b) => (
            <Kartu key={b.id} b={b} wa={waPelanggan.get(b.pelanggan_id)} catatan={b.tanggal_selesai < hariIni ? { teks: "Masa sewa berakhir", tegas: true } : b.tanggal_mulai <= hariIni ? { teks: b.tanggal_mulai === hariIni ? "Diambil hari ini" : "Lewat tanggal ambil", tegas: true } : { teks: `Diambil ${b.tanggal_mulai}` }}>
              {b.tanggal_selesai < hariIni ? (
                <>
                  <DaftarItem items={b.items ?? []} />
                  <p className="mt-2 text-xs font-medium text-red-700">Masa sewa sudah berakhir dan alat belum diambil. Minta admin menandai booking ini no-show.</p>
                </>
              ) : (
                <PanelCek
                  bookingId={b.id}
                  items={(b.items ?? []).map((item) => ({
                    id: item.id,
                    nama: item.alat?.nama ?? "Alat dihapus",
                    jumlah: item.jumlah,
                    varian: varian(item),
                    bisaDiganti: item.alat?.jenis_barang === "satuan",
                    diganti: item.alat_awal?.nama ?? null,
                  }))}
                />
              )}
            </Kartu>
          ))}
        </Bagian>

        <Bagian id="siap" judul="2. Siap diambil" keterangan="Alat sudah dicek. Saat pelanggan datang: tahan kartu jaminan, terima sisa sewa, serahkan alat." jumlah={siap.length} kosong="Belum ada alat yang menunggu diambil.">
          {siap.map((b) => (
            <Kartu key={b.id} b={b} wa={waPelanggan.get(b.pelanggan_id)} catatan={b.tanggal_selesai < hariIni ? { teks: "Masa sewa berakhir", tegas: true } : b.tanggal_mulai === hariIni ? { teks: "Diambil hari ini", tegas: true } : b.tanggal_mulai < hariIni ? { teks: "Lewat tanggal ambil", tegas: true } : { teks: `Diambil ${b.tanggal_mulai}` }}>
              <DaftarItem items={b.items ?? []} />
              <FormSerahTerima bookingId={b.id} estimasiSewa={Number(b.total_sewa ?? 0)} bisaDiambil={b.tanggal_mulai <= hariIni} sewaBerakhir={b.tanggal_selesai < hariIni} />
            </Kartu>
          ))}
        </Bagian>

        <Bagian id="disewa" judul="3. Sedang disewa" keterangan="Saat alat kembali, cek kondisinya dan isi denda bila ada kerusakan (0 jika baik)." jumlah={disewa.length} kosong="Tidak ada alat yang sedang disewa.">
          {disewa.map((b) => (
            <Kartu key={b.id} b={b} wa={waPelanggan.get(b.pelanggan_id)} catatan={b.tanggal_selesai < hariIni ? { teks: "Terlambat kembali", tegas: true } : b.tanggal_selesai === hariIni ? { teks: "Kembali hari ini" } : undefined}>
              {b.jaminan_jenis && (
                <p className="text-xs text-stone-600">Jaminan: {LABEL_JAMINAN[b.jaminan_jenis] ?? b.jaminan_jenis} · {b.jaminan_lokasi}{b.diserahkan_at ? ` · diserahkan ${waktuWIB(b.diserahkan_at)} WIB` : ""}</p>
              )}
              <TombolKembali
                bookingId={b.id}
                items={(b.items ?? []).map((item) => ({
                  id: item.id,
                  nama: item.alat?.nama ?? "Alat dihapus",
                  jumlah: item.jumlah,
                  hargaBarang: Number(item.harga_barang_satuan ?? item.alat?.harga_barang ?? 0),
                }))}
              />
            </Kartu>
          ))}
        </Bagian>

        <Bagian id="jaminan" judul="4. Kartu jaminan" keterangan="Kembalikan kartu jaminan setelah alat kembali dan denda lunas." jumlah={kembalikanJaminan.length + ditahan.length} kosong="Tidak ada kartu jaminan yang perlu dikembalikan.">
          {kembalikanJaminan.map((b) => {
            const label = LABEL_JAMINAN[b.jaminan_jenis ?? ""] ?? "Kartu jaminan";
            return (
              <Kartu key={b.id} b={b} wa={waPelanggan.get(b.pelanggan_id)} catatan={{ teks: "Siap dikembalikan" }}>
                <p className="mt-1 text-sm text-stone-700">{label} · disimpan di <span className="font-semibold">{b.jaminan_lokasi}</span></p>
                <TombolJaminan bookingId={b.id} label={label} />
              </Kartu>
            );
          })}
          {ditahan.map((b) => (
            <Kartu key={b.id} b={b} wa={waPelanggan.get(b.pelanggan_id)} catatan={{ teks: `Ditahan, denda ${rupiah(Number(b.denda_jumlah ?? 0))} belum lunas`, tegas: true }}>
              <p className="mt-1 text-sm text-stone-700">{LABEL_JAMINAN[b.jaminan_jenis ?? ""] ?? "Kartu jaminan"} · disimpan di <span className="font-semibold">{b.jaminan_lokasi ?? "-"}</span></p>
            </Kartu>
          ))}
        </Bagian>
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

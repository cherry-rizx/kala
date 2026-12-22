"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import { fotoAlat, galeriAlat } from "@/lib/foto-alat";
import { MAKS_HARI_KE_DEPAN, MAKS_JUMLAH_PER_ALAT, MAKS_LAMA_SEWA, jumlahTanggalKalender, labelDurasiPaket, lamaSewaHari, tambahHari } from "@/lib/booking/rules";
import GaleriFoto from "@/components/galeri-foto";
import PopupKetentuan from "@/components/popup-ketentuan";
import { buatBooking } from "./actions";
import { bayarBooking } from "./pembayaran";

type AlatItem = {
  id: string;
  nama: string;
  harga_sewa: number;
  stok_total: number;
  jenis_barang: "satuan" | "paket" | "add_on";
  tipe_paket: "tektok" | "rombongan" | "camp" | null;
  minimal_peserta: number;
  maksimal_peserta: number | null;
  deskripsi: string | null;
  kategori: string | null;
  skema_harga: "harian" | "sekali_sewa" | "jual_putus" | "paket";
  stok_dikelola: boolean;
  durasi_hari: number | null;
  opsi_varian: Record<string, string[]>;
};

type JenisPaket = "alat_satuan" | "tektok" | "rombongan" | "camp";
type Ketentuan = { id: string; versi: string; isi: string };

function rupiah(nilai: number) {
  return `Rp${nilai.toLocaleString("id-ID")}`;
}

function keteranganHarga(item: AlatItem) {
  return item.skema_harga === "harian" ? "per unit / hari" : item.skema_harga === "sekali_sewa" ? `sekali sewa${item.durasi_hari ? ` · maks ${labelDurasiPaket(item.durasi_hari)}` : ""}` : item.skema_harga === "paket" ? `${item.durasi_hari ? labelDurasiPaket(item.durasi_hari) : "paket"} · harga paket` : "beli putus · dibayar di toko";
}

function batasJumlah(item: AlatItem) {
  if (item.jenis_barang === "paket") return item.stok_dikelola && item.stok_total < 1 ? 0 : 1;
  return Math.min(item.stok_dikelola ? item.stok_total : MAKS_JUMLAH_PER_ALAT, MAKS_JUMLAH_PER_ALAT);
}

// Panel detail alat (desain "Detail Alat"): foto besar, deskripsi, stok,
// pengatur jumlah, lalu "Tambah ke Booking" mengisi keranjang yang sama.
function DetailAlat({ item, jumlahAwal, onSimpan, onTutup }: { item: AlatItem; jumlahAwal: number; onSimpan: (jumlah: number) => void; onTutup: () => void }) {
  const [jumlah, setJumlah] = useState(Math.max(1, jumlahAwal));
  const maks = batasJumlah(item);
  const tombolUtama = useRef<HTMLButtonElement>(null);

  // Fokus ke tombol utama tanpa menggulir panel (agar foto tetap terlihat di HP).
  useEffect(() => {
    tombolUtama.current?.focus({ preventScroll: true });
  }, []);

  useEffect(() => {
    const tutup = (e: KeyboardEvent) => { if (e.key === "Escape") onTutup(); };
    window.addEventListener("keydown", tutup);
    return () => window.removeEventListener("keydown", tutup);
  }, [onTutup]);

  return (
    <div className="fixed inset-0 z-40 flex items-end justify-center bg-black/40 p-0 sm:items-center sm:p-6" onClick={onTutup}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="judul-detail-alat"
        onClick={(e) => e.stopPropagation()}
        className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-t-3xl bg-white p-5 shadow-2xl sm:rounded-3xl sm:p-8"
      >
        <div className="grid gap-6 sm:grid-cols-[minmax(0,1.2fr)_minmax(0,1fr)]">
          <GaleriFoto foto={galeriAlat(item.nama)} alt={item.nama} />
          <div className="flex flex-col">
            <h2 id="judul-detail-alat" className="text-2xl font-bold text-stone-950">{item.nama}</h2>
            <p className="mt-2 text-xl font-bold text-kala">
              {rupiah(item.harga_sewa)}{item.skema_harga === "harian" ? " / hari" : ""}
            </p>
            <p className="text-xs text-stone-500">{keteranganHarga(item)}</p>
            <h3 className="mt-5 font-bold text-stone-950">Deskripsi</h3>
            <p className="mt-1 text-sm leading-6 text-stone-700">{item.deskripsi || "Deskripsi alat belum tersedia."}</p>
            <p className="mt-4 text-sm font-bold text-stone-950">
              Stok Tersedia: {item.stok_dikelola ? item.stok_total : "dicek di toko"}
            </p>
            {item.jenis_barang !== "paket" && (
              <div className="mt-3 flex w-fit items-center rounded-lg border border-stone-300">
                <button type="button" aria-label="Kurangi jumlah" onClick={() => setJumlah((j) => Math.max(1, j - 1))} disabled={jumlah <= 1} className="flex size-9 items-center justify-center text-xl font-bold disabled:opacity-30">−</button>
                <span className="min-w-12 border-x border-stone-300 text-center font-semibold tabular-nums">{jumlah}</span>
                <button type="button" aria-label="Tambah jumlah" onClick={() => setJumlah((j) => Math.min(maks, j + 1))} disabled={jumlah >= maks} className="flex size-9 items-center justify-center text-xl font-bold disabled:opacity-30">+</button>
              </div>
            )}
            <div className="mt-6 flex flex-col gap-3 sm:mt-auto sm:pt-6">
              <button
                type="button"
                disabled={maks < 1}
                ref={tombolUtama}
                onClick={() => { onSimpan(item.jenis_barang === "paket" ? 1 : jumlah); onTutup(); }}
                className="rounded-xl bg-kala py-3 font-semibold text-white hover:bg-kala-tua disabled:opacity-40"
              >
                {jumlahAwal > 0 ? "Perbarui Booking" : "Tambah ke Booking"}
              </button>
              <button type="button" onClick={onTutup} className="rounded-xl border border-stone-300 py-3 font-semibold text-stone-900 hover:bg-stone-50">
                Kembali
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function KartuProduk({
  item,
  jumlah,
  onUbah,
  onDetail,
}: {
  item: AlatItem;
  jumlah: number;
  onUbah: (jumlah: number) => void;
  onDetail: () => void;
}) {
  const paket = item.jenis_barang === "paket";
  const foto = fotoAlat(item.nama);
  return (
    <article className={`group overflow-hidden rounded-2xl border bg-white transition hover:-translate-y-1 hover:shadow-lg ${jumlah > 0 ? "border-kala-tua ring-1 ring-kala-tua" : "border-stone-200"}`}>
      {/* Foto dari desain bila tersedia; alat tanpa foto cukup diberi pita tipis. */}
      <button type="button" onClick={onDetail} aria-label={`Lihat detail ${item.nama}`} className={`relative block w-full ${foto ? "h-40 bg-white" : "h-10 bg-kala-muda/60"}`}>
        {foto && (
          <Image src={foto} alt={item.nama} fill sizes="(min-width: 1280px) 260px, (min-width: 640px) 45vw, 90vw" className="object-contain p-3" />
        )}
        {jumlah > 0 && <span className="absolute right-3 top-2.5 rounded-full bg-kala px-2.5 py-1 text-[10px] font-bold tracking-wide text-white">DIPILIH</span>}
      </button>
      <div className="p-4">
        <div className="flex min-h-12 items-start justify-between gap-3">
          <h3 className="font-bold leading-5 text-stone-900">
            <button type="button" onClick={onDetail} className="text-left hover:text-kala-tua hover:underline">{item.nama}</button>
          </h3>
          <span className="shrink-0 rounded-full bg-stone-100 px-2 py-1 text-[10px] font-semibold text-stone-500">
            {item.stok_dikelola ? (item.stok_total > 0 ? `${item.stok_total} tersedia` : "Stok belum diatur") : "Stok toko"}
          </span>
        </div>
        <p className="mt-1 text-xs text-stone-500">
          {paket
            ? item.deskripsi || (item.tipe_paket === "rombongan" ? `Isi paket menyusul · minimal ${item.minimal_peserta} pendaki` : "Isi paket tektok menyusul")
            : item.deskripsi || "Perlengkapan satuan"}
        </p>
        <div className="mt-4 flex items-center justify-between gap-2 border-t border-stone-100 pt-3">
          <div>
            <p className="text-lg font-extrabold tracking-tight text-kala-tua">{rupiah(item.harga_sewa)}</p>
            <p className="text-[11px] text-stone-500">
              {keteranganHarga(item)}
            </p>
          </div>
          {paket ? (
            <button type="button" onClick={() => onUbah(jumlah > 0 ? 0 : 1)} disabled={item.stok_total < 1} className={`shrink-0 whitespace-nowrap rounded-xl px-4 py-2.5 text-sm font-bold transition disabled:opacity-40 ${jumlah > 0 ? "border border-stone-300 text-stone-700" : "bg-kala text-white hover:bg-kala-tua"}`}>
              {jumlah > 0 ? "Hapus paket" : "Pilih paket"}
            </button>
          ) : (
            <div className="flex items-center gap-2 rounded-xl border border-stone-200 p-1">
              <button type="button" aria-label={`Kurangi ${item.nama}`} onClick={() => onUbah(jumlah - 1)} disabled={jumlah <= 0} className="flex size-8 items-center justify-center rounded-lg text-lg font-semibold text-stone-600 transition hover:bg-stone-100 disabled:opacity-30">−</button>
              <span className="min-w-5 text-center text-sm font-bold tabular-nums">{jumlah}</span>
              <button type="button" aria-label={`Tambah ${item.nama}`} onClick={() => onUbah(jumlah + 1)} disabled={jumlah >= batasJumlah(item)} className="flex size-8 items-center justify-center rounded-lg bg-kala text-lg font-semibold text-white transition hover:bg-kala-tua disabled:opacity-30">+</button>
            </div>
          )}
        </div>
      </div>
    </article>
  );
}

export default function BookingForm({
  alat,
  paketKatalogAktif,
  hariIni,
  ketentuan,
  namaAwal,
}: {
  alat: AlatItem[];
  paketKatalogAktif: boolean;
  hariIni: string;
  ketentuan: Ketentuan | null;
  namaAwal?: string;
}) {
  const [jumlahPeserta, setJumlahPeserta] = useState("1");
  const [cari, setCari] = useState("");
  const [kategoriAktif, setKategoriAktif] = useState<string | null>(null);
  const [detailId, setDetailId] = useState<string | null>(null);
  const itemDetail = detailId ? alat.find((item) => item.id === detailId) ?? null : null;
  const [tanggalMulai, setTanggalMulai] = useState("");
  const [tanggalSelesai, setTanggalSelesai] = useState("");
  const [namaPelanggan, setNamaPelanggan] = useState(namaAwal ?? "");
  const [jumlah, setJumlah] = useState<Record<string, number>>({});
  const [varianPilihan, setVarianPilihan] = useState<Record<string, Record<string, string>>>({});
  const [setujuKetentuan, setSetujuKetentuan] = useState(false);
  const [bukaKetentuan, setBukaKetentuan] = useState(false);
  const tutupKetentuan = useCallback(() => setBukaKetentuan(false), []);
  const setujuiKetentuan = useCallback(() => setSetujuKetentuan(true), []);
  const cabutKetentuan = useCallback(() => setSetujuKetentuan(false), []);
  const [loading, setLoading] = useState(false);
  const [pesan, setPesan] = useState<{ tipe: "error" | "sukses"; teks: string } | null>(null);
  const [bookingId, setBookingId] = useState<string | null>(null);

  // Hari tagih dihitung per malam (12→14 = 2 hari); durasi paket memakai hari kalender (12→14 = 3).
  const adaTanggal = Boolean(tanggalMulai && tanggalSelesai && tanggalSelesai >= tanggalMulai);
  const lamaSewa = adaTanggal ? lamaSewaHari(tanggalMulai, tanggalSelesai) : 0;
  const hariKalender = adaTanggal ? jumlahTanggalKalender(tanggalMulai, tanggalSelesai) : 0;
  const peserta = Number(jumlahPeserta);
  const paketTerpilih = alat.find((item) => item.jenis_barang === "paket" && (jumlah[item.id] ?? 0) > 0);
  const jenisPaket: JenisPaket = paketTerpilih?.tipe_paket ?? "alat_satuan";
  const pesertaMin = paketTerpilih?.minimal_peserta ?? 1;
  const pesertaMax = paketTerpilih?.maksimal_peserta ?? null;
  const paketRombonganBelumCukup = Boolean(paketTerpilih && (peserta < pesertaMin || (pesertaMax !== null && peserta > pesertaMax)));

  const daftarKategori = useMemo(
    () => [...new Set(alat.map((item) => item.kategori).filter((k): k is string => !!k))],
    [alat]
  );
  const alatTerfilter = useMemo(() => {
    const query = cari.trim().toLowerCase();
    return alat.filter((item) =>
      item.nama.toLowerCase().includes(query) && (!kategoriAktif || item.kategori === kategoriAktif)
    );
  }, [alat, cari, kategoriAktif]);

  const itemTerpilih = alat
    .filter((item) => (jumlah[item.id] ?? 0) > 0)
    .map((item) => {
      const pilihan = { ...(varianPilihan[item.id] ?? {}) };
      for (const [nama, opsi] of Object.entries(item.opsi_varian ?? {})) {
        if (!pilihan[nama] && opsi.length > 0) pilihan[nama] = opsi[0];
      }
      return { alatId: item.id, jumlah: jumlah[item.id], opsiPilihan: pilihan };
    });

  const estimasiTotal = itemTerpilih.reduce((total, pilihan) => {
    const barang = alat.find((item) => item.id === pilihan.alatId);
    if (!barang) return total;
    const jumlahHari = Math.max(lamaSewa, 1);
    const harga = barang.skema_harga === "harian" ? barang.harga_sewa * jumlahHari : barang.harga_sewa;
    return total + harga * pilihan.jumlah;
  }, 0);

  // Barang "sekali sewa" punya batas hari per tarif (dicek juga di server).
  const melebihiDurasi = hariKalender > 0
    ? alat.filter((item) => (jumlah[item.id] ?? 0) > 0 && item.skema_harga === "sekali_sewa" && item.durasi_hari !== null && hariKalender > item.durasi_hari)
    : [];
  const paketDurasiSalah = Boolean(paketTerpilih?.durasi_hari && hariKalender > 0 && paketTerpilih.durasi_hari !== hariKalender);

  function ubahJumlah(alatId: string, nilai: number) {
    const produk = alat.find((item) => item.id === alatId);
    if (!produk) return;
    // Paket punya batas jumlah pendaki sendiri; mulai dari nilai minimalnya
    // agar tombol booking tidak langsung terkunci (mis. paket 4–5 orang).
    if (produk.jenis_barang === "paket" && nilai > 0) {
      setJumlahPeserta(String(produk.minimal_peserta));
    }
    setJumlah((sebelumnya) => ({
      ...(produk.jenis_barang === "paket"
        ? Object.fromEntries(alat.filter((item) => item.jenis_barang === "paket").map((item) => [item.id, 0]))
        : sebelumnya),
      [alatId]: produk.jenis_barang === "paket" ? Math.min(1, Math.max(0, nilai)) : Math.min(batasJumlah(produk), Math.max(0, nilai)),
    }));
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPesan(null);
    setLoading(true);

    try {
      const hasil = await buatBooking({
        namaPelanggan,
        tanggalMulai,
        tanggalSelesai,
        jenisPaket,
        jumlahPeserta: paketTerpilih ? peserta : 1,
        items: itemTerpilih,
        setujuKetentuan,
        ketentuanId: ketentuan?.id,
      });

      if (!hasil.ok) {
        setPesan({ tipe: "error", teks: hasil.error });
        return;
      }

      setBookingId(hasil.bookingId);
      setPesan({
        tipe: "sukses",
        teks: `Booking berhasil dibuat. Uang booking Rp20.000 dibayar online; seluruh pelunasan sewa dilakukan di toko.`,
      });
    } catch {
      setPesan({ tipe: "error", teks: "Booking belum berhasil dibuat. Silakan coba lagi." });
    } finally {
      setLoading(false);
    }
  }

  async function handleBayar() {
    if (!bookingId) return;
    setLoading(true);
    setPesan(null);
    try {
      const hasil = await bayarBooking(bookingId);
      if (!hasil.ok) {
        setPesan({ tipe: "error", teks: hasil.error });
        return;
      }
      window.location.href = hasil.redirectUrl;
    } catch {
      setPesan({ tipe: "error", teks: "Pembayaran belum dapat dibuka. Silakan coba lagi." });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form onSubmit={handleSubmit} className={`mt-8 grid gap-8 @5xl:grid-cols-[minmax(0,1fr)_340px] @5xl:items-start ${itemTerpilih.length > 0 ? "pb-24 @5xl:pb-0" : ""}`}>
      <div className="@container min-w-0 space-y-10">
        <div className="space-y-4">
          <label className="flex items-center rounded-full border border-stone-300 bg-white pl-5 focus-within:border-kala focus-within:ring-2 focus-within:ring-kala/20">
            <span className="sr-only">Cari alat</span>
            <input
              type="search"
              value={cari}
              onChange={(event) => setCari(event.target.value)}
              placeholder="Cari alat..."
              className="w-full bg-transparent py-2.5 text-sm outline-none placeholder:text-stone-400"
            />
            <span aria-hidden className="m-1 flex size-9 shrink-0 items-center justify-center rounded-full border border-stone-300 text-stone-800">
              <svg viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2"><circle cx="11" cy="11" r="7" /><path d="m20 20-4-4" /></svg>
            </span>
          </label>
          {daftarKategori.length > 0 && (
            <div className="flex gap-2 overflow-x-auto pb-1" role="group" aria-label="Filter kategori">
              {[null, ...daftarKategori].map((k) => (
                <button
                  key={k ?? "semua"}
                  type="button"
                  aria-pressed={kategoriAktif === k}
                  onClick={() => setKategoriAktif(k)}
                  className={`shrink-0 rounded-full border px-5 py-2 text-sm font-semibold transition ${
                    kategoriAktif === k ? "border-kala-muda bg-kala-muda text-stone-900" : "border-stone-300 bg-white text-stone-800 hover:bg-stone-50"
                  }`}
                >
                  {k ?? "Semua"}
                </button>
              ))}
            </div>
          )}
        </div>

        {(!paketKatalogAktif || paketTerpilih || !(cari || kategoriAktif) || alatTerfilter.some((item) => item.jenis_barang === "paket")) && (
        <section aria-labelledby="paket-heading">
          <div className="mb-4 flex items-end justify-between gap-4">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-kala-tua">KATALOG PAKET</p>
              <h2 id="paket-heading" className="mt-1 text-2xl font-bold tracking-tight">Pilih barang paketan</h2>
              <p className="mt-1 text-sm text-stone-500">Harga paket mengikuti daftar harga; stok paket dihitung terpisah dari barang satuan.</p>
            </div>
          </div>
          {!paketKatalogAktif ? (
            <div className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm leading-6 text-amber-950">
              Katalog barang satuan tetap bisa digunakan. Untuk mengaktifkan produk paket, jalankan
              <code className="mx-1 rounded bg-white px-1.5 py-0.5">migrasi-backlog.sql</code> lalu
              <code className="mx-1 rounded bg-white px-1.5 py-0.5">migrasi-daftar-harga-excel.sql</code>
              di Supabase.
            </div>
          ) : alatTerfilter.some((item) => item.jenis_barang === "paket") ? (
            <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
              {alatTerfilter.filter((item) => item.jenis_barang === "paket").map((item) => (
                <KartuProduk key={item.id} item={item} jumlah={jumlah[item.id] ?? 0} onDetail={() => setDetailId(item.id)} onUbah={(nilai) => { ubahJumlah(item.id, nilai); setPesan(null); }} />
              ))}
            </div>
          ) : (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-8 text-center text-sm text-stone-500">
              {cari || kategoriAktif ? "Tidak ada paket yang cocok dengan pencarian atau kategori ini." : "Produk paket belum ditambahkan ke katalog."}
            </div>
          )}

          {paketTerpilih && (
            <div className="mt-4 rounded-2xl border border-kala-tua/10 bg-kala-muda/70 p-4 sm:flex sm:items-center sm:justify-between sm:gap-6">
              <div>
                <label htmlFor="jumlah-peserta" className="block text-sm font-bold text-stone-900">
                  Jumlah pendaki untuk {paketTerpilih.nama}
                </label>
                <p className="mt-1 text-xs leading-5 text-stone-600">
                  {pesertaMax === pesertaMin
                    ? `Paket ini untuk ${pesertaMin} pendaki.`
                    : pesertaMax
                      ? `Paket ini untuk ${pesertaMin}–${pesertaMax} pendaki.`
                      : `Minimal ${pesertaMin} pendaki.`}
                </p>
              </div>
              <div className="mt-3 flex items-center gap-3 sm:mt-0">
                <input
                  id="jumlah-peserta"
                  type="number"
                  min={pesertaMin}
                  max={pesertaMax ?? undefined}
                  step={1}
                  value={jumlahPeserta}
                  onChange={(event) => setJumlahPeserta(event.target.value)}
                  className="w-28 rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-center font-semibold outline-none focus:border-kala-tua focus:ring-2 focus:ring-kala-tua/15"
                  required
                />
                <span className="text-sm text-stone-500">orang</span>
              </div>
              {paketRombonganBelumCukup && (
                <p className="mt-2 text-sm font-medium text-red-700 sm:basis-full">
                  Jumlah pendaki harus {pesertaMax === pesertaMin ? `tepat ${pesertaMin}` : `antara ${pesertaMin} dan ${pesertaMax ?? "seterusnya"}`} untuk paket ini.
                </p>
              )}
            </div>
          )}
          {paketTerpilih && Object.keys(paketTerpilih.opsi_varian ?? {}).length > 0 && (
            <div className="mt-3 grid gap-3 rounded-2xl border border-stone-200 bg-white p-4 sm:grid-cols-2">
              {Object.entries(paketTerpilih.opsi_varian).map(([nama, opsi]) => (
                <label key={nama} className="block text-sm font-semibold text-stone-800">
                  {nama}
                  <select
                    value={varianPilihan[paketTerpilih.id]?.[nama] ?? opsi[0] ?? ""}
                    onChange={(event) => setVarianPilihan((state) => ({
                      ...state,
                      [paketTerpilih.id]: { ...state[paketTerpilih.id], [nama]: event.target.value },
                    }))}
                    className="mt-1.5 w-full rounded-xl border border-stone-300 bg-white px-3 py-2.5 text-sm font-normal"
                    required
                  >
                    {opsi.map((nilai) => <option key={nilai} value={nilai}>{nilai}</option>)}
                  </select>
                </label>
              ))}
            </div>
          )}
          {paketDurasiSalah && paketTerpilih && (
            <p className="mt-3 rounded-xl bg-amber-50 px-4 py-3 text-sm text-amber-900">
              Paket ini harus dibooking {labelDurasiPaket(paketTerpilih.durasi_hari ?? 1)}
              {(paketTerpilih.durasi_hari ?? 1) > 1 ? ` (contoh: ambil tanggal 12, kembali tanggal ${11 + (paketTerpilih.durasi_hari ?? 1)})` : ""}.
            </p>
          )}
        </section>
        )}

        <section aria-labelledby="alat-heading">
          <div className="mb-4 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-kala-tua">KATALOG BARANG SATUAN</p>
              <h2 id="alat-heading" className="mt-1 text-2xl font-bold tracking-tight">Pilih perlengkapan satuan</h2>
              <p className="mt-1 text-sm text-stone-500">Tambahkan barang satuan jika diperlukan bersama paket atau booking satuan.</p>
            </div>
          </div>

          {alatTerfilter.filter((item) => item.jenis_barang === "satuan").length === 0 ? (
            <div className="rounded-2xl border border-dashed border-stone-300 bg-white p-10 text-center text-sm text-stone-500">
              Tidak ada barang satuan yang cocok dengan pencarian atau kategori ini.
            </div>
          ) : (
            <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
              {alatTerfilter.filter((item) => item.jenis_barang === "satuan").map((item) => (
                <KartuProduk key={item.id} item={item} jumlah={jumlah[item.id] ?? 0} onDetail={() => setDetailId(item.id)} onUbah={(nilai) => ubahJumlah(item.id, nilai)} />
              ))}
            </div>
          )}
        </section>

        {alatTerfilter.some((item) => item.jenis_barang === "add_on") && (
          <section aria-labelledby="addon-heading">
            <div className="mb-4">
              <p className="text-xs font-bold uppercase tracking-[0.2em] text-kala-tua">TAMBAHAN BELI PUTUS</p>
              <h2 id="addon-heading" className="mt-1 text-2xl font-bold tracking-tight">Add-on logistik</h2>
              <p className="mt-1 text-sm text-stone-500">Tambahan masuk ke booking dan dibayar di toko.</p>
            </div>
            <div className="grid gap-4 @xl:grid-cols-2 @4xl:grid-cols-3">
              {alatTerfilter.filter((item) => item.jenis_barang === "add_on").map((item) => (
                <KartuProduk key={item.id} item={item} jumlah={jumlah[item.id] ?? 0} onDetail={() => setDetailId(item.id)} onUbah={(nilai) => ubahJumlah(item.id, nilai)} />
              ))}
            </div>
          </section>
        )}
      </div>

      <aside id="ringkasan-booking" className="scroll-mt-20 @5xl:sticky @5xl:top-6">
        <div className="overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm">
          <div className="bg-kala-muda px-5 py-4">
            <h2 className="text-xl font-bold text-kala-tua">Detail Pesanan</h2>
          </div>

          <div className="space-y-5 p-5">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Jenis pemesanan</p>
              <p className="mt-1 font-bold text-stone-900">
                {paketTerpilih?.nama ?? "Barang satuan"}
              </p>
              {paketTerpilih && (
                <p className="mt-0.5 text-xs text-stone-500">{Number.isFinite(peserta) ? peserta : 0} pendaki</p>
              )}
            </div>

            <label className="block">
              <span className="mb-1.5 block text-xs font-semibold text-stone-700">Nama pemesan</span>
              <input
                type="text"
                value={namaPelanggan}
                onChange={(event) => setNamaPelanggan(event.target.value)}
                placeholder="Nama lengkap"
                required
                className="w-full rounded-xl border border-stone-200 px-3 py-2.5 text-sm outline-none focus:border-kala-tua focus:ring-2 focus:ring-kala-tua/10"
              />
            </label>

            <p className="text-[11px] leading-4 text-stone-500">
              Dihitung per malam (ambil tgl 12, kembali tgl 14 = 2 hari). Maks. {MAKS_LAMA_SEWA} hari per booking, paling jauh {MAKS_HARI_KE_DEPAN} hari ke depan, {MAKS_JUMLAH_PER_ALAT} unit per alat.
            </p>
            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-stone-700">Mulai sewa</span>
                <input
                  type="date"
                  min={hariIni}
                  max={tambahHari(hariIni, MAKS_HARI_KE_DEPAN)}
                  value={tanggalMulai}
                  onChange={(event) => {
                    const mulai = event.target.value;
                    setTanggalMulai(mulai);
                    if (mulai && (tanggalSelesai < mulai || tanggalSelesai > tambahHari(mulai, MAKS_LAMA_SEWA))) setTanggalSelesai(mulai);
                  }}
                  required
                  className="w-full min-w-0 rounded-xl border border-stone-200 px-2 py-2.5 text-xs outline-none focus:border-kala-tua focus:ring-2 focus:ring-kala-tua/10"
                />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-xs font-semibold text-stone-700">Selesai sewa</span>
                <input
                  type="date"
                  min={tanggalMulai || hariIni}
                  max={tanggalMulai ? tambahHari(tanggalMulai, MAKS_LAMA_SEWA) : undefined}
                  value={tanggalSelesai}
                  onChange={(event) => setTanggalSelesai(event.target.value)}
                  required
                  className="w-full min-w-0 rounded-xl border border-stone-200 px-2 py-2.5 text-xs outline-none focus:border-kala-tua focus:ring-2 focus:ring-kala-tua/10"
                />
              </label>
            </div>

            <div className="border-t border-stone-100 pt-4">
              <div className="mb-2 flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">Alat dipilih</p>
                <span className="rounded-full bg-stone-100 px-2 py-0.5 text-[10px] font-bold text-stone-600">{itemTerpilih.length} jenis</span>
              </div>
              {itemTerpilih.length === 0 ? (
                <p className="rounded-xl bg-stone-50 px-3 py-3 text-xs leading-5 text-stone-500">Belum ada alat. Tambahkan perlengkapan dari katalog.</p>
              ) : (
                <ul className="max-h-36 space-y-2 overflow-y-auto pr-1">
                  {itemTerpilih.map((pilihan) => {
                    const item = alat.find((barang) => barang.id === pilihan.alatId);
                    return (
                      <li key={pilihan.alatId} className="flex items-start justify-between gap-3 text-xs">
                        <span className="min-w-0 text-stone-700">
                          {item?.nama} <span className="text-stone-400">× {pilihan.jumlah}</span>
                          {Object.keys(pilihan.opsiPilihan).length > 0 && <span className="block text-[10px] text-stone-500">{Object.entries(pilihan.opsiPilihan).map(([nama, nilai]) => `${nama}: ${nilai}`).join(" · ")}</span>}
                        </span>
                        <span className="shrink-0 font-semibold text-stone-800">
                          {rupiah((item?.harga_sewa ?? 0) * pilihan.jumlah * (item?.skema_harga === "harian" ? Math.max(lamaSewa, 1) : 1))}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>

            <div className="space-y-2 border-t border-stone-100 pt-4">
              <div className="flex justify-between text-sm text-stone-600">
                <span>Estimasi sewa & add-on{lamaSewa > 0 ? ` · ${lamaSewa} hari` : ""}</span>
                <span className="font-semibold text-stone-900">{rupiah(estimasiTotal)}</span>
              </div>
              <div className="flex items-center justify-between rounded-xl bg-amber-50 px-3 py-2.5">
                <div>
                  <p className="text-xs font-bold text-amber-950">Booking online</p>
                  <p className="text-[10px] text-amber-900/70">Sisa sewa dilunasi di toko</p>
                </div>
                <span className="font-extrabold text-amber-950">Rp20.000</span>
              </div>
            </div>

            {!ketentuan ? (
              <p className="rounded-xl bg-amber-50 px-3 py-2 text-xs text-amber-900">
                Ketentuan sewa belum tersedia; booking belum dapat dibuat.
              </p>
            ) : setujuKetentuan ? (
              <div className="flex items-start justify-between gap-3 rounded-xl bg-kala-muda px-3 py-2.5 text-xs text-stone-800">
                <span className="flex items-center gap-2 font-semibold">
                  <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0 text-kala-tua" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="m5 12.5 4.5 4.5L19 7.5" /></svg>
                  Ketentuan sewa disetujui (versi {ketentuan.versi})
                </span>
                <button type="button" onClick={() => setBukaKetentuan(true)} className="shrink-0 font-semibold text-kala-tua underline">
                  Baca lagi
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setBukaKetentuan(true)}
                className="flex w-full items-center justify-between gap-2 rounded-xl border border-kala px-3 py-2.5 text-left text-xs font-semibold text-kala-tua hover:bg-kala-muda"
              >
                <span>Baca &amp; setujui ketentuan sewa (versi {ketentuan.versi})</span>
                <span aria-hidden>→</span>
              </button>
            )}

            {melebihiDurasi.length > 0 && (
              <p role="alert" className="rounded-xl bg-amber-50 px-3 py-2 text-xs leading-5 text-amber-900">
                {melebihiDurasi.map((item) => `${item.nama} maksimal ${labelDurasiPaket(item.durasi_hari ?? 1)} per tarif`).join("; ")}. Persingkat tanggal sewa atau hapus barangnya.
              </p>
            )}
            <button
              type="submit"
              disabled={loading || !ketentuan || itemTerpilih.length === 0 || !setujuKetentuan || paketRombonganBelumCukup || paketDurasiSalah || melebihiDurasi.length > 0}
              className="w-full rounded-xl bg-kala px-4 py-3.5 text-sm font-bold text-white shadow-sm transition hover:bg-kala-tua disabled:cursor-not-allowed disabled:opacity-45"
            >
              {loading ? "Memproses..." : bookingId ? "Buat booking baru" : "Lanjut booking · Rp20.000"}
            </button>

            {bookingId && (
              <button
                type="button"
                onClick={handleBayar}
                disabled={loading}
                className="w-full rounded-xl border border-kala-tua px-4 py-3 text-sm font-bold text-kala-tua transition hover:bg-kala-muda disabled:opacity-50"
              >
                {loading ? "Membuka pembayaran..." : "Bayar uang booking sekarang"}
              </button>
            )}

            {pesan && (
              <p role="status" className={`rounded-xl px-3 py-2.5 text-xs leading-5 ${pesan.tipe === "error" ? "bg-red-50 text-red-800" : "bg-kala-muda text-kala-tua"}`}>
                {pesan.teks}
              </p>
            )}
          </div>
        </div>
        <p className="mt-3 text-center text-[11px] leading-5 text-stone-500">Total sewa adalah estimasi berdasarkan harga alat saat ini. Pembayaran sewa diselesaikan di toko.</p>
      </aside>

      {/* Di HP ringkasan berada di bawah seluruh katalog; bar ini menempel di
          bawah layar agar pelanggan tidak perlu scroll jauh untuk lanjut. */}
      {itemTerpilih.length > 0 && (
        <div className="fixed inset-x-0 bottom-0 z-20 border-t border-stone-200 bg-white/95 px-4 py-3 shadow-[0_-4px_16px_rgba(0,0,0,0.06)] backdrop-blur @5xl:hidden">
          <div className="mx-auto flex max-w-7xl items-center justify-between gap-3">
            <div className="min-w-0">
              <p className="text-xs text-stone-500">
                {itemTerpilih.length} jenis dipilih{lamaSewa > 0 ? ` · ${lamaSewa} hari` : ""}
              </p>
              <p className="truncate text-sm font-bold text-stone-900">Estimasi {rupiah(estimasiTotal)}</p>
            </div>
            <button
              type="button"
              onClick={() => document.getElementById("ringkasan-booking")?.scrollIntoView({ behavior: "smooth" })}
              className="shrink-0 rounded-xl bg-kala px-4 py-2.5 text-sm font-bold text-white"
            >
              Lanjut ke ringkasan
            </button>
          </div>
        </div>
      )}
      {bukaKetentuan && ketentuan && (
        <PopupKetentuan ketentuan={ketentuan} sudahSetuju={setujuKetentuan} onSetuju={setujuiKetentuan} onCabut={cabutKetentuan} onTutup={tutupKetentuan} />
      )}
      {itemDetail && (
        <DetailAlat
          key={itemDetail.id}
          item={itemDetail}
          jumlahAwal={jumlah[itemDetail.id] ?? 0}
          onSimpan={(nilai) => { ubahJumlah(itemDetail.id, nilai); setPesan(null); }}
          onTutup={() => setDetailId(null)}
        />
      )}
    </form>
  );
}

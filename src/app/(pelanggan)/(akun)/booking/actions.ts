"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase/server";
import { getCurrentUser } from "@/lib/supabase/session";
import { peranDari } from "@/lib/auth/peran";
import { MAKS_HARI_KE_DEPAN, MAKS_JUMLAH_PER_ALAT, MAKS_LAMA_SEWA, jumlahTanggalKalender, labelDurasiPaket, tambahHari } from "@/lib/booking/rules";

const BATAS_BAYAR_MENIT = 30;
const BIAYA_BOOKING = 20000;
// Booking belum dibayar menahan stok sampai batas bayar; batasi per akun
// agar satu pengguna tidak bisa mengunci seluruh stok tanpa membayar.
const MAKS_BOOKING_BELUM_DIBAYAR = 3;
// Batas agar satu akun tidak bisa menimbun stok lama atau jauh ke depan.
// Nilai yang sama dipakai form di booking-form.tsx (lib/booking/rules.ts).

type ItemBooking = { alatId: string; jumlah: number; opsiPilihan?: Record<string, string> };
type ProdukBooking = {
  id: string;
  nama: string;
  jenis_barang: string;
  tipe_paket: "tektok" | "rombongan" | "camp" | null;
  minimal_peserta: number;
  maksimal_peserta: number | null;
  skema_harga: "harian" | "sekali_sewa" | "jual_putus" | "paket";
  durasi_hari: number | null;
  opsi_varian: Record<string, string[]>;
};

type InputBooking = {
  namaPelanggan: string;
  tanggalMulai: string; // format YYYY-MM-DD
  tanggalSelesai: string; // format YYYY-MM-DD
  jenisPaket: "alat_satuan" | "tektok" | "rombongan" | "camp";
  jumlahPeserta: number;
  items: ItemBooking[];
  setujuKetentuan: boolean;
  ketentuanId?: string; // versi ketentuan yang ditampilkan ke pelanggan
};

type HasilBooking =
  | { ok: true; bookingId: string; totalSewa: number }
  | { ok: false; error: string };

function hariIniWIB(): string {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
}

function tanggalValid(nilai: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(nilai)) return false;
  const tanggal = new Date(`${nilai}T00:00:00Z`);
  return Number.isFinite(tanggal.getTime()) && tanggal.toISOString().slice(0, 10) === nilai;
}

export async function buatBooking(input: InputBooking): Promise<HasilBooking> {
  if (!input || typeof input !== "object") {
    return { ok: false, error: "Data booking tidak valid" };
  }
  // 1. Wajib login
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Silakan login terlebih dahulu" };
  if (peranDari(user) !== "pelanggan") return { ok: false, error: "Booking hanya bisa dibuat dari akun pelanggan" };

  // 2. Validasi input dasar
  if (input.setujuKetentuan !== true) {
    return { ok: false, error: "Anda harus menyetujui ketentuan" };
  }
  if (typeof input.namaPelanggan !== "string" || !input.namaPelanggan.trim()) {
    return { ok: false, error: "Nama pelanggan wajib diisi" };
  }
  if (input.namaPelanggan.trim().length > 120) {
    return { ok: false, error: "Nama pelanggan terlalu panjang" };
  }
  if (!Array.isArray(input.items) || input.items.length === 0) {
    return { ok: false, error: "Pilih minimal satu alat" };
  }
  if (input.items.some((i) => !i || typeof i.alatId !== "string" || !i.alatId)) {
    return { ok: false, error: "Pilihan alat tidak valid" };
  }
  if (new Set(input.items.map((i) => i.alatId)).size !== input.items.length) {
    return { ok: false, error: "Ada alat yang dipilih lebih dari sekali" };
  }
  if (typeof input.tanggalMulai !== "string" || typeof input.tanggalSelesai !== "string"
      || !tanggalValid(input.tanggalMulai) || !tanggalValid(input.tanggalSelesai)) {
    return { ok: false, error: "Tanggal sewa tidak valid" };
  }
  if (input.tanggalMulai < hariIniWIB()) {
    return { ok: false, error: "Tanggal sewa tidak boleh di masa lalu" };
  }
  if (input.tanggalSelesai < input.tanggalMulai) {
    return { ok: false, error: "Tanggal selesai harus sama atau setelah tanggal mulai" };
  }
  if (input.tanggalMulai > tambahHari(hariIniWIB(), MAKS_HARI_KE_DEPAN)) {
    return { ok: false, error: `Booking paling jauh ${MAKS_HARI_KE_DEPAN} hari dari hari ini` };
  }
  if (input.tanggalSelesai > tambahHari(input.tanggalMulai, MAKS_LAMA_SEWA)) {
    return { ok: false, error: `Lama sewa maksimal ${MAKS_LAMA_SEWA} hari per booking` };
  }
  if (!["alat_satuan", "tektok", "rombongan", "camp"].includes(input.jenisPaket)
      || !Number.isInteger(input.jumlahPeserta) || input.jumlahPeserta < 1) {
    return { ok: false, error: "Pilihan paket atau jumlah pendaki tidak valid" };
  }
  if (input.jenisPaket === "rombongan" && input.jumlahPeserta < 11) {
    return { ok: false, error: "Paket Rombongan tersedia mulai dari 11 pendaki" };
  }
  if (input.items.some((i) => !Number.isInteger(i.jumlah) || i.jumlah <= 0)) {
    return { ok: false, error: "Jumlah alat tidak valid" };
  }
  if (input.items.some((i) => i.jumlah > MAKS_JUMLAH_PER_ALAT)) {
    return { ok: false, error: `Maksimal ${MAKS_JUMLAH_PER_ALAT} unit per alat dalam satu booking` };
  }

  const admin = createAdminClient();

  const { count: jumlahBelumDibayar, error: errBelumDibayar } = await admin
    .from("booking")
    .select("id", { count: "exact", head: true })
    .eq("pelanggan_id", user.id)
    .eq("status", "menunggu_bayar")
    .gt("batas_bayar", new Date().toISOString());
  if (errBelumDibayar) return { ok: false, error: "Gagal memeriksa booking aktif. Coba lagi." };
  if ((jumlahBelumDibayar ?? 0) >= MAKS_BOOKING_BELUM_DIBAYAR) {
    return {
      ok: false,
      error: `Anda masih punya ${jumlahBelumDibayar} booking yang belum dibayar. Bayar atau batalkan dulu di halaman Riwayat.`,
    };
  }

  const katalogPaket = await admin
    .from("alat")
    .select("id, nama, jenis_barang, tipe_paket, minimal_peserta, maksimal_peserta, skema_harga, durasi_hari, opsi_varian")
    .in("id", input.items.map((item) => item.alatId))
    .eq("aktif", true);
  let produk: ProdukBooking[];
  if (katalogPaket.error) {
    // Sebelum migrasi katalog, izinkan alur lama untuk barang satuan.
    const katalogLama = await admin
      .from("alat")
      .select("id, nama")
      .in("id", input.items.map((item) => item.alatId))
      .eq("aktif", true);
    if (katalogLama.error || !katalogLama.data || katalogLama.data.length !== input.items.length) {
      return { ok: false, error: "Ada barang yang sudah tidak tersedia. Muat ulang katalog." };
    }
    produk = katalogLama.data.map((item) => ({
      id: item.id,
      nama: item.nama,
      jenis_barang: "satuan",
      tipe_paket: null,
      minimal_peserta: 1,
      maksimal_peserta: null,
      skema_harga: "harian",
      durasi_hari: null,
      opsi_varian: {},
    }));
  } else {
    produk = (katalogPaket.data ?? []) as ProdukBooking[];
  }
  if (produk.length !== input.items.length) {
    return { ok: false, error: "Ada barang yang sudah tidak tersedia. Muat ulang katalog." };
  }

  const produkPaket = produk.filter((item) => item.jenis_barang === "paket");
  if (produkPaket.length > 1) {
    return { ok: false, error: "Pilih maksimal satu barang paketan per booking" };
  }
  if (produkPaket.length === 1) {
    const paket = produkPaket[0];
    const itemPaket = input.items.find((item) => item.alatId === paket.id);
    if (!paket.tipe_paket || itemPaket?.jumlah !== 1) {
      return { ok: false, error: "Jumlah barang paketan tidak valid" };
    }
    if (input.jumlahPeserta < paket.minimal_peserta || (paket.maksimal_peserta !== null && input.jumlahPeserta > paket.maksimal_peserta)) {
      return { ok: false, error: `Jumlah pendaki untuk paket harus ${paket.maksimal_peserta === paket.minimal_peserta ? `tepat ${paket.minimal_peserta}` : `${paket.minimal_peserta}–${paket.maksimal_peserta ?? "seterusnya"}`}` };
    }
  }
  const jenisPaket = (produkPaket[0]?.tipe_paket ?? "alat_satuan") as InputBooking["jenisPaket"];
  if (input.jenisPaket !== jenisPaket) {
    return { ok: false, error: "Pilihan paket berubah. Muat ulang katalog." };
  }
  // Durasi paket dan tarif sekali sewa memakai hari kalender (paket 3 hari = ambil 12, kembali 14).
  const hariKalender = jumlahTanggalKalender(input.tanggalMulai, input.tanggalSelesai);
  for (const item of input.items) {
    const product = produk.find((entry) => entry.id === item.alatId);
    if (!product) return { ok: false, error: "Ada barang yang sudah tidak tersedia. Muat ulang katalog." };
    if (product.skema_harga === "paket" && product.durasi_hari !== null && hariKalender !== product.durasi_hari) {
      return { ok: false, error: `Paket ini harus dibooking ${labelDurasiPaket(product.durasi_hari)}` };
    }
    if (product.skema_harga === "sekali_sewa" && product.durasi_hari !== null && hariKalender > product.durasi_hari) {
      return { ok: false, error: `${product.nama} hanya bisa disewa maksimal ${labelDurasiPaket(product.durasi_hari)} per tarif` };
    }
    const requiredOptions = product.opsi_varian ?? {};
    const selectedOptions = item.opsiPilihan ?? {};
    if (typeof selectedOptions !== "object" || Array.isArray(selectedOptions)) {
      return { ok: false, error: "Pilihan varian paket tidak valid" };
    }
    for (const [nama, pilihan] of Object.entries(requiredOptions)) {
      if (!Object.hasOwn(selectedOptions, nama) || !pilihan.includes(selectedOptions[nama])) return { ok: false, error: `Pilih varian ${nama} untuk paket` };
    }
    if (Object.entries(selectedOptions).some(
      ([nama, nilai]) => !Object.hasOwn(requiredOptions, nama) || typeof nilai !== "string" || !requiredOptions[nama].includes(nilai)
    )) {
      return { ok: false, error: "Pilihan varian paket tidak valid" };
    }
  }

  // 3. Ambil versi ketentuan terbaru
  const { data: ketentuan, error: errKetentuan } = await admin
    .from("ketentuan")
    .select("id")
    .lte("berlaku_sejak", new Date().toISOString())
    .order("berlaku_sejak", { ascending: false })
    .limit(1)
    .single();
  if (errKetentuan || !ketentuan) {
    return { ok: false, error: "Ketentuan belum tersedia" };
  }
  // Persetujuan harus untuk versi ketentuan yang benar-benar ditampilkan.
  if (typeof input.ketentuanId !== "string" || input.ketentuanId !== ketentuan.id) {
    return { ok: false, error: "Ketentuan sewa baru saja diperbarui. Muat ulang halaman dan baca ketentuan terbaru." };
  }

  // Harga, stok, booking, item, dan bukti persetujuan ditangani satu
  // transaksi database dengan row lock agar dua pemesan tidak lolos bersama.
  const batasBayar = new Date(Date.now() + BATAS_BAYAR_MENIT * 60 * 1000);
  const headerList = await headers();
  const ip = headerList.get("x-forwarded-for")?.split(",")[0].trim() ?? null;
  const userAgent = headerList.get("user-agent");
  let { data, error } = await admin.rpc("buat_booking_atomik", {
    p_pelanggan_id: user.id,
    p_nama_pelanggan: input.namaPelanggan.trim(),
    p_tanggal_mulai: input.tanggalMulai,
    p_tanggal_selesai: input.tanggalSelesai,
    p_jenis_paket: jenisPaket,
    p_jumlah_peserta: produkPaket.length === 0 ? 1 : input.jumlahPeserta,
    p_jumlah_booking: BIAYA_BOOKING,
    p_batas_bayar: batasBayar.toISOString(),
    p_ketentuan_id: ketentuan.id,
    p_ip_address: ip,
    p_user_agent: userAgent,
    p_items: input.items.map((item) => ({ alat_id: item.alatId, jumlah: item.jumlah, opsi_pilihan: item.opsiPilihan ?? {} })),
  });
  if (error?.code === "PGRST202" && produkPaket.length === 0) {
    // Signature RPC lama belum menerima metadata paket; booking satuan tetap berjalan.
    ({ data, error } = await admin.rpc("buat_booking_atomik", {
      p_pelanggan_id: user.id,
      p_nama_pelanggan: input.namaPelanggan.trim(),
      p_tanggal_mulai: input.tanggalMulai,
      p_tanggal_selesai: input.tanggalSelesai,
      p_jumlah_booking: BIAYA_BOOKING,
      p_batas_bayar: batasBayar.toISOString(),
      p_ketentuan_id: ketentuan.id,
      p_ip_address: ip,
      p_user_agent: userAgent,
      p_items: input.items.map((item) => ({ alat_id: item.alatId, jumlah: item.jumlah, opsi_pilihan: item.opsiPilihan ?? {} })),
    }));
  }
  if (error?.code === "PGRST202" && produkPaket.length > 0) {
    return { ok: false, error: "Jalankan migrasi-backlog.sql untuk mengaktifkan booking paket." };
  }
  if (error || !data) {
    const pesan = error?.message ?? "";
    if (pesan.includes("STOK_TIDAK_CUKUP")) {
      return { ok: false, error: "Stok alat tidak cukup pada tanggal tersebut" };
    }
    if (pesan.includes("ALAT_TIDAK_TERSEDIA")) {
      return { ok: false, error: "Ada alat yang sedang tidak tersedia" };
    }
    if (pesan.includes("BATAS_BELUM_BAYAR")) {
      return { ok: false, error: `Anda masih punya ${MAKS_BOOKING_BELUM_DIBAYAR} booking yang belum dibayar. Bayar atau batalkan dulu di halaman Riwayat.` };
    }
    if (pesan.includes("ITEM_DUPLIKAT")) {
      return { ok: false, error: "Ada alat yang dipilih lebih dari sekali" };
    }
    return { ok: false, error: "Gagal menyimpan booking. Coba lagi." };
  }

  const hasil = data as { booking_id: string; total_sewa: number };
  return { ok: true, bookingId: hasil.booking_id, totalSewa: hasil.total_sewa };
}

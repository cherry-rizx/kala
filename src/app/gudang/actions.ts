"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/supabase/session";
import { createAdminClient } from "@/lib/supabase/server";
import { peranDari } from "@/lib/auth/peran";

type Hasil = { ok: true; pesan?: string } | { ok: false; error: string };
export type Kandidat = { alatId: string; nama: string; sisa: number | null };

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const JENIS_JAMINAN = ["ktp", "sim", "kartu_pelajar", "lainnya"] as const;
export type JenisJaminan = (typeof JENIS_JAMINAN)[number];

// Petugas Gudang dan Admin boleh menjalankan aksi gudang.
async function petugas() {
  const user = await getCurrentUser();
  if (!user) return null;
  const peran = peranDari(user);
  return peran === "gudang" || peran === "admin" ? user : null;
}

function hariIniWIB() {
  return new Date().toLocaleDateString("sv-SE", { timeZone: "Asia/Jakarta" });
}

function teksValid(teks: unknown, min: number, maks: number): teks is string {
  return typeof teks === "string" && teks.trim().length >= min && teks.trim().length <= maks;
}

function selesai(): void {
  revalidatePath("/gudang");
  revalidatePath("/admin/booking");
}

// Semua alat sudah dicek fisik dan siap diambil.
export async function tandaiDicek(bookingId: string): Promise<Hasil> {
  const user = await petugas();
  if (!user) return { ok: false, error: "Hanya petugas gudang yang dapat melakukan aksi ini" };
  if (typeof bookingId !== "string" || !UUID_RE.test(bookingId)) return { ok: false, error: "Booking tidak valid" };

  const admin = createAdminClient();
  const sekarang = new Date().toISOString();
  const { data, error } = await admin
    .from("booking")
    .update({ dicek_at: sekarang, dicek_oleh: user.id, updated_at: sekarang })
    .eq("id", bookingId)
    .eq("status", "terkonfirmasi")
    .is("dicek_at", null)
    .gte("tanggal_selesai", hariIniWIB())
    .select("id");
  if (error) return { ok: false, error: "Gagal menyimpan hasil cek" };
  if (!data?.length) return { ok: false, error: "Status booking sudah berubah atau masa sewanya sudah berakhir. Muat ulang halaman." };
  selesai();
  return { ok: true };
}

// Alat setara yang bisa menggantikan satu item (dipanggil saat tombol "Ganti" dibuka).
export async function ambilKandidatPengganti(bookingItemId: string): Promise<{ ok: true; kandidat: Kandidat[] } | { ok: false; error: string }> {
  if (!(await petugas())) return { ok: false, error: "Hanya petugas gudang yang dapat melakukan aksi ini" };
  if (typeof bookingItemId !== "string" || !UUID_RE.test(bookingItemId)) return { ok: false, error: "Item tidak valid" };

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("kandidat_pengganti", { p_booking_item_id: bookingItemId });
  if (error) {
    console.error("Gagal memuat kandidat pengganti:", error.message);
    return { ok: false, error: "Daftar alat pengganti belum dapat dimuat" };
  }
  return {
    ok: true,
    kandidat: ((data ?? []) as { alat_id: string; nama: string; sisa: number | null }[]).map((k) => ({
      alatId: k.alat_id,
      nama: k.nama,
      sisa: k.sisa,
    })),
  };
}

export async function gantiAlat(bookingItemId: string, alatBaruId: string, catatan: string): Promise<Hasil> {
  if (!(await petugas())) return { ok: false, error: "Hanya petugas gudang yang dapat melakukan aksi ini" };
  if (typeof bookingItemId !== "string" || !UUID_RE.test(bookingItemId)) return { ok: false, error: "Item tidak valid" };
  if (typeof alatBaruId !== "string" || !UUID_RE.test(alatBaruId)) return { ok: false, error: "Pilih alat pengganti" };
  if (!teksValid(catatan, 3, 200)) return { ok: false, error: "Tulis alasan penggantian (3–200 karakter)" };

  const admin = createAdminClient();
  const { data, error } = await admin.rpc("ganti_alat_booking", {
    p_booking_item_id: bookingItemId,
    p_alat_baru_id: alatBaruId,
    p_catatan: catatan.trim(),
  });
  if (error) {
    const m = error.message;
    if (m.includes("STOK_TIDAK_CUKUP")) return { ok: false, error: "Stok alat pengganti tidak cukup pada tanggal sewa ini" };
    if (m.includes("ALAT_TIDAK_SETARA")) return { ok: false, error: "Alat pengganti harus sejenis (kategori dan skema harga sama)" };
    if (m.includes("ALAT_SUDAH_ADA")) return { ok: false, error: "Alat itu sudah ada di booking ini" };
    if (m.includes("ALAT_TIDAK_TERSEDIA")) return { ok: false, error: "Alat pengganti sudah tidak aktif" };
    if (m.includes("BOOKING_BUKAN_TERKONFIRMASI")) return { ok: false, error: "Alat hanya bisa diganti sebelum diserahkan" };
    if (m.includes("ITEM_TIDAK_DITEMUKAN")) return { ok: false, error: "Item booking tidak ditemukan" };
    console.error("Gagal mengganti alat:", m);
    return { ok: false, error: "Gagal mengganti alat" };
  }
  const hasil = data as { alat_lama: string; alat_baru: string };
  selesai();
  return { ok: true, pesan: `${hasil.alat_lama} diganti ${hasil.alat_baru}` };
}

// Tidak ada alat pengganti: batalkan dengan refund penuh. Refund diproses admin
// dari antrian refund seperti pembatalan biasa.
export async function batalkanTanpaPengganti(bookingId: string, alasan: string): Promise<Hasil> {
  const user = await petugas();
  if (!user) return { ok: false, error: "Hanya petugas gudang yang dapat melakukan aksi ini" };
  if (typeof bookingId !== "string" || !UUID_RE.test(bookingId)) return { ok: false, error: "Booking tidak valid" };
  if (!teksValid(alasan, 5, 200)) return { ok: false, error: "Tulis alasan pembatalan untuk pelanggan (5–200 karakter)" };

  const admin = createAdminClient();
  const { data: b, error } = await admin
    .from("booking")
    .select("id, status, jumlah_booking, tanggal_selesai")
    .eq("id", bookingId)
    .maybeSingle();
  if (error || !b) return { ok: false, error: "Booking tidak ditemukan" };
  if (b.status !== "terkonfirmasi") return { ok: false, error: "Hanya booking yang belum diambil yang bisa dibatalkan" };
  // Booking yang tidak diambil sampai masa sewa habis adalah no-show (hangus),
  // bukan pembatalan karena alat rusak, jadi tidak boleh dapat refund penuh.
  const hariIni = hariIniWIB();
  if (b.tanggal_selesai < hariIni) return { ok: false, error: "Masa sewa sudah berakhir. Minta admin menandai booking ini no-show." };

  const { data, error: errUpdate } = await admin
    .from("booking")
    .update({
      status: "menunggu_refund",
      refund_jumlah: b.jumlah_booking,
      batal_alasan: alasan.trim(),
      updated_at: new Date().toISOString(),
    })
    .eq("id", b.id)
    .eq("status", "terkonfirmasi")
    .gte("tanggal_selesai", hariIni)
    .select("id");
  if (errUpdate) return { ok: false, error: "Gagal membatalkan booking" };
  if (!data?.length) return { ok: false, error: "Status booking sudah berubah. Muat ulang halaman." };
  selesai();
  return { ok: true, pesan: "Booking dibatalkan. Refund penuh masuk antrian admin." };
}

export type IsianSerahTerima = {
  jaminanJenis: JenisJaminan;
  jaminanLokasi: string;
  sisaJumlah: number;
  sisaVia: "tunai" | "qris";
};

// Alat diserahkan ke pelanggan: kartu jaminan ditahan dan sisa sewa dicatat.
export async function serahTerima(bookingId: string, isian: IsianSerahTerima): Promise<Hasil> {
  const user = await petugas();
  if (!user) return { ok: false, error: "Hanya petugas gudang yang dapat melakukan aksi ini" };
  if (typeof bookingId !== "string" || !UUID_RE.test(bookingId)) return { ok: false, error: "Booking tidak valid" };
  if (!isian || !JENIS_JAMINAN.includes(isian.jaminanJenis)) return { ok: false, error: "Pilih jenis kartu jaminan" };
  if (!teksValid(isian.jaminanLokasi, 1, 60)) return { ok: false, error: "Isi lokasi penyimpanan kartu jaminan (maks. 60 karakter)" };
  if (!Number.isInteger(isian.sisaJumlah) || isian.sisaJumlah < 0 || isian.sisaJumlah > 100_000_000) {
    return { ok: false, error: "Nominal sisa sewa tidak valid" };
  }
  if (isian.sisaVia !== "tunai" && isian.sisaVia !== "qris") return { ok: false, error: "Pilih cara bayar sisa sewa" };

  const admin = createAdminClient();
  const { data: b, error } = await admin
    .from("booking")
    .select("id, status, tanggal_mulai, tanggal_selesai, dicek_at")
    .eq("id", bookingId)
    .maybeSingle();
  if (error || !b) return { ok: false, error: "Booking tidak ditemukan" };
  if (b.status !== "terkonfirmasi") return { ok: false, error: "Booking ini belum terkonfirmasi atau sudah diambil" };
  if (!b.dicek_at) return { ok: false, error: "Cek fisik alat dulu sebelum diserahkan" };
  const hariIni = hariIniWIB();
  if (b.tanggal_mulai > hariIni) return { ok: false, error: `Alat baru bisa diambil mulai ${b.tanggal_mulai}` };
  // Masa sewa sudah habis: menyerahkan alat sekarang langsung terhitung
  // terlambat. Booking seperti ini ditandai no-show oleh admin.
  if (b.tanggal_selesai < hariIni) {
    return { ok: false, error: "Masa sewa sudah berakhir, alat tidak bisa diserahkan. Minta admin menandai booking ini no-show." };
  }

  const sekarang = new Date().toISOString();
  const { data, error: errUpdate } = await admin
    .from("booking")
    .update({
      status: "sedang_disewa",
      diserahkan_at: sekarang,
      diserahkan_oleh: user.id,
      jaminan_jenis: isian.jaminanJenis,
      jaminan_lokasi: isian.jaminanLokasi.trim(),
      sisa_dibayar_jumlah: isian.sisaJumlah,
      sisa_dibayar_via: isian.sisaVia,
      updated_at: sekarang,
    })
    .eq("id", b.id)
    .eq("status", "terkonfirmasi")
    .select("id");
  if (errUpdate) return { ok: false, error: "Gagal menyimpan serah terima" };
  if (!data?.length) return { ok: false, error: "Status booking sudah berubah. Muat ulang halaman." };
  selesai();
  return { ok: true };
}

// Kartu jaminan dikembalikan ke pelanggan setelah booking selesai (denda lunas).
export async function kembalikanJaminan(bookingId: string): Promise<Hasil> {
  if (!(await petugas())) return { ok: false, error: "Hanya petugas gudang yang dapat melakukan aksi ini" };
  if (typeof bookingId !== "string" || !UUID_RE.test(bookingId)) return { ok: false, error: "Booking tidak valid" };

  const admin = createAdminClient();
  const sekarang = new Date().toISOString();
  const { data, error } = await admin
    .from("booking")
    .update({ jaminan_dikembalikan_at: sekarang, updated_at: sekarang })
    .eq("id", bookingId)
    .eq("status", "selesai")
    .not("jaminan_jenis", "is", null)
    .is("jaminan_dikembalikan_at", null)
    .select("id");
  if (error) return { ok: false, error: "Gagal menyimpan" };
  if (!data?.length) return { ok: false, error: "Jaminan belum bisa dikembalikan (denda belum lunas atau sudah dikembalikan)" };
  selesai();
  return { ok: true };
}

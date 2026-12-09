"use server";

import { getCurrentUser } from "@/lib/supabase/session";
import { revalidatePath } from "next/cache";
import { createAdminClient } from "@/lib/supabase/server";

const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const HARGA_MAKS = 100_000_000;
const STOK_MAKS = 10_000;

export type InputAlat = {
  hargaSewa: number;
  hargaBarang: number;
  stokTotal: number;
  aktif: boolean;
};

type Hasil = { ok: true; snapshotDiperbarui: number } | { ok: false; error: string };

function angkaValid(nilai: unknown, maks: number): nilai is number {
  return typeof nilai === "number" && Number.isInteger(nilai) && nilai >= 0 && nilai <= maks;
}

export async function perbaruiAlat(alatId: string, input: InputAlat): Promise<Hasil> {
  const user = await getCurrentUser();
  if (!user || user.app_metadata?.role !== "admin") {
    return { ok: false, error: "Hanya admin yang bisa melakukan aksi ini" };
  }
  if (typeof alatId !== "string" || !UUID_RE.test(alatId)) return { ok: false, error: "Alat tidak valid" };
  if (!input || typeof input !== "object") return { ok: false, error: "Data alat tidak valid" };
  if (!angkaValid(input.hargaSewa, HARGA_MAKS)) return { ok: false, error: "Harga sewa harus bilangan bulat 0 sampai 100 juta" };
  if (!angkaValid(input.hargaBarang, HARGA_MAKS)) return { ok: false, error: "Harga barang harus bilangan bulat 0 sampai 100 juta" };
  if (!angkaValid(input.stokTotal, STOK_MAKS)) return { ok: false, error: "Stok harus bilangan bulat 0 sampai 10.000" };
  if (typeof input.aktif !== "boolean") return { ok: false, error: "Status aktif tidak valid" };

  const admin = createAdminClient();
  const { data: updated, error } = await admin
    .from("alat")
    .update({
      harga_sewa: input.hargaSewa,
      harga_barang: input.hargaBarang,
      stok_total: input.stokTotal,
      aktif: input.aktif,
    })
    .eq("id", alatId)
    .select("id");
  if (error) return { ok: false, error: "Gagal menyimpan perubahan alat" };
  if (!updated || updated.length === 0) return { ok: false, error: "Alat tidak ditemukan" };

  // Booking yang dibuat saat nilai barang belum diatur menyimpan snapshot 0,
  // sehingga denda kerusakannya selalu Rp0. Lengkapi snapshot itu untuk
  // booking yang alatnya belum dikembalikan. Snapshot yang sudah berisi
  // nilai tidak diubah agar harga yang disepakati pelanggan tetap berlaku.
  let snapshotDiperbarui = 0;
  if (input.hargaBarang > 0) {
    const { data: bookingAktif } = await admin
      .from("booking")
      .select("id")
      .in("status", ["menunggu_bayar", "terkonfirmasi", "sedang_disewa"]);
    const idBooking = (bookingAktif ?? []).map((b) => b.id);
    if (idBooking.length > 0) {
      const { data: snapshot } = await admin
        .from("booking_item")
        .update({ harga_barang_satuan: input.hargaBarang })
        .eq("alat_id", alatId)
        .eq("harga_barang_satuan", 0)
        .in("booking_id", idBooking)
        .select("id");
      snapshotDiperbarui = snapshot?.length ?? 0;
    }
  }

  // Harga/stok/status tampil di katalog publik beranda yang di-cache.
  revalidatePath("/");
  return { ok: true, snapshotDiperbarui };
}

export type InputAlatBaru = {
  nama: string;
  kategori: string;
  skemaHarga: "harian" | "sekali_sewa";
  durasiHari: number | null;
  hargaSewa: number;
  hargaBarang: number;
  stokTotal: number;
  deskripsi: string;
};

type HasilTambah = { ok: true } | { ok: false; error: string };

// Menambah barang satuan baru ke katalog. Paket dan add-on tetap diatur
// lewat migrasi daftar harga karena punya aturan peserta/varian sendiri.
export async function tambahAlat(input: InputAlatBaru): Promise<HasilTambah> {
  const user = await getCurrentUser();
  if (!user || user.app_metadata?.role !== "admin") {
    return { ok: false, error: "Hanya admin yang bisa melakukan aksi ini" };
  }
  if (!input || typeof input !== "object") return { ok: false, error: "Data alat tidak valid" };
  const nama = typeof input.nama === "string" ? input.nama.trim() : "";
  const kategori = typeof input.kategori === "string" ? input.kategori.trim() : "";
  const deskripsi = typeof input.deskripsi === "string" ? input.deskripsi.trim() : "";
  if (nama.length < 2 || nama.length > 120) return { ok: false, error: "Nama alat 2–120 karakter" };
  if (kategori.length > 60) return { ok: false, error: "Kategori maksimal 60 karakter" };
  if (deskripsi.length > 300) return { ok: false, error: "Deskripsi maksimal 300 karakter" };
  if (input.skemaHarga !== "harian" && input.skemaHarga !== "sekali_sewa") return { ok: false, error: "Skema harga tidak valid" };
  const durasi = input.skemaHarga === "sekali_sewa" ? input.durasiHari : null;
  if (durasi !== null && !(Number.isInteger(durasi) && durasi >= 1 && durasi <= 30)) {
    return { ok: false, error: "Durasi sekali sewa 1–30 hari" };
  }
  if (!angkaValid(input.hargaSewa, HARGA_MAKS)) return { ok: false, error: "Harga sewa harus bilangan bulat 0 sampai 100 juta" };
  if (!angkaValid(input.hargaBarang, HARGA_MAKS)) return { ok: false, error: "Harga barang harus bilangan bulat 0 sampai 100 juta" };
  if (!angkaValid(input.stokTotal, STOK_MAKS)) return { ok: false, error: "Stok harus bilangan bulat 0 sampai 10.000" };

  const { error } = await createAdminClient().from("alat").insert({
    nama,
    kategori: kategori || null,
    deskripsi: deskripsi || null,
    jenis_barang: "satuan",
    skema_harga: input.skemaHarga,
    durasi_hari: durasi,
    harga_sewa: input.hargaSewa,
    harga_barang: input.hargaBarang,
    stok_total: input.stokTotal,
    stok_dikelola: true,
    aktif: true,
  });
  if (error) {
    console.error("Gagal menambah alat:", error.message);
    return { ok: false, error: "Gagal menyimpan alat baru" };
  }
  // Beranda menyimpan katalog publik di cache; segarkan agar alat baru tampil.
  revalidatePath("/");
  return { ok: true };
}

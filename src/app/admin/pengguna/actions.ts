"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/supabase/session";
import { createAdminClient } from "@/lib/supabase/server";
import { peranDari } from "@/lib/auth/peran";

type Hasil = { ok: true } | { ok: false; error: string };

// Admin menjadikan akun pelanggan sebagai Petugas Gudang, atau sebaliknya.
// Peran admin sengaja tidak bisa diberi/dicabut dari sini (tetap lewat Supabase).
export async function ubahPeranGudang(userId: string, jadiGudang: boolean): Promise<Hasil> {
  const user = await getCurrentUser();
  if (!user || peranDari(user) !== "admin") return { ok: false, error: "Hanya admin yang dapat mengubah peran" };
  if (typeof userId !== "string" || !/^[0-9a-f-]{36}$/i.test(userId)) return { ok: false, error: "Akun tidak valid" };
  if (userId === user.id) return { ok: false, error: "Tidak dapat mengubah peran akun sendiri" };

  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.getUserById(userId);
  if (error || !data.user) return { ok: false, error: "Akun tidak ditemukan" };
  const peranSekarang = peranDari(data.user);
  if (peranSekarang === "admin") return { ok: false, error: "Peran admin diatur di Supabase" };
  if (peranSekarang === (jadiGudang ? "gudang" : "pelanggan")) return { ok: true };

  const { error: errUbah } = await admin.auth.admin.updateUserById(userId, {
    app_metadata: { ...data.user.app_metadata, role: jadiGudang ? "gudang" : null },
  });
  if (errUbah) {
    console.error("Gagal mengubah peran:", errUbah.message);
    return { ok: false, error: "Peran belum dapat diubah. Coba lagi." };
  }
  revalidatePath("/admin/pengguna");
  return { ok: true };
}

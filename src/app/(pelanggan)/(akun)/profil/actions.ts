"use server";

import { revalidatePath } from "next/cache";
import { createSessionClient, getCurrentUser } from "@/lib/supabase/session";
import { noWaValid, rapikanNoWa } from "@/lib/auth/profil";

type Hasil = { ok: true } | { ok: false; error: string };

// Data diri disimpan di user_metadata akun sendiri (bukan untuk otorisasi).
export async function simpanProfil(isian: { nama: string; noWa: string; alamat: string }): Promise<Hasil> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Silakan login terlebih dahulu" };
  if (!isian || typeof isian.nama !== "string" || typeof isian.noWa !== "string" || typeof isian.alamat !== "string") {
    return { ok: false, error: "Data tidak valid" };
  }
  const nama = isian.nama.trim().replace(/\s+/g, " ");
  const alamat = isian.alamat.trim();
  const noWa = isian.noWa.trim();
  if (nama.length < 2 || nama.length > 80) return { ok: false, error: "Nama 2–80 karakter" };
  if (noWa && !noWaValid(noWa)) return { ok: false, error: "Nomor WhatsApp tidak valid, contoh 0812-3456-7890" };
  if (alamat.length > 200) return { ok: false, error: "Alamat maksimal 200 karakter" };

  const supabase = await createSessionClient();
  const { error } = await supabase.auth.updateUser({
    data: { nama, no_wa: noWa ? rapikanNoWa(noWa) : "", alamat },
  });
  if (error) {
    console.error("Gagal menyimpan profil:", error.message);
    return { ok: false, error: "Profil belum tersimpan. Coba lagi." };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

import type { User } from "@supabase/supabase-js";

// Data diri pelanggan disimpan di user_metadata akun (nama, no. WhatsApp, alamat).
export type Profil = { nama: string; noWa: string; alamat: string };

export function profilDari(user: Pick<User, "user_metadata" | "email"> | null | undefined): Profil {
  const meta = (user?.user_metadata ?? {}) as Record<string, unknown>;
  const teks = (v: unknown) => (typeof v === "string" ? v.trim() : "");
  return { nama: teks(meta.nama), noWa: teks(meta.no_wa), alamat: teks(meta.alamat) };
}

// Nama untuk sapaan dan tombol akun; jatuh ke bagian depan email bila belum diisi.
export function namaTampilan(user: Pick<User, "user_metadata" | "email"> | null | undefined): string {
  const nama = profilDari(user).nama;
  if (nama) return nama.split(/\s+/)[0];
  return user?.email?.split("@")[0] ?? "Akun";
}

// Nomor WhatsApp Indonesia: 08xx / +628xx / 628xx, 10–15 digit.
export function noWaValid(no: string): boolean {
  return /^(\+?62|0)8\d{7,12}$/.test(no.replace(/[\s-]/g, ""));
}

export function rapikanNoWa(no: string): string {
  const angka = no.replace(/[\s-]/g, "");
  return angka.startsWith("+62") ? `0${angka.slice(3)}` : angka.startsWith("62") ? `0${angka.slice(2)}` : angka;
}

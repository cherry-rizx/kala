import type { User } from "@supabase/supabase-js";

// Peran akun disimpan di app_metadata.role (hanya bisa diubah lewat service role,
// bukan oleh pengguna sendiri). Tanpa role berarti pelanggan.
export type Peran = "admin" | "gudang" | "pelanggan";

export function peranDari(user: Pick<User, "app_metadata"> | null | undefined): Peran {
  const role = user?.app_metadata?.role;
  return role === "admin" || role === "gudang" ? role : "pelanggan";
}

export function halamanAwal(peran: Peran): string {
  return peran === "admin" ? "/admin" : peran === "gudang" ? "/gudang" : "/dashboard";
}

export const LABEL_PERAN: Record<Peran, string> = {
  admin: "Admin",
  gudang: "Petugas Gudang",
  pelanggan: "Pelanggan",
};

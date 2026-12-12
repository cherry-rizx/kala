import "server-only";

import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/supabase/session";
import { halamanAwal, peranDari } from "@/lib/auth/peran";

// Dipanggil di setiap halaman admin, dekat dengan pengambilan data.
// Cek di layout saja tidak cukup: layout tidak dirender ulang saat navigasi
// dan tidak mencegah segmen page ikut dirender ke RSC payload.
export async function wajibAdmin() {
  await connection();

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const peran = peranDari(user);
  if (peran !== "admin") redirect(halamanAwal(peran));
  return user;
}

// Halaman gudang: Petugas Gudang dan Admin boleh masuk.
export async function wajibGudang() {
  await connection();

  const user = await getCurrentUser();
  if (!user) redirect("/login");
  const peran = peranDari(user);
  if (peran !== "admin" && peran !== "gudang") redirect(halamanAwal(peran));
  return user;
}

import { Suspense } from "react";
import { wajibAdmin } from "@/lib/auth/admin";
import { createAdminClient } from "@/lib/supabase/server";
import { waktuWIB } from "@/lib/format";
import { ambilSemuaBaris } from "@/lib/supabase/paginasi";
import type { User } from "@supabase/supabase-js";
import { LABEL_PERAN, peranDari, type Peran } from "@/lib/auth/peran";
import TombolPeran from "./tombol-peran";
import { profilDari } from "@/lib/auth/profil";

const WARNA_PERAN: Record<Peran, string> = {
  admin: "bg-sky-200 text-sky-950",
  gudang: "bg-amber-200 text-amber-950",
  pelanggan: "bg-kala-muda text-stone-900",
};

async function DaftarPengguna() {
  await wajibAdmin();
  const admin = createAdminClient();
  // Semua halaman akun (listUsers dibatasi per halaman) dan semua baris booking.
  const ambilSemuaAkun = async () => {
    const users: User[] = [];
    for (let page = 1; ; page++) {
      const { data, error } = await admin.auth.admin.listUsers({ page, perPage: 1000 });
      if (error) return { users: null, error };
      users.push(...data.users);
      if (data.users.length < 1000) return { users, error: null };
    }
  };
  const [{ users: semuaAkun, error }, { data: bookings }] = await Promise.all([
    ambilSemuaAkun(),
    ambilSemuaBaris((dari, sampai) => admin.from("booking").select("pelanggan_id").order("id").range(dari, sampai)),
  ]);
  if (error || !semuaAkun) {
    console.error("Gagal memuat pengguna:", error?.message);
    return <p className="mt-6 text-red-600">Daftar pengguna belum dapat dimuat.</p>;
  }

  const jumlahBooking = new Map<string, number>();
  for (const b of bookings ?? []) jumlahBooking.set(b.pelanggan_id, (jumlahBooking.get(b.pelanggan_id) ?? 0) + 1);
  const pengguna = [...semuaAkun].sort((a, b) => b.created_at.localeCompare(a.created_at));
  const jumlahAdmin = pengguna.filter((u) => peranDari(u) === "admin").length;
  const jumlahGudang = pengguna.filter((u) => peranDari(u) === "gudang").length;

  return (
    <>
      <section aria-label="Ringkasan pengguna" className="mt-6 grid gap-4 @2xl:grid-cols-2 @5xl:grid-cols-4">
        {[
          { label: "Total akun", nilai: pengguna.length },
          { label: "Pelanggan", nilai: pengguna.length - jumlahAdmin - jumlahGudang },
          { label: "Petugas Gudang", nilai: jumlahGudang },
          { label: "Admin", nilai: jumlahAdmin },
        ].map((k) => (
          <div key={k.label} className="rounded-2xl bg-white p-5 shadow-sm ring-1 ring-stone-200">
            <p className="text-sm text-stone-500">{k.label}</p>
            <p className="mt-1 text-2xl font-bold text-stone-950">{k.nilai}</p>
          </div>
        ))}
      </section>

      <div className="mt-6 overflow-x-auto rounded-2xl bg-kala p-3 shadow-sm sm:p-4">
        <h2 className="px-3 pb-2 pt-1 text-sm font-bold text-white">Daftar Akun</h2>
        {/* HP: kartu per akun. */}
        <ul className="flex flex-col gap-2 @4xl:hidden">
          {pengguna.map((u) => {
            const peran = peranDari(u);
            return (
              <li key={u.id} className="rounded-xl bg-white p-3 text-sm">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <p className="break-all font-semibold text-stone-900">{profilDari(u).nama || u.email || "-"}</p>
                    {profilDari(u).nama && <p className="break-all text-xs text-stone-600">{u.email}</p>}
                    {profilDari(u).noWa && <p className="text-xs text-stone-600">WA {profilDari(u).noWa}</p>}
                  </div>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_PERAN[peran]}`}>
                    {LABEL_PERAN[peran]}
                  </span>
                </div>
                <p className="mt-1 text-xs text-stone-600">
                  {jumlahBooking.get(u.id) ?? 0} booking · daftar {waktuWIB(u.created_at)}
                </p>
                <p className="text-xs text-stone-500">Login terakhir: {u.last_sign_in_at ? waktuWIB(u.last_sign_in_at) : "belum pernah"}</p>
                {peran !== "admin" && (
                  <div className="mt-2 text-kala-tua">
                    <TombolPeran userId={u.id} email={u.email ?? u.id} gudang={peran === "gudang"} />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
        <table className="w-full min-w-[940px] text-left text-sm text-white @max-4xl:hidden">
          <thead className="text-xs text-white/70">
            <tr className="border-b border-white/15">
              <th className="px-3 py-2 font-semibold">Akun</th>
              <th className="px-3 py-2 font-semibold">WhatsApp</th>
              <th className="px-3 py-2 font-semibold">Peran</th>
              <th className="px-3 py-2 font-semibold">Booking</th>
              <th className="px-3 py-2 font-semibold">Terdaftar</th>
              <th className="px-3 py-2 font-semibold">Login terakhir</th>
              <th className="px-3 py-2 font-semibold">Aksi</th>
            </tr>
          </thead>
          <tbody>
            {pengguna.map((u) => {
              const peran = peranDari(u);
              return (
                <tr key={u.id} className="border-b border-white/10 last:border-0">
                  <td className="px-3 py-2.5">
                    <p className="font-medium">{profilDari(u).nama || u.email || "-"}</p>
                    {profilDari(u).nama && <p className="text-xs text-white/70">{u.email}</p>}
                  </td>
                  <td className="px-3 py-2.5 text-white/80">{profilDari(u).noWa || "-"}</td>
                  <td className="px-3 py-2.5">
                    <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${WARNA_PERAN[peran]}`}>
                      {LABEL_PERAN[peran]}
                    </span>
                  </td>
                  <td className="px-3 py-2.5">{jumlahBooking.get(u.id) ?? 0}</td>
                  <td className="px-3 py-2.5 text-white/80">{waktuWIB(u.created_at)}</td>
                  <td className="px-3 py-2.5 text-white/80">{u.last_sign_in_at ? waktuWIB(u.last_sign_in_at) : "Belum pernah"}</td>
                  <td className="px-3 py-2.5">
                    {peran !== "admin" && <TombolPeran userId={u.id} email={u.email ?? u.id} gudang={peran === "gudang"} />}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-stone-500">
        Petugas Gudang bisa diatur dari tabel ini. Peran admin tetap diatur di Supabase (app_metadata.role). Menghapus akun dilakukan dari dashboard Supabase agar riwayat booking tetap utuh.
      </p>
    </>
  );
}

export default function PenggunaPage() {
  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-8 lg:py-10">
      <h1 className="text-2xl font-bold text-stone-950">Pengguna</h1>
      <p className="mt-1 text-sm text-stone-600">Kelola akun pelanggan, petugas gudang, dan admin.</p>
      <Suspense fallback={<p className="mt-6 text-stone-600">Memuat pengguna...</p>}>
        <DaftarPengguna />
      </Suspense>
    </main>
  );
}

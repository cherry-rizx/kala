import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSessionClient, getCurrentUser } from "@/lib/supabase/session";
import { waktuWIB } from "@/lib/format";
import GantiPassword from "./ganti-password";
import { LABEL_PERAN, peranDari } from "@/lib/auth/peran";

async function IsiProfil() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");

  const supabase = await createSessionClient();
  const { data: terakhir } = await supabase
    .from("booking")
    .select("nama_pelanggan")
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  const nama = terakhir?.nama_pelanggan ?? user.email?.split("@")[0] ?? "Pendaki";

  return (
    <div className="mt-6 grid gap-6 @3xl:grid-cols-2">
      <section className="rounded-2xl bg-white p-6 shadow-[0_2px_12px_rgba(0,0,0,0.12)] ring-1 ring-stone-100">
        <div className="flex items-center gap-4">
          <span aria-hidden className="flex size-16 items-center justify-center rounded-full bg-kala text-2xl font-bold uppercase text-white">{nama.charAt(0)}</span>
          <div>
            <p className="text-xl font-bold text-stone-950">{nama}</p>
            <p className="text-sm text-stone-600">{LABEL_PERAN[peranDari(user)]}</p>
          </div>
        </div>
        <dl className="mt-6 space-y-4 text-sm">
          <div>
            <dt className="font-semibold text-stone-700">Email</dt>
            <dd className="text-base text-stone-950">{user.email}</dd>
          </div>
          <div>
            <dt className="font-semibold text-stone-700">Bergabung sejak</dt>
            <dd className="text-base text-stone-950">{waktuWIB(user.created_at)} WIB</dd>
          </div>
        </dl>
        <p className="mt-6 rounded-xl bg-kala-muda px-4 py-3 text-xs leading-5 text-stone-700">
          Nama yang tampil diambil dari nama pemesan pada booking terakhir.
        </p>
      </section>
      <GantiPassword />
    </div>
  );
}

export default function ProfilPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 lg:py-10">
      <h1 className="text-2xl font-bold text-stone-950 sm:text-3xl">Profil</h1>
      <p className="mt-1 text-sm text-stone-600">Informasi akun dan keamanan.</p>
      <Suspense fallback={<p className="mt-6 text-stone-600">Memuat profil...</p>}>
        <IsiProfil />
      </Suspense>
    </main>
  );
}

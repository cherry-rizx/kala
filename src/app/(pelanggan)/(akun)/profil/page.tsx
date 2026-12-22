import { Suspense } from "react";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { getCurrentUser } from "@/lib/supabase/session";
import { profilDari } from "@/lib/auth/profil";
import FormProfil from "./form-profil";

async function IsiProfil() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  return <FormProfil awal={profilDari(user)} email={user.email ?? ""} />;
}

export default function ProfilPage() {
  return (
    <main className="w-full px-4 py-6 sm:px-8 lg:py-10">
      <h1 className="text-2xl font-bold text-kala-tua sm:text-3xl">Profil Saya</h1>
      <p className="mt-1 text-sm text-stone-600">Kelola data akun.</p>
      <Suspense fallback={<p className="mt-6 text-stone-600">Memuat profil...</p>}>
        <IsiProfil />
      </Suspense>
    </main>
  );
}

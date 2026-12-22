import { Suspense } from "react";
import Image from "next/image";
import Link from "next/link";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { createSessionClient, getCurrentUser } from "@/lib/supabase/session";
import { createAdminClient } from "@/lib/supabase/server";
import { rupiah } from "@/lib/format";
import { halamanAwal, peranDari } from "@/lib/auth/peran";
import { namaTampilan, profilDari } from "@/lib/auth/profil";

const STATUS_AKTIF = ["menunggu_bayar", "terkonfirmasi", "sedang_disewa", "menunggu_denda", "menunggu_refund"];

const MENU_CEPAT = [
  { href: "/booking", label: "Cari Alat", gambar: "/images/alat/tenda-dome-4.jpg", foto: true },
  { href: "/riwayat?tab=aktif", label: "Jadwal Pengambilan", gambar: "/images/ikon/kalender.png", foto: false },
  { href: "/riwayat", label: "Status Booking", gambar: "/images/ikon/dokumen.png", foto: false },
  { href: "/#kontak", label: "Bantuan", gambar: "/images/ikon/bantuan.png", foto: false },
];

function KartuStatistik({ label, nilai, ikon }: { label: string; nilai: string; ikon: React.ReactNode }) {
  return (
    <div className="flex items-center gap-4 rounded-xl bg-white p-5 shadow-[0_2px_10px_rgba(0,0,0,0.12)] ring-1 ring-stone-100">
      <span className="text-stone-900">{ikon}</span>
      <div>
        <p className="text-sm font-semibold text-stone-800">{label}</p>
        <p className="text-lg font-bold text-stone-950">{nilai}</p>
      </div>
    </div>
  );
}

async function IsiDashboard() {
  await connection();
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  if (peranDari(user) !== "pelanggan") redirect(halamanAwal(peranDari(user)));

  // RLS: hanya booking milik pelanggan ini.
  const supabase = await createSessionClient();
  const { data: bookings, error } = await supabase
    .from("booking")
    .select("id, nama_pelanggan, status, denda_jumlah, denda_dibayar_via")
    .order("created_at", { ascending: false });
  if (error) {
    console.error("Gagal memuat dashboard:", error.message);
    return <p className="mt-6 text-red-600">Dashboard belum dapat dimuat. Coba muat ulang halaman.</p>;
  }

  const daftar = bookings ?? [];
  const aktif = daftar.filter((b) => STATUS_AKTIF.includes(b.status)).length;

  // Pembayaran online yang berhasil (uang booking + denda QRIS) dibaca di
  // server dan dibatasi ke booking milik pelanggan ini; ditambah denda tunai.
  let totalPengeluaran = 0;
  if (daftar.length) {
    const { data: bayar } = await createAdminClient()
      .from("booking_pembayaran")
      .select("jumlah")
      .in("booking_id", daftar.map((b) => b.id))
      .eq("status", "berhasil");
    totalPengeluaran = (bayar ?? []).reduce((t, p) => t + Number(p.jumlah), 0)
      + daftar.filter((b) => b.denda_dibayar_via === "tunai").reduce((t, b) => t + Number(b.denda_jumlah ?? 0), 0);
  }

  // Nama dari profil akun; akun lama tanpa nama memakai nama pemesan terakhir.
  const nama = profilDari(user).nama ? namaTampilan(user) : daftar[0]?.nama_pelanggan?.split(" ")[0] ?? namaTampilan(user);

  return (
    <>
      <div className="flex justify-end">
        <span className="flex items-center gap-2 text-sm font-medium text-stone-900">
          <span aria-hidden className="flex size-8 items-center justify-center rounded-full bg-kala text-sm font-bold uppercase text-white">
            {nama.charAt(0)}
          </span>
          {nama}
        </span>
      </div>

      <section className="relative mt-4 overflow-hidden rounded-3xl bg-[#232920]">
        <Image src="/images/landing/hero.jpg" alt="" fill fetchPriority="high" sizes="(min-width: 1024px) 900px, 100vw" className="object-cover" />
        <div className="absolute inset-0 bg-gradient-to-r from-black/55 via-black/25 to-transparent" aria-hidden />
        <div className="relative px-6 py-10 sm:px-10 sm:py-14">
          <h1 className="text-3xl font-extrabold text-white">Halo, {nama}! 👋</h1>
          <p className="mt-2 text-white/90">Siap untuk petualangan berikutnya?</p>
          <Link href="/booking" className="mt-6 inline-flex items-center gap-2 rounded-full bg-kala px-6 py-2.5 font-semibold text-white hover:bg-kala-tua">
            Lihat Katalog <span aria-hidden>→</span>
          </Link>
        </div>
      </section>

      <section aria-label="Ringkasan" className="mt-6 grid gap-4 @2xl:grid-cols-3">
        <KartuStatistik
          label="Total Booking"
          nilai={String(daftar.length)}
          ikon={<svg aria-hidden viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="2"><rect x="3" y="5" width="18" height="16" rx="2" /><path d="M16 3v4M8 3v4M3 10h18" /></svg>}
        />
        <KartuStatistik
          label="Booking Aktif"
          nilai={String(aktif)}
          ikon={<svg aria-hidden viewBox="0 0 24 24" className="size-8"><circle cx="12" cy="12" r="10" fill="currentColor" /><path d="m7.5 12.5 3 3 6-6.5" fill="none" stroke="#fff" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" /></svg>}
        />
        <KartuStatistik
          label="Total Pengeluaran"
          nilai={rupiah(totalPengeluaran)}
          ikon={<svg aria-hidden viewBox="0 0 24 24" className="size-8" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round"><path d="m12 3 2.7 5.6 6.1.8-4.4 4.3 1 6.1L12 17l-5.4 2.8 1-6.1-4.4-4.3 6.1-.8z" /></svg>}
        />
      </section>
      <p className="mt-2 text-xs text-stone-500">Total pengeluaran = uang booking dan denda yang sudah dibayar (di luar pelunasan sewa di toko).</p>

      <section aria-labelledby="menu-cepat" className="mt-8">
        <h2 id="menu-cepat" className="text-xl font-bold text-stone-950">Menu Cepat</h2>
        <div className="mt-4 grid grid-cols-2 gap-4 @2xl:grid-cols-4">
          {MENU_CEPAT.map((m) => (
            <Link
              key={m.href}
              href={m.href}
              className="flex aspect-[4/3.6] flex-col items-center justify-center gap-3 rounded-xl bg-white p-4 text-center shadow-[0_2px_10px_rgba(0,0,0,0.12)] ring-1 ring-stone-100 transition hover:-translate-y-1 hover:shadow-lg"
            >
              <Image src={m.gambar} alt="" width={m.foto ? 120 : 56} height={m.foto ? 90 : 56} className={m.foto ? "h-20 w-auto object-contain" : "size-12 object-contain"} />
              <span className="font-bold text-stone-950">{m.label}</span>
            </Link>
          ))}
        </div>
      </section>
    </>
  );
}

export default function DashboardPage() {
  return (
    <main className="mx-auto w-full max-w-5xl px-4 py-6 sm:px-8 lg:py-8">
      <Suspense fallback={<p className="mt-6 text-stone-600">Memuat dashboard...</p>}>
        <IsiDashboard />
      </Suspense>
    </main>
  );
}

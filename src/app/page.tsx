import Image from "next/image";
import Link from "next/link";
import Navbar from "@/components/navbar";
import { ambilKatalogPublik } from "@/lib/katalog-publik";
import { fotoAlat, fotoKategori } from "@/lib/foto-alat";

// Kontak toko sesuai desain; ubah di sini bila datanya berbeda.
const KONTAK = {
  telepon: "0857-1153-6754",
  email: "kalaoutdoor@gmail.com",
  alamat: "Jl. Petualang No. 1, Jakarta",
};

const KEUNGGULAN: { teks: string; ikon: React.ReactNode }[] = [
  {
    teks: "Alat Berkualitas dan Terawat",
    ikon: <path d="M12 2 4 5v6c0 5 3.4 9.4 8 11 4.6-1.6 8-6 8-11V5zm-1.2 13.6-3.6-3.6 1.4-1.4 2.2 2.2 4.8-4.8 1.4 1.4z" />,
  },
  { teks: "Proses Sewa Mudah dan Cepat", ikon: <path d="M13 2 4 14h6l-1 8 9-12h-6z" /> },
  {
    teks: "Customer Service Responsif",
    ikon: <path d="M12 3a8 8 0 0 0-8 8v5a3 3 0 0 0 3 3h1v-7H6v-1a6 6 0 0 1 12 0v1h-2v7h2v1h-4v2h4a2 2 0 0 0 2-2v-8a8 8 0 0 0-8-8z" />,
  },
  { teks: "Pengambilan Fleksibel di Jakarta", ikon: <path d="M12 2a7 7 0 0 0-7 7c0 5.2 7 13 7 13s7-7.8 7-13a7 7 0 0 0-7-7zm0 9.5A2.5 2.5 0 1 1 12 6.5a2.5 2.5 0 0 1 0 5z" /> },
];

function rupiah(n: number) {
  return `Rp${n.toLocaleString("id-ID")}`;
}

function JudulBagian({ children }: { children: React.ReactNode }) {
  return (
    <h2 className="flex items-center gap-4 text-2xl font-bold text-stone-950">
      <span aria-hidden className="h-1.5 w-12 rounded-full bg-kala" />
      {children}
    </h2>
  );
}

function Pill({ children }: { children: React.ReactNode }) {
  return <span className="inline-block rounded-full bg-kala-lime px-4 py-1 text-sm font-semibold text-stone-900">{children}</span>;
}

export default async function Home() {
  const { rekomendasi, kategori: semuaKategori } = await ambilKatalogPublik().catch((e) => {
    console.error(e instanceof Error ? e.message : e);
    return { rekomendasi: [], kategori: [] };
  });
  // Kategori yang punya foto ditampilkan lebih dulu.
  const kategori = [...semuaKategori].sort((a, b) => Number(!fotoKategori(a)) - Number(!fotoKategori(b)));

  return (
    <>
      <Navbar />
      <main className="flex-1">

      {/* Hero: foto di kanan memudar ke latar gelap di kiri tempat teks. */}
      <section className="relative overflow-hidden bg-[#232920]">
        <div className="absolute inset-y-0 right-0 w-full md:w-[72%]">
          <Image src="/images/landing/hero.jpg" alt="" fill fetchPriority="high" sizes="(min-width: 768px) 72vw, 100vw" className="object-cover object-right" />
          {/* Tepi kiri foto dilebur ke latar agar tidak ada garis potong. */}
          <div className="absolute inset-y-0 left-0 w-2/3 bg-gradient-to-r from-[#232920] via-[#232920]/60 to-transparent" aria-hidden />
        </div>
        <div className="absolute inset-0 bg-gradient-to-r from-[#232920]/90 via-[#232920]/60 to-[#232920]/20 md:hidden" aria-hidden />
        <div className="relative mx-auto max-w-7xl px-4 pb-28 pt-14 sm:px-8 sm:pb-36 sm:pt-20">
          <span className="inline-block rounded-full border-2 border-kala/80 px-6 py-2 text-sm font-medium text-white sm:px-10">
            Rental Alat Outdoor Terpercaya
          </span>
          <h1 className="mt-6 max-w-xl text-[2rem] font-extrabold leading-tight text-white sm:text-5xl">
            Siap Jelajahi Alam Dengan <span className="text-kala-lime md:text-kala">Lebih Mudah?</span>
          </h1>
          <p className="mt-4 max-w-md text-sm font-medium text-white/90 sm:text-base">
            Sewa perlengkapan gunung &amp; camping berkualitas di KALA, teman terbaik setiap petualanganmu!
          </p>
          <Link
            href="/booking"
            className="mt-8 inline-flex items-center gap-2 rounded-full bg-kala px-6 py-2.5 text-sm font-semibold text-white shadow hover:bg-kala-tua"
          >
            Lihat Katalog <span aria-hidden>→</span>
          </Link>
        </div>
      </section>

      {/* Keunggulan: kartu yang menumpang di bawah hero */}
      <section className="relative mx-auto -mt-14 max-w-7xl px-4 sm:-mt-16 sm:px-8">
        <ul className="grid grid-cols-2 gap-y-4 rounded-2xl bg-white px-4 py-6 shadow-[0_4px_16px_rgba(0,0,0,0.12)] ring-1 ring-stone-100 lg:grid-cols-4 lg:py-8">
          {KEUNGGULAN.map(({ teks, ikon }, i) => (
            <li
              key={teks}
              className={`flex flex-col items-center justify-center gap-2 px-2 text-center text-xs font-semibold text-stone-900 sm:flex-row sm:gap-3 sm:px-3 sm:text-left sm:text-sm lg:text-base ${i > 0 ? "lg:border-l-2 lg:border-kala/40" : ""} ${i % 2 === 1 ? "max-lg:border-l-2 max-lg:border-kala/40" : ""}`}
            >
              <svg aria-hidden viewBox="0 0 24 24" className="size-8 shrink-0 fill-stone-900 max-sm:size-6">{ikon}</svg>
              <span className="sm:max-w-40">{teks}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* Kategori alat */}
      {kategori.length > 0 && (
        <section className="mx-auto mt-14 max-w-7xl px-4 sm:px-8">
          <JudulBagian>Kategori Alat</JudulBagian>
          <div className="mt-6 flex gap-4 overflow-x-auto pb-2">
            {kategori.map((k) => {
              const foto = fotoKategori(k);
              return (
                <Link
                  key={k}
                  href="/booking"
                  className="relative flex h-44 w-72 shrink-0 items-end justify-center overflow-hidden rounded-xl bg-gradient-to-br from-[#a9b98a] to-kala-tua shadow-md transition hover:-translate-y-1 hover:shadow-lg"
                >
                  {foto && <Image src={foto} alt="" fill sizes="288px" className="object-cover" />}
                  <span className="absolute inset-0 bg-gradient-to-t from-black/60 via-black/5 to-transparent" aria-hidden />
                  <span className="relative pb-4 text-base font-semibold text-white">{k}</span>
                </Link>
              );
            })}
          </div>
        </section>
      )}

      {/* Rekomendasi alat */}
      {rekomendasi.length > 0 && (
        <section className="mx-auto mt-14 max-w-7xl px-4 sm:px-8">
          <JudulBagian>Rekomendasi Alat</JudulBagian>
          <div className="mt-6 grid grid-cols-2 gap-3 sm:gap-6 lg:grid-cols-4">
            {rekomendasi.map((alat) => (
              <article key={alat.id} className="flex flex-col rounded-xl bg-white p-3 sm:p-5 shadow-[0_2px_10px_rgba(0,0,0,0.12)] ring-1 ring-stone-100">
                <div className="relative h-28 overflow-hidden rounded-lg bg-white sm:h-44">
                  {fotoAlat(alat.nama) && (
                    <Image src={fotoAlat(alat.nama)!} alt={alat.nama} fill sizes="(min-width: 1024px) 280px, 50vw" className="object-contain" />
                  )}
                </div>
                <h3 className="mt-3 text-sm font-bold text-stone-950 sm:mt-5 sm:text-lg">{alat.nama}</h3>
                <p className="mt-1 text-sm text-stone-800 sm:mt-2 sm:text-lg">
                  {rupiah(alat.hargaSewa)}{alat.satuanHarga}
                </p>
                <span className={`mb-4 mt-3 inline-flex w-fit items-center gap-2 rounded-full px-3 py-0.5 text-xs font-medium ${alat.tersedia ? "bg-kala-muda text-stone-800" : "bg-stone-100 text-stone-500"}`}>
                  <span aria-hidden className={`size-2 rounded-full ${alat.tersedia ? "bg-kala-daun" : "bg-stone-400"}`} />
                  {alat.tersedia ? "Tersedia" : "Stok habis"}
                </span>
                <Link
                  href="/booking"
                  className="mt-auto inline-flex items-center justify-center gap-1.5 whitespace-nowrap rounded-full bg-kala px-3 py-2 text-xs font-semibold text-white hover:bg-kala-tua max-sm:w-full sm:w-fit sm:px-6 sm:text-sm"
                >
                  Sewa Sekarang <span aria-hidden>→</span>
                </Link>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* Tentang kami */}
      <section id="tentang" className="mx-auto mt-20 grid max-w-7xl scroll-mt-24 items-center gap-10 px-4 sm:px-8 lg:grid-cols-2">
        <div className="relative aspect-[16/9] overflow-hidden rounded-3xl shadow-md">
          <Image src="/images/landing/tentang-kami.jpg" alt="Tenda di lembah pegunungan berkabut" fill sizes="(min-width: 1024px) 50vw, 100vw" className="object-cover" />
        </div>
        <div>
          <Pill>Tentang Kami</Pill>
          <h2 className="mt-3 text-3xl font-extrabold text-stone-950">KALA Outdoor Rentals</h2>
          <p className="mt-5 text-lg leading-relaxed text-teks">
            KALA Outdoor Rentals merupakan layanan penyewaan perlengkapan outdoor yang hadir untuk memudahkan para
            pecinta alam dalam mempersiapkan petualangan mereka.
          </p>
          <p className="mt-5 text-lg leading-relaxed text-teks">
            Kami hadir dengan perlengkapan lengkap, harga terjangkau, dan pelayanan terbaik untuk setiap petualanganmu.
          </p>
          <Link
            href="/booking"
            className="mt-6 inline-flex items-center gap-2 rounded-full bg-kala px-6 py-2.5 text-sm font-semibold text-white hover:bg-kala-tua"
          >
            Pelajari Lebih Lanjut <span aria-hidden>→</span>
          </Link>
        </div>
      </section>

      {/* Kontak */}
      <section id="kontak" className="mx-auto mt-20 max-w-7xl scroll-mt-24 px-4 sm:px-8">
        <Pill>Kontak</Pill>
        <h2 className="mt-3 text-3xl font-extrabold text-stone-950">Hubungi Kami</h2>
        <p className="mt-4 max-w-sm text-lg text-teks">Ada pertanyaan? Jangan ragu untuk menghubungi tim kami ya!</p>
        <ul className="mt-8 flex flex-col gap-6 text-lg text-teks">
          <li className="flex items-center gap-4">
            <IkonTelepon />
            <a href={`tel:${KONTAK.telepon.replace(/\D/g, "")}`} className="hover:text-kala-tua">{KONTAK.telepon}</a>
          </li>
          <li className="flex items-center gap-4">
            <IkonEmail />
            <a href={`mailto:${KONTAK.email}`} className="hover:text-kala-tua">{KONTAK.email}</a>
          </li>
          <li className="flex items-center gap-4">
            <IkonLokasi />
            <span>{KONTAK.alamat}</span>
          </li>
        </ul>
      </section>

      {/* Ajakan penutup */}
      <section className="mt-20 rounded-t-3xl bg-kala">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-5 px-4 py-12 text-center sm:flex-row sm:px-8 sm:text-left">
          <p className="text-2xl font-semibold text-white sm:flex-1 sm:text-center">
            Mulai Petualanganmu Bersama <span className="text-kala-lime">KALA</span> Sekarang!
          </p>
          <Link
            href="/booking"
            className="inline-flex shrink-0 items-center gap-2 rounded-full bg-kala-lime px-6 py-3 text-sm font-semibold text-stone-900 hover:brightness-95"
          >
            Sewa Sekarang <span aria-hidden>→</span>
          </Link>
        </div>
      </section>
      </main>
    </>
  );
}

function IkonTelepon() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0 text-kala" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z" />
    </svg>
  );
}

function IkonEmail() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0 text-kala" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2" y="4" width="20" height="16" rx="2" />
      <path d="m22 7-10 6L2 7" />
    </svg>
  );
}

function IkonLokasi() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-6 shrink-0 text-kala" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
      <circle cx="12" cy="10" r="3" />
    </svg>
  );
}

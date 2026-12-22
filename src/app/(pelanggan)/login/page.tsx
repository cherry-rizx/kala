"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { createClient } from "@/lib/supabase/client";
import { halamanAwal, peranDari } from "@/lib/auth/peran";
import { noWaValid, rapikanNoWa } from "@/lib/auth/profil";

type ErrorAuth = { code?: string; status?: number; name?: string; message: string };

// Pesan dibuat umum untuk kredensial salah dan email terdaftar agar tidak
// membocorkan akun mana yang ada, tetapi gangguan jaringan, batas percobaan,
// dan error lain tetap dibedakan supaya pengguna tahu harus berbuat apa.
function pesanErrorAuth(error: ErrorAuth, mode: "login" | "daftar"): string {
  if (error.status === 429 || error.code?.startsWith("over_")) {
    return "Terlalu banyak percobaan. Tunggu beberapa menit, lalu coba lagi.";
  }
  if (error.name === "AuthRetryableFetchError" || error.status === 0 || error.status === undefined) {
    return "Tidak dapat menghubungi layanan login. Periksa koneksi, lalu coba lagi.";
  }
  if (mode === "login") {
    if (error.code === "invalid_credentials" || error.code === "email_not_confirmed" || error.status === 400) {
      return "Email atau password salah, atau akun belum dikonfirmasi.";
    }
    return "Login gagal karena gangguan layanan. Coba lagi beberapa saat lagi.";
  }
  if (error.code === "user_already_exists" || error.code === "email_exists") {
    return "Pendaftaran tidak dapat diproses dengan email ini. Jika sudah punya akun, silakan login.";
  }
  if (error.code === "weak_password") {
    return "Password terlalu lemah. Gunakan minimal 8 karakter dengan kombinasi huruf dan angka.";
  }
  if (error.code === "validation_failed" || error.code === "email_address_invalid") {
    return "Email tidak valid. Periksa kembali alamat email Anda.";
  }
  return "Pendaftaran gagal karena gangguan layanan. Coba lagi beberapa saat lagi.";
}

export default function LoginPage() {
  const supabase = createClient();
  const [mode, setMode] = useState<"login" | "daftar">("login");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [konfirmasi, setKonfirmasi] = useState("");
  const [nama, setNama] = useState("");
  const [noWa, setNoWa] = useState("");
  const [lihatPassword, setLihatPassword] = useState(false);
  const [pesan, setPesan] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (mode === "daftar" && password !== konfirmasi) {
      setPesan("Konfirmasi password tidak sama.");
      return;
    }
    if (mode === "daftar" && nama.trim().length < 2) {
      setPesan("Isi nama lengkap sesuai kartu identitas.");
      return;
    }
    if (mode === "daftar" && !noWaValid(noWa)) {
      setPesan("Nomor telepon/WhatsApp tidak valid, contoh 0812-3456-7890.");
      return;
    }
    setLoading(true);
    setPesan(null);

    try {
      const { data, error } =
        mode === "login"
          ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
          : await supabase.auth.signUp({
              email: email.trim(),
              password,
              options: { data: { nama: nama.trim().replace(/\s+/g, " ").slice(0, 80), no_wa: rapikanNoWa(noWa.trim()), alamat: "" } },
            });

      if (error) {
        setPesan(pesanErrorAuth(error, mode));
        return;
      }

      if (!data.session || !data.user) {
        setPesan(
          mode === "daftar"
            ? "Akun dibuat, tetapi sesi belum aktif. Periksa email untuk menyelesaikan konfirmasi akun."
            : "Login belum menghasilkan sesi. Pastikan akun sudah dikonfirmasi, lalu coba lagi."
        );
        return;
      }

      window.location.assign(halamanAwal(peranDari(data.user)));
    } catch {
      setPesan("Tidak dapat menghubungi layanan login. Periksa koneksi, lalu coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  const gantiMode = () => {
    setMode(mode === "login" ? "daftar" : "login");
    setPesan(null);
    setKonfirmasi("");
  };

  return (
    <main className="grid min-h-screen bg-white md:grid-cols-[minmax(0,47.5%)_1fr]">
      {/* Ilustrasi KALA dari desain; di HP diringkas menjadi pita atas. */}
      <Link href="/" aria-label="KALA Outdoor Rentals, ke beranda" className="relative flex justify-center overflow-hidden bg-[#fdf6e7] py-4 md:block md:py-0">
        <Image
          src="/images/login-ilustrasi.jpg"
          alt="KALA Outdoor Rentals, Petualangan Tanpa Batas"
          fill
          fetchPriority="high"
          sizes="48vw"
          className="hidden object-cover md:block"
        />
        <Image src="/images/logo-kala-emblem.jpg" alt="KALA Outdoor Rentals" width={360} height={460} className="h-32 w-auto md:hidden" />
      </Link>

      <div className="flex items-center justify-center px-6 py-10 sm:px-12">
        <div className="w-full max-w-md">
          <h1 className="text-3xl font-extrabold text-stone-950 sm:text-4xl">
            {mode === "login" ? "Selamat Datang!" : "Buat Akun Baru"}
          </h1>
          <p className="mt-1 text-stone-800">
            {mode === "login" ? "Login untuk melanjutkan perjalananmu" : "Mulai petualanganmu bersama KALA!"}
          </p>

          <form onSubmit={handleSubmit} className="mt-8 flex flex-col gap-5">
            {mode === "daftar" && (
              <>
                <label className="flex items-center gap-4 rounded-2xl border border-stone-400 px-5 py-4 focus-within:border-kala focus-within:ring-2 focus-within:ring-kala/30">
                  <IkonUser />
                  <span className="sr-only">Nama lengkap</span>
                  <input
                    placeholder="Nama lengkap (sesuai kartu identitas)"
                    autoComplete="name"
                    value={nama}
                    onChange={(e) => setNama(e.target.value)}
                    required
                    minLength={2}
                    maxLength={80}
                    className="w-full bg-transparent text-base outline-none placeholder:font-light placeholder:text-stone-500"
                  />
                </label>
                <label className="flex items-center gap-4 rounded-2xl border border-stone-400 px-5 py-4 focus-within:border-kala focus-within:ring-2 focus-within:ring-kala/30">
                  <IkonUser />
                  <span className="sr-only">Nomor telepon / WhatsApp</span>
                  <input
                    type="tel"
                    inputMode="tel"
                    placeholder="Nomor telepon / WhatsApp (08xx)"
                    autoComplete="tel"
                    value={noWa}
                    onChange={(e) => setNoWa(e.target.value)}
                    required
                    maxLength={20}
                    className="w-full bg-transparent text-base outline-none placeholder:font-light placeholder:text-stone-500"
                  />
                </label>
              </>
            )}
            <label className="flex items-center gap-4 rounded-2xl border border-stone-400 px-5 py-4 focus-within:border-kala focus-within:ring-2 focus-within:ring-kala/30">
              <IkonUser />
              <span className="sr-only">Email</span>
              <input
                type="email"
                placeholder="Email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-transparent text-base outline-none placeholder:font-light placeholder:text-stone-500"
              />
            </label>
            <label className="flex items-center gap-4 rounded-2xl border border-stone-400 px-5 py-4 focus-within:border-kala focus-within:ring-2 focus-within:ring-kala/30">
              <IkonKunci />
              <span className="sr-only">Password</span>
              <input
                type={lihatPassword ? "text" : "password"}
                placeholder="Password"
                autoComplete={mode === "login" ? "current-password" : "new-password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                minLength={mode === "daftar" ? 8 : undefined}
                className="w-full bg-transparent text-base outline-none placeholder:font-light placeholder:text-stone-500"
              />
              <button
                type="button"
                onClick={() => setLihatPassword((v) => !v)}
                aria-label={lihatPassword ? "Sembunyikan password" : "Tampilkan password"}
                className="shrink-0 text-stone-700 hover:text-stone-950"
              >
                <IkonMata terbuka={lihatPassword} />
              </button>
            </label>
            {mode === "daftar" && (
              <label className="flex items-center gap-4 rounded-2xl border border-stone-400 px-5 py-4 focus-within:border-kala focus-within:ring-2 focus-within:ring-kala/30">
                <IkonKunci />
                <span className="sr-only">Konfirmasi password</span>
                <input
                  type={lihatPassword ? "text" : "password"}
                  placeholder="Konfirmasi Password"
                  autoComplete="new-password"
                  value={konfirmasi}
                  onChange={(e) => setKonfirmasi(e.target.value)}
                  required
                  minLength={8}
                  className="w-full bg-transparent text-base outline-none placeholder:font-light placeholder:text-stone-500"
                />
              </label>
            )}

            {pesan && <p role="alert" className="text-sm text-red-600">{pesan}</p>}

            <button
              type="submit"
              disabled={loading}
              className="mt-4 rounded-2xl border border-kala-tua bg-kala py-4 text-xl font-semibold text-white transition hover:bg-kala-tua disabled:opacity-50"
            >
              {loading ? "Memproses..." : mode === "login" ? "Login →" : "Daftar →"}
            </button>
          </form>

          <p className="mt-6 text-center text-stone-900">
            {mode === "login" ? "Belum punya akun? " : "Sudah punya akun? "}
            <button type="button" onClick={gantiMode} className="font-bold text-kala hover:text-kala-tua">
              {mode === "login" ? "Daftar di sini" : "Login di sini"}
            </button>
          </p>
        </div>
      </div>
    </main>
  );
}

function IkonUser() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-7 shrink-0 text-stone-800" fill="none" stroke="currentColor" strokeWidth="1.5">
      <circle cx="12" cy="8" r="4" />
      <path d="M4 21c0-4 3.6-6.5 8-6.5s8 2.5 8 6.5" />
    </svg>
  );
}

function IkonKunci() {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-7 shrink-0 text-stone-800" fill="none" stroke="currentColor" strokeWidth="1.5">
      <rect x="5" y="10" width="14" height="11" rx="2" />
      <path d="M8 10V7a4 4 0 0 1 8 0v3M12 14v3" />
    </svg>
  );
}

function IkonMata({ terbuka }: { terbuka: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" className="size-7" fill="none" stroke="currentColor" strokeWidth="1.5">
      <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" />
      <circle cx="12" cy="12" r="3" />
      {!terbuka && <path d="M4 20 20 4" />}
    </svg>
  );
}

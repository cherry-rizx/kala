"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";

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
  const [pesan, setPesan] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setPesan(null);

    try {
      const { data, error } =
        mode === "login"
          ? await supabase.auth.signInWithPassword({ email: email.trim(), password })
          : await supabase.auth.signUp({ email: email.trim(), password });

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

      const role = data.user.app_metadata?.role;
      window.location.assign(role === "admin" ? "/admin" : "/booking");
    } catch {
      setPesan("Tidak dapat menghubungi layanan login. Periksa koneksi, lalu coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-sm px-4 py-8 sm:px-0">
      <h1 className="text-2xl font-bold">
        {mode === "login" ? "Login" : "Daftar akun"}
      </h1>

      <form onSubmit={handleSubmit} className="mt-6 flex flex-col gap-4">
        <input
          type="email"
          placeholder="Email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="rounded border p-2"
        />
        <input
          type="password"
          placeholder="Password"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={mode === "daftar" ? 8 : undefined}
          className="rounded border p-2"
        />
        <button
          type="submit"
          disabled={loading}
          className="rounded bg-black p-2 text-white disabled:opacity-50"
        >
          {loading ? "Memproses..." : mode === "login" ? "Login" : "Daftar"}
        </button>
      </form>

      {pesan && <p className="mt-4 text-sm text-red-600">{pesan}</p>}

      <button
        type="button"
        onClick={() => setMode(mode === "login" ? "daftar" : "login")}
        className="mt-6 text-sm underline"
      >
        {mode === "login" ? "Belum punya akun? Daftar" : "Sudah punya akun? Login"}
      </button>
    </main>
  );
}

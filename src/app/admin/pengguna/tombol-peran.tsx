"use client";

import { useState, useTransition } from "react";
import { ubahPeranGudang } from "./actions";

export default function TombolPeran({ userId, email, gudang }: { userId: string; email: string; gudang: boolean }) {
  const [pending, mulai] = useTransition();
  const [error, setError] = useState<string | null>(null);

  function klik() {
    const pesan = gudang
      ? `Cabut peran Petugas Gudang dari ${email}? Akun ini kembali menjadi pelanggan.`
      : `Jadikan ${email} sebagai Petugas Gudang? Akun ini akan bisa melihat daftar pesanan di halaman gudang.`;
    if (!window.confirm(pesan)) return;
    setError(null);
    mulai(async () => {
      const hasil = await ubahPeranGudang(userId, !gudang);
      if (!hasil.ok) setError(hasil.error);
    });
  }

  return (
    <span className="inline-flex flex-col items-start gap-0.5">
      <button
        type="button"
        onClick={klik}
        disabled={pending}
        className="rounded-full border border-current px-2.5 py-0.5 text-xs font-semibold hover:bg-black/10 disabled:opacity-50"
      >
        {pending ? "Menyimpan..." : gudang ? "Jadikan pelanggan" : "Jadikan petugas gudang"}
      </button>
      {error && <span role="alert" className="text-xs text-red-500">{error}</span>}
    </span>
  );
}

"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { kembalikanJaminan } from "./actions";

export default function TombolJaminan({ bookingId, label }: { bookingId: string; label: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function klik() {
    if (!confirm(`${label} sudah dikembalikan ke pelanggan?`)) return;
    setLoading(true);
    setError(null);
    try {
      const hasil = await kembalikanJaminan(bookingId);
      if (!hasil.ok) setError(hasil.error);
      else router.refresh();
    } catch {
      setError("Terjadi error, coba lagi.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div className="mt-2">
      <button type="button" disabled={loading} onClick={klik} className="rounded-full bg-kala-tua px-3 py-1 text-xs font-semibold text-white hover:bg-kala disabled:opacity-50">
        {loading ? "Menyimpan..." : "Jaminan dikembalikan"}
      </button>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">{error}</p>}
    </div>
  );
}

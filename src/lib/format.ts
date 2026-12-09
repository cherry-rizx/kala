export function rupiah(n: number) {
  return `Rp${Math.round(n).toLocaleString("id-ID")}`;
}

// "2026-09-25" -> "25 Sep 2026" (tanggal kalender, tanpa geser zona waktu).
export function tanggalID(tanggal: string) {
  return new Date(`${tanggal}T00:00:00Z`).toLocaleDateString("id-ID", {
    timeZone: "UTC",
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function rentangTanggal(mulai: string, selesai: string) {
  const hari = Math.floor((Date.parse(`${selesai}T00:00:00Z`) - Date.parse(`${mulai}T00:00:00Z`)) / 86400000) + 1;
  return `${mulai === selesai ? tanggalID(mulai) : `${tanggalID(mulai)} – ${tanggalID(selesai)}`} (${hari} hari)`;
}

// Waktu (ISO) dalam WIB, mis. "25 Sep 2026, 06.30".
export function waktuWIB(iso: string) {
  return new Date(iso).toLocaleString("id-ID", {
    timeZone: "Asia/Jakarta",
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

// Kode booking pendek untuk ditampilkan (bukan pengganti id).
export function kodeBooking(id: string) {
  return `BK-${id.slice(0, 8).toUpperCase()}`;
}

const BIAYA_BOOKING = 20000;
const MIN_HARI_REFUND = 8;

export function hitungHariSelisih(tanggalSewa: Date, tanggalBatal: Date): number {
  const msPerHari = 24 * 60 * 60 * 1000;
  const sewa = Date.UTC(tanggalSewa.getUTCFullYear(), tanggalSewa.getUTCMonth(), tanggalSewa.getUTCDate());
  const batal = Date.UTC(tanggalBatal.getUTCFullYear(), tanggalBatal.getUTCMonth(), tanggalBatal.getUTCDate());
  return Math.round((sewa - batal) / msPerHari);
}

export function hitungRefund(tanggalSewa: Date, tanggalBatal: Date, nominal = BIAYA_BOOKING): number {
  const selisih = hitungHariSelisih(tanggalSewa, tanggalBatal);
  return selisih >= MIN_HARI_REFUND ? nominal : 0;
}

export function hitungDenda(hargaBarang: number, persenKerusakan: number): number {
  const persen = Math.min(Math.max(persenKerusakan, 0), 100);
  return Math.round((hargaBarang * persen) / 100);
}

// Batas booking per akun (dicek di server pada buatBooking dan dipakai form).
export const MAKS_LAMA_SEWA = 14; // hari
export const MAKS_HARI_KE_DEPAN = 90; // tanggal mulai paling jauh dari hari ini
export const MAKS_JUMLAH_PER_ALAT = 10;

// "YYYY-MM-DD" + n hari, sebagai tanggal kalender (tanpa geser zona waktu).
export function tambahHari(tanggal: string, n: number): string {
  const d = new Date(`${tanggal}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

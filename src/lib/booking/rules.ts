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

function selisihTanggal(mulai: string, selesai: string): number {
  return Math.round((Date.parse(`${selesai}T00:00:00Z`) - Date.parse(`${mulai}T00:00:00Z`)) / 86400000);
}

// Lama sewa yang ditagih, dihitung per malam seperti hotel: ambil 12, kembali 14 = 2 hari.
// Ambil dan kembali di hari yang sama tetap dihitung 1 hari.
// Harus sama dengan v_total_hari di buat_booking_atomik (supabase/migrasi-hitung-per-malam.sql).
export function lamaSewaHari(mulai: string, selesai: string): number {
  return Math.max(1, selisihTanggal(mulai, selesai));
}

// Jumlah tanggal kalender yang dilalui (12 s.d. 14 = 3). Dipakai untuk durasi paket dan
// tarif sekali sewa: paket "3 hari" berarti 3 hari 2 malam (ambil 12, kembali 14).
export function jumlahTanggalKalender(mulai: string, selesai: string): number {
  return selisihTanggal(mulai, selesai) + 1;
}

// "3 hari 2 malam" untuk durasi paket (dalam hari kalender).
export function labelDurasiPaket(hari: number): string {
  return hari <= 1 ? "1 hari (kembali di hari yang sama)" : `${hari} hari ${hari - 1} malam`;
}

// Batas booking per akun (dicek di server pada buatBooking dan dipakai form).
export const MAKS_LAMA_SEWA = 14; // hari tagih (malam)
export const MAKS_HARI_KE_DEPAN = 90; // tanggal mulai paling jauh dari hari ini
export const MAKS_JUMLAH_PER_ALAT = 10;

// "YYYY-MM-DD" + n hari, sebagai tanggal kalender (tanpa geser zona waktu).
export function tambahHari(tanggal: string, n: number): string {
  const d = new Date(`${tanggal}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}

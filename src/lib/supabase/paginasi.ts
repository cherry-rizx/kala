// Supabase/PostgREST membatasi satu respons (default 1000 baris). Helper ini
// mengambil semua halaman agar total di dashboard, laporan, dan ekspor tidak
// terpotong diam-diam saat data bertambah.
const UKURAN_HALAMAN = 1000;

type HasilQuery<T> = { data: T[] | null; error: { message: string; code?: string } | null };

export async function ambilSemuaBaris<T>(
  ambil: (dari: number, sampai: number) => PromiseLike<HasilQuery<T>>,
): Promise<HasilQuery<T> & { data: T[] | null }> {
  const semua: T[] = [];
  for (let dari = 0; ; dari += UKURAN_HALAMAN) {
    const { data, error } = await ambil(dari, dari + UKURAN_HALAMAN - 1);
    if (error) return { data: null, error };
    semua.push(...(data ?? []));
    if (!data || data.length < UKURAN_HALAMAN) return { data: semua, error: null };
  }
}

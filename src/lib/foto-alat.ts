// Foto alat dari desain Figma (public/images/alat). Dicocokkan dari nama alat;
// alat tanpa foto yang cocok tetap memakai area kosong.
const POLA_FOTO: [RegExp, string][] = [
  [/tenda.*(4|5|empat|lima)/i, "tenda-dome-4"],
  [/tenda/i, "tenda-dome-2"],
  [/carrier.*60/i, "carrier-60l"],
  [/carrier/i, "carrier-50l"],
  [/sleeping\s*bag/i, "sleeping-bag"],
  [/matras.*(gulung|kuning)/i, "matras-kuning"],
  [/matras/i, "matras-camping"],
  [/headlamp|senter kepala/i, "headlamp"],
  [/trekking|tongkat/i, "trekking-pole"],
];

export function fotoAlat(nama: string): string | null {
  const cocok = POLA_FOTO.find(([pola]) => pola.test(nama));
  return cocok ? `/images/alat/${cocok[1]}.jpg` : null;
}

// Foto kategori yang tersedia (nama file = slug kategori).
const FOTO_KATEGORI = new Set(["shelter-dan-tidur", "tas-gunung", "alat-masak"]);

export function slugKategori(teks: string) {
  return teks.toLowerCase().replace(/&/g, "dan").replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
}

export function fotoKategori(kategori: string): string | null {
  const slug = slugKategori(kategori);
  return FOTO_KATEGORI.has(slug) ? `/images/kategori/${slug}.jpg` : null;
}

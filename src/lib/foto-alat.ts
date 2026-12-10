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
  // Foto sementara dari Wikimedia Commons (lihat KREDIT_FOTO).
  [/cooking\s*set|nesting|panci/i, "cooking-set"],
  [/kompor/i, "kompor-portable"],
  [/sepatu/i, "sepatu-gunung"],
  [/topi/i, "topi-rimba"],
  [/celana/i, "celana-gunung"],
  [/jaket.*(puffer|pupper|bulu)/i, "jaket-puffer"],
  [/jaket/i, "jaket-windbreaker"],
  [/daypack/i, "daypack"],
];

export type KreditFoto = { pembuat: string; lisensi: string; urlLisensi: string | null; sumber: string };
export type FotoGaleri = { src: string; kredit: KreditFoto | null };

// Daftar foto per alat untuk slide di panel detail; foto pertama = foto utama.
// File tambahan (<slug>-2.jpg, dst.) adalah foto ilustrasi dari Wikimedia Commons.
export const GALERI: Record<string, string[]> = {
  "tenda-dome-4": ["tenda-dome-4.jpg", "tenda-dome-4-2.jpg", "tenda-dome-4-3.jpg", "tenda-dome-4-4.jpg"],
  "tenda-dome-2": ["tenda-dome-2.jpg", "tenda-dome-2-2.jpg", "tenda-dome-2-3.jpg", "tenda-dome-2-4.jpg"],
  "carrier-60l": ["carrier-60l.jpg", "carrier-60l-2.jpg"],
  "carrier-50l": ["carrier-50l.jpg", "carrier-50l-2.jpg", "carrier-50l-3.jpg"],
  "sleeping-bag": ["sleeping-bag.jpg", "sleeping-bag-2.jpg", "sleeping-bag-3.jpg", "sleeping-bag-4.jpg"],
  "matras-kuning": ["matras-kuning.jpg", "matras-kuning-2.jpg"],
  "matras-camping": ["matras-camping.jpg", "matras-camping-2.jpg", "matras-camping-3.jpg"],
  "headlamp": ["headlamp.jpg", "headlamp-2.jpg", "headlamp-3.jpg"],
  "trekking-pole": ["trekking-pole.jpg", "trekking-pole-2.jpg", "trekking-pole-3.jpg"],
  "cooking-set": ["cooking-set.jpg", "cooking-set-2.jpg", "cooking-set-3.jpg"],
  "kompor-portable": ["kompor-portable.jpg", "kompor-portable-2.jpg", "kompor-portable-3.jpg"],
  "sepatu-gunung": ["sepatu-gunung.jpg", "sepatu-gunung-2.jpg", "sepatu-gunung-3.jpg", "sepatu-gunung-4.jpg"],
  "topi-rimba": ["topi-rimba.jpg", "topi-rimba-2.jpg", "topi-rimba-3.jpg"],
  "celana-gunung": ["celana-gunung.jpg", "celana-gunung-2.jpg", "celana-gunung-3.jpg"],
  "jaket-puffer": ["jaket-puffer.jpg", "jaket-puffer-2.jpg", "jaket-puffer-3.jpg"],
  "jaket-windbreaker": ["jaket-windbreaker.jpg", "jaket-windbreaker-2.jpg"],
  "daypack": ["daypack.jpg", "daypack-2.jpg", "daypack-3.jpg", "daypack-4.jpg"],
};

// Atribusi per file untuk foto Wikimedia Commons (foto dari desain Figma tidak
// tercantum). Semua foto sudah dipotong menjadi persegi berlatar putih.
export const KREDIT_FOTO: Record<string, KreditFoto> = {
  "carrier-50l-2.jpg": { pembuat: "SGrabarczuk (WMF)", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:A_backpack_with_trekking_poles_and_shoes.jpg" },
  "carrier-50l-3.jpg": { pembuat: "Vyacheslav Argenberg", lisensi: "CC BY 4.0", urlLisensi: "https://creativecommons.org/licenses/by/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Baikal_Railway,_Hiking,_Russia.jpg" },
  "carrier-60l-2.jpg": { pembuat: "WrS.tm.pl", lisensi: "CC0", urlLisensi: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", sumber: "https://commons.wikimedia.org/wiki/File:Plecak_Hiker_50_L_HiMountain.jpg" },
  "celana-gunung-2.jpg": { pembuat: "Cici water", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Khaki_Cargo_Pants_Back.jpg" },
  "celana-gunung-3.jpg": { pembuat: "Cici water", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Khaki_Cargo_Pants_Pockets1.jpg" },
  "celana-gunung.jpg": { pembuat: "Cici water", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Khaki_Cargo_Pants_Front.jpg" },
  "cooking-set-2.jpg": { pembuat: "Kguirnela", lisensi: "CC BY 3.0", urlLisensi: "https://creativecommons.org/licenses/by/3.0", sumber: "https://commons.wikimedia.org/wiki/File:Open_mess_kit.jpg" },
  "cooking-set-3.jpg": { pembuat: "MKFI", lisensi: "CC0", urlLisensi: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", sumber: "https://commons.wikimedia.org/wiki/File:Finish-Mess-Kit.jpg" },
  "cooking-set.jpg": { pembuat: "Kguirnela", lisensi: "CC BY 3.0", urlLisensi: "https://creativecommons.org/licenses/by/3.0", sumber: "https://commons.wikimedia.org/wiki/File:Mess_kit.jpg" },
  "daypack-2.jpg": { pembuat: "Matti Blume", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Gregory,_OutDoor_2018,_Friedrichshafen_(1X7A9957)_(cropped).jpg" },
  "daypack-3.jpg": { pembuat: "Sir Tragedy", lisensi: "CC0", urlLisensi: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", sumber: "https://commons.wikimedia.org/wiki/File:Wenger_backpack.jpg" },
  "daypack-4.jpg": { pembuat: "Matti Blume", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:OutDoor_2018,_Friedrichshafen_(1X7A0437).jpg" },
  "daypack.jpg": { pembuat: "H. Knoflach", lisensi: "Copyrighted free use", urlLisensi: null, sumber: "https://commons.wikimedia.org/wiki/File:Rucksack_mit_Helmnetz.jpg" },
  "headlamp-2.jpg": { pembuat: "Siarhei Besarab", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Zebralight_H600Fc_Mk_IV_headlamp_in_a_GITD_silicone_holder.jpg" },
  "headlamp-3.jpg": { pembuat: "Siarhei Besarab", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Zebralight_H600Fc_Mk_IV_headlamp_with_its_headband.jpg" },
  "jaket-puffer-2.jpg": { pembuat: "Matti Blume", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:OutDoor_2018,_Friedrichshafen_(1X7A0285).jpg" },
  "jaket-puffer-3.jpg": { pembuat: "Adenosine Triphosphate", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:6x_The_North_Face_Mountain_Light_Gore-tex_Triclimate_Down_Jacket.jpg" },
  "jaket-puffer.jpg": { pembuat: "Adenosine Triphosphate", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Adidas_Helionic_Down_Jacket.jpg" },
  "jaket-windbreaker-2.jpg": { pembuat: "Pengguna Wikimedia Commons", lisensi: "Public domain", urlLisensi: null, sumber: "https://commons.wikimedia.org/wiki/File:Windbreaker_Jacket,_Hood_Stowed.jpg" },
  "jaket-windbreaker.jpg": { pembuat: "Ingolfson", lisensi: "CC0", urlLisensi: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", sumber: "https://commons.wikimedia.org/wiki/File:Windbreaker_Jacket,_Hood_Outside_Transparency.png" },
  "kompor-portable-2.jpg": { pembuat: "Mytho88", lisensi: "CC BY-SA 3.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/3.0", sumber: "https://commons.wikimedia.org/wiki/File:Iwatani_Cassette_Feu_Tatsujin_01.jpg" },
  "kompor-portable-3.jpg": { pembuat: "Sumita Roy Dutta", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Utilization_of_A_gas_cartridge_camping_stove.jpg" },
  "kompor-portable.jpg": { pembuat: "Mikael Korpela", lisensi: "CC BY-SA 3.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/3.0", sumber: "https://commons.wikimedia.org/wiki/File:Primus_stove.jpg" },
  "matras-camping-2.jpg": { pembuat: "Pierrelagrange", lisensi: "CC BY 3.0", urlLisensi: "https://creativecommons.org/licenses/by/3.0", sumber: "https://commons.wikimedia.org/wiki/File:Self-inflating_mat.jpg" },
  "matras-camping-3.jpg": { pembuat: "Taras r", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Karrimat_03.jpg" },
  "matras-kuning-2.jpg": { pembuat: "GAlexandrova", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:014Aa._%D0%A7%D0%B5%D1%85%D0%BE%D0%BB_%D0%B8%D0%B7_%D1%82%D0%B5%D0%BA%D1%81%D1%82%D0%B8%D0%BB%D1%8F_%D0%B4%D0%BB%D1%8F_%D0%BA%D0%BE%D0%B2%D1%80%D0%B8%D0%BA%D0%B0.jpg" },
  "sepatu-gunung-2.jpg": { pembuat: "Matti Blume", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Jack_Wolfskin,_OutDoor_2018,_Friedrichshafen_(1X7A0425).jpg" },
  "sepatu-gunung-3.jpg": { pembuat: "GT1976", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:2018-01-01_(212)_McKinley_Hiking_boots.jpg" },
  "sepatu-gunung-4.jpg": { pembuat: "Th. Voekler", lisensi: "CC BY-SA 3.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/3.0", sumber: "https://commons.wikimedia.org/wiki/File:Hiking_boots_and_foot_print_in_fresh_snow.jpeg" },
  "sepatu-gunung.jpg": { pembuat: "DocteurCosmos", lisensi: "CC BY-SA 3.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/3.0", sumber: "https://commons.wikimedia.org/wiki/File:Hiking_shoes_Lowa.jpg" },
  "sleeping-bag-2.jpg": { pembuat: "Smack", lisensi: "Public domain", urlLisensi: null, sumber: "https://commons.wikimedia.org/wiki/File:Mummy_bag.jpg" },
  "sleeping-bag-3.jpg": { pembuat: "Matti Blume", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Nomad,_OutDoor_2018,_Friedrichshafen_(1X7A0320).jpg" },
  "sleeping-bag-4.jpg": { pembuat: "James086, Itai", lisensi: "Public domain", urlLisensi: null, sumber: "https://commons.wikimedia.org/wiki/File:Compactsleepingbag_-_sleeping_bag_without_background.png" },
  "tenda-dome-2-2.jpg": { pembuat: "BeAr", lisensi: "CC BY-SA 3.0", urlLisensi: "http://creativecommons.org/licenses/by-sa/3.0/", sumber: "https://commons.wikimedia.org/wiki/File:Zelt_auf_Wiese.jpg" },
  "tenda-dome-2-3.jpg": { pembuat: "ModalPeak", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Dome_tent_in_the_BWCA_(CDM11452CT).jpg" },
  "tenda-dome-2-4.jpg": { pembuat: "Syced", lisensi: "CC0", urlLisensi: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", sumber: "https://commons.wikimedia.org/wiki/File:August_2009,_Tent_in_Daisetsuzan.jpg" },
  "tenda-dome-4-2.jpg": { pembuat: "Paste", lisensi: "CC BY-SA 3.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/3.0", sumber: "https://commons.wikimedia.org/wiki/File:Dome_tent.JPG" },
  "tenda-dome-4-3.jpg": { pembuat: "Eden Aviv", lisensi: "CC0", urlLisensi: "http://creativecommons.org/publicdomain/zero/1.0/deed.en", sumber: "https://commons.wikimedia.org/wiki/File:Camping_tent_on_tarp.jpg" },
  "tenda-dome-4-4.jpg": { pembuat: "Vyacheslav Argenberg", lisensi: "CC BY 4.0", urlLisensi: "https://creativecommons.org/licenses/by/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Tent,_Ayazma,_Crimea.jpg" },
  "topi-rimba-2.jpg": { pembuat: "McChizzle", lisensi: "Public domain", urlLisensi: null, sumber: "https://commons.wikimedia.org/wiki/File:US_Army_Issue_Bonnie_Hat-BDU_variant-circa_1990s.jpg" },
  "topi-rimba-3.jpg": { pembuat: "Araras Sombrerería", lisensi: "CC BY-SA 4.0", urlLisensi: "https://creativecommons.org/licenses/by-sa/4.0", sumber: "https://commons.wikimedia.org/wiki/File:Sombrero_pescador_o_Bucket_de_Araras_sombrereria.jpg" },
  "topi-rimba.jpg": { pembuat: "OBrian", lisensi: "Public domain", urlLisensi: null, sumber: "https://commons.wikimedia.org/wiki/File:Boonie_wuestentarn.jpg" },
  "trekking-pole-2.jpg": { pembuat: "Cactus26", lisensi: "CC BY-SA 3.0", urlLisensi: "http://creativecommons.org/licenses/by-sa/3.0/", sumber: "https://commons.wikimedia.org/wiki/File:TrekkingPolesCarbonWoman.jpg" },
  "trekking-pole-3.jpg": { pembuat: "Marek Ślusarczyk (Tupungato)", lisensi: "CC BY 3.0", urlLisensi: "https://creativecommons.org/licenses/by/3.0", sumber: "https://commons.wikimedia.org/wiki/File:Zawrat,_Tatra_Mountains,_Poland.jpg" },
};

function slugFoto(nama: string): string | null {
  return POLA_FOTO.find(([pola]) => pola.test(nama))?.[1] ?? null;
}

export function fotoAlat(nama: string): string | null {
  const slug = slugFoto(nama);
  return slug ? `/images/alat/${slug}.jpg` : null;
}

export function galeriAlat(nama: string): FotoGaleri[] {
  const slug = slugFoto(nama);
  if (!slug) return [];
  return (GALERI[slug] ?? [`${slug}.jpg`]).map((file) => ({ src: `/images/alat/${file}`, kredit: KREDIT_FOTO[file] ?? null }));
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

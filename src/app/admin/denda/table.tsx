type ItemDenda = {
  nama: string;
  jumlah: number;
  dendaJumlah: number;
  persen: number | null;
  catatan: string | null;
};

export type BarisDenda = {
  id: string;
  namaPelanggan: string;
  tanggalMulai: string;
  status: string;
  persen: number;
  totalDenda: number;
  metode: string | null;
  items: ItemDenda[];
};

const rupiah = (n: number) => `Rp${n.toLocaleString("id-ID")}`;

export default function TabelDenda({ baris }: { baris: BarisDenda[] }) {
  if (baris.length === 0) {
    return (
      <div className="mt-6 rounded-2xl border border-amber-200 bg-amber-50/70 px-5 py-8 text-center">
        <p className="font-semibold text-amber-950">Belum ada denda tercatat</p>
        <p className="mt-1 text-sm text-amber-800">Denda dari pengembalian barang akan muncul di sini.</p>
      </div>
    );
  }

  const labelStatus = (b: BarisDenda) =>
    b.status === "selesai" ? `Lunas${b.metode === "qris" ? " · QRIS" : b.metode === "tunai" ? " · Tunai" : ""}` : "Belum lunas";
  const warnaStatus = (b: BarisDenda) => (b.status === "selesai" ? "bg-kala-muda text-kala-tua" : "bg-orange-100 text-orange-800");
  // Denda nominal tidak punya persen; tampilkan "–" alih-alih 0%.
  const labelPersen = (b: BarisDenda) => (b.items.some((i) => i.persen !== null) ? `${b.persen}%` : "–");
  const DaftarItem = ({ b }: { b: BarisDenda }) => (
    <ul className="flex flex-col gap-1">
      {b.items.map((it, index) => (
        <li key={`${b.id}-${index}`} className="flex flex-wrap items-baseline gap-x-1 text-stone-800">
          <span className="font-medium">{it.nama}</span>
          <span className="text-stone-500">× {it.jumlah}</span>
          <span className="text-xs font-semibold text-stone-700">{rupiah(it.dendaJumlah)}</span>
          <span className="text-xs text-stone-500">{it.persen !== null ? `(rusak ${it.persen}%)` : "(nominal)"}</span>
          {it.catatan && <span className="basis-full text-xs italic text-stone-500">{it.catatan}</span>}
        </li>
      ))}
    </ul>
  );

  return (
    <>
      {/* HP: kartu per booking. */}
      <ul className="mt-6 flex flex-col gap-3 @4xl:hidden">
        {baris.map((b) => (
          <li key={b.id} className="rounded-2xl border border-stone-200 bg-white p-4 text-sm shadow-sm">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="font-semibold text-stone-900">{b.namaPelanggan}</p>
                <p className="text-xs text-stone-500">Ambil {b.tanggalMulai}</p>
              </div>
              <span className={`inline-flex shrink-0 rounded-full px-2.5 py-1 text-xs font-semibold ${warnaStatus(b)}`}>{labelStatus(b)}</span>
            </div>
            <div className="mt-3 border-t border-stone-100 pt-3"><DaftarItem b={b} /></div>
            <p className="mt-3 flex justify-between border-t border-stone-100 pt-3">
              <span className="text-stone-600">Total denda</span>
              <span className="font-bold text-stone-950">{rupiah(b.totalDenda)}</span>
            </p>
          </li>
        ))}
      </ul>

      {/* Layar lebar: tabel. */}
      <div className="mt-6 overflow-hidden rounded-2xl border border-stone-200 bg-white shadow-sm @max-4xl:hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-[#2f5f45] text-white">
              <tr>
                <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider">Pelanggan</th>
                <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider">Tgl ambil</th>
                <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider">Alat terdampak</th>
                <th className="px-5 py-4 text-right text-xs font-bold uppercase tracking-wider">Kerusakan</th>
                <th className="px-5 py-4 text-right text-xs font-bold uppercase tracking-wider">Total denda</th>
                <th className="px-5 py-4 text-xs font-bold uppercase tracking-wider">Status</th>
              </tr>
            </thead>
            <tbody>
              {baris.map((b) => (
                <tr key={b.id} className="border-t border-stone-100 align-top odd:bg-white even:bg-stone-50 hover:bg-kala-muda/40">
                  <td className="px-5 py-4 font-semibold text-stone-900">{b.namaPelanggan}</td>
                  <td className="whitespace-nowrap px-5 py-4 text-stone-600">{b.tanggalMulai}</td>
                  <td className="px-5 py-4"><DaftarItem b={b} /></td>
                  <td className="px-5 py-4 text-right">
                    <span className="inline-flex rounded-full bg-rose-100 px-2.5 py-1 text-xs font-bold text-rose-800">{labelPersen(b)}</span>
                  </td>
                  <td className="whitespace-nowrap px-5 py-4 text-right font-bold text-stone-950">{rupiah(b.totalDenda)}</td>
                  <td className="px-5 py-4">
                    <span className={`inline-flex whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${warnaStatus(b)}`}>{labelStatus(b)}</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </>
  );
}

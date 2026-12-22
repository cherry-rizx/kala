import { KONTAK } from "@/lib/kontak";

// Footer hijau tua sesuai Figma.
export default function Footer() {
  return (
    <footer className="mt-auto bg-kala-tua text-kala-krem">
      <div className="mx-auto grid max-w-7xl gap-4 px-4 py-6 text-sm sm:grid-cols-2 sm:px-8">
        <div>
          <p className="font-bold text-white">KALA Outdoor Rentals</p>
          <p>Petualangan Tanpa Batas</p>
        </div>
        <div>
          <p className="font-bold text-white">Kontak</p>
          <p>
            <a href={`tel:${KONTAK.telepon.replace(/\D/g, "")}`} className="hover:text-white">{KONTAK.telepon}</a>
            {" · "}
            <a href={`mailto:${KONTAK.email}`} className="hover:text-white">{KONTAK.email}</a>
          </p>
        </div>
      </div>
    </footer>
  );
}

import Sidebar, { type ItemMenu } from "@/components/sidebar";

const MENU: ItemMenu[] = [
  { href: "/dashboard", label: "Dashboard", ikon: "beranda" },
  { href: "/booking", label: "Katalog Alat", ikon: "katalog" },
  { href: "/riwayat", label: "Booking Saya", ikon: "booking" },
  { href: "/profil", label: "Profil", ikon: "profil" },
];

// Area pelanggan yang sudah login: sidebar hijau sesuai desain. Pemeriksaan
// login tetap dilakukan di setiap halaman, bukan di layout.
export default function LayoutAkun({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-white md:flex-row">
      <Sidebar menu={MENU} />
      <div className="@container min-w-0 flex-1">{children}</div>
    </div>
  );
}

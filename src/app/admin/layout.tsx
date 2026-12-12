import Sidebar, { type ItemMenu } from "@/components/sidebar";

const MENU: ItemMenu[] = [
  { href: "/admin", label: "Dashboard", ikon: "beranda", tepat: true },
  { href: "/admin/booking", label: "Kelola Booking", ikon: "booking" },
  { href: "/admin/pembayaran", label: "Pembayaran", ikon: "pembayaran" },
  { href: "/admin/alat", label: "Kelola Alat", ikon: "alat" },
  { href: "/admin/denda", label: "Denda", ikon: "denda" },
  { href: "/admin/pengguna", label: "Pengguna", ikon: "pengguna" },
  { href: "/gudang", label: "Gudang", ikon: "alat" },
  { href: "/admin/laporan", label: "Laporan", ikon: "laporan" },
];

// Hanya tampilan. Akses admin diperiksa di setiap halaman lewat wajibAdmin().
export default function LayoutAdmin({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-stone-50 md:flex-row">
      <Sidebar menu={MENU} judul="Admin" />
      <div className="@container min-w-0 flex-1">{children}</div>
    </div>
  );
}

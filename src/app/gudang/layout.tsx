import Sidebar, { type ItemMenu } from "@/components/sidebar";

const MENU: ItemMenu[] = [
  { href: "/gudang", label: "Dashboard Gudang", ikon: "alat", tepat: true },
];

// Hanya tampilan. Akses diperiksa di setiap halaman lewat wajibGudang().
export default function LayoutGudang({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-stone-50 md:flex-row">
      <Sidebar menu={MENU} judul="Gudang" />
      <div className="@container min-w-0 flex-1">{children}</div>
    </div>
  );
}

import Navbar from "@/components/navbar";
import Footer from "@/components/footer";

// Area pelanggan yang sudah login: navbar atas dan footer sesuai Figma.
// Pemeriksaan login tetap dilakukan di setiap halaman, bukan di layout.
export default function LayoutAkun({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <Navbar />
      <div className="@container mx-auto w-full max-w-7xl min-w-0 flex-1">{children}</div>
      <Footer />
    </div>
  );
}

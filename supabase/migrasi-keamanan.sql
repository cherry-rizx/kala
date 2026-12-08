-- Pengetatan keamanan RLS. Aman dijalankan berulang.
--
-- Policy "pelanggan buat booking sendiri" (schema.sql) mengizinkan pelanggan
-- INSERT langsung ke tabel booking lewat REST API Supabase dengan isi kolom
-- bebas, termasuk status 'terkonfirmasi' tanpa membayar dan tanpa cek stok.
-- Aplikasi tidak memakai jalur ini: booking selalu dibuat lewat RPC
-- buat_booking_atomik dengan secret key. Jadi policy ini cukup dihapus.

drop policy if exists "pelanggan buat booking sendiri" on public.booking;

-- Pastikan tabel yang hanya boleh diakses server tetap tertutup RLS
-- (tanpa policy = tidak bisa dibaca/ditulis oleh anon maupun authenticated).
alter table public.booking_pembayaran enable row level security;
alter table public.persetujuan enable row level security;

-- Cek hasil: tabel public seharusnya hanya punya policy SELECT.
-- select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by 1, 2;

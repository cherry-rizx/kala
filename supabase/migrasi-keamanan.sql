-- Pengetatan keamanan RLS. Aman dijalankan berulang dan dalam urutan apa
-- pun (tabel yang belum dibuat dilewati).
--
-- Policy "pelanggan buat booking sendiri" (schema.sql versi lama) mengizinkan
-- pelanggan INSERT langsung ke tabel booking lewat REST API Supabase dengan
-- isi kolom bebas, termasuk status 'terkonfirmasi' tanpa membayar dan tanpa
-- cek stok. Aplikasi tidak memakai jalur ini: booking selalu dibuat lewat
-- RPC buat_booking_atomik dengan secret key. Jadi policy ini cukup dihapus.

do $$
begin
  if to_regclass('public.booking') is not null then
    drop policy if exists "pelanggan buat booking sendiri" on public.booking;
  end if;

  -- Tabel yang hanya boleh diakses server tetap tertutup RLS
  -- (tanpa policy = tidak bisa dibaca/ditulis oleh anon maupun authenticated).
  if to_regclass('public.booking_pembayaran') is not null then
    alter table public.booking_pembayaran enable row level security;
  end if;
  if to_regclass('public.persetujuan') is not null then
    alter table public.persetujuan enable row level security;
  end if;
end;
$$;

-- Cek hasil: tabel public seharusnya hanya punya policy SELECT.
-- select tablename, policyname, cmd from pg_policies where schemaname = 'public' order by 1, 2;

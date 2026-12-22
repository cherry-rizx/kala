-- Alur Petugas Gudang (Des 2026). Jalankan setelah migrasi-hitung-per-malam.sql.
-- Aman dijalankan berulang.
--
-- 1. Cek fisik alat setelah booking dibayar (dicek_at).
-- 2. Ganti alat rusak/hilang dengan alat setara (kategori dan skema harga sama). Harga sewa
--    yang disepakati pelanggan tidak berubah. Kalau tidak ada pengganti, booking dibatalkan
--    dengan refund penuh (status menunggu_refund, diproses admin seperti refund biasa).
-- 3. Serah terima: kartu jaminan, lokasi penyimpanannya, dan sisa sewa yang dibayar di toko.
-- 4. Kartu jaminan dikembalikan setelah booking selesai (denda lunas).

alter table public.booking
  add column if not exists dicek_at timestamptz,
  add column if not exists dicek_oleh uuid references auth.users(id) on delete set null,
  add column if not exists diserahkan_at timestamptz,
  add column if not exists diserahkan_oleh uuid references auth.users(id) on delete set null,
  add column if not exists jaminan_jenis text,
  add column if not exists jaminan_lokasi text,
  add column if not exists jaminan_dikembalikan_at timestamptz,
  add column if not exists sisa_dibayar_jumlah integer,
  add column if not exists sisa_dibayar_via text,
  add column if not exists dikembalikan_oleh uuid references auth.users(id) on delete set null,
  add column if not exists batal_alasan text;

alter table public.booking drop constraint if exists booking_jaminan_jenis_check;
alter table public.booking add constraint booking_jaminan_jenis_check
  check (jaminan_jenis is null or jaminan_jenis in ('ktp', 'sim', 'kartu_pelajar', 'lainnya'));
alter table public.booking drop constraint if exists booking_jaminan_lokasi_check;
alter table public.booking add constraint booking_jaminan_lokasi_check
  check (jaminan_lokasi is null or char_length(jaminan_lokasi) between 1 and 60);
alter table public.booking drop constraint if exists booking_sisa_dibayar_check;
alter table public.booking add constraint booking_sisa_dibayar_check
  check ((sisa_dibayar_jumlah is null or sisa_dibayar_jumlah >= 0)
     and (sisa_dibayar_via is null or sisa_dibayar_via in ('tunai', 'qris')));
alter table public.booking drop constraint if exists booking_batal_alasan_check;
alter table public.booking add constraint booking_batal_alasan_check
  check (batal_alasan is null or char_length(batal_alasan) <= 200);

alter table public.booking_item
  add column if not exists alat_awal_id uuid references public.alat(id) on delete restrict,
  add column if not exists diganti_at timestamptz,
  add column if not exists diganti_catatan text;

alter table public.booking_item drop constraint if exists booking_item_diganti_catatan_check;
alter table public.booking_item add constraint booking_item_diganti_catatan_check
  check (diganti_catatan is null or char_length(diganti_catatan) <= 200);

-- Alat setara yang bisa menggantikan satu item booking, beserta sisa stoknya pada
-- rentang tanggal booking itu.
create or replace function public.kandidat_pengganti(p_booking_item_id uuid)
returns table (alat_id uuid, nama text, sisa integer)
language sql
stable
security definer
set search_path = pg_catalog, public, pg_temp
as $$
  select a.id, a.nama,
    case when a.stok_dikelola
      then a.stok_total - public.stok_terpakai_puncak(a.id, b.tanggal_mulai, b.tanggal_selesai)
      else null end
  from public.booking_item bi
  join public.booking b on b.id = bi.booking_id
  join public.alat lama on lama.id = bi.alat_id
  join public.alat a
    on a.aktif
   and a.id <> bi.alat_id
   and a.jenis_barang = lama.jenis_barang
   and a.skema_harga = lama.skema_harga
   and a.kategori is not distinct from lama.kategori
  where bi.id = p_booking_item_id
    and lama.jenis_barang = 'satuan'
    and not exists (
      select 1 from public.booking_item lain where lain.booking_id = bi.booking_id and lain.alat_id = a.id
    )
  order by a.nama;
$$;

revoke all on function public.kandidat_pengganti(uuid) from public, anon, authenticated;
grant execute on function public.kandidat_pengganti(uuid) to service_role;

-- Ganti alat satu item booking secara atomik (stok alat pengganti dikunci dan dicek per hari).
create or replace function public.ganti_alat_booking(
  p_booking_item_id uuid,
  p_alat_baru_id uuid,
  p_catatan text
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_item record;
  v_booking record;
  v_lama record;
  v_baru record;
  v_terpakai integer;
begin
  if p_catatan is null or char_length(trim(p_catatan)) not between 3 and 200 then
    raise exception 'CATATAN_TIDAK_VALID';
  end if;

  select bi.id, bi.booking_id, bi.alat_id, bi.jumlah into v_item
  from public.booking_item bi where bi.id = p_booking_item_id;
  if not found then raise exception 'ITEM_TIDAK_DITEMUKAN'; end if;

  select b.id, b.status, b.tanggal_mulai, b.tanggal_selesai into v_booking
  from public.booking b where b.id = v_item.booking_id for update;
  if v_booking.status <> 'terkonfirmasi' then raise exception 'BOOKING_BUKAN_TERKONFIRMASI'; end if;

  -- Kunci kedua alat berurutan id agar tidak deadlock dengan buat_booking_atomik.
  perform a.id from public.alat a where a.id in (v_item.alat_id, p_alat_baru_id) order by a.id for update;

  select * into v_lama from public.alat where id = v_item.alat_id;
  select * into v_baru from public.alat where id = p_alat_baru_id and aktif;
  if not found then raise exception 'ALAT_TIDAK_TERSEDIA'; end if;
  if v_baru.id = v_lama.id
     or v_lama.jenis_barang <> 'satuan'
     or v_baru.jenis_barang <> v_lama.jenis_barang
     or v_baru.skema_harga <> v_lama.skema_harga
     or v_baru.kategori is distinct from v_lama.kategori then
    raise exception 'ALAT_TIDAK_SETARA';
  end if;
  if exists (select 1 from public.booking_item where booking_id = v_booking.id and alat_id = v_baru.id) then
    raise exception 'ALAT_SUDAH_ADA';
  end if;

  if v_baru.stok_dikelola then
    v_terpakai := public.stok_terpakai_puncak(v_baru.id, v_booking.tanggal_mulai, v_booking.tanggal_selesai);
    if v_terpakai + v_item.jumlah > v_baru.stok_total then raise exception 'STOK_TIDAK_CUKUP'; end if;
  end if;

  update public.booking_item
  set alat_id = v_baru.id,
      alat_awal_id = coalesce(alat_awal_id, v_lama.id),
      harga_barang_satuan = v_baru.harga_barang,
      diganti_at = now(),
      diganti_catatan = trim(p_catatan)
  where id = v_item.id;

  update public.booking set updated_at = now() where id = v_booking.id;

  return jsonb_build_object('alat_lama', v_lama.nama, 'alat_baru', v_baru.nama);
end;
$$;

revoke all on function public.ganti_alat_booking(uuid, uuid, text) from public, anon, authenticated;
grant execute on function public.ganti_alat_booking(uuid, uuid, text) to service_role;

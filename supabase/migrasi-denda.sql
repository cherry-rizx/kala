-- Pembayaran denda (tunai di toko atau QRIS) dan denda nominal manual.
-- Jalankan setelah migrasi-backlog.sql dan migrasi-daftar-harga-excel.sql.
-- Aman dijalankan berulang.

-- 1. Kolom baru ------------------------------------------------------------

-- Membedakan percobaan bayar uang booking dan denda. Baris lama = 'booking'.
alter table public.booking_pembayaran
  add column if not exists jenis text not null default 'booking';
alter table public.booking_pembayaran drop constraint if exists booking_pembayaran_jenis_check;
alter table public.booking_pembayaran
  add constraint booking_pembayaran_jenis_check check (jenis in ('booking', 'denda'));

-- Catatan kerusakan per alat (diisi admin saat pengembalian).
alter table public.booking_item
  add column if not exists denda_catatan text;
alter table public.booking_item drop constraint if exists booking_item_denda_catatan_check;
alter table public.booking_item
  add constraint booking_item_denda_catatan_check
  check (denda_catatan is null or char_length(denda_catatan) <= 200);

-- Cara dan waktu denda dilunasi.
alter table public.booking
  add column if not exists denda_dibayar_via text,
  add column if not exists denda_lunas_at timestamptz;
alter table public.booking drop constraint if exists booking_denda_dibayar_via_check;
alter table public.booking
  add constraint booking_denda_dibayar_via_check
  check (denda_dibayar_via is null or denda_dibayar_via in ('tunai', 'qris'));

-- 2. Pengembalian alat: denda persen ATAU nominal, plus catatan --------------
-- Signature tetap (uuid, jsonb). Setiap elemen p_kerusakan:
--   { booking_item_id, persen?: 0..100, nominal?: 0..100000000, catatan?: text }
-- Tepat satu dari persen/nominal wajib diisi. Nominal = total denda alat itu.

create or replace function public.catat_pengembalian_atomik(
  p_booking_id uuid,
  p_kerusakan jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_item_count integer;
  v_damage_count integer;
  v_unique_damage_count integer;
  v_denda_total integer;
  v_persen_maks integer;
  v_status_baru text;
  v_booking_status text;
begin
  select b.status into v_booking_status
  from public.booking b
  where b.id = p_booking_id
  for update;
  if not found then
    raise exception 'BOOKING_TIDAK_DITEMUKAN';
  end if;
  if v_booking_status <> 'sedang_disewa' then
    raise exception 'BOOKING_BUKAN_SEDANG_DISEWA';
  end if;
  if p_kerusakan is null or jsonb_typeof(p_kerusakan) <> 'array' then
    raise exception 'KERUSAKAN_TIDAK_VALID';
  end if;
  if exists (
    select 1
    from jsonb_to_recordset(p_kerusakan)
      as x(booking_item_id uuid, persen integer, nominal integer, catatan text)
    where x.booking_item_id is null
       or (x.persen is null) = (x.nominal is null)
       or (x.persen is not null and (x.persen < 0 or x.persen > 100))
       or (x.nominal is not null and (x.nominal < 0 or x.nominal > 100000000))
       or (x.catatan is not null and char_length(x.catatan) > 200)
  ) then
    raise exception 'KERUSAKAN_TIDAK_VALID';
  end if;

  perform bi.id
  from public.booking_item bi
  where bi.booking_id = p_booking_id
  order by bi.id
  for update;

  select count(*) into v_item_count
  from public.booking_item bi where bi.booking_id = p_booking_id;
  select count(*), count(distinct x.booking_item_id)
    into v_damage_count, v_unique_damage_count
  from jsonb_to_recordset(p_kerusakan) as x(booking_item_id uuid);
  if v_item_count = 0 or v_item_count <> v_damage_count or v_damage_count <> v_unique_damage_count
     or exists (
       select 1
       from jsonb_to_recordset(p_kerusakan) as x(booking_item_id uuid)
       left join public.booking_item bi
         on bi.id = x.booking_item_id and bi.booking_id = p_booking_id
       where bi.id is null
     ) then
    raise exception 'ITEM_KERUSAKAN_TIDAK_COCOK';
  end if;

  update public.booking_item bi
  set denda_persen = x.persen,
      denda_jumlah = case
        when x.nominal is not null then x.nominal
        else bi.jumlah * round(bi.harga_barang_satuan * x.persen / 100.0)::integer
      end,
      denda_catatan = nullif(btrim(x.catatan), '')
  from jsonb_to_recordset(p_kerusakan)
    as x(booking_item_id uuid, persen integer, nominal integer, catatan text)
  where bi.id = x.booking_item_id
    and bi.booking_id = p_booking_id;

  select coalesce(sum(bi.denda_jumlah), 0)::integer,
         coalesce(max(bi.denda_persen), 0)::integer
    into v_denda_total, v_persen_maks
  from public.booking_item bi
  where bi.booking_id = p_booking_id;

  v_status_baru := case when v_denda_total > 0 then 'menunggu_denda' else 'selesai' end;
  update public.booking
  set status = v_status_baru,
      denda_jumlah = v_denda_total,
      denda_persen = v_persen_maks,
      denda_dibayar_via = null,
      denda_lunas_at = null,
      updated_at = now()
  where id = p_booking_id;

  return jsonb_build_object('denda_total', v_denda_total, 'status_baru', v_status_baru);
end;
$$;

revoke all on function public.catat_pengembalian_atomik(uuid, jsonb) from public, anon, authenticated;
grant execute on function public.catat_pengembalian_atomik(uuid, jsonb) to service_role;

-- 3. Percobaan bayar denda via QRIS ------------------------------------------
-- Nominal selalu diambil dari booking.denda_jumlah (bukan dari pelanggan).
-- Tidak mengubah booking.midtrans_order_id (khusus uang booking/refund).

create or replace function public.buat_percobaan_pembayaran_denda(
  p_booking_id uuid,
  p_order_id text
)
returns void
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_jumlah integer;
  v_order_aktif text;
begin
  select b.denda_jumlah into v_jumlah
  from public.booking b
  where b.id = p_booking_id
    and b.status = 'menunggu_denda'
    and b.denda_jumlah > 0
  for update;

  if not found then
    raise exception 'BOOKING_TIDAK_MENUNGGU_DENDA';
  end if;

  update public.booking_pembayaran
  set status = 'gagal', updated_at = now()
  where booking_id = p_booking_id
    and jenis = 'denda'
    and status = 'dibuat'
    and created_at < now() - interval '10 minutes';

  select bp.order_id into v_order_aktif
  from public.booking_pembayaran bp
  where bp.booking_id = p_booking_id
    and bp.jenis = 'denda'
    and bp.status in ('dibuat', 'pending')
  order by bp.created_at desc
  limit 1
  for update;
  if found then
    raise exception 'PAYMENT_SUDAH_ADA';
  end if;

  insert into public.booking_pembayaran (order_id, booking_id, jumlah, status, jenis)
  values (p_order_id, p_booking_id, v_jumlah, 'dibuat', 'denda');
end;
$$;

revoke all on function public.buat_percobaan_pembayaran_denda(uuid, text) from public, anon, authenticated;
grant execute on function public.buat_percobaan_pembayaran_denda(uuid, text) to service_role;

notify pgrst, 'reload schema';

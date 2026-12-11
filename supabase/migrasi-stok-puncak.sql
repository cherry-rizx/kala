-- Perbaikan stok dan batas booking (QA 11 Des 2026). Jalankan setelah migrasi-daftar-harga-excel.sql
-- dan migrasi-pulihkan-pembayaran.sql. Aman dijalankan berulang.
--
-- 1. Stok dihitung PER HARI dan diambil hari tersibuk. Sebelumnya semua booking yang beririsan
--    di mana pun dalam rentang dijumlahkan, sehingga booking yang sebenarnya muat ditolak
--    (mis. stok 2, booking 1-2 Jan dan 4-5 Jan, lalu 1-5 Jan dianggap butuh 3).
-- 2. Batas 3 booking belum dibayar per pelanggan dicek di dalam transaksi RPC dengan lock per
--    pelanggan, sehingga request paralel tidak bisa menembusnya.

-- Pemakaian stok tertinggi per hari untuk satu alat pada rentang tanggal (inklusif).
create or replace function public.stok_terpakai_puncak(
  p_alat_id uuid,
  p_mulai date,
  p_selesai date,
  p_kecuali_booking uuid default null
)
returns integer
language sql
stable
set search_path = pg_catalog, public, pg_temp
as $$
  select coalesce(max(per_hari.total), 0)::integer
  from (
    select hari.tanggal, sum(bi.jumlah) as total
    from generate_series(p_mulai, p_selesai, interval '1 day') as hari(tanggal)
    join public.booking b
      on b.tanggal_mulai <= hari.tanggal::date and b.tanggal_selesai >= hari.tanggal::date
    join public.booking_item bi on bi.booking_id = b.id and bi.alat_id = p_alat_id
    where (p_kecuali_booking is null or b.id <> p_kecuali_booking)
      and b.status in ('menunggu_bayar', 'terkonfirmasi', 'sedang_disewa', 'menunggu_denda')
      and (b.status <> 'menunggu_bayar' or b.batas_bayar > now())
    group by hari.tanggal
  ) per_hari;
$$;

revoke all on function public.stok_terpakai_puncak(uuid, date, date, uuid) from public, anon, authenticated;
grant execute on function public.stok_terpakai_puncak(uuid, date, date, uuid) to service_role;

-- buat_booking_atomik: sama seperti versi migrasi-daftar-harga-excel.sql, dengan cek stok per hari
-- dan batas booking belum dibayar di dalam transaksi.
create or replace function public.buat_booking_atomik(
  p_pelanggan_id uuid,
  p_nama_pelanggan text,
  p_tanggal_mulai date,
  p_tanggal_selesai date,
  p_jenis_paket text,
  p_jumlah_peserta integer,
  p_jumlah_booking integer,
  p_batas_bayar timestamptz,
  p_ketentuan_id uuid,
  p_ip_address text,
  p_user_agent text,
  p_items jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_booking_id uuid;
  v_jumlah_item integer;
  v_jumlah_alat_unik integer;
  v_total_hari integer;
  v_total_sewa integer;
  v_item record;
  v_stok integer;
  v_stok_dikelola boolean;
  v_terpesan integer;
  v_belum_bayar integer;
begin
  if p_tanggal_mulai is null or p_tanggal_selesai is null or p_tanggal_selesai < p_tanggal_mulai then
    raise exception 'TANGGAL_TIDAK_VALID';
  end if;
  if p_jenis_paket is null or p_jenis_paket not in ('alat_satuan', 'tektok', 'rombongan', 'camp')
     or p_jumlah_peserta is null or p_jumlah_peserta < 1 then
    raise exception 'PAKET_TIDAK_VALID';
  end if;
  if p_jenis_paket = 'rombongan' and p_jumlah_peserta < 11 then
    raise exception 'MINIMAL_11_PESERTA';
  end if;
  if p_items is null or jsonb_typeof(p_items) <> 'array' or jsonb_array_length(p_items) = 0 then
    raise exception 'ITEM_TIDAK_VALID';
  end if;
  if exists (
    select 1 from jsonb_to_recordset(p_items) as x(alat_id uuid, jumlah integer)
    where x.alat_id is null or x.jumlah is null or x.jumlah <= 0
  ) then
    raise exception 'ITEM_TIDAK_VALID';
  end if;
  select count(*), count(distinct x.alat_id) into v_jumlah_item, v_jumlah_alat_unik
  from jsonb_to_recordset(p_items) as x(alat_id uuid, jumlah integer);
  if v_jumlah_item <> v_jumlah_alat_unik then raise exception 'ITEM_DUPLIKAT'; end if;

  -- Satu pelanggan diproses bergantian, lalu batas booking belum dibayar dihitung ulang.
  perform pg_advisory_xact_lock(hashtext('kala-booking-belum-bayar:' || p_pelanggan_id::text));
  select count(*) into v_belum_bayar
  from public.booking b
  where b.pelanggan_id = p_pelanggan_id
    and b.status = 'menunggu_bayar'
    and b.batas_bayar > now();
  if v_belum_bayar >= 3 then raise exception 'BATAS_BELUM_BAYAR'; end if;

  perform a.id
  from public.alat a
  join (select distinct x.alat_id from jsonb_to_recordset(p_items) as x(alat_id uuid, jumlah integer)) requested
    on requested.alat_id = a.id
  order by a.id
  for update of a;

  for v_item in
    select x.alat_id, x.jumlah
    from jsonb_to_recordset(p_items) as x(alat_id uuid, jumlah integer)
    order by x.alat_id
  loop
    select a.stok_total, a.stok_dikelola into v_stok, v_stok_dikelola
    from public.alat a where a.id = v_item.alat_id and a.aktif = true;
    if not found then raise exception 'ALAT_TIDAK_TERSEDIA'; end if;

    if v_stok_dikelola then
      v_terpesan := public.stok_terpakai_puncak(v_item.alat_id, p_tanggal_mulai, p_tanggal_selesai);
      if v_terpesan + v_item.jumlah > v_stok then raise exception 'STOK_TIDAK_CUKUP'; end if;
    end if;
  end loop;

  v_total_hari := p_tanggal_selesai - p_tanggal_mulai + 1;
  select coalesce(sum(
    x.jumlah * case a.skema_harga
      when 'harian' then a.harga_sewa * v_total_hari
      else a.harga_sewa
    end
  ), 0)::integer into v_total_sewa
  from jsonb_to_recordset(p_items) as x(alat_id uuid, jumlah integer)
  join public.alat a on a.id = x.alat_id and a.aktif = true;

  insert into public.booking (
    pelanggan_id, nama_pelanggan, tanggal_mulai, tanggal_selesai,
    jenis_paket, jumlah_peserta, jumlah_booking, total_sewa, status, batas_bayar
  ) values (
    p_pelanggan_id, trim(p_nama_pelanggan), p_tanggal_mulai, p_tanggal_selesai,
    p_jenis_paket, p_jumlah_peserta, p_jumlah_booking, v_total_sewa, 'menunggu_bayar', p_batas_bayar
  ) returning id into v_booking_id;

  insert into public.booking_item (
    booking_id, alat_id, jumlah, harga_satuan, harga_barang_satuan, skema_harga, opsi_pilihan
  )
  select v_booking_id, x.alat_id, x.jumlah, a.harga_sewa, a.harga_barang,
    a.skema_harga, coalesce(x.opsi_pilihan, '{}'::jsonb)
  from jsonb_to_recordset(p_items) as x(alat_id uuid, jumlah integer, opsi_pilihan jsonb)
  join public.alat a on a.id = x.alat_id;

  insert into public.persetujuan (pelanggan_id, booking_id, ketentuan_id, ip_address, user_agent)
  values (p_pelanggan_id, v_booking_id, p_ketentuan_id, p_ip_address, p_user_agent);

  return jsonb_build_object('booking_id', v_booking_id, 'total_sewa', v_total_sewa);
end;
$$;

revoke all on function public.buat_booking_atomik(uuid, text, date, date, text, integer, integer, timestamptz, uuid, text, text, jsonb) from public, anon, authenticated;
grant execute on function public.buat_booking_atomik(uuid, text, date, date, text, integer, integer, timestamptz, uuid, text, text, jsonb) to service_role;

-- pulihkan_booking_terbayar: sama seperti versi migrasi-pulihkan-pembayaran.sql, dengan cek stok
-- per hari (booking itu sendiri tidak dihitung).
create or replace function public.pulihkan_booking_terbayar(p_booking_id uuid)
returns boolean
language plpgsql
security definer
set search_path = pg_catalog, public, pg_temp
as $$
declare
  v_booking record;
  v_item record;
  v_stok integer;
  v_stok_dikelola boolean;
  v_terpesan integer;
begin
  select b.id, b.status, b.tanggal_mulai, b.tanggal_selesai
    into v_booking
  from public.booking b
  where b.id = p_booking_id
  for update;

  if not found or v_booking.status not in ('menunggu_bayar', 'dibatalkan') then
    return false;
  end if;
  if v_booking.tanggal_selesai < (now() at time zone 'Asia/Jakarta')::date then
    return false;
  end if;

  perform a.id
  from public.alat a
  join public.booking_item bi on bi.alat_id = a.id
  where bi.booking_id = p_booking_id
  order by a.id
  for update of a;

  for v_item in
    select bi.alat_id, bi.jumlah
    from public.booking_item bi
    where bi.booking_id = p_booking_id
    order by bi.alat_id
  loop
    select a.stok_total, a.stok_dikelola into v_stok, v_stok_dikelola
    from public.alat a where a.id = v_item.alat_id;

    if coalesce(v_stok_dikelola, true) then
      v_terpesan := public.stok_terpakai_puncak(
        v_item.alat_id, v_booking.tanggal_mulai, v_booking.tanggal_selesai, p_booking_id
      );
      if v_terpesan + v_item.jumlah > coalesce(v_stok, 0) then
        return false;
      end if;
    end if;
  end loop;

  update public.booking
  set status = 'terkonfirmasi', refund_jumlah = 0, updated_at = now()
  where id = p_booking_id;
  return true;
end;
$$;

revoke all on function public.pulihkan_booking_terbayar(uuid) from public, anon, authenticated;
grant execute on function public.pulihkan_booking_terbayar(uuid) to service_role;

-- cek_ketersediaan (fungsi-ketersediaan.sql) memakai perhitungan per hari yang sama.
create or replace function public.cek_ketersediaan(
  p_alat_id uuid,
  p_mulai date,
  p_selesai date,
  p_jumlah integer
)
returns boolean
language sql
stable
set search_path = pg_catalog, public, pg_temp
as $$
  select coalesce(
    (select a.stok_total from public.alat a where a.id = p_alat_id)
      - public.stok_terpakai_puncak(p_alat_id, p_mulai, p_selesai) >= p_jumlah,
    false
  );
$$;

notify pgrst, 'reload schema';

-- v56: Patroli (temuan tim SHE, alur sama dengan Hazard) + Peta (semua temuan ber-GPS) + GPS wajib pada Inspeksi & titik lokasi Insiden.
-- Aman dijalankan sekali: hanya menambah kolom/fungsi/view; data lama tidak diubah.

-- ===== 1. PATROLI = tabel hazard dengan asal 'patroli' =====
alter table public.hazard add column if not exists asal text not null default 'hazard' check (asal in ('hazard', 'patroli'));
create index if not exists hazard_asal on public.hazard(asal);

do $do$
declare d text; baru text;
begin
  -- pemeriksaan & penomoran: patroli hanya oleh tim SHE, nomor PTR/…, asal terkunci
  d := pg_get_functiondef('public.hazard_before'::regproc); baru := d;
  baru := replace(baru, 'new.nomor := public.next_nomor(''HR'');',
    'new.nomor := public.next_nomor(case when new.asal = ''patroli'' then ''PTR'' else ''HR'' end);' || chr(10) ||
    '    if new.asal = ''patroli'' and not she then raise exception ''Temuan patroli hanya dicatat tim SHE''; end if;');
  baru := replace(baru, 'or new.created_at is distinct from old.created_at then', 'or new.created_at is distinct from old.created_at or new.asal is distinct from old.asal then');
  if baru = d or position('PTR' in baru) = 0 or position('new.asal is distinct from old.asal' in baru) = 0 then raise exception 'hazard_before tidak cocok — migrasi dihentikan'; end if;
  execute baru;

  -- notifikasi: sebut "Temuan patroli" dan arahkan ke tab yang benar
  d := pg_get_functiondef('public.hazard_after'::regproc); baru := d;
  baru := replace(baru, 'declare href text := ''/hazard/'' || new.id;', 'declare lbl text := case when new.asal = ''patroli'' then ''Temuan patroli'' else ''Hazard'' end; href text := ''/'' || new.asal || ''/'' || new.id;');
  baru := replace(baru, '''Hazard baru ''', 'lbl || '' baru ''');
  baru := replace(baru, '''Hazard '' || new.nomor', 'lbl || '' '' || new.nomor');
  baru := replace(baru, '''Hazard risiko ''', 'lbl || '' risiko ''');
  if baru = d or position('lbl' in baru) = 0 or position('Hazard baru' in baru) > 0 then raise exception 'hazard_after tidak cocok — migrasi dihentikan'; end if;
  execute baru;

  -- v_hazard: tambah kolom asal di paling akhir (view turunan tidak terpengaruh)
  d := pg_get_viewdef('public.v_hazard'::regclass, true);
  baru := replace(d, 'h.pelapor_perusahaan' || chr(10) || '   FROM hazard h', 'h.pelapor_perusahaan,' || chr(10) || '    h.asal' || chr(10) || '   FROM hazard h');
  if baru = d then raise exception 'v_hazard tidak cocok — migrasi dihentikan'; end if;
  execute 'create or replace view public.v_hazard with (security_invoker = true) as ' || baru;
end $do$;

-- ===== 2. INSPEKSI: GPS terekam pada temuan & perbaikan =====
alter table public.insp_temuan
  add column if not exists lat float8, add column if not exists lon float8, add column if not exists gps_akurasi real,
  add column if not exists perbaikan_lat float8, add column if not exists perbaikan_lon float8, add column if not exists perbaikan_akurasi real;

create or replace view public.v_insp_item with (security_invoker = true) as
  select i.job_id, i.bawaan, i.urut, t.id, t.job_id as job_asal, t.lokasi, t.departemen, t.deskripsi, t.rekomendasi, t.pic_area_id, t.due_date, t.foto, t.status,
         t.tindakan, t.foto_perbaikan, t.perbaikan_oleh, t.close_at, t.catatan_buka, t.created_at, a.nama as pic_nama, j.periode as periode_asal,
         public.insp_pic_area(t.pic_area_id) as saya_pic, t.perusahaan_id,
         t.lat, t.lon, t.gps_akurasi, t.perbaikan_lat, t.perbaikan_lon, t.perbaikan_akurasi
  from public.insp_job_item i
  join public.insp_temuan t on t.id = i.temuan_id
  join public.insp_job j on j.id = t.job_id
  join public.area a on a.id = t.pic_area_id;

create or replace function public.insp_tambah_temuan(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := (p ->> 'client_id')::uuid; j public.insp_job; v_area int := (p ->> 'pic_area_id')::int; v_urut int; r record;
  v_lat float8 := nullif(p ->> 'lat', '')::float8; v_lon float8 := nullif(p ->> 'lon', '')::float8;
begin
  if not coalesce(public.is_she(), false) then raise exception 'Hanya tim SHE'; end if;
  select * into j from public.insp_job where id = (p ->> 'job_id')::uuid for update;
  if not found then raise exception 'Job tidak ditemukan'; end if;
  if exists (select 1 from public.insp_temuan where id = v_id) then return v_id; end if;
  if j.status <> 'berjalan' then raise exception 'Job ini sudah ditutup — catat temuan di job bulan terbaru'; end if;
  if length(trim(coalesce(p ->> 'lokasi', ''))) < 2 or length(trim(coalesce(p ->> 'deskripsi', ''))) < 5
     or length(trim(coalesce(p ->> 'rekomendasi', ''))) < 5 then raise exception 'Lengkapi lokasi, temuan dan rencana perbaikan'; end if;
  if not exists (select 1 from public.area where id = v_area and aktif) then raise exception 'Pilih PIC'; end if;
  if jsonb_array_length(coalesce(p -> 'foto', '[]')) = 0 then raise exception 'Foto temuan wajib'; end if;
  if v_lat is null or v_lon is null or v_lat not between -90 and 90 or v_lon not between -180 and 180 then raise exception 'Lokasi GPS wajib. Nyalakan GPS / izinkan lokasi lalu coba lagi'; end if;
  insert into public.insp_temuan (id, job_id, lokasi, perusahaan_id, departemen, deskripsi, rekomendasi, pic_area_id, due_date, foto, lat, lon, gps_akurasi, dibuat_oleh)
  values (v_id, j.id, trim(p ->> 'lokasi'), nullif(p ->> 'perusahaan_id', '')::int, nullif(trim(coalesce(p ->> 'departemen', '')), ''), trim(p ->> 'deskripsi'), trim(p ->> 'rekomendasi'),
          v_area, nullif(p ->> 'due_date', '')::date, p -> 'foto', v_lat, v_lon, nullif(p ->> 'gps_akurasi', '')::real, auth.uid());
  select coalesce(max(urut), 0) + 1 into v_urut from public.insp_job_item where job_id = j.id;
  insert into public.insp_job_item (job_id, temuan_id, urut) values (j.id, v_id, v_urut);
  insert into public.insp_log (temuan_id, oleh, aksi) values (v_id, public.insp_nama(), 'Temuan dicatat');
  for r in select user_id from public.area_pic where area_id = v_area and aktif loop
    insert into public.notif (user_id, judul, isi, href) values (r.user_id, 'Temuan inspeksi untuk Anda', left(trim(p ->> 'deskripsi'), 120), '/inspeksi/' || j.id);
  end loop;
  return v_id;
end $$;

create or replace function public.insp_selesaikan(p_id uuid, p_tindakan text, p_foto jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare t public.insp_temuan; nm text := public.insp_nama(); r record;
  v_lat float8 := nullif(p_foto -> 0 ->> 'lat', '')::float8; v_lon float8 := nullif(p_foto -> 0 ->> 'lon', '')::float8;
begin
  select * into t from public.insp_temuan where id = p_id for update;
  if not found or not (coalesce(public.is_she(), false) or public.insp_pic_area(t.pic_area_id)) then raise exception 'Tidak berhak'; end if;
  if t.status <> 'open' then raise exception 'Temuan ini sudah CLOSE'; end if;
  if length(trim(coalesce(p_tindakan, ''))) < 5 then raise exception 'Isi tindakan perbaikan'; end if;
  if jsonb_array_length(coalesce(p_foto, '[]')) = 0 then raise exception 'Foto hasil perbaikan wajib'; end if;
  if v_lat is null or v_lon is null then raise exception 'Lokasi GPS saat foto perbaikan wajib. Nyalakan GPS lalu ambil foto lagi'; end if;
  update public.insp_temuan set status = 'close', tindakan = trim(p_tindakan), foto_perbaikan = p_foto, perbaikan_oleh = nm, close_at = now(), catatan_buka = null,
    perbaikan_lat = v_lat, perbaikan_lon = v_lon, perbaikan_akurasi = nullif(p_foto -> 0 ->> 'akurasi', '')::real where id = p_id;
  insert into public.insp_log (temuan_id, oleh, aksi, catatan) values (p_id, nm, 'Perbaikan difoto — CLOSE', trim(p_tindakan));
  for r in select id from public.profiles where aktif and role in ('spv','staff_she') and id <> auth.uid() loop
    insert into public.notif (user_id, judul, isi, href) values (r.id, 'Temuan inspeksi CLOSE', nm || ' — ' || left(t.deskripsi, 100), '/inspeksi/' || t.job_id);
  end loop;
end $$;

do $do$
declare d text; baru text;
begin
  d := pg_get_functiondef('public.insp_buka_lagi'::regproc);
  baru := replace(d, 'foto_perbaikan = ''[]'', tindakan = null where id = p_id;', 'foto_perbaikan = ''[]'', tindakan = null, perbaikan_lat = null, perbaikan_lon = null, perbaikan_akurasi = null where id = p_id;');
  if baru = d then raise exception 'insp_buka_lagi tidak cocok — migrasi dihentikan'; end if;
  execute baru;
end $do$;

-- ===== 3. INSIDEN: titik lokasi kejadian =====
alter table public.investigasi add column if not exists lat float8, add column if not exists lon float8, add column if not exists gps_akurasi real, add column if not exists gps_at timestamptz;

create or replace function public.inv_set_gps(p_id uuid, p_lat float8, p_lon float8, p_akurasi real) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(public.is_she(), false) then raise exception 'Hanya tim SHE'; end if;
  if p_lat is null or p_lon is null or p_lat not between -90 and 90 or p_lon not between -180 and 180 then raise exception 'Koordinat GPS tidak valid'; end if;
  perform set_config('inv.rpc', '1', true);
  update public.investigasi set lat = p_lat, lon = p_lon, gps_akurasi = p_akurasi, gps_at = now() where id = p_id and status <> 'batal';
  if not found then raise exception 'Insiden tidak ditemukan'; end if;
  insert into public.inv_log (investigasi_id, oleh, aksi) values (p_id, public.insp_nama(), 'Titik lokasi GPS diperbarui');
end $$;

-- ===== 4. PETA: satu view untuk semua temuan ber-GPS (RLS tiap tabel tetap berlaku) =====
create or replace view public.v_peta with (security_invoker = true) as
select u.*, date_trunc('month', u.tgl at time zone 'Asia/Jakarta')::date as bulan
from (
  select h.asal as sumber, h.id::text as ref_id, h.nomor, coalesce(nullif(h.jenis_bahaya, ''), 'Temuan') as judul, h.deskripsi, a.nama as area,
         h.lat, h.lon, h.gps_akurasi as akurasi, h.tgl_temuan as tgl, (h.status = 'closed') as selesai, h.status,
         '/' || h.asal || '/' || h.id as href, h.foto -> 0 ->> 'path' as foto_path, 'hazard'::text as foto_bucket
  from public.hazard h join public.area a on a.id = h.area_id
  where h.lat is not null and h.lon is not null and h.status <> 'ditolak'
  union all
  select 'inspeksi', t.id::text, j.judul, t.lokasi, t.deskripsi, a.nama,
         t.lat, t.lon, t.gps_akurasi, t.created_at, (t.status = 'close'), t.status,
         '/inspeksi/' || t.job_id || '/t/' || t.id, t.foto -> 0 ->> 'path', 'inspeksi'
  from public.insp_temuan t join public.insp_job j on j.id = t.job_id join public.area a on a.id = t.pic_area_id
  where t.lat is not null and t.lon is not null
  union all
  select 'insiden', i.id::text, i.nomor, i.judul, i.deskripsi, coalesce(ar.nama, i.lokasi),
         i.lat, i.lon, i.gps_akurasi, ((i.tgl + coalesce(i.jam, time '00:00'))::timestamp at time zone 'Asia/Jakarta'), (i.status = 'selesai'), i.status,
         '/insiden/' || i.id, null::text, null::text
  from public.investigasi i left join public.area ar on ar.id = i.area_id
  where i.lat is not null and i.lon is not null and i.status <> 'batal'
) u;

revoke all on public.v_peta from anon;
grant select on public.v_peta to authenticated;
revoke execute on function public.insp_tambah_temuan(jsonb), public.insp_selesaikan(uuid,text,jsonb), public.inv_set_gps(uuid,float8,float8,real) from public, anon;
grant execute on function public.insp_tambah_temuan(jsonb), public.insp_selesaikan(uuid,text,jsonb), public.inv_set_gps(uuid,float8,float8,real) to authenticated;

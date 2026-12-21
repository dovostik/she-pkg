-- Inspeksi Bulanan (Safety Patrol / PICA)
-- Alur: SHE buat job per bulan → SHE + PIC area catat temuan per lokasi (+foto) → PIC foto perbaikan → CLOSE.
-- Temuan yang belum CLOSE otomatis terbawa ke urutan awal job bulan berikutnya.
-- Jalankan SEKALI di Supabase → SQL Editor. Hanya menambah tabel/fungsi baru, tidak mengubah data lama.
begin;

create table public.insp_job (
  id uuid primary key default gen_random_uuid(),
  periode date not null unique check (periode = date_trunc('month', periode)::date),
  judul text not null,
  status text not null default 'berjalan' check (status in ('berjalan','selesai')),
  lokasi_selesai jsonb not null default '[]'::jsonb,   -- area yang sudah diperiksa (termasuk tanpa temuan)
  dibuat_oleh uuid references public.profiles(id),
  created_at timestamptz not null default now()
);

create table public.insp_temuan (
  id uuid primary key default gen_random_uuid(),
  job_id uuid not null references public.insp_job(id),            -- job asal temuan
  lokasi text not null,
  departemen text,
  deskripsi text not null,
  rekomendasi text not null,
  pic_area_id int not null references public.area(id),
  due_date date,                                                  -- kosong = "Continue"
  foto jsonb not null default '[]'::jsonb,
  status text not null default 'open' check (status in ('open','close')),
  tindakan text,                                                  -- kolom AFTER
  foto_perbaikan jsonb not null default '[]'::jsonb,
  perbaikan_oleh text,
  close_at timestamptz,
  catatan_buka text,
  dibuat_oleh uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index insp_temuan_job on public.insp_temuan(job_id);
create index insp_temuan_buka on public.insp_temuan(status);

-- daftar temuan yang tampil di tiap job (termasuk bawaan bulan sebelumnya)
create table public.insp_job_item (
  job_id uuid not null references public.insp_job(id) on delete cascade,
  temuan_id uuid not null references public.insp_temuan(id) on delete cascade,
  bawaan boolean not null default false,
  urut int not null,
  primary key (job_id, temuan_id)
);

create table public.insp_log (
  id bigserial primary key,
  temuan_id uuid not null references public.insp_temuan(id) on delete cascade,
  at timestamptz not null default now(),
  oleh text, aksi text not null, catatan text, data jsonb
);

-- ===== hak akses =====
create or replace function public.insp_nama() returns text language sql stable security definer set search_path = public as $$
  select nama from public.profiles where id = auth.uid() $$;
create or replace function public.insp_aktif() returns boolean language sql stable security definer set search_path = public as $$
  select exists (select 1 from public.profiles where id = auth.uid() and aktif and role is not null) $$;
-- boleh kirim perbaikan: PIC area tsb, PIC SHE kontraktor pemilik area, atau tim SHE
create or replace function public.insp_pic_area(p_area int) returns boolean language sql stable security definer set search_path = public as $$
  select public.insp_aktif() and (
    exists (select 1 from public.area_pic ap where ap.area_id = p_area and ap.user_id = auth.uid() and ap.aktif)
    or exists (select 1 from public.area a join public.profiles p on p.perusahaan_id = a.perusahaan_id
               where a.id = p_area and p.id = auth.uid() and p.role = 'pic_kontraktor')) $$;
create or replace function public.insp_lihat_area(p_area int) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce(public.is_she(), false) or coalesce(public.my_role() = 'viewer', false) or public.insp_pic_area(p_area) $$;

alter table public.insp_job enable row level security;
alter table public.insp_temuan enable row level security;
alter table public.insp_job_item enable row level security;
alter table public.insp_log enable row level security;
-- hanya SELECT; semua perubahan lewat fungsi di bawah
create policy inspj_lihat on public.insp_job for select to authenticated using (public.insp_aktif());
create policy inspt_lihat on public.insp_temuan for select to authenticated using (public.insp_lihat_area(pic_area_id));
create policy inspi_lihat on public.insp_job_item for select to authenticated
  using (exists (select 1 from public.insp_temuan t where t.id = temuan_id));
create policy inspl_lihat on public.insp_log for select to authenticated
  using (exists (select 1 from public.insp_temuan t where t.id = temuan_id));
grant select on public.insp_job, public.insp_temuan, public.insp_job_item, public.insp_log to authenticated;

create or replace view public.v_insp_item with (security_invoker = true) as
  select i.job_id, i.bawaan, i.urut, t.id, t.job_id as job_asal, t.lokasi, t.departemen, t.deskripsi, t.rekomendasi, t.pic_area_id, t.due_date, t.foto, t.status,
         t.tindakan, t.foto_perbaikan, t.perbaikan_oleh, t.close_at, t.catatan_buka, t.created_at, a.nama as pic_nama, j.periode as periode_asal,
         public.insp_pic_area(t.pic_area_id) as saya_pic
  from public.insp_job_item i
  join public.insp_temuan t on t.id = i.temuan_id
  join public.insp_job j on j.id = t.job_id
  join public.area a on a.id = t.pic_area_id;
grant select on public.v_insp_item to authenticated;

-- ===== SHE: buat job bulanan + bawa temuan yang masih open =====
create or replace function public.insp_buat_job(p_periode date, p_judul text) returns uuid
language plpgsql security definer set search_path = public as $$
declare v_id uuid; v_per date := date_trunc('month', p_periode)::date; r record;
begin
  if not coalesce(public.is_she(), false) then raise exception 'Hanya tim SHE'; end if;
  if v_per is null or length(trim(coalesce(p_judul, ''))) < 3 then raise exception 'Isi bulan dan judul inspeksi'; end if;
  perform pg_advisory_xact_lock(hashtext('insp_buat_job'));
  if exists (select 1 from public.insp_job where periode >= v_per) then
    raise exception 'Sudah ada job untuk bulan ini atau bulan sesudahnya'; end if;
  update public.insp_job set status = 'selesai' where status = 'berjalan';
  insert into public.insp_job (periode, judul, dibuat_oleh) values (v_per, trim(p_judul), auth.uid()) returning id into v_id;
  insert into public.insp_job_item (job_id, temuan_id, bawaan, urut)
    select v_id, t.id, true, row_number() over (order by j.periode, t.created_at, t.id)
    from public.insp_temuan t join public.insp_job j on j.id = t.job_id where t.status = 'open';
  for r in select ap.user_id, count(*) as n from public.insp_job_item i join public.insp_temuan t on t.id = i.temuan_id
           join public.area_pic ap on ap.area_id = t.pic_area_id and ap.aktif where i.job_id = v_id group by ap.user_id loop
    insert into public.notif (user_id, judul, isi, href) values (r.user_id, r.n || ' temuan inspeksi belum selesai', 'Terbawa ke ' || trim(p_judul), '/inspeksi/' || v_id);
  end loop;
  return v_id;
end $$;

create or replace function public.insp_hapus_job(p_job uuid) returns void language plpgsql security definer set search_path = public as $$
declare j public.insp_job;
begin
  if not coalesce(public.my_role() in ('admin','spv'), false) then raise exception 'Hanya Admin / SPV SHE'; end if;
  select * into j from public.insp_job where id = p_job for update;
  if not found then raise exception 'Job tidak ditemukan'; end if;
  if exists (select 1 from public.insp_temuan where job_id = p_job) then raise exception 'Job sudah berisi temuan, tidak bisa dihapus'; end if;
  if exists (select 1 from public.insp_job where periode > j.periode) then raise exception 'Hanya job paling baru yang bisa dihapus'; end if;
  delete from public.insp_job where id = p_job;
  update public.insp_job set status = 'berjalan' where id = (select id from public.insp_job order by periode desc limit 1);
end $$;

create or replace function public.insp_lokasi(p_job uuid, p_lokasi text, p_selesai boolean) returns void
language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(public.is_she(), false) then raise exception 'Hanya tim SHE'; end if;
  if length(trim(coalesce(p_lokasi, ''))) < 2 then raise exception 'Isi nama lokasi'; end if;
  update public.insp_job set lokasi_selesai = (lokasi_selesai - trim(p_lokasi)) ||
    case when p_selesai then jsonb_build_array(trim(p_lokasi)) else '[]'::jsonb end
  where id = p_job and status = 'berjalan';
end $$;

-- ===== SHE: catat temuan (client_id mencegah dobel bila tombol diulang) =====
create or replace function public.insp_tambah_temuan(p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare v_id uuid := (p ->> 'client_id')::uuid; j public.insp_job; v_area int := (p ->> 'pic_area_id')::int; v_urut int; r record;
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
  insert into public.insp_temuan (id, job_id, lokasi, departemen, deskripsi, rekomendasi, pic_area_id, due_date, foto, dibuat_oleh)
  values (v_id, j.id, trim(p ->> 'lokasi'), nullif(trim(coalesce(p ->> 'departemen', '')), ''), trim(p ->> 'deskripsi'), trim(p ->> 'rekomendasi'),
          v_area, nullif(p ->> 'due_date', '')::date, p -> 'foto', auth.uid());
  select coalesce(max(urut), 0) + 1 into v_urut from public.insp_job_item where job_id = j.id;
  insert into public.insp_job_item (job_id, temuan_id, urut) values (j.id, v_id, v_urut);
  insert into public.insp_log (temuan_id, oleh, aksi) values (v_id, public.insp_nama(), 'Temuan dicatat');
  for r in select user_id from public.area_pic where area_id = v_area and aktif loop
    insert into public.notif (user_id, judul, isi, href) values (r.user_id, 'Temuan inspeksi untuk Anda', left(trim(p ->> 'deskripsi'), 120), '/inspeksi/' || j.id);
  end loop;
  return v_id;
end $$;

create or replace function public.insp_ubah_temuan(p_id uuid, p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare t public.insp_temuan;
begin
  if not coalesce(public.is_she(), false) then raise exception 'Hanya tim SHE'; end if;
  select * into t from public.insp_temuan where id = p_id for update;
  if not found or t.status <> 'open' then raise exception 'Hanya temuan Open yang bisa diubah'; end if;
  if length(trim(coalesce(p ->> 'deskripsi', ''))) < 5 or length(trim(coalesce(p ->> 'rekomendasi', ''))) < 5 then raise exception 'Lengkapi temuan dan rencana perbaikan'; end if;
  update public.insp_temuan set deskripsi = trim(p ->> 'deskripsi'), rekomendasi = trim(p ->> 'rekomendasi'),
    pic_area_id = (p ->> 'pic_area_id')::int, due_date = nullif(p ->> 'due_date', '')::date where id = p_id;
  insert into public.insp_log (temuan_id, oleh, aksi, data) values (p_id, public.insp_nama(), 'Temuan diubah', to_jsonb(t) - 'foto' - 'foto_perbaikan');
end $$;

create or replace function public.insp_hapus_temuan(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if not coalesce(public.is_she(), false) then raise exception 'Hanya tim SHE'; end if;
  -- hanya salah input: masih open, job masih berjalan, belum terbawa ke bulan lain
  delete from public.insp_temuan t where t.id = p_id and t.status = 'open'
    and exists (select 1 from public.insp_job j where j.id = t.job_id and j.status = 'berjalan');
  if not found then raise exception 'Temuan ini tidak bisa dihapus'; end if;
end $$;

-- ===== PIC: foto hasil perbaikan → CLOSE =====
create or replace function public.insp_selesaikan(p_id uuid, p_tindakan text, p_foto jsonb) returns void
language plpgsql security definer set search_path = public as $$
declare t public.insp_temuan; nm text := public.insp_nama(); r record;
begin
  select * into t from public.insp_temuan where id = p_id for update;
  if not found or not (coalesce(public.is_she(), false) or public.insp_pic_area(t.pic_area_id)) then raise exception 'Tidak berhak'; end if;
  if t.status <> 'open' then raise exception 'Temuan ini sudah CLOSE'; end if;
  if length(trim(coalesce(p_tindakan, ''))) < 5 then raise exception 'Isi tindakan perbaikan'; end if;
  if jsonb_array_length(coalesce(p_foto, '[]')) = 0 then raise exception 'Foto hasil perbaikan wajib'; end if;
  update public.insp_temuan set status = 'close', tindakan = trim(p_tindakan), foto_perbaikan = p_foto, perbaikan_oleh = nm, close_at = now(), catatan_buka = null where id = p_id;
  insert into public.insp_log (temuan_id, oleh, aksi, catatan) values (p_id, nm, 'Perbaikan difoto — CLOSE', trim(p_tindakan));
  for r in select id from public.profiles where aktif and role in ('spv','staff_she') and id <> auth.uid() loop
    insert into public.notif (user_id, judul, isi, href) values (r.id, 'Temuan inspeksi CLOSE', nm || ' — ' || left(t.deskripsi, 100), '/inspeksi/' || t.job_id);
  end loop;
end $$;

-- ===== SHE: perbaikan belum sesuai → Open lagi =====
create or replace function public.insp_buka_lagi(p_id uuid, p_alasan text) returns void language plpgsql security definer set search_path = public as $$
declare t public.insp_temuan; r record; v_job uuid; v_urut int;
begin
  if not coalesce(public.is_she(), false) then raise exception 'Hanya tim SHE'; end if;
  if length(trim(coalesce(p_alasan, ''))) < 5 then raise exception 'Isi apa yang belum sesuai'; end if;
  select * into t from public.insp_temuan where id = p_id for update;
  if not found or t.status <> 'close' then raise exception 'Temuan belum CLOSE'; end if;
  update public.insp_temuan set status = 'open', close_at = null, catatan_buka = trim(p_alasan), foto_perbaikan = '[]', tindakan = null where id = p_id;
  insert into public.insp_log (temuan_id, oleh, aksi, catatan, data) values (p_id, public.insp_nama(), 'Dibuka lagi', trim(p_alasan),
    jsonb_build_object('foto_perbaikan', t.foto_perbaikan, 'tindakan', t.tindakan));
  -- bila job bulan baru sudah dibuat, masukkan temuan ini ke sana
  select id into v_job from public.insp_job where status = 'berjalan' order by periode desc limit 1;
  if v_job is not null and v_job <> t.job_id then
    select coalesce(min(urut), 1) - 1 into v_urut from public.insp_job_item where job_id = v_job;
    insert into public.insp_job_item (job_id, temuan_id, bawaan, urut) values (v_job, p_id, true, v_urut) on conflict do nothing;
  end if;
  for r in select user_id from public.area_pic where area_id = t.pic_area_id and aktif loop
    insert into public.notif (user_id, judul, isi, href) values (r.user_id, 'Perbaikan inspeksi belum sesuai', trim(p_alasan), '/inspeksi/' || coalesce(v_job, t.job_id));
  end loop;
end $$;

revoke execute on function public.insp_buat_job(date,text), public.insp_hapus_job(uuid), public.insp_lokasi(uuid,text,boolean), public.insp_tambah_temuan(jsonb),
  public.insp_ubah_temuan(uuid,jsonb), public.insp_hapus_temuan(uuid), public.insp_selesaikan(uuid,text,jsonb), public.insp_buka_lagi(uuid,text) from public, anon;
grant execute on function public.insp_buat_job(date,text), public.insp_hapus_job(uuid), public.insp_lokasi(uuid,text,boolean), public.insp_tambah_temuan(jsonb),
  public.insp_ubah_temuan(uuid,jsonb), public.insp_hapus_temuan(uuid), public.insp_selesaikan(uuid,text,jsonb), public.insp_buka_lagi(uuid,text) to authenticated;

revoke execute on function public.insp_nama(), public.insp_aktif(), public.insp_pic_area(int), public.insp_lihat_area(int) from public, anon;
grant execute on function public.insp_nama(), public.insp_aktif(), public.insp_pic_area(int), public.insp_lihat_area(int) to authenticated;
revoke all on public.insp_job, public.insp_temuan, public.insp_job_item, public.insp_log, public.v_insp_item from anon;

-- ===== penyimpanan foto =====
insert into storage.buckets (id, name, public) values ('inspeksi', 'inspeksi', false) on conflict (id) do nothing;
create policy insp_foto_unggah on storage.objects for insert to authenticated with check (
  bucket_id = 'inspeksi' and (coalesce(public.is_she(), false) or (
    split_part(name, '/', 1) = 'perbaikan' and exists (select 1 from public.insp_temuan t
      where t.id::text = split_part(name, '/', 2) and t.status = 'open' and public.insp_pic_area(t.pic_area_id)))));
create policy insp_foto_lihat on storage.objects for select to authenticated using (
  bucket_id = 'inspeksi' and (coalesce(public.is_she(), false) or coalesce(public.my_role() = 'viewer', false)
    or exists (select 1 from public.insp_temuan t where t.id::text = split_part(name, '/', 2))));
commit;

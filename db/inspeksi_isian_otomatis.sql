-- v54: Perusahaan dipisah dari Departemen pada temuan inspeksi (jalankan setelah inspeksi_bulanan.sql)
alter table public.insp_temuan add column if not exists perusahaan_id int references public.perusahaan(id);

create or replace view public.v_insp_item with (security_invoker = true) as
  select i.job_id, i.bawaan, i.urut, t.id, t.job_id as job_asal, t.lokasi, t.departemen, t.deskripsi, t.rekomendasi, t.pic_area_id, t.due_date, t.foto, t.status,
         t.tindakan, t.foto_perbaikan, t.perbaikan_oleh, t.close_at, t.catatan_buka, t.created_at, a.nama as pic_nama, j.periode as periode_asal,
         public.insp_pic_area(t.pic_area_id) as saya_pic, t.perusahaan_id
  from public.insp_job_item i
  join public.insp_temuan t on t.id = i.temuan_id
  join public.insp_job j on j.id = t.job_id
  join public.area a on a.id = t.pic_area_id;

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
  insert into public.insp_temuan (id, job_id, lokasi, perusahaan_id, departemen, deskripsi, rekomendasi, pic_area_id, due_date, foto, dibuat_oleh)
  values (v_id, j.id, trim(p ->> 'lokasi'), nullif(p ->> 'perusahaan_id', '')::int, nullif(trim(coalesce(p ->> 'departemen', '')), ''), trim(p ->> 'deskripsi'), trim(p ->> 'rekomendasi'),
          v_area, nullif(p ->> 'due_date', '')::date, p -> 'foto', auth.uid());
  select coalesce(max(urut), 0) + 1 into v_urut from public.insp_job_item where job_id = j.id;
  insert into public.insp_job_item (job_id, temuan_id, urut) values (j.id, v_id, v_urut);
  insert into public.insp_log (temuan_id, oleh, aksi) values (v_id, public.insp_nama(), 'Temuan dicatat');
  for r in select user_id from public.area_pic where area_id = v_area and aktif loop
    insert into public.notif (user_id, judul, isi, href) values (r.user_id, 'Temuan inspeksi untuk Anda', left(trim(p ->> 'deskripsi'), 120), '/inspeksi/' || j.id);
  end loop;
  return v_id;
end $$;


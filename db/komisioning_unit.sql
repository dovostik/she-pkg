-- Komisioning unit (kendaraan / alat berat / mesin) — SHE-FO-020/021/038/040/043 & SHE.017
-- Alur: PIC (SHE kontraktor / HRGA owner) ajukan → tim SHE inspeksi ceklis (gagal wajib foto) → lolos (stiker + QR)
--       atau perlu perbaikan → PIC foto hasil perbaikan → SHE cek ulang item yang gagal → … sampai lolos. Semua tercatat.

create table if not exists public.kom_form (
  kode text primary key, nama text not null, no_form text, judul text, warna jsonb not null default '[]',
  items jsonb not null, urut int not null default 0, aktif boolean not null default true
);

create table if not exists public.kom (
  id uuid primary key default gen_random_uuid(),
  nomor text unique not null,
  perusahaan_id int not null references public.perusahaan(id),
  form_kode text not null references public.kom_form(kode),
  unit_kode text not null, unit_id int references public.unit(id),
  jenis_unit text, type_unit text, tahun_buat int, warna text, no_rangka text, no_mesin text,
  foto_unit text not null, catatan text,
  status text not null default 'diajukan' check (status in ('diajukan','inspeksi','perlu_perbaikan','perbaikan_dikirim','lolos','dicabut','batal')),
  putaran int not null default 0,
  pengaju uuid references public.profiles(id) default auth.uid(), pengaju_nama text,
  lolos_at timestamptz, lolos_oleh uuid references public.profiles(id), lolos_nama text,
  nomor_stiker text unique, token_qr text unique,
  dicabut_at timestamptz, dicabut_oleh uuid references public.profiles(id), dicabut_alasan text, batal_alasan text,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create unique index if not exists kom_satu_proses on public.kom (unit_kode) where status in ('diajukan','inspeksi','perlu_perbaikan','perbaikan_dikirim');
create unique index if not exists kom_satu_lolos on public.kom (unit_kode) where status = 'lolos';
create index if not exists kom_perusahaan on public.kom (perusahaan_id, status);

create table if not exists public.kom_item (
  id bigserial primary key,
  kom_id uuid not null references public.kom(id) on delete cascade,
  urut int not null, sec text, ref text, item text not null,
  hasil text check (hasil is null or hasil in ('pass','fail','na')),
  komentar text, putaran_cek int, temuan boolean not null default false, pernah_gagal boolean not null default false,
  perbaikan_ket text, perbaikan_at timestamptz,
  updated_at timestamptz, oleh uuid
);
create index if not exists kom_item_kom on public.kom_item (kom_id, urut);

create table if not exists public.kom_foto (
  id uuid primary key default gen_random_uuid(),
  kom_id uuid not null references public.kom(id) on delete cascade,
  item_id bigint references public.kom_item(id) on delete cascade,
  jenis text not null check (jenis in ('temuan','perbaikan','unit','lain')),
  putaran int not null default 0,
  data text not null, keterangan text,
  oleh uuid default auth.uid(), oleh_nama text, at timestamptz not null default now(), dihapus_at timestamptz
);
create index if not exists kom_foto_kom on public.kom_foto (kom_id, item_id);

create table if not exists public.kom_inspeksi (
  id uuid primary key default gen_random_uuid(),
  kom_id uuid not null references public.kom(id) on delete cascade,
  putaran int not null, mulai_at timestamptz not null default now(), selesai_at timestamptz,
  petugas uuid references public.profiles(id), petugas_nama text, tim jsonb not null default '[]', lokasi text,
  hasil text check (hasil is null or hasil in ('lolos','gagal')), jml_pass int, jml_fail int, jml_na int,
  rekomendasi text, ttd_petugas text, wakil_nama text, ttd_wakil text, snapshot jsonb,
  unique (kom_id, putaran)
);

create table if not exists public.kom_log (
  id bigserial primary key,
  kom_id uuid not null references public.kom(id) on delete cascade,
  at timestamptz not null default now(), oleh text, aksi text not null, catatan text, data jsonb
);

-- ===== akses =====
create or replace function public.kom_owner(p_perusahaan int) returns boolean language sql stable security definer set search_path = public as $$
  select coalesce((select jenis = 'owner' from public.perusahaan where id = p_perusahaan), false) $$;
create or replace function public.kom_boleh(p_perusahaan int) returns boolean language sql stable security definer set search_path = public as $$
  select public.is_she()
      or (public.my_role() = 'pic_kontraktor' and public.my_perusahaan() = p_perusahaan)
      or (public.my_role() = 'pic_hrga' and public.kom_owner(p_perusahaan)) $$;
create or replace function public.kom_boleh_lihat(p_perusahaan int) returns boolean language sql stable security definer set search_path = public as $$
  select public.kom_boleh(p_perusahaan) or public.my_role() = 'viewer' $$;

alter table public.kom_form enable row level security;
alter table public.kom enable row level security;
alter table public.kom_item enable row level security;
alter table public.kom_foto enable row level security;
alter table public.kom_inspeksi enable row level security;
alter table public.kom_log enable row level security;
create policy kom_form_baca on public.kom_form for select to authenticated using (true);
create policy kom_baca on public.kom for select to authenticated using (public.kom_boleh_lihat(perusahaan_id));
create policy kom_item_baca on public.kom_item for select to authenticated using (exists (select 1 from public.kom k where k.id = kom_id and public.kom_boleh_lihat(k.perusahaan_id)));
create policy kom_foto_baca on public.kom_foto for select to authenticated using (dihapus_at is null and exists (select 1 from public.kom k where k.id = kom_id and public.kom_boleh_lihat(k.perusahaan_id)));
create policy kom_insp_baca on public.kom_inspeksi for select to authenticated using (exists (select 1 from public.kom k where k.id = kom_id and public.kom_boleh_lihat(k.perusahaan_id)));
create policy kom_log_baca on public.kom_log for select to authenticated using (exists (select 1 from public.kom k where k.id = kom_id and public.kom_boleh_lihat(k.perusahaan_id)));
revoke insert, update on public.kom, public.kom_item, public.kom_foto, public.kom_inspeksi, public.kom_log, public.kom_form from anon, authenticated;

create or replace function public.kom_nama() returns text language sql stable security definer set search_path = public as $$
  select coalesce((select nama from public.profiles where id = auth.uid()), 'sistem') $$;

-- notifikasi ke pengaju + PIC perusahaan unit (kontraktor) / PIC HRGA (owner)
create or replace function public.kom_notif_pic(p_kom uuid, p_judul text, p_isi text) returns void language plpgsql security definer set search_path = public as $$
declare k public.kom;
begin
  select * into k from public.kom where id = p_kom;
  insert into public.notif (user_id, judul, isi, href)
  select distinct p.id, p_judul, p_isi, '/komisioning/' || k.id from public.profiles p
  where p.aktif and p.status = 'aktif' and (p.id = k.pengaju
     or (p.role = 'pic_kontraktor' and p.perusahaan_id = k.perusahaan_id)
     or (p.role = 'pic_hrga' and public.kom_owner(k.perusahaan_id)));
end $$;

-- ===== PIC: ajukan =====
create or replace function public.kom_ajukan(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare per int := (p ->> 'perusahaan_id')::int; f public.kom_form; uk text := upper(regexp_replace(trim(coalesce(p ->> 'unit_kode', '')), '\s+', ' ', 'g')); k public.kom; uid int; nm text := public.kom_nama();
begin
  if per is null or not exists (select 1 from public.perusahaan where id = per) then raise exception 'Pilih perusahaan pemilik unit'; end if;
  if not public.kom_boleh(per) then raise exception 'Anda tidak berhak mengajukan komisioning untuk perusahaan ini'; end if;
  select * into f from public.kom_form where kode = p ->> 'form_kode' and aktif;
  if not found then raise exception 'Pilih jenis form komisioning'; end if;
  if length(uk) < 2 then raise exception 'Isi nomor lambung / kode unit'; end if;
  if coalesce(p ->> 'foto_unit', '') !~ '^data:image/(jpeg|png|webp);base64,' then raise exception 'Foto unit wajib (tampak depan / samping dengan nomor lambung terlihat)'; end if;
  if exists (select 1 from public.kom where unit_kode = uk and status in ('diajukan','inspeksi','perlu_perbaikan','perbaikan_dikirim')) then raise exception 'Unit % masih dalam proses komisioning — lanjutkan pengajuan yang ada', uk; end if;
  if exists (select 1 from public.kom where unit_kode = uk and status = 'lolos') then raise exception 'Unit % sudah lolos komisioning. Minta tim SHE mencabut bila perlu komisioning ulang', uk; end if;
  insert into public.unit (kode, jenis, merk_tipe, perusahaan_id) values (uk, nullif(p ->> 'jenis_unit', ''), nullif(trim(coalesce(p ->> 'type_unit', '')), ''), per) on conflict (kode) do nothing;
  select id into uid from public.unit where kode = uk;
  insert into public.kom (nomor, perusahaan_id, form_kode, unit_kode, unit_id, jenis_unit, type_unit, tahun_buat, warna, no_rangka, no_mesin, foto_unit, catatan, pengaju_nama)
  values (public.next_nomor('KOM'), per, f.kode, uk, uid, nullif(p ->> 'jenis_unit', ''), nullif(trim(coalesce(p ->> 'type_unit', '')), ''), nullif(p ->> 'tahun_buat', '')::int,
    nullif(trim(coalesce(p ->> 'warna', '')), ''), nullif(upper(trim(coalesce(p ->> 'no_rangka', ''))), ''), nullif(upper(trim(coalesce(p ->> 'no_mesin', ''))), ''), p ->> 'foto_unit', nullif(trim(coalesce(p ->> 'catatan', '')), ''), nm)
  returning * into k;
  insert into public.kom_item (kom_id, urut, sec, ref, item)
  select k.id, o.n, o.x ->> 'sec', o.x ->> 'ref', o.x ->> 'item' from jsonb_array_elements(f.items) with ordinality as o(x, n);
  insert into public.kom_log (kom_id, oleh, aksi, catatan) values (k.id, nm, 'Diajukan', f.nama || ' · ' || uk);
  perform public.notif_she('Pengajuan komisioning ' || uk, (select nama from public.perusahaan where id = per) || ' · ' || f.nama || ' · ' || k.nomor, '/komisioning/' || k.id);
  return jsonb_build_object('id', k.id, 'nomor', k.nomor);
end $$;

create or replace function public.kom_batal(p_id uuid, p_alasan text) returns void language plpgsql security definer set search_path = public as $$
declare k public.kom;
begin
  select * into k from public.kom where id = p_id for update;
  if not found or not public.kom_boleh(k.perusahaan_id) then raise exception 'Tidak berhak'; end if;
  if k.status not in ('diajukan','perlu_perbaikan','perbaikan_dikirim') then raise exception 'Pengajuan pada status ini tidak bisa dibatalkan'; end if;
  if length(trim(coalesce(p_alasan, ''))) < 3 then raise exception 'Isi alasan pembatalan'; end if;
  update public.kom set status = 'batal', batal_alasan = trim(p_alasan), updated_at = now() where id = p_id;
  insert into public.kom_log (kom_id, oleh, aksi, catatan) values (p_id, public.kom_nama(), 'Dibatalkan', trim(p_alasan));
end $$;

-- ===== SHE: inspeksi =====
create or replace function public.kom_mulai(p_id uuid) returns int language plpgsql security definer set search_path = public as $$
declare k public.kom; n int;
begin
  if not public.is_she() then raise exception 'Inspeksi komisioning hanya oleh tim SHE'; end if;
  select * into k from public.kom where id = p_id for update;
  if not found then raise exception 'Pengajuan tidak ditemukan'; end if;
  if k.status = 'inspeksi' then return k.putaran; end if;
  if k.status not in ('diajukan','perlu_perbaikan','perbaikan_dikirim') then raise exception 'Unit tidak sedang menunggu inspeksi'; end if;
  n := k.putaran + 1;
  update public.kom set status = 'inspeksi', putaran = n, updated_at = now() where id = p_id;
  if n > 1 then update public.kom_item set hasil = null where kom_id = p_id and temuan; end if;
  insert into public.kom_inspeksi (kom_id, putaran, petugas, petugas_nama) values (p_id, n, auth.uid(), public.kom_nama()) on conflict (kom_id, putaran) do nothing;
  insert into public.kom_log (kom_id, oleh, aksi) values (p_id, public.kom_nama(), case when n = 1 then 'Inspeksi dimulai' else 'Cek ulang ke-' || (n - 1) || ' dimulai' end);
  return n;
end $$;

create or replace function public.kom_item_isi(p_item bigint, p_hasil text, p_komentar text) returns void language plpgsql security definer set search_path = public as $$
declare i public.kom_item; k public.kom;
begin
  if not public.is_she() then raise exception 'Hanya tim SHE'; end if;
  select * into i from public.kom_item where id = p_item for update;
  select * into k from public.kom where id = i.kom_id;
  if k.status <> 'inspeksi' then raise exception 'Mulai inspeksi dulu'; end if;
  if p_hasil is not null and p_hasil not in ('pass','fail','na') then raise exception 'Hasil tidak valid'; end if;
  update public.kom_item set hasil = p_hasil, komentar = nullif(trim(coalesce(p_komentar, '')), ''), putaran_cek = k.putaran,
    temuan = (p_hasil = 'fail'), pernah_gagal = pernah_gagal or p_hasil = 'fail', updated_at = now(), oleh = auth.uid() where id = p_item;
end $$;

create or replace function public.kom_foto_tambah(p_kom uuid, p_item bigint, p_jenis text, p_data text, p_ket text default null) returns uuid language plpgsql security definer set search_path = public as $$
declare k public.kom; fid uuid;
begin
  select * into k from public.kom where id = p_kom;
  if not found then raise exception 'Pengajuan tidak ditemukan'; end if;
  if coalesce(p_data, '') !~ '^data:image/(jpeg|png|webp);base64,' or length(p_data) > 2500000 then raise exception 'Foto tidak valid / terlalu besar'; end if;
  if p_item is not null and not exists (select 1 from public.kom_item where id = p_item and kom_id = p_kom) then raise exception 'Item tidak cocok'; end if;
  if p_jenis = 'temuan' then
    if not public.is_she() or k.status <> 'inspeksi' then raise exception 'Foto temuan diambil tim SHE saat inspeksi'; end if;
  elsif p_jenis = 'perbaikan' then
    if not public.kom_boleh(k.perusahaan_id) or k.status <> 'perlu_perbaikan' then raise exception 'Foto perbaikan dikirim PIC saat status perlu perbaikan'; end if;
    if not exists (select 1 from public.kom_item where id = p_item and temuan) then raise exception 'Item ini bukan temuan'; end if;
  elsif p_jenis = 'lain' then
    if not public.kom_boleh(k.perusahaan_id) or k.status in ('lolos','dicabut','batal') then raise exception 'Tidak berhak'; end if;
  else raise exception 'Jenis foto tidak valid'; end if;
  insert into public.kom_foto (kom_id, item_id, jenis, putaran, data, keterangan, oleh_nama) values (p_kom, p_item, p_jenis, k.putaran, p_data, nullif(trim(coalesce(p_ket, '')), ''), public.kom_nama())
  returning id into fid;
  return fid;
end $$;

create or replace function public.kom_foto_hapus(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
declare f public.kom_foto; k public.kom;
begin
  select * into f from public.kom_foto where id = p_id;
  select * into k from public.kom where id = f.kom_id;
  if f.oleh is distinct from auth.uid() and not public.is_she() then raise exception 'Hanya pengunggah yang bisa menghapus foto'; end if;
  if not ((f.jenis = 'temuan' and k.status = 'inspeksi') or (f.jenis = 'perbaikan' and k.status = 'perlu_perbaikan') or (f.jenis = 'lain' and k.status not in ('lolos','dicabut','batal')))
     or f.putaran <> k.putaran then raise exception 'Foto sudah terkunci di riwayat'; end if;
  update public.kom_foto set dihapus_at = now() where id = p_id;
end $$;

create or replace function public.kom_selesai(p_id uuid, p jsonb)
 RETURNS text
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
declare k public.kom; kosong int; tanpa_foto text; np int; nf int; nn int; v_hasil text; stk text; kd text; th int := extract(year from now() at time zone 'Asia/Jakarta'); v_urut int; nm text := public.kom_nama(); snap jsonb;
begin
  if not public.is_she() then raise exception 'Hanya tim SHE'; end if;
  select * into k from public.kom where id = p_id for update;
  if k.status <> 'inspeksi' then raise exception 'Inspeksi belum dimulai'; end if;
  select count(*) into kosong from public.kom_item where kom_id = p_id and hasil is null;
  if kosong > 0 then raise exception 'Masih ada % item yang belum dicek', kosong; end if;
  select string_agg(i.ref || ' ' || left(i.item, 40), '; ') into tanpa_foto from public.kom_item i
   where i.kom_id = p_id and i.hasil = 'fail' and not exists (select 1 from public.kom_foto f where f.item_id = i.id and f.jenis = 'temuan' and f.putaran = k.putaran and f.dihapus_at is null);
  if tanpa_foto is not null then raise exception 'Item gagal wajib difoto sebagai bukti: %', tanpa_foto; end if;
  if coalesce(p ->> 'ttd_petugas', '') !~ '^data:image/png;base64,' then raise exception 'Tanda tangan petugas komisioning wajib'; end if;
  select count(*) filter (where ki.hasil = 'pass'), count(*) filter (where ki.hasil = 'fail'), count(*) filter (where ki.hasil = 'na') into np, nf, nn from public.kom_item ki where ki.kom_id = p_id;
  v_hasil := case when nf = 0 then 'lolos' else 'gagal' end;
  select jsonb_agg(jsonb_build_object('ref', ki.ref, 'item', ki.item, 'hasil', ki.hasil, 'komentar', ki.komentar, 'dicek', ki.putaran_cek = k.putaran) order by ki.urut) into snap from public.kom_item ki where ki.kom_id = p_id;
  update public.kom_inspeksi set selesai_at = now(), petugas = auth.uid(), petugas_nama = nm, tim = coalesce(p -> 'tim', '[]'), lokasi = nullif(trim(coalesce(p ->> 'lokasi', '')), ''),
    hasil = v_hasil, jml_pass = np, jml_fail = nf, jml_na = nn, rekomendasi = nullif(trim(coalesce(p ->> 'rekomendasi', '')), ''),
    ttd_petugas = p ->> 'ttd_petugas', wakil_nama = nullif(trim(coalesce(p ->> 'wakil_nama', '')), ''), ttd_wakil = case when coalesce(p ->> 'ttd_wakil', '') ~ '^data:image/png;base64,' then p ->> 'ttd_wakil' end, snapshot = snap
  where kom_id = p_id and putaran = k.putaran;
  if v_hasil = 'lolos' then
    select coalesce(kode, 'X') into kd from public.perusahaan where id = k.perusahaan_id;
    perform pg_advisory_xact_lock(hashtext('kom-stiker:' || kd || th));
    select coalesce(max(split_part(nomor_stiker, '/', 4)::int), 0) + 1 into v_urut from public.kom where nomor_stiker like 'LK/' || kd || '/' || th || '/%';
    stk := 'LK/' || kd || '/' || th || '/' || lpad(v_urut::text, 4, '0');
    update public.kom set status = 'lolos', lolos_at = now(), lolos_oleh = auth.uid(), lolos_nama = nm, nomor_stiker = stk, token_qr = encode(extensions.gen_random_bytes(12), 'hex'), updated_at = now() where id = p_id;
    insert into public.kom_log (kom_id, oleh, aksi, catatan, data) values (p_id, nm, 'LOLOS komisioning', stk, jsonb_build_object('putaran', k.putaran, 'pass', np, 'na', nn));
    perform public.kom_notif_pic(p_id, 'Unit ' || k.unit_kode || ' LOLOS komisioning', 'Nomor stiker ' || stk || ' · ' || k.nomor);
  else
    update public.kom set status = 'perlu_perbaikan', updated_at = now() where id = p_id;
    insert into public.kom_log (kom_id, oleh, aksi, catatan, data) values (p_id, nm, case when k.putaran = 1 then 'Tidak lolos — ' else 'Cek ulang: masih tidak lolos — ' end || nf || ' temuan', null, jsonb_build_object('putaran', k.putaran, 'fail', nf));
    perform public.kom_notif_pic(p_id, 'Unit ' || k.unit_kode || ' belum lolos komisioning', nf || ' temuan perlu diperbaiki — kirim foto hasil perbaikan · ' || k.nomor);
  end if;
  return v_hasil;
end $function$;

-- ===== PIC: kirim hasil perbaikan =====
create or replace function public.kom_kirim_perbaikan(p_id uuid, p jsonb) returns void language plpgsql security definer set search_path = public as $$
declare k public.kom; x jsonb; kurang text; nm text := public.kom_nama();
begin
  select * into k from public.kom where id = p_id for update;
  if not found or not public.kom_boleh(k.perusahaan_id) then raise exception 'Tidak berhak'; end if;
  if k.status <> 'perlu_perbaikan' then raise exception 'Tidak ada temuan yang menunggu perbaikan'; end if;
  for x in select * from jsonb_array_elements(coalesce(p -> 'items', '[]')) loop
    update public.kom_item set perbaikan_ket = nullif(trim(coalesce(x ->> 'ket', '')), ''), perbaikan_at = now() where id = (x ->> 'id')::bigint and kom_id = p_id and temuan;
  end loop;
  select string_agg(i.ref || ' ' || left(i.item, 40), '; ') into kurang from public.kom_item i
   where i.kom_id = p_id and i.temuan and not exists (select 1 from public.kom_foto f where f.item_id = i.id and f.jenis = 'perbaikan' and f.putaran = k.putaran and f.dihapus_at is null);
  if kurang is not null then raise exception 'Foto hasil perbaikan wajib untuk setiap temuan: %', kurang; end if;
  update public.kom set status = 'perbaikan_dikirim', updated_at = now() where id = p_id;
  insert into public.kom_log (kom_id, oleh, aksi, catatan) values (p_id, nm, 'Hasil perbaikan dikirim', nullif(trim(coalesce(p ->> 'catatan', '')), ''));
  perform public.notif_she('Perbaikan komisioning ' || k.unit_kode || ' dikirim', nm || ' — siap dicek ulang · ' || k.nomor, '/komisioning/' || k.id);
end $$;

-- ===== SHE: cabut (wajib komisioning ulang) =====
create or replace function public.kom_cabut(p_id uuid, p_alasan text) returns void language plpgsql security definer set search_path = public as $$
declare k public.kom;
begin
  if not public.is_she() then raise exception 'Hanya tim SHE'; end if;
  select * into k from public.kom where id = p_id for update;
  if k.status <> 'lolos' then raise exception 'Hanya komisioning yang lolos yang bisa dicabut'; end if;
  if length(trim(coalesce(p_alasan, ''))) < 5 then raise exception 'Isi alasan pencabutan (temuan inspeksi)'; end if;
  update public.kom set status = 'dicabut', dicabut_at = now(), dicabut_oleh = auth.uid(), dicabut_alasan = trim(p_alasan), updated_at = now() where id = p_id;
  insert into public.kom_log (kom_id, oleh, aksi, catatan) values (p_id, public.kom_nama(), 'Stiker dicabut — wajib komisioning ulang', trim(p_alasan));
  perform public.kom_notif_pic(p_id, 'Stiker komisioning ' || k.unit_kode || ' DICABUT', trim(p_alasan) || ' — ajukan komisioning ulang setelah diperbaiki');
end $$;

-- ===== publik: cek stiker via QR =====
create or replace function public.kom_cek(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare k public.kom;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{24}$' then raise exception 'QR tidak valid'; end if;
  select * into k from public.kom where token_qr = p_token;
  if not found then raise exception 'Stiker tidak terdaftar'; end if;
  return jsonb_build_object('nomor_stiker', k.nomor_stiker, 'nomor', k.nomor, 'unit_kode', k.unit_kode, 'jenis_unit', k.jenis_unit, 'type_unit', k.type_unit, 'tahun_buat', k.tahun_buat,
    'perusahaan', (select nama from public.perusahaan where id = k.perusahaan_id), 'form', (select nama from public.kom_form where kode = k.form_kode),
    'status', k.status, 'lolos_at', k.lolos_at, 'lolos_nama', k.lolos_nama, 'dicabut_at', k.dicabut_at, 'dicabut_alasan', k.dicabut_alasan, 'foto_unit', k.foto_unit);
end $$;

revoke execute on function public.kom_ajukan(jsonb), public.kom_batal(uuid, text), public.kom_mulai(uuid), public.kom_item_isi(bigint, text, text), public.kom_foto_tambah(uuid, bigint, text, text, text),
  public.kom_foto_hapus(uuid), public.kom_selesai(uuid, jsonb), public.kom_kirim_perbaikan(uuid, jsonb), public.kom_cabut(uuid, text), public.kom_notif_pic(uuid, text, text) from public, anon;
grant execute on function public.kom_ajukan(jsonb), public.kom_batal(uuid, text), public.kom_mulai(uuid), public.kom_item_isi(bigint, text, text), public.kom_foto_tambah(uuid, bigint, text, text, text),
  public.kom_foto_hapus(uuid), public.kom_selesai(uuid, jsonb), public.kom_kirim_perbaikan(uuid, jsonb), public.kom_cabut(uuid, text) to authenticated;
revoke execute on function public.kom_notif_pic(uuid, text, text) from authenticated;
grant execute on function public.kom_cek(text) to anon, authenticated;

-- peran PIC HRGA di persetujuan akun
create or replace function public.setujui_akun(p_id uuid, p_role text, p_jabatan text, p_karyawan uuid, p_perusahaan integer) returns void language plpgsql security definer set search_path to 'public' as $function$
begin
  if coalesce(public.my_role(),'') not in ('spv','admin') then raise exception 'Hanya SPV atau Admin yang bisa menyetujui akun'; end if;
  if p_role not in ('admin','spv','staff_she','pic_kontraktor','pic_hrga','gudang','pengawas','pekerja','viewer') then raise exception 'Peran tidak dikenal'; end if;
  if p_role = 'admin' and public.my_role() <> 'admin' then raise exception 'Hanya Admin yang bisa memberi peran Admin'; end if;
  if p_id = auth.uid() then raise exception 'Tidak bisa mengubah akun sendiri'; end if;
  if exists (select 1 from public.profiles where id = p_id and role = 'admin') and public.my_role() <> 'admin' then
    raise exception 'Akun Admin hanya bisa diubah Admin'; end if;
  if p_role = 'pic_kontraktor' and p_perusahaan is null then raise exception 'PIC SHE kontraktor wajib dipilih perusahaannya'; end if;
  update public.profiles set role = p_role, jabatan = nullif(trim(p_jabatan),''), karyawan_id = coalesce(p_karyawan, karyawan_id),
         perusahaan_id = case when p_role = 'pic_kontraktor' then p_perusahaan else null end,
         aktif = true, status = 'aktif', disetujui_oleh = auth.uid(), disetujui_at = now(), catatan = null
  where id = p_id;
  update auth.users set email_confirmed_at = coalesce(email_confirmed_at, now()), banned_until = null where id = p_id;
  insert into public.notif (user_id, judul, isi, href) values (p_id, 'Akun Anda disetujui', coalesce(nullif(trim(p_jabatan),''), p_role), '/');
end $function$;

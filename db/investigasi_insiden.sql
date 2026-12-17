-- Investigasi Insiden (SHE-FO-21 + Personal Statement + Control Administrasi)
-- Alur: SHE catat insiden → personal statement tanpa akun (pelaku/korban/saksi) → interview satu per satu
--       → SHE isi laporan lengkap → atasan (tanpa akun) komentar + rekomendasi sanksi → KTT (tanpa akun) keputusan → selesai.

create table if not exists public.investigasi (
  id uuid primary key default gen_random_uuid(),
  nomor text unique not null,
  owner text not null references public.mp_owner(kode),
  tahun int not null,
  urut int not null,
  status text not null default 'statement' check (status in ('statement','interview','analisa','menunggu_atasan','menunggu_ktt','selesai','batal')),
  jenis_insiden text not null default 'property_damage' check (jenis_insiden in ('nearmiss','property_damage','first_aid','medical','lti','fatal','lingkungan','kebakaran','lainnya')),
  lap_cedera boolean not null default false, lap_kerusakan boolean not null default false, lap_kerugian boolean not null default false,
  tgl date not null, jam time,
  shift text, waktu text check (waktu is null or waktu in ('pagi','siang','sore','malam')),
  lokasi_tipe text check (lokasi_tipe is null or lokasi_tipe in ('workshop','tambang','hauling','lain')),
  lokasi text not null,
  area_id int references public.area(id),
  unit text,
  judul text not null,
  pelaku_karyawan_id uuid references public.karyawan(id),
  pelaku_nama text, pelaku_jabatan text, pelaku_kat_jabatan text, pelaku_perusahaan text, pelaku_departemen text,
  pelaku_umur int, pelaku_lama_kerja text, pelaku_status text,
  deskripsi text,
  lap jsonb not null default '{}'::jsonb,   -- rincian cedera/kerusakan, sebab, kontrol, tindakan, tim, dsb.
  nilai_risiko text check (nilai_risiko is null or nilai_risiko in ('AA','A','B','C')),
  statement_token text unique not null default encode(extensions.gen_random_bytes(12), 'hex'),
  statement_tutup boolean not null default false,
  she_nama text, she_at timestamptz, she_oleh uuid references public.profiles(id),
  atasan_token text unique, atasan_nama text, atasan_jabatan text, atasan_komentar text, atasan_sanksi text, atasan_at timestamptz, atasan_perangkat text,
  ktt_token text unique, ktt_nama text, ktt_jabatan text, ktt_komentar text, ktt_sanksi text, ktt_at timestamptz, ktt_perangkat text,
  she_ttd text, ketua_ttd text, atasan_ttd text, ktt_ttd text,
  catatan_revisi text,
  dibuat_oleh uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
  unique (owner, tahun, urut)
);

create table if not exists public.inv_statement (
  id uuid primary key default gen_random_uuid(),
  investigasi_id uuid not null references public.investigasi(id) on delete cascade,
  peran text not null check (peran in ('pelaku','korban','saksi','lainnya')),
  nama text not null, jabatan text, perusahaan text, no_hp text,
  isi text not null,
  diagram text, ttd text not null,
  perangkat text, ip text,
  diinput_she uuid references public.profiles(id),
  created_at timestamptz not null default now()
);
create index if not exists inv_statement_inv on public.inv_statement(investigasi_id);

create table if not exists public.inv_interview (
  id uuid primary key default gen_random_uuid(),
  investigasi_id uuid not null references public.investigasi(id) on delete cascade,
  statement_id uuid references public.inv_statement(id) on delete set null,
  urut int not null default 1,
  peran text not null check (peran in ('pelaku','korban','saksi','lainnya')),
  nama text not null, jabatan text,
  waktu timestamptz not null default now(),
  tempat text,
  pewawancara text not null,
  qa jsonb not null default '[]'::jsonb,
  ringkasan text,
  ttd text,
  dibuat_oleh uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists inv_interview_inv on public.inv_interview(investigasi_id);

create table if not exists public.inv_file (
  id uuid primary key default gen_random_uuid(),
  investigasi_id uuid not null references public.investigasi(id) on delete cascade,
  jenis text not null check (jenis in ('foto_tkp','sketsa','lampiran')),
  keterangan text, urut int not null default 0,
  data text not null,
  dibuat_oleh uuid references public.profiles(id) default auth.uid(),
  created_at timestamptz not null default now()
);
create index if not exists inv_file_inv on public.inv_file(investigasi_id);

create table if not exists public.inv_log (
  id bigserial primary key,
  investigasi_id uuid not null references public.investigasi(id) on delete cascade,
  at timestamptz not null default now(),
  oleh text, aksi text not null, catatan text
);

alter table public.investigasi enable row level security;
alter table public.inv_statement enable row level security;
alter table public.inv_interview enable row level security;
alter table public.inv_file enable row level security;
alter table public.inv_log enable row level security;

create policy inv_lihat on public.investigasi for select to authenticated using (public.is_she() or public.my_role() = 'viewer');
create policy inv_tambah on public.investigasi for insert to authenticated with check (public.is_she());
create policy inv_ubah on public.investigasi for update to authenticated using (public.is_she() and status in ('statement','interview','analisa')) with check (public.is_she() and status in ('statement','interview','analisa','batal'));
create policy invs_lihat on public.inv_statement for select to authenticated using (public.is_she() or public.my_role() = 'viewer');
create policy invi_lihat on public.inv_interview for select to authenticated using (public.is_she() or public.my_role() = 'viewer');
create policy invi_kelola on public.inv_interview for all to authenticated
  using (public.is_she() and exists (select 1 from public.investigasi i where i.id = investigasi_id and i.status in ('statement','interview','analisa')))
  with check (public.is_she() and exists (select 1 from public.investigasi i where i.id = investigasi_id and i.status in ('statement','interview','analisa')));
create policy invf_lihat on public.inv_file for select to authenticated using (public.is_she() or public.my_role() = 'viewer');
create policy invf_kelola on public.inv_file for all to authenticated
  using (public.is_she() and exists (select 1 from public.investigasi i where i.id = investigasi_id and i.status in ('statement','interview','analisa')))
  with check (public.is_she() and exists (select 1 from public.investigasi i where i.id = investigasi_id and i.status in ('statement','interview','analisa')));
create policy invl_lihat on public.inv_log for select to authenticated using (public.is_she() or public.my_role() = 'viewer');

-- kolom yang tidak boleh diubah langsung oleh SHE (nomor, token, persetujuan)
create or replace function public.investigasi_jaga() returns trigger language plpgsql as $$
begin
  if current_setting('inv.rpc', true) = '1' then new.updated_at := now(); return new; end if;
  if tg_op = 'UPDATE' then
    if new.nomor <> old.nomor or new.owner <> old.owner or new.tahun <> old.tahun or new.urut <> old.urut or new.statement_token <> old.statement_token
       or new.atasan_token is distinct from old.atasan_token or new.ktt_token is distinct from old.ktt_token
       or new.atasan_at is distinct from old.atasan_at or new.ktt_at is distinct from old.ktt_at or new.she_at is distinct from old.she_at
       or new.she_ttd is distinct from old.she_ttd or new.ketua_ttd is distinct from old.ketua_ttd or new.atasan_ttd is distinct from old.atasan_ttd or new.ktt_ttd is distinct from old.ktt_ttd then
      raise exception 'Kolom ini diatur oleh sistem';
    end if;
    if new.status in ('menunggu_atasan','menunggu_ktt','selesai') then raise exception 'Gunakan tombol Kirim ke atasan'; end if;
  end if;
  new.updated_at := now();
  return new;
end $$;
create trigger investigasi_jaga before update on public.investigasi for each row execute function public.investigasi_jaga();
revoke execute on function public.investigasi_jaga() from public, anon, authenticated;

create or replace function public.romawi(m int) returns text language sql immutable as $$
  select (array['I','II','III','IV','V','VI','VII','VIII','IX','X','XI','XII'])[m] $$;

-- SHE: catat insiden baru → nomor otomatis
create or replace function public.inv_buat(p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare ow text := coalesce(nullif(p ->> 'owner', ''), 'HM'); t date := (p ->> 'tgl')::date; u int; r public.investigasi;
begin
  if not public.is_she() then raise exception 'Hanya tim SHE yang mencatat insiden'; end if;
  if t is null or t > (now() at time zone 'Asia/Jakarta')::date then raise exception 'Tanggal insiden tidak valid'; end if;
  if length(trim(coalesce(p ->> 'judul', ''))) < 5 then raise exception 'Isi judul singkat insiden (mis. PD LV R881 mundur menabrak LV R886)'; end if;
  if length(trim(coalesce(p ->> 'lokasi', ''))) < 3 then raise exception 'Isi lokasi kejadian'; end if;
  if not exists (select 1 from public.mp_owner where kode = ow) then raise exception 'Owner tidak dikenal'; end if;
  perform pg_advisory_xact_lock(hashtext('investigasi:' || ow || extract(year from t)));
  select coalesce(max(urut), 0) + 1 into u from public.investigasi where owner = ow and tahun = extract(year from t);
  perform set_config('inv.rpc', '1', true);
  insert into public.investigasi (nomor, owner, tahun, urut, jenis_insiden, lap_cedera, lap_kerusakan, lap_kerugian, tgl, jam, shift, waktu, lokasi_tipe, lokasi, unit, judul,
    pelaku_karyawan_id, pelaku_nama, pelaku_jabatan, pelaku_perusahaan, pelaku_departemen)
  values (lpad(u::text, 2, '0') || '/SHE-' || ow || '/MTW/' || public.romawi(extract(month from t)::int) || '/' || extract(year from t),
    ow, extract(year from t), u, coalesce(nullif(p ->> 'jenis_insiden', ''), 'property_damage'),
    coalesce((p ->> 'lap_cedera')::boolean, false), coalesce((p ->> 'lap_kerusakan')::boolean, false), coalesce((p ->> 'lap_kerugian')::boolean, false),
    t, nullif(p ->> 'jam', '')::time, nullif(p ->> 'shift', ''), nullif(p ->> 'waktu', ''), nullif(p ->> 'lokasi_tipe', ''), trim(p ->> 'lokasi'), nullif(trim(coalesce(p ->> 'unit', '')), ''), trim(p ->> 'judul'),
    nullif(p ->> 'pelaku_karyawan_id', '')::uuid, nullif(trim(coalesce(p ->> 'pelaku_nama', '')), ''), nullif(trim(coalesce(p ->> 'pelaku_jabatan', '')), ''),
    nullif(trim(coalesce(p ->> 'pelaku_perusahaan', '')), ''), nullif(trim(coalesce(p ->> 'pelaku_departemen', '')), ''))
  returning * into r;
  insert into public.inv_log (investigasi_id, oleh, aksi) values (r.id, (select nama from public.profiles where id = auth.uid()), 'Insiden dicatat');
  return jsonb_build_object('id', r.id, 'nomor', r.nomor, 'statement_token', r.statement_token);
end $$;

-- ===== Publik: personal statement =====
create or replace function public.inv_publik_daftar() returns jsonb language sql stable security definer set search_path = public as $$
  select coalesce(jsonb_agg(jsonb_build_object('nomor', nomor, 'judul', judul, 'tgl', tgl, 'lokasi', lokasi, 'unit', unit, 'token', statement_token) order by tgl desc, nomor desc), '[]'::jsonb)
  from public.investigasi where status in ('statement','interview','analisa') and not statement_tutup and tgl >= current_date - 60 $$;

create or replace function public.inv_publik_info(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare r public.investigasi;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{24}$' then raise exception 'Tautan tidak valid'; end if;
  select * into r from public.investigasi where statement_token = p_token;
  if not found then raise exception 'Insiden tidak ditemukan'; end if;
  return jsonb_build_object('nomor', r.nomor, 'judul', r.judul, 'tgl', r.tgl, 'jam', r.jam, 'lokasi', r.lokasi, 'unit', r.unit, 'owner', r.owner,
    'buka', r.status in ('statement','interview','analisa') and not r.statement_tutup,
    'jumlah', (select count(*) from public.inv_statement where investigasi_id = r.id));
end $$;

create or replace function public.inv_statement_kirim(p_token text, p jsonb) returns jsonb language plpgsql security definer set search_path = public as $$
declare r public.investigasi; sid uuid; dev text := left(coalesce(p ->> 'perangkat', ''), 80); hdr jsonb;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{24}$' then raise exception 'Tautan tidak valid'; end if;
  select * into r from public.investigasi where statement_token = p_token for update;
  if not found then raise exception 'Insiden tidak ditemukan'; end if;
  if r.status not in ('statement','interview','analisa') or r.statement_tutup then raise exception 'Pengisian personal statement untuk insiden ini sudah ditutup'; end if;
  if coalesce(p ->> 'peran', '') not in ('pelaku','korban','saksi','lainnya') then raise exception 'Pilih peran Anda (pelaku / korban / saksi)'; end if;
  if length(trim(coalesce(p ->> 'nama', ''))) < 3 then raise exception 'Isi nama lengkap'; end if;
  if length(trim(coalesce(p ->> 'jabatan', ''))) < 2 then raise exception 'Isi jabatan'; end if;
  if length(trim(coalesce(p ->> 'perusahaan', ''))) < 2 then raise exception 'Isi perusahaan / departemen'; end if;
  if length(trim(coalesce(p ->> 'isi', ''))) < 40 then raise exception 'Ceritakan kejadian lebih lengkap (minimal beberapa kalimat)'; end if;
  if coalesce(p ->> 'ttd', '') !~ '^data:image/png;base64,' or length(p ->> 'ttd') > 400000 then raise exception 'Tanda tangan wajib'; end if;
  if p ->> 'diagram' is not null and (p ->> 'diagram' !~ '^data:image/(png|jpeg);base64,' or length(p ->> 'diagram') > 1500000) then raise exception 'Diagram tidak valid'; end if;
  if (select count(*) from public.inv_statement where investigasi_id = r.id) >= 40 then raise exception 'Batas jumlah statement tercapai, hubungi tim SHE'; end if;
  if dev <> '' and (select count(*) from public.inv_statement where investigasi_id = r.id and perangkat = dev) >= 6 then raise exception 'Terlalu banyak statement dari HP ini'; end if;
  if exists (select 1 from public.inv_statement where investigasi_id = r.id and lower(trim(nama)) = lower(trim(p ->> 'nama')) and created_at > now() - interval '2 minutes') then
    raise exception 'Statement atas nama ini baru saja terkirim';
  end if;
  begin hdr := current_setting('request.headers', true)::jsonb; exception when others then hdr := null; end;
  insert into public.inv_statement (investigasi_id, peran, nama, jabatan, perusahaan, no_hp, isi, diagram, ttd, perangkat, ip)
  values (r.id, p ->> 'peran', upper(trim(p ->> 'nama')), trim(p ->> 'jabatan'), trim(p ->> 'perusahaan'), nullif(trim(coalesce(p ->> 'no_hp', '')), ''),
    trim(p ->> 'isi'), p ->> 'diagram', p ->> 'ttd', nullif(dev, ''), left(split_part(coalesce(hdr ->> 'x-forwarded-for', ''), ',', 1), 60))
  returning id into sid;
  insert into public.inv_log (investigasi_id, oleh, aksi) values (r.id, upper(trim(p ->> 'nama')), 'Personal statement (' || (p ->> 'peran') || ')');
  perform public.notif_she('Personal statement ' || r.nomor, upper(trim(p ->> 'nama')) || ' (' || (p ->> 'peran') || ') — ' || r.judul, '/insiden/' || r.id);
  return jsonb_build_object('id', sid, 'nomor', r.nomor);
end $$;

-- ===== SHE: kirim laporan ke atasan =====
create or replace function public.inv_kirim_atasan(p_id uuid, p_ttd_she text, p_ttd_ketua text default null) returns text language plpgsql security definer set search_path = public as $$
declare r public.investigasi; tok text; nm text;
begin
  if not public.is_she() then raise exception 'Hanya tim SHE'; end if;
  select * into r from public.investigasi where id = p_id for update;
  if not found then raise exception 'Insiden tidak ditemukan'; end if;
  if r.status not in ('statement','interview','analisa') then raise exception 'Laporan sudah dikirim'; end if;
  if coalesce(p_ttd_she, '') !~ '^data:image/png;base64,' then raise exception 'Tanda tangan Departemen SHE wajib'; end if;
  if length(coalesce(r.pelaku_nama, '')) < 3 then raise exception 'Lengkapi data pelaku / korban'; end if;
  if length(coalesce(r.deskripsi, '')) < 40 then raise exception 'Lengkapi deskripsi bagaimana insiden terjadi'; end if;
  if r.nilai_risiko is null then raise exception 'Pilih nilai risiko insiden (AA / A / B / C)'; end if;
  if jsonb_array_length(coalesce(r.lap -> 'sebab', '[]')) = 0 then raise exception 'Isi minimal satu sebab (tindakan / kondisi berbahaya, faktor pribadi / pekerjaan)'; end if;
  if jsonb_array_length(coalesce(r.lap -> 'tindakan', '[]')) = 0 then raise exception 'Isi minimal satu tindakan perbaikan beserta PIC & batas waktu'; end if;
  if length(coalesce(r.lap #>> '{tim,ketua,nama}', '')) < 3 then raise exception 'Isi ketua tim investigasi'; end if;
  if not exists (select 1 from public.inv_statement where investigasi_id = r.id) then raise exception 'Belum ada personal statement'; end if;
  if not exists (select 1 from public.inv_interview where investigasi_id = r.id) then raise exception 'Belum ada catatan interview'; end if;
  select nama into nm from public.profiles where id = auth.uid();
  tok := encode(extensions.gen_random_bytes(12), 'hex');
  perform set_config('inv.rpc', '1', true);
  update public.investigasi set status = 'menunggu_atasan', atasan_token = tok, she_nama = nm, she_at = now(), she_oleh = auth.uid(), statement_tutup = true,
    she_ttd = p_ttd_she, ketua_ttd = case when coalesce(p_ttd_ketua, '') ~ '^data:image/png;base64,' then p_ttd_ketua end, atasan_ttd = null, ktt_ttd = null,
    atasan_nama = null, atasan_jabatan = null, atasan_komentar = null, atasan_sanksi = null, atasan_at = null, atasan_perangkat = null,
    ktt_token = null, ktt_nama = null, ktt_jabatan = null, ktt_komentar = null, ktt_sanksi = null, ktt_at = null, ktt_perangkat = null
  where id = r.id;
  insert into public.inv_log (investigasi_id, oleh, aksi) values (r.id, nm, 'Dikirim ke atasan');
  return tok;
end $$;

-- isi laporan lengkap (untuk halaman atasan / KTT tanpa akun)
create or replace function public.inv_laporan_json(p_id uuid) returns jsonb language sql stable security definer set search_path = public as $$
  select to_jsonb(i) - 'statement_token' - 'atasan_token' - 'ktt_token' - 'atasan_perangkat' - 'ktt_perangkat'
    || jsonb_build_object(
      'statement', (select coalesce(jsonb_agg(to_jsonb(s) - 'perangkat' - 'ip' - 'no_hp' order by case s.peran when 'pelaku' then 0 when 'korban' then 1 when 'saksi' then 2 else 3 end, s.created_at), '[]') from public.inv_statement s where s.investigasi_id = i.id),
      'interview', (select coalesce(jsonb_agg(to_jsonb(v) order by v.urut, v.waktu), '[]') from public.inv_interview v where v.investigasi_id = i.id),
      'file', (select coalesce(jsonb_agg(jsonb_build_object('jenis', f.jenis, 'keterangan', f.keterangan, 'urut', f.urut, 'data', f.data) order by f.jenis, f.urut, f.created_at), '[]') from public.inv_file f where f.investigasi_id = i.id),
      'ktt_default', (select ktt from public.mp_owner where kode = i.owner))
  from public.investigasi i where i.id = p_id $$;
revoke execute on function public.inv_laporan_json(uuid) from public, anon;
grant execute on function public.inv_laporan_json(uuid) to authenticated;

create or replace function public.inv_atasan_info(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare i uuid;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{24}$' then raise exception 'Tautan tidak valid'; end if;
  select id into i from public.investigasi where atasan_token = p_token;
  if not found then raise exception 'Tautan tidak berlaku (laporan mungkin direvisi — minta tautan baru ke tim SHE)'; end if;
  return public.inv_laporan_json(i);
end $$;

create or replace function public.inv_ktt_info(p_token text) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare i uuid;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{24}$' then raise exception 'Tautan tidak valid'; end if;
  select id into i from public.investigasi where ktt_token = p_token;
  if not found then raise exception 'Tautan tidak berlaku (laporan mungkin direvisi — minta tautan baru ke tim SHE)'; end if;
  return public.inv_laporan_json(i);
end $$;

-- atasan langsung: komentar + rekomendasi sanksi, setuju atau minta revisi
create or replace function public.inv_atasan_putus(p_token text, p jsonb) returns text language plpgsql security definer set search_path = public as $$
declare r public.investigasi; setuju boolean := coalesce((p ->> 'setuju')::boolean, false); nm text := upper(trim(coalesce(p ->> 'nama', '')));
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{24}$' then raise exception 'Tautan tidak valid'; end if;
  select * into r from public.investigasi where atasan_token = p_token for update;
  if not found then raise exception 'Tautan tidak berlaku'; end if;
  if r.status <> 'menunggu_atasan' then raise exception 'Laporan ini sudah diputuskan atasan'; end if;
  if length(nm) < 3 then raise exception 'Isi nama atasan'; end if;
  if length(trim(coalesce(p ->> 'jabatan', ''))) < 2 then raise exception 'Isi jabatan atasan'; end if;
  if r.pelaku_nama is not null and (nm = upper(trim(r.pelaku_nama)) or position(nm in upper(r.pelaku_nama)) > 0) then raise exception 'Persetujuan harus oleh atasan, bukan pelaku'; end if;
  if length(trim(coalesce(p ->> 'komentar', ''))) < 5 then raise exception 'Isi komentar atasan'; end if;
  if setuju and length(trim(coalesce(p ->> 'sanksi', ''))) < 2 then raise exception 'Isi rekomendasi sanksi (tulis "Tidak ada" bila tidak ada)'; end if;
  if coalesce(p ->> 'ttd', '') !~ '^data:image/png;base64,' then raise exception 'Tanda tangan atasan wajib'; end if;
  perform set_config('inv.rpc', '1', true);
  if setuju then
    update public.investigasi set status = 'menunggu_ktt', atasan_nama = nm, atasan_jabatan = trim(p ->> 'jabatan'), atasan_komentar = trim(p ->> 'komentar'),
      atasan_sanksi = trim(p ->> 'sanksi'), atasan_at = now(), atasan_perangkat = left(p ->> 'perangkat', 80), atasan_ttd = p ->> 'ttd', ktt_token = encode(extensions.gen_random_bytes(12), 'hex')
    where id = r.id;
    insert into public.inv_log (investigasi_id, oleh, aksi, catatan) values (r.id, nm, 'Disetujui atasan', trim(p ->> 'sanksi'));
    perform public.notif_she('Investigasi ' || r.nomor || ' disetujui atasan', nm || ' — kirim tautan ke KTT', '/insiden/' || r.id);
    return 'menunggu_ktt';
  end if;
  update public.investigasi set status = 'analisa', atasan_token = null, she_ttd = null, ketua_ttd = null, she_at = null, catatan_revisi = 'Atasan (' || nm || '): ' || trim(p ->> 'komentar') where id = r.id;
  insert into public.inv_log (investigasi_id, oleh, aksi, catatan) values (r.id, nm, 'Atasan minta revisi', trim(p ->> 'komentar'));
  perform public.notif_she('Investigasi ' || r.nomor || ' perlu revisi', nm || ': ' || left(trim(p ->> 'komentar'), 120), '/insiden/' || r.id);
  return 'analisa';
end $$;

-- KTT: komentar + keputusan sanksi
create or replace function public.inv_ktt_putus(p_token text, p jsonb) returns text language plpgsql security definer set search_path = public as $$
declare r public.investigasi; setuju boolean := coalesce((p ->> 'setuju')::boolean, false); nm text := upper(trim(coalesce(p ->> 'nama', '')));
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{24}$' then raise exception 'Tautan tidak valid'; end if;
  select * into r from public.investigasi where ktt_token = p_token for update;
  if not found then raise exception 'Tautan tidak berlaku'; end if;
  if r.status <> 'menunggu_ktt' then raise exception 'Laporan ini sudah diputuskan KTT'; end if;
  if length(nm) < 3 then raise exception 'Isi nama KTT'; end if;
  if r.pelaku_nama is not null and nm = upper(trim(r.pelaku_nama)) then raise exception 'Persetujuan harus oleh KTT, bukan pelaku'; end if;
  if length(trim(coalesce(p ->> 'komentar', ''))) < 3 then raise exception 'Isi komentar KTT'; end if;
  if setuju and length(trim(coalesce(p ->> 'sanksi', ''))) < 2 then raise exception 'Isi keputusan sanksi (tulis "Tidak ada" bila tidak ada)'; end if;
  if coalesce(p ->> 'ttd', '') !~ '^data:image/png;base64,' then raise exception 'Tanda tangan KTT wajib'; end if;
  perform set_config('inv.rpc', '1', true);
  if setuju then
    update public.investigasi set status = 'selesai', ktt_nama = nm, ktt_jabatan = coalesce(nullif(trim(coalesce(p ->> 'jabatan', '')), ''), 'Kepala Teknik Tambang'),
      ktt_komentar = trim(p ->> 'komentar'), ktt_sanksi = trim(p ->> 'sanksi'), ktt_at = now(), ktt_perangkat = left(p ->> 'perangkat', 80), ktt_ttd = p ->> 'ttd'
    where id = r.id;
    insert into public.inv_log (investigasi_id, oleh, aksi, catatan) values (r.id, nm, 'Disetujui KTT — selesai', trim(p ->> 'sanksi'));
    perform public.notif_she('Investigasi ' || r.nomor || ' disetujui KTT', 'Keputusan sanksi: ' || left(trim(p ->> 'sanksi'), 120), '/insiden/' || r.id);
    return 'selesai';
  end if;
  update public.investigasi set status = 'analisa', atasan_token = null, ktt_token = null, she_ttd = null, ketua_ttd = null, atasan_ttd = null, she_at = null, atasan_at = null,
    catatan_revisi = 'KTT (' || nm || '): ' || trim(p ->> 'komentar') where id = r.id;
  insert into public.inv_log (investigasi_id, oleh, aksi, catatan) values (r.id, nm, 'KTT minta revisi', trim(p ->> 'komentar'));
  perform public.notif_she('Investigasi ' || r.nomor || ' perlu revisi (KTT)', nm || ': ' || left(trim(p ->> 'komentar'), 120), '/insiden/' || r.id);
  return 'analisa';
end $$;

-- SHE: tandai tindakan perbaikan selesai (juga setelah laporan selesai)
create or replace function public.inv_tindakan_selesai(p_id uuid, p_idx int, p_selesai boolean) returns void language plpgsql security definer set search_path = public as $$
declare r public.investigasi;
begin
  if not public.is_she() then raise exception 'Hanya tim SHE'; end if;
  select * into r from public.investigasi where id = p_id for update;
  if p_idx < 0 or p_idx >= jsonb_array_length(coalesce(r.lap -> 'tindakan', '[]')) then raise exception 'Tindakan tidak ditemukan'; end if;
  perform set_config('inv.rpc', '1', true);
  update public.investigasi set lap = jsonb_set(lap, array['tindakan', p_idx::text, 'selesai'], case when p_selesai then to_jsonb((now() at time zone 'Asia/Jakarta')::date) else 'null'::jsonb end) where id = p_id;
  insert into public.inv_log (investigasi_id, oleh, aksi, catatan) values (p_id, (select nama from public.profiles where id = auth.uid()), case when p_selesai then 'Tindakan perbaikan selesai' else 'Tindakan perbaikan dibuka lagi' end, r.lap #>> array['tindakan', p_idx::text, 'uraian']);
end $$;

-- SHE: input statement dari kertas (bila pelaku/saksi menulis manual lalu difoto)
create or replace function public.inv_statement_she(p_id uuid, p jsonb) returns uuid language plpgsql security definer set search_path = public as $$
declare r public.investigasi; sid uuid;
begin
  if not public.is_she() then raise exception 'Hanya tim SHE'; end if;
  select * into r from public.investigasi where id = p_id;
  if r.status not in ('statement','interview','analisa') then raise exception 'Laporan sudah dikirim'; end if;
  if coalesce(p ->> 'peran', '') not in ('pelaku','korban','saksi','lainnya') or length(trim(coalesce(p ->> 'nama', ''))) < 3 or length(trim(coalesce(p ->> 'isi', ''))) < 10 then raise exception 'Lengkapi peran, nama dan isi statement'; end if;
  if coalesce(p ->> 'ttd', '') !~ '^data:image/(png|jpeg);base64,' then raise exception 'Lampirkan tanda tangan / foto lembar statement bertanda tangan'; end if;
  insert into public.inv_statement (investigasi_id, peran, nama, jabatan, perusahaan, isi, diagram, ttd, diinput_she)
  values (r.id, p ->> 'peran', upper(trim(p ->> 'nama')), nullif(trim(coalesce(p ->> 'jabatan', '')), ''), nullif(trim(coalesce(p ->> 'perusahaan', '')), ''), trim(p ->> 'isi'), p ->> 'diagram', p ->> 'ttd', auth.uid())
  returning id into sid;
  insert into public.inv_log (investigasi_id, oleh, aksi) values (r.id, (select nama from public.profiles where id = auth.uid()), 'Statement kertas diinput: ' || upper(trim(p ->> 'nama')));
  return sid;
end $$;

revoke execute on function public.inv_buat(jsonb), public.inv_kirim_atasan(uuid, text, text), public.inv_tindakan_selesai(uuid, int, boolean), public.inv_statement_she(uuid, jsonb) from public, anon;
grant execute on function public.inv_buat(jsonb), public.inv_kirim_atasan(uuid, text, text), public.inv_tindakan_selesai(uuid, int, boolean), public.inv_statement_she(uuid, jsonb) to authenticated;
grant execute on function public.inv_publik_daftar(), public.inv_publik_info(text), public.inv_statement_kirim(text, jsonb),
  public.inv_atasan_info(text), public.inv_atasan_putus(text, jsonb), public.inv_ktt_info(text), public.inv_ktt_putus(text, jsonb) to anon, authenticated;
grant select, insert, update on public.investigasi to authenticated;
grant select on public.inv_statement, public.inv_log to authenticated;
grant select, insert, update, delete on public.inv_interview, public.inv_file to authenticated;

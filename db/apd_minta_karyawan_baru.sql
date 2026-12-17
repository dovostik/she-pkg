-- Permintaan APD karyawan baru (diisi atasan tanpa akun → SPV SHE setuju + ttd → karyawan terdaftar internal → SHE catat penyerahan)

create table if not exists public.apd_minta (
  id uuid primary key default gen_random_uuid(),
  nomor text unique,
  token text unique,
  status text not null default 'menunggu_she' check (status in ('menunggu_she','disetujui','ditolak')),
  nama text not null, npk text, nik_ktp text, jabatan text not null,
  perusahaan_id int not null references public.perusahaan(id), departemen text, tgl_masuk date,
  karyawan_id uuid references public.karyawan(id),
  pengaju_nama text not null, pengaju_jabatan text not null, catatan text,
  she_oleh uuid references public.profiles(id), she_nama text, she_catatan text, she_at timestamptz, alasan_tolak text,
  diserahkan_at timestamptz,
  perangkat_id text, ip text, ua text, client_id text unique,
  created_at timestamptz not null default now(), updated_at timestamptz not null default now()
);
create index if not exists apd_minta_status on public.apd_minta (status);
create index if not exists apd_minta_karyawan on public.apd_minta (karyawan_id);
create index if not exists apd_minta_she_oleh on public.apd_minta (she_oleh);
create index if not exists apd_minta_perusahaan on public.apd_minta (perusahaan_id);

create table if not exists public.apd_minta_item (
  id bigint generated always as identity primary key,
  minta_id uuid not null references public.apd_minta(id) on delete cascade,
  jenis_kode text not null references public.apd_jenis(kode),
  ukuran text,
  diserahkan_at timestamptz,
  pegangan_id uuid,
  unique (minta_id, jenis_kode)
);
create index if not exists apd_minta_item_jenis on public.apd_minta_item (jenis_kode);

create table if not exists public.apd_minta_file (
  id bigint generated always as identity primary key,
  minta_id uuid not null references public.apd_minta(id) on delete cascade,
  jenis text not null check (jenis in ('ttd_pengaju','ttd_she')),
  data text not null,
  created_at timestamptz not null default now()
);
create index if not exists apd_minta_file_minta on public.apd_minta_file (minta_id);

alter table public.apd_minta enable row level security;
alter table public.apd_minta_item enable row level security;
alter table public.apd_minta_file enable row level security;
create policy lihat on public.apd_minta for select to authenticated using (public.is_gudang() or public.my_role() = 'viewer');
create policy lihat on public.apd_minta_item for select to authenticated using (exists (select 1 from public.apd_minta m where m.id = minta_id));
create policy lihat on public.apd_minta_file for select to authenticated using (exists (select 1 from public.apd_minta m where m.id = minta_id));

-- referensi form publik: perusahaan internal, departemen, jenis APD
create or replace function public.apd_publik_ref()
 returns jsonb language sql stable security definer set search_path to 'public' as $$
  select jsonb_build_object(
    'perusahaan', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'nama', p.nama, 'kode', p.kode) order by p.jenis desc, p.nama), '[]') from public.perusahaan p
                   where p.aktif and (p.jenis = 'owner' or exists (select 1 from public.karyawan k where k.perusahaan_id = p.id and k.apd_internal))),
    'departemen', (select coalesce(jsonb_agg(jsonb_build_object('p', d.perusahaan_id, 'nama', d.nama) order by d.nama), '[]') from public.departemen d where d.aktif),
    'apd', (select coalesce(jsonb_agg(jsonb_build_object('kode', j.kode, 'nama', j.nama, 'pakai_ukuran', j.pakai_ukuran, 'ukuran', j.ukuran) order by j.urut), '[]') from public.apd_jenis j where j.aktif))
$$;

create or replace function public.apd_minta_kirim(p jsonb)
 returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare hdr json; v_ip text; ua text; dev text := trim(p ->> 'perangkat_id'); m public.apd_minta; tok text; per public.perusahaan; tm date;
  items jsonb; it jsonb; na text; ada record; nm_apd text;
begin
  begin hdr := current_setting('request.headers', true)::json; exception when others then hdr := null; end;
  v_ip := trim(split_part(coalesce(hdr ->> 'cf-connecting-ip', hdr ->> 'x-forwarded-for', hdr ->> 'x-real-ip', ''), ',', 1));
  ua := left(hdr ->> 'user-agent', 300);
  if dev is null or dev !~ '^[A-Za-z0-9-]{16,64}$' then raise exception 'Identitas perangkat tidak valid. Muat ulang halaman lalu coba lagi'; end if;
  if exists (select 1 from public.perangkat_blokir where perangkat_id = dev and aktif) then raise exception 'Perangkat ini diblokir. Hubungi tim SHE'; end if;
  if p ->> 'client_id' is not null then
    select * into m from public.apd_minta where client_id = p ->> 'client_id';
    if found then return jsonb_build_object('nomor', m.nomor, 'token', m.token, 'id', m.id); end if;
  end if;
  if (select count(*) from public.apd_minta where perangkat_id = dev and created_at > now() - interval '1 hour') >= 10
     or (v_ip <> '' and (select count(*) from public.apd_minta x where x.ip = v_ip and created_at > now() - interval '1 hour') >= 30) then
    raise exception 'Terlalu banyak permintaan dari perangkat ini. Coba lagi nanti';
  end if;
  na := upper(regexp_replace(trim(coalesce(p ->> 'nama', '')), '\s+', ' ', 'g'));
  if length(na) < 3 then raise exception 'Isi nama lengkap karyawan baru'; end if;
  if length(trim(coalesce(p ->> 'jabatan', ''))) < 2 then raise exception 'Isi jabatan karyawan baru'; end if;
  select * into per from public.perusahaan where id = (p ->> 'perusahaan_id')::int and aktif
    and (jenis = 'owner' or exists (select 1 from public.karyawan k where k.perusahaan_id = perusahaan.id and k.apd_internal));
  if not found then raise exception 'Pilih perusahaan'; end if;
  begin tm := nullif(p ->> 'tgl_masuk', '')::date; exception when others then tm := null; end;
  if tm is null then raise exception 'Isi tanggal masuk kerja'; end if;
  if tm > (now() at time zone 'Asia/Jakarta')::date + 60 or tm < (now() at time zone 'Asia/Jakarta')::date - 180 then raise exception 'Tanggal masuk tidak wajar (maks 6 bulan lalu s/d 2 bulan ke depan)'; end if;
  -- sudah terdaftar & punya riwayat APD → bukan karyawan baru
  select k.id, k.nama, (select count(*) from public.apd_pegangan pg where pg.karyawan_id = k.id) n into ada from public.karyawan k
   where k.perusahaan_id = per.id and k.apd_internal and upper(regexp_replace(trim(k.nama), '\s+', ' ', 'g')) = na
     and (coalesce(p ->> 'npk', '') = '' or k.npk is null or k.npk = trim(p ->> 'npk')) limit 1;
  if ada.id is not null and ada.n > 0 then raise exception '% sudah terdaftar dan punya riwayat APD. Untuk penggantian gunakan BA kerusakan/kehilangan APD.', ada.nama; end if;
  if exists (select 1 from public.apd_minta x where x.perusahaan_id = per.id and upper(x.nama) = na and x.status = 'menunggu_she') then
    raise exception 'Permintaan APD untuk % masih menunggu SPV SHE', na;
  end if;
  if length(trim(coalesce(p ->> 'pengaju_nama', ''))) < 3 then raise exception 'Isi nama atasan (pengaju)'; end if;
  if length(trim(coalesce(p ->> 'pengaju_jabatan', ''))) < 2 then raise exception 'Isi jabatan atasan (pengaju)'; end if;
  if upper(trim(p ->> 'pengaju_nama')) = na then raise exception 'Permintaan diisi oleh atasan, bukan karyawan barunya'; end if;
  if coalesce(p ->> 'ttd', '') !~ '^data:image/(png|jpeg);base64,' or length(p ->> 'ttd') > 300000 then raise exception 'Tanda tangan atasan wajib'; end if;
  select coalesce(jsonb_agg(x), '[]') into items from (select distinct on (e ->> 'jenis_kode') e x from jsonb_array_elements(coalesce(p -> 'items', '[]')) e where e ->> 'jenis_kode' is not null) z;
  if jsonb_array_length(items) = 0 then raise exception 'Pilih minimal satu APD'; end if;
  for it in select * from jsonb_array_elements(items) loop
    if not exists (select 1 from public.apd_jenis where kode = it ->> 'jenis_kode' and aktif) then raise exception 'Jenis APD % tidak dikenal', it ->> 'jenis_kode'; end if;
    if exists (select 1 from public.apd_jenis where kode = it ->> 'jenis_kode' and pakai_ukuran) and coalesce(trim(it ->> 'ukuran'), '') = '' then
      raise exception 'Isi ukuran %', (select nama from public.apd_jenis where kode = it ->> 'jenis_kode');
    end if;
  end loop;
  tok := encode(extensions.gen_random_bytes(12), 'hex');
  insert into public.apd_minta (nomor, token, nama, npk, nik_ktp, jabatan, perusahaan_id, departemen, tgl_masuk, karyawan_id, pengaju_nama, pengaju_jabatan, catatan, perangkat_id, ip, ua, client_id)
  values (public.next_nomor('PMT-APD'), tok, na, nullif(trim(coalesce(p ->> 'npk', '')), ''), nullif(regexp_replace(coalesce(p ->> 'nik_ktp', ''), '\D', '', 'g'), ''),
          upper(trim(p ->> 'jabatan')), per.id, nullif(trim(coalesce(p ->> 'departemen', '')), ''), tm, ada.id,
          left(trim(p ->> 'pengaju_nama'), 120), left(trim(p ->> 'pengaju_jabatan'), 120), nullif(left(trim(coalesce(p ->> 'catatan', '')), 1000), ''),
          dev, nullif(v_ip, ''), ua, p ->> 'client_id')
  returning * into m;
  insert into public.apd_minta_item (minta_id, jenis_kode, ukuran)
  select m.id, e ->> 'jenis_kode', nullif(left(trim(coalesce(e ->> 'ukuran', '')), 20), '') from jsonb_array_elements(items) e;
  insert into public.apd_minta_file (minta_id, jenis, data) values (m.id, 'ttd_pengaju', p ->> 'ttd');
  select string_agg(j.nama, ', ' order by j.urut) into nm_apd from public.apd_minta_item x join public.apd_jenis j on j.kode = x.jenis_kode where x.minta_id = m.id;
  insert into public.notif (user_id, judul, isi, href)
  select id, 'Permintaan APD karyawan baru ' || m.nomor, m.nama || ' (' || per.nama || ') — ' || nm_apd || '. Diajukan ' || m.pengaju_nama, '/apd/minta/' || m.id
    from public.profiles where role in ('spv','admin') and aktif;
  perform public.notif_she('Permintaan APD karyawan baru ' || m.nomor, m.nama || ' — menunggu SPV SHE', '/apd/minta/' || m.id);
  return jsonb_build_object('nomor', m.nomor, 'token', tok, 'id', m.id);
end $$;

create or replace function public.apd_minta_status(p_token text)
 returns jsonb language plpgsql stable security definer set search_path to 'public' as $$
declare m public.apd_minta;
begin
  if coalesce(p_token, '') !~ '^[0-9a-f]{24}$' then raise exception 'Tautan tidak valid'; end if;
  select * into m from public.apd_minta where token = p_token;
  if not found then raise exception 'Permintaan tidak dikenal'; end if;
  return jsonb_build_object('nomor', m.nomor, 'status', m.status, 'nama', m.nama, 'jabatan', m.jabatan, 'perusahaan', (select nama from public.perusahaan where id = m.perusahaan_id),
    'pengaju_nama', m.pengaju_nama, 'she_nama', m.she_nama, 'she_at', m.she_at, 'alasan_tolak', m.alasan_tolak, 'diserahkan_at', m.diserahkan_at, 'created_at', m.created_at,
    'items', (select coalesce(jsonb_agg(jsonb_build_object('nama', j.nama, 'ukuran', i.ukuran, 'diserahkan_at', i.diserahkan_at) order by j.urut), '[]')
              from public.apd_minta_item i join public.apd_jenis j on j.kode = i.jenis_kode where i.minta_id = m.id));
end $$;

-- SPV SHE: setuju (ttd wajib) → karyawan dibuat/ditautkan sebagai karyawan internal
create or replace function public.apd_minta_she_putus(p_id uuid, p_setuju boolean, p_catatan text default null, p_ttd text default null)
 returns jsonb language plpgsql security definer set search_path to 'public' as $$
declare m public.apd_minta; nm text; kid uuid; per public.perusahaan; did int; nmr text; mx int;
begin
  if coalesce(public.my_role(), '') not in ('spv','admin') then raise exception 'Persetujuan permintaan APD oleh SPV SHE'; end if;
  select * into m from public.apd_minta where id = p_id for update;
  if not found then raise exception 'Permintaan tidak ditemukan'; end if;
  if m.status <> 'menunggu_she' then raise exception 'Permintaan % sudah %', m.nomor, m.status; end if;
  if not p_setuju and length(trim(coalesce(p_catatan, ''))) < 3 then raise exception 'Alasan penolakan wajib diisi'; end if;
  if p_setuju and (p_ttd is null or p_ttd !~ '^data:image/(png|jpeg);base64,' or length(p_ttd) > 300000) then raise exception 'Tanda tangan SPV SHE wajib sebelum menyetujui'; end if;
  select coalesce(nullif(nama, ''), email) into nm from public.profiles where id = auth.uid();
  kid := m.karyawan_id;
  if p_setuju then
    select * into per from public.perusahaan where id = m.perusahaan_id;
    if kid is null then
      select id into kid from public.karyawan where perusahaan_id = m.perusahaan_id and upper(regexp_replace(trim(nama), '\s+', ' ', 'g')) = m.nama
        and (m.npk is null or npk is null or npk = m.npk) limit 1;
    end if;
    if m.departemen is not null then
      select id into did from public.departemen where perusahaan_id = m.perusahaan_id and lower(nama) = lower(m.departemen);
      if did is null then insert into public.departemen (perusahaan_id, nama, aktif) values (m.perusahaan_id, m.departemen, true) returning id into did; end if;
    end if;
    if kid is null then
      if m.nik_ktp is not null and length(m.nik_ktp) = 16 and not exists (select 1 from public.karyawan where nik = m.nik_ktp) then nmr := m.nik_ktp;
      else
        select coalesce(max(substring(nik from '^IMP-' || coalesce(per.kode, 'X') || '-(\d+)$')::int), 0) + 1 into mx from public.karyawan;
        nmr := 'IMP-' || coalesce(per.kode, 'X') || '-' || lpad(mx::text, 4, '0');
      end if;
      insert into public.karyawan (nik, nama, perusahaan_id, departemen_id, jabatan, tgl_masuk, aktif, npk, apd_internal)
      values (nmr, m.nama, m.perusahaan_id, did, m.jabatan, m.tgl_masuk, true, m.npk, true) returning id into kid;
    else
      update public.karyawan set apd_internal = true, npk = coalesce(npk, m.npk), departemen_id = coalesce(departemen_id, did), tgl_masuk = coalesce(tgl_masuk, m.tgl_masuk), aktif = true where id = kid;
    end if;
  end if;
  update public.apd_minta set status = case when p_setuju then 'disetujui' else 'ditolak' end, she_oleh = auth.uid(), she_nama = nm, she_at = now(),
         she_catatan = nullif(trim(coalesce(p_catatan, '')), ''), alasan_tolak = case when p_setuju then null else trim(p_catatan) end,
         karyawan_id = kid, updated_at = now()
   where id = m.id;
  if p_ttd is not null then insert into public.apd_minta_file (minta_id, jenis, data) values (m.id, 'ttd_she', p_ttd); end if;
  if p_setuju then perform public.notif_she('APD karyawan baru siap diserahkan (' || m.nomor || ')', m.nama || ' — catat penyerahan APD di menu APD', '/apd/minta/' || m.id); end if;
  return jsonb_build_object('status', case when p_setuju then 'disetujui' else 'ditolak' end, 'karyawan_id', kid);
end $$;

-- penyerahan APD: tandai item permintaan karyawan baru yang terpenuhi
create or replace function public.apd_minta_tandai_serah()
 returns trigger language plpgsql security definer set search_path to 'public' as $$
declare mi record;
begin
  if new.sumber <> 'aplikasi' then return new; end if;
  select i.id, i.minta_id into mi from public.apd_minta_item i join public.apd_minta m on m.id = i.minta_id
   where m.karyawan_id = new.karyawan_id and m.status = 'disetujui' and i.jenis_kode = new.jenis_kode and i.diserahkan_at is null
   order by m.she_at limit 1;
  if mi.id is not null then
    update public.apd_minta_item set diserahkan_at = now(), pegangan_id = new.id where id = mi.id;
    update public.apd_minta set diserahkan_at = now(), updated_at = now()
     where id = mi.minta_id and not exists (select 1 from public.apd_minta_item x where x.minta_id = mi.minta_id and x.diserahkan_at is null);
  end if;
  return new;
end $$;
create trigger apd_minta_tandai_serah after insert on public.apd_pegangan for each row execute function public.apd_minta_tandai_serah();

revoke execute on function public.apd_minta_tandai_serah() from public, anon, authenticated;
revoke execute on function public.apd_minta_she_putus(uuid, boolean, text, text) from public, anon;
grant execute on function public.apd_publik_ref() to anon, authenticated;
grant execute on function public.apd_minta_kirim(jsonb) to anon, authenticated;
grant execute on function public.apd_minta_status(text) to anon, authenticated;

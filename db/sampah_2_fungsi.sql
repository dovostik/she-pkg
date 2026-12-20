-- Tempat Sampah: fungsi
create or replace function public.sampah_label(t text) returns text language sql immutable as $$
  select coalesce(jsonb_build_object(
   'kimper','Mine Permit','kimper_pengajuan','Pengajuan Mine Permit','kimper_unit','Unit di Mine Permit','kimper_log','Riwayat Mine Permit','kimper_dokumen','Dokumen pengajuan',
   'ujian_sesi','Sesi ujian','kimper_accident','Catatan accident MP','kimper_pindah_owner','Riwayat pindah owner','kimper_nonaktif_riwayat','Riwayat nonaktif MP',
   'notif_sim_log','Log pengingat SIM','kimper_pengajuan_unit','Unit pengajuan','hazard','Hazard report','hazard_log','Riwayat hazard','hazard_perangkat','Data perangkat hazard',
   'perangkat_blokir','Blokir perangkat','pelanggaran','Pelanggaran','investigasi','Investigasi insiden','inv_statement','Personal statement','inv_interview','Interview',
   'inv_file','Lampiran investigasi','inv_log','Riwayat investigasi','insiden','Insiden (lama)','kom','Komisioning unit','kom_item','Item checklist komisioning',
   'kom_foto','Foto komisioning','kom_inspeksi','Inspeksi komisioning','kom_log','Riwayat komisioning','apd_ba','BA kerusakan/kehilangan APD','apd_ba_item','Item BA',
   'apd_ba_file','Lampiran BA','apd_minta','Permintaan APD karyawan baru','apd_minta_item','Item permintaan APD','apd_minta_file','Lampiran permintaan APD',
   'apd_distribusi','Distribusi APD','apd_distribusi_item','Item distribusi APD','apd_pegangan','APD dipegang karyawan','apd_tx','Transaksi stok APD','apd_jenis','Jenis APD','apd_stok','Stok APD',
   'gudang_tx','Transaksi gudang','gudang_pinjam','Peminjaman alat','gudang_barang','Barang gudang','gudang_stok','Stok gudang','karyawan','Karyawan','perusahaan','Perusahaan',
   'departemen','Departemen','area','Area','area_pic','PIC area','unit','Unit','profiles','Akun','lb3_masuk','Limbah B3 masuk','lb3_keluar','Manifest limbah B3',
   'lb3_keluar_item','Item manifest LB3','lb3_alokasi','Alokasi limbah B3','lb3_jenis','Jenis limbah B3','lb3_pihak3','Pihak ketiga LB3','smkp_penilaian','Penilaian SMKP',
   'k3_jam_kerja','Jam kerja K3','ujian_soal','Soal ujian','pelanggaran_jenis','Jenis pelanggaran','kimper_jenis_unit','Jenis unit','kimper_syarat','Syarat dokumen',
   'mp_owner','Owner Mine Permit','kom_form','Form komisioning','smkp_elemen','Elemen SMKP') ->> t, t) $$;

create or replace function public.sampah_pk(t text) returns text[] language sql stable security definer set search_path = public as $$
  select array_agg(a.attname::text order by array_position(i.indkey::int2[], a.attnum))
  from pg_index i join pg_attribute a on a.attrelid = i.indrelid and a.attnum = any(i.indkey)
  where i.indrelid = to_regclass('public.' || t) and i.indisprimary $$;

-- kondisi WHERE berdasar primary key baris
create or replace function public.sampah_where(t text, r jsonb) returns text language sql stable security definer set search_path = public as $$
  select string_agg(format('%I::text = %L', c, r ->> c), ' and ') from unnest(public.sampah_pk(t)) c $$;
create or replace function public.sampah_kunci(t text, r jsonb) returns text language sql stable security definer set search_path = public as $$
  select t || '|' || string_agg(coalesce(r ->> c, ''), '|') from unnest(public.sampah_pk(t)) c $$;

create or replace function public.sampah_judul(t text, r jsonb) returns text language sql stable security definer set search_path = public as $$
  select public.sampah_label(t) || ' ' || case
    when t = 'gudang_tx' then coalesce((select nama from public.gudang_barang where id = (r ->> 'barang_id')::int), '') || ' ' || (r ->> 'tipe') || ' ' || (r ->> 'qty') || coalesce(' · ' || nullif(r ->> 'ukuran', '-'), '') || ' (' || coalesce(r ->> 'tgl', left(r ->> 'at', 10)) || ')'
    when t = 'apd_tx' then (r ->> 'jenis_kode') || ' ' || (r ->> 'tipe') || ' ' || (r ->> 'qty')
    when t in ('apd_pegangan', 'gudang_pinjam') then coalesce((select nama from public.karyawan where id::text = r ->> 'karyawan_id'), r ->> 'peminjam', '') || ' · ' || coalesce(r ->> 'jenis_kode', (select nama from public.gudang_barang where id::text = r ->> 'barang_id'), '')
    when t = 'pelanggaran' then coalesce(r ->> 'nomor', '') || ' · ' || coalesce((select nama from public.karyawan where id::text = r ->> 'karyawan_id'), '')
    when t in ('kimper', 'kimper_pengajuan') then coalesce(r ->> 'nomor', '') || ' · ' || coalesce((select nama from public.karyawan where id::text = r ->> 'karyawan_id'), '')
    when t = 'kom' then coalesce(r ->> 'unit_kode', '') || ' · ' || coalesce(r ->> 'nomor', '')
    else coalesce(r ->> 'nomor', r ->> 'judul', r ->> 'nama', r ->> 'kode', r ->> 'nik', r ->> 'id', '') end $$;

-- relasi efektif dari tabel induk ke anak-anaknya (FK + relasi virtual)
create or replace function public.sampah_rel(p_induk text) returns table(anak text, kolom text, induk_kolom text, aksi text, syarat text, aksi_lain text, extra text[], wajib boolean)
language sql stable security definer set search_path = public as $$
  with fk as (
    select c.conrelid::regclass::text anak, a.attname::text kolom, b.attname::text induk_kolom, c.confdeltype::text dt, a.attnotnull wajib
    from pg_constraint c join pg_attribute a on a.attrelid = c.conrelid and a.attnum = c.conkey[1]
    join pg_attribute b on b.attrelid = c.confrelid and b.attnum = c.confkey[1]
    where c.contype = 'f' and c.confrelid = to_regclass('public.' || p_induk) and c.connamespace = 'public'::regnamespace and array_length(c.conkey, 1) = 1)
  select fk.anak, fk.kolom, fk.induk_kolom,
         coalesce(r.aksi, case fk.dt when 'c' then 'ikut' when 'n' then 'lepas' when 'd' then 'lepas' else 'tolak' end), r.syarat, r.aksi_lain, coalesce(r.extra, '{}'), fk.wajib
  from fk left join public.sampah_relasi r on r.anak = fk.anak and r.kolom = fk.kolom and r.induk = p_induk
  union all
  select r.anak, r.kolom, r.induk_kolom, r.aksi, r.syarat, r.aksi_lain, r.extra,
         coalesce((select attnotnull from pg_attribute where attrelid = to_regclass('public.' || r.anak) and attname = r.kolom), false)
  from public.sampah_relasi r
  where r.induk = p_induk and r.induk_kolom is not null and not exists (select 1 from fk where fk.anak = r.anak and fk.kolom = r.kolom) $$;

-- kumpulkan baris yang ikut terhapus, tautan yang dilepas, dan penghalang
create or replace function public.sampah_kumpul(p_tabel text, p_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare
  antre jsonb; baris jsonb := '[]'; lepas jsonb := '[]'; tolak jsonb := '[]'; kunci text[]; pk text[];
  r jsonb; cur jsonb; t text; rel record; child jsonb; k text; ok boolean; a text; i int := 0; s jsonb; c text;
begin
  pk := public.sampah_pk(p_tabel);
  if pk is null or array_length(pk, 1) <> 1 then raise exception 'Data % tidak bisa dihapus dari sini', public.sampah_label(p_tabel); end if;
  execute format('select to_jsonb(x) from public.%I x where x.%I::text = $1', p_tabel, pk[1]) into r using p_id;
  if r is null then raise exception 'Data tidak ditemukan (mungkin sudah dihapus)'; end if;
  antre := jsonb_build_array(jsonb_build_object('t', p_tabel, 'r', r));
  kunci := array[public.sampah_kunci(p_tabel, r)];
  while i < jsonb_array_length(antre) loop
    cur := antre -> i; i := i + 1; t := cur ->> 't';
    if i > 20000 then raise exception 'Terlalu banyak data terkait (lebih dari 20.000 baris)'; end if;
    baris := baris || jsonb_build_array(cur);
    for rel in select * from public.sampah_rel(t) loop
      if (cur -> 'r' ->> rel.induk_kolom) is null then continue; end if;
      for child in execute format('select to_jsonb(x) from public.%I x where x.%I::text = $1', rel.anak, rel.kolom) using cur -> 'r' ->> rel.induk_kolom loop
        k := public.sampah_kunci(rel.anak, child);
        if k = any(kunci) then continue; end if;
        a := rel.aksi;
        if rel.syarat is not null then execute 'select ' || rel.syarat into ok using cur -> 'r', child; if not coalesce(ok, false) then a := rel.aksi_lain; end if; end if;
        if a = 'lepas' and rel.wajib then a := 'tolak'; end if;
        if a = 'ikut' then
          antre := antre || jsonb_build_array(jsonb_build_object('t', rel.anak, 'r', child)); kunci := kunci || k;
        elsif a = 'lepas' then
          s := jsonb_build_object(rel.kolom, child -> rel.kolom);
          foreach c in array rel.extra loop s := s || jsonb_build_object(c, child -> c); end loop;
          lepas := lepas || jsonb_build_array(jsonb_build_object('t', rel.anak, 'kk', k, 'r', child, 's', s));
        else
          tolak := tolak || jsonb_build_array(jsonb_build_object('t', rel.anak, 'kk', k));
        end if;
      end loop;
    end loop;
  end loop;
  lepas := coalesce((select jsonb_agg(x) from jsonb_array_elements(lepas) x where not ((x ->> 'kk') = any(kunci))), '[]');
  tolak := coalesce((select jsonb_agg(jsonb_build_object('t', t2, 'label', public.sampah_label(t2), 'n', n)) from (
             select x ->> 't' t2, count(distinct x ->> 'kk') n from jsonb_array_elements(tolak) x where not ((x ->> 'kk') = any(kunci)) group by 1) z), '[]');
  return jsonb_build_object('baris', baris, 'lepas', lepas, 'tolak', tolak,
    'ringkas', (select jsonb_agg(jsonb_build_object('t', t2, 'label', public.sampah_label(t2), 'n', n) order by mn) from (
                 select x ->> 't' t2, count(*) n, min(o) mn from jsonb_array_elements(baris) with ordinality e(x, o) group by 1) z),
    'lepas_ringkas', coalesce((select jsonb_agg(jsonb_build_object('t', t2, 'label', public.sampah_label(t2), 'n', n)) from (
                 select x ->> 't' t2, count(distinct x ->> 'kk') n from jsonb_array_elements(lepas) x group by 1) z), '[]'));
end $$;

-- hak: hapus (admin/spv) dan batal (pengaju sebelum diproses, tim SHE selama belum final)
create or replace function public.sampah_izin(t text, r jsonb) returns jsonb language plpgsql stable security definer set search_path = public as $$
declare adm boolean := public.my_role() in ('admin', 'spv'); she boolean := public.is_she(); me text := auth.uid()::text; st text := r ->> 'status'; bt boolean := false;
begin
  if auth.uid() is null then return jsonb_build_object('hapus', false, 'batal', false); end if;
  if t in ('profiles', 'sampah', 'sampah_relasi', 'counter', 'setting', 'notif', 'push_sub', 'impor_staging', 'reset_sandi_minta', 'gudang_stok', 'apd_stok') then adm := false; end if;
  bt := case t
    when 'hazard' then (st = 'baru' and r ->> 'dibuat_oleh' = me) or (she and st not in ('closed', 'ditolak'))
    when 'kimper_pengajuan' then (st in ('draft', 'diajukan') and r ->> 'dibuat_oleh' = me) or (she and st <> 'disetujui')
    when 'apd_distribusi' then (st = 'diajukan' and r ->> 'dibuat_oleh' = me) or (she and st in ('diajukan', 'disetujui'))
    when 'apd_minta' then she and st = 'menunggu_she'
    when 'apd_ba' then she and st in ('menunggu_atasan', 'menunggu_she')
    when 'investigasi' then she and st not in ('selesai', 'batal')
    else false end;
  return jsonb_build_object('hapus', adm, 'batal', coalesce(bt, false));
end $$;

-- dampak ke stok: arah -1 saat dihapus, +1 saat dipulihkan
create or replace function public.sampah_dampak(t text, r jsonb, arah int) returns void language plpgsql security definer set search_path = public as $$
declare q numeric; rs numeric; nm text; m public.lb3_masuk;
begin
  if t = 'gudang_tx' then
    insert into public.gudang_stok (barang_id, ukuran) values ((r ->> 'barang_id')::int, coalesce(r ->> 'ukuran', '-')) on conflict do nothing;
    update public.gudang_stok set qty = qty + arah * coalesce((r ->> 'selisih')::numeric, 0),
           rusak = rusak + arah * case r ->> 'tipe' when 'rusak' then (r ->> 'qty')::numeric when 'perbaikan' then -(r ->> 'qty')::numeric else 0 end, updated_at = now()
     where barang_id = (r ->> 'barang_id')::int and ukuran = coalesce(r ->> 'ukuran', '-') returning qty, rusak into q, rs;
    if q < 0 or rs < 0 then
      select nama into nm from public.gudang_barang where id = (r ->> 'barang_id')::int;
      raise exception 'Stok % % akan menjadi minus (%). Hapus/pulihkan transaksi lain yang terkait lebih dulu.', nm, case when coalesce(r ->> 'ukuran', '-') = '-' then '' else 'ukuran ' || (r ->> 'ukuran') end, least(q, rs);
    end if;
  elsif t = 'apd_tx' then
    insert into public.apd_stok (jenis_kode, ukuran, qty) values (r ->> 'jenis_kode', coalesce(r ->> 'ukuran', '-'), 0) on conflict do nothing;
    update public.apd_stok set qty = qty + arah * coalesce((r ->> 'selisih')::numeric, 0), updated_at = now()
     where jenis_kode = r ->> 'jenis_kode' and ukuran = coalesce(r ->> 'ukuran', '-') returning qty into q;
    if q < 0 then raise exception 'Stok APD % akan menjadi minus (%)', r ->> 'jenis_kode', q; end if;
  elsif t = 'lb3_alokasi' then
    update public.lb3_masuk set sisa_kg = sisa_kg - arah * (r ->> 'kg')::numeric where id = (r ->> 'masuk_id')::uuid returning * into m;
    if m.id is not null then
      if m.sisa_kg < 0 or m.sisa_kg > m.jumlah_kg then raise exception 'Sisa limbah B3 % tidak konsisten (% kg)', m.nomor, m.sisa_kg; end if;
      update public.lb3_masuk set status = case when sisa_kg <= 0 then 'keluar' when sisa_kg < jumlah_kg then 'sebagian' else 'disimpan' end where id = m.id;
    end if;
  end if;
end $$;

create or replace function public.sampah_nama() returns text language sql stable security definer set search_path = public as $$
  select coalesce((select nama from public.profiles where id = auth.uid()), 'Sistem') $$;

create or replace function public.sampah_cek(p_tabel text, p_id text) returns jsonb language plpgsql security definer set search_path = public as $$
declare pk text[] := public.sampah_pk(p_tabel); r jsonb; iz jsonb; k jsonb;
begin
  if pk is null or array_length(pk, 1) <> 1 then return jsonb_build_object('hapus', false, 'batal', false); end if;
  execute format('select to_jsonb(x) from public.%I x where x.%I::text = $1', p_tabel, pk[1]) into r using p_id;
  if r is null then return jsonb_build_object('hapus', false, 'batal', false); end if;
  iz := public.sampah_izin(p_tabel, r);
  if not ((iz ->> 'hapus')::boolean or (iz ->> 'batal')::boolean) then return iz; end if;
  begin
    k := public.sampah_kumpul(p_tabel, p_id);
    return iz || jsonb_build_object('judul', public.sampah_judul(p_tabel, r), 'ringkas', k -> 'ringkas', 'lepas', k -> 'lepas_ringkas', 'tolak', k -> 'tolak',
      'peringatan', case when exists (select 1 from jsonb_array_elements(k -> 'lepas') x where x ->> 't' = 'kimper' and x -> 's' ? 'pengajuan_id')
                         then jsonb_build_array('Mine Permit-nya tetap ada. Masa berlaku kartu TIDAK mundur otomatis — sesuaikan manual bila perlu.') else '[]'::jsonb end);
  exception when others then return iz || jsonb_build_object('judul', public.sampah_judul(p_tabel, r), 'galat', sqlerrm);
  end;
end $$;

create or replace function public.sampah_hapus(p_tabel text, p_id text, p_alasan text, p_jenis text default 'hapus') returns uuid language plpgsql security definer set search_path = public as $$
declare pk text[] := public.sampah_pk(p_tabel); r jsonb; iz jsonb; k jsonb; x jsonb; c text; v_id uuid; jd text;
begin
  if p_jenis not in ('hapus', 'batal') then raise exception 'Jenis tidak dikenal'; end if;
  if length(trim(coalesce(p_alasan, ''))) < 3 then raise exception 'Alasan wajib diisi'; end if;
  if pk is null or array_length(pk, 1) <> 1 then raise exception 'Data ini tidak bisa dihapus dari sini'; end if;
  execute format('select to_jsonb(x) from public.%I x where x.%I::text = $1 for update', p_tabel, pk[1]) into r using p_id;
  if r is null then raise exception 'Data tidak ditemukan (mungkin sudah dihapus)'; end if;
  iz := public.sampah_izin(p_tabel, r);
  if not (iz ->> p_jenis)::boolean then
    raise exception '%', case p_jenis when 'hapus' then 'Hanya Administrator / SPV SHE yang bisa menghapus data' else 'Data ini sudah diproses — tidak bisa dibatalkan lagi' end;
  end if;
  k := public.sampah_kumpul(p_tabel, p_id);
  if jsonb_array_length(k -> 'tolak') > 0 then
    raise exception 'Tidak bisa dihapus: masih dipakai oleh %. Hapus data tersebut dulu atau nonaktifkan saja.',
      (select string_agg((x ->> 'n') || ' ' || (x ->> 'label'), ', ') from jsonb_array_elements(k -> 'tolak') x);
  end if;
  jd := public.sampah_judul(p_tabel, r);
  perform set_config('sampah.aktif', '1', true);
  set constraints all deferred;
  for x in select * from jsonb_array_elements(k -> 'baris') loop perform public.sampah_dampak(x ->> 't', x -> 'r', -1); end loop;
  for x in select * from jsonb_array_elements(k -> 'lepas') loop
    for c in select jsonb_object_keys(x -> 's') loop
      execute format('update public.%I set %I = null where %s', x ->> 't', c, public.sampah_where(x ->> 't', x -> 'r'));
    end loop;
    if x ->> 't' = 'kimper' and x -> 's' ? 'pengajuan_id' then
      update public.kimper kp set pengajuan_id = (select p.id from public.kimper_pengajuan p where p.kimper_id = kp.id and p.status = 'disetujui' and p.id::text <> p_id order by p.approved_at desc nulls last limit 1)
       where kp.id = (x -> 'r' ->> 'id')::uuid;
    end if;
  end loop;
  for x in select * from jsonb_array_elements(k -> 'baris') loop
    execute format('delete from public.%I where %s', x ->> 't', public.sampah_where(x ->> 't', x -> 'r'));
  end loop;
  insert into public.sampah (jenis, tabel, pk, judul, baris, lepas, ringkas, alasan, oleh_nama)
  values (p_jenis, p_tabel, p_id, jd, k -> 'baris', k -> 'lepas', coalesce(k -> 'ringkas', '[]'), trim(p_alasan), public.sampah_nama()) returning id into v_id;
  perform set_config('sampah.aktif', '', true);
  if p_jenis = 'batal' then
    perform public.notif_she(jd || ' dibatalkan', 'Oleh ' || public.sampah_nama() || ': ' || trim(p_alasan), '/sampah');
  end if;
  return v_id;
end $$;

create or replace function public.sampah_pulihkan(p_id uuid) returns text language plpgsql security definer set search_path = public as $$
declare e public.sampah; x jsonb; c text; cols text;
begin
  if public.my_role() not in ('admin', 'spv') then raise exception 'Hanya Administrator / SPV SHE yang bisa memulihkan data'; end if;
  select * into e from public.sampah where id = p_id for update;
  if e.id is null then raise exception 'Data sampah tidak ditemukan'; end if;
  if e.dipulihkan_at is not null then raise exception 'Data ini sudah dipulihkan'; end if;
  perform set_config('sampah.aktif', '1', true);
  set constraints all deferred;
  for x in select * from jsonb_array_elements(e.baris) loop
    select string_agg(quote_ident(attname), ', ' order by attnum) into cols from pg_attribute
     where attrelid = to_regclass('public.' || (x ->> 't')) and attnum > 0 and not attisdropped and attgenerated = '';
    begin
      execute format('insert into public.%I (%s) overriding system value select %s from jsonb_populate_record(null::public.%I, $1)', x ->> 't', cols, cols, x ->> 't') using x -> 'r';
    exception when unique_violation then
      raise exception 'Tidak bisa dipulihkan: % sudah ada lagi (data baru dengan nomor/kode yang sama). %', public.sampah_label(x ->> 't'), sqlerrm;
    end;
  end loop;
  for x in select * from jsonb_array_elements(e.baris) loop perform public.sampah_dampak(x ->> 't', x -> 'r', 1); end loop;
  for x in select * from jsonb_array_elements(e.lepas) loop
    for c in select jsonb_object_keys(x -> 's') loop
      execute format('update public.%I set %I = (jsonb_populate_record(null::public.%I, $1)).%I where %s', x ->> 't', c, x ->> 't', c, public.sampah_where(x ->> 't', x -> 'r')) using x -> 's';
    end loop;
  end loop;
  update public.sampah set dipulihkan_at = now(), dipulihkan_nama = public.sampah_nama() where id = p_id;
  perform set_config('sampah.aktif', '', true);
  return e.tabel || '/' || e.pk;
end $$;

-- hapus permanen dari tempat sampah (tidak bisa dipulihkan lagi)
create or replace function public.sampah_buang(p_id uuid) returns void language plpgsql security definer set search_path = public as $$
begin
  if public.my_role() not in ('admin', 'spv') then raise exception 'Hanya Administrator / SPV SHE'; end if;
  delete from public.sampah where id = p_id;
end $$;

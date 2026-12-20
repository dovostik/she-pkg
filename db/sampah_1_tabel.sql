-- Tempat Sampah: tabel, aturan relasi, FK deferrable
create table if not exists public.sampah (
  id uuid primary key default gen_random_uuid(),
  jenis text not null check (jenis in ('hapus','batal')),
  tabel text not null, pk text not null, judul text not null,
  baris jsonb not null,
  lepas jsonb not null default '[]',
  ringkas jsonb not null default '[]',
  alasan text not null,
  oleh uuid default auth.uid(), oleh_nama text, at timestamptz not null default now(),
  dipulihkan_at timestamptz, dipulihkan_nama text
);
create index if not exists sampah_tabel on public.sampah (tabel, pk);
alter table public.sampah enable row level security;
create policy sampah_baca on public.sampah for select to authenticated using (public.my_role() in ('admin','spv'));

create table if not exists public.sampah_relasi (
  anak text not null, kolom text not null, induk text not null, induk_kolom text,
  aksi text not null check (aksi in ('ikut','lepas','tolak')), syarat text, aksi_lain text check (aksi_lain in ('ikut','lepas','tolak')),
  extra text[] not null default '{}',
  primary key (anak, kolom, induk)
);
alter table public.sampah_relasi enable row level security;

insert into public.sampah_relasi (anak, kolom, induk, induk_kolom, aksi, syarat, aksi_lain, extra) values
 ('kimper_log','hazard_id','hazard','id','lepas',null,null,'{}'),
 ('insiden','hazard_id','hazard','id','lepas',null,null,'{}'),
 ('perangkat_blokir','hazard_id','hazard','id','lepas',null,null,'{}'),
 ('kom_item','kom_id','kom','id','ikut',null,null,'{}'),
 ('kom_foto','kom_id','kom','id','ikut',null,null,'{}'),
 ('kom_inspeksi','kom_id','kom','id','ikut',null,null,'{}'),
 ('kom_log','kom_id','kom','id','ikut',null,null,'{}'),
 ('kom_foto','item_id','kom_item','id','ikut',null,null,'{}'),
 ('apd_tx','distribusi_id','apd_distribusi','id','ikut',null,null,'{}'),
 ('apd_pegangan','distribusi_id','apd_distribusi','id','ikut',null,null,'{}'),
 ('kimper','diganti_oleh','kimper','id','lepas',null,null,'{}'),
 ('kimper_pengajuan','kimper_lama_id','kimper','id','ikut','($2->>''jenis'') = ''perpanjangan'' or ($2->>''status'') <> ''disetujui''','lepas','{}'),
 ('kimper_pengajuan','kimper_id','kimper','id','ikut',null,null,'{}'),
 ('notif_sim_log','kimper_id','kimper','id','ikut',null,null,'{}'),
 ('kimper_accident','kimper_id','kimper','id','ikut',null,null,'{}'),
 ('pelanggaran','kimper_id','kimper','id','lepas',null,null,'{}'),
 ('kimper_pindah_owner','kimper_id','kimper','id','ikut',null,null,'{}'),
 ('kimper','pengajuan_id','kimper_pengajuan','id','ikut','($1->>''jenis'') is distinct from ''perpanjangan''','lepas','{}'),
 ('kimper_accident','insiden_id','insiden','id','lepas',null,null,'{}'),
 ('gudang_stok','barang_id','gudang_barang','id','ikut',null,null,'{}'),
 ('apd_stok','jenis_kode','apd_jenis','kode','ikut',null,null,'{}'),
 ('area','pic_id','karyawan','id','lepas',null,null,'{}'),
 ('gudang_tx','pegangan_id','apd_pegangan','id','ikut',null,null,'{}'),
 ('apd_minta_item','pegangan_id','apd_pegangan','id','lepas',null,null,'{diserahkan_at}'),
 ('apd_ba','pegangan_baru_id','apd_pegangan','id','lepas',null,null,'{diganti_at}')
on conflict (anak, kolom, induk) do update set induk_kolom = excluded.induk_kolom, aksi = excluded.aksi, syarat = excluded.syarat, aksi_lain = excluded.aksi_lain, extra = excluded.extra;

-- semua FK di public dibuat deferrable (diperiksa di akhir transaksi) supaya hapus/pulihkan tidak tergantung urutan
do $$ declare c record; begin
  for c in select conrelid::regclass::text t, conname from pg_constraint where contype = 'f' and connamespace = 'public'::regnamespace and not condeferrable loop
    execute format('alter table %s alter constraint %I deferrable initially immediate', c.t, c.conname);
  end loop;
end $$;

/* Dashboard SHE (mingguan / bulanan / year to date) dengan grafik + laporan Gudang, Mine Permit, Hazard (cetak & Excel). */
(function () {
  const A = () => window.App;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => A().esc(s);
  const tgl = s => A().tgl(s);
  const fmt = n => (Math.round((+n || 0) * 10) / 10).toLocaleString('id-ID');
  const BLN = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const hariIni = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
  const iso = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0');
  const WARNA = { a: '#034896', b: '#017129', c: '#d97706', d: '#b42318', e: '#7a5af8' };

  /* periode dashboard selalu di dalam SATU tahun (default tahun berjalan) supaya laporan tahun baru mulai dari nol */
  const TAHUN_AWAL = 2026;
  const tahunIni = () => +hariIni().slice(0, 4);
  const tahunDari = params => { const y = +(params && params.get('th')) || tahunIni(); return Math.min(tahunIni(), Math.max(TAHUN_AWAL, y)); };
  function rentang(mode, th) {
    const kini = tahunIni(), y = th || kini, lalu = y < kini;
    const t = lalu ? new Date(y, 11, 31) : new Date(hariIni() + 'T00:00:00'), awal = y + '-01-01';
    if (mode === 'minggu') { const s = new Date(t); s.setDate(t.getDate() - ((t.getDay() + 6) % 7) - 7 * 7); const d = iso(s) < awal ? awal : iso(s);
      return { dari: d, sampai: iso(t), skala: 'minggu', judul: '8 minggu terakhir' + (lalu ? ' ' + y : ''), kini: lalu ? 'Minggu terakhir ' + y : 'Minggu ini', th: y }; }
    if (mode === 'ytd') return { dari: awal, sampai: iso(t), skala: 'bulan', judul: (lalu ? 'Total tahun ' : 'Year to date ') + y, kini: (lalu ? 'Total ' : 'YTD ') + y, th: y };
    return { dari: awal, sampai: iso(t), skala: 'bulan', judul: 'Bulanan Jan–' + BLN[t.getMonth()] + ' ' + y, kini: lalu ? 'Des ' + y : 'Bulan ini', th: y };
  }
  const labelT = (t, skala) => { const d = new Date(t + 'T00:00:00'); return skala !== 'month' ? d.getDate() + ' ' + BLN[d.getMonth()] : BLN[d.getMonth()] + (d.getMonth() === 0 ? ' ' + String(d.getFullYear()).slice(2) : ''); };

  /* grafik batang berkelompok (SVG), garis opsional */
  function grafik(seri, kunci, skala, opsi = {}) {
    const W = 440, H = 210, pl = 30, pb = 24, pt = 14, n = seri.length, g = kunci.filter(k => !k.garis), gl = kunci.filter(k => k.garis);
    const maks = Math.max(1, ...seri.flatMap(s => kunci.map(k => +s[k.k] || 0)));
    const pw = Math.pow(10, Math.floor(Math.log10(Math.max(1, maks / 4)))), atas = maks <= 4 ? 4 : 4 * Math.ceil(maks / 4 / pw) * pw, cw = (W - pl - 8) / n, bw = Math.max(3, Math.min(22, (cw - 6) / Math.max(1, g.length)));
    const y = v => pt + (H - pt - pb) * (1 - v / atas);
    let s = '<svg viewBox="0 0 ' + W + ' ' + H + '" class="grafik" role="img" aria-label="' + esc(opsi.judul || 'grafik') + '">';
    for (let i = 0; i <= 4; i++) { const v = atas * i / 4, yy = y(v); s += '<line x1="' + pl + '" x2="' + (W - 4) + '" y1="' + yy + '" y2="' + yy + '" stroke="#e4e7ec"/><text x="' + (pl - 4) + '" y="' + (yy + 3) + '" text-anchor="end" font-size="10" fill="#667085">' + fmt(v) + '</text>'; }
    seri.forEach((d, i) => { const x0 = pl + i * cw + (cw - bw * g.length) / 2;
      g.forEach((k, j) => { const v = +d[k.k] || 0, yy = y(v); s += '<rect x="' + (x0 + j * bw) + '" y="' + yy + '" width="' + (bw - 1) + '" height="' + Math.max(0, H - pb - yy) + '" fill="' + k.w + '" rx="1.5"><title>' + esc(k.t + ': ' + fmt(v)) + '</title></rect>';
        if (v && n <= 13 && bw >= 8) s += '<text x="' + (x0 + j * bw + bw / 2) + '" y="' + (yy - 2) + '" text-anchor="middle" font-size="9" fill="#344054">' + fmt(v) + '</text>'; });
      if (i % Math.ceil(n / 12) === 0) s += '<text x="' + (pl + i * cw + cw / 2) + '" y="' + (H - 9) + '" text-anchor="middle" font-size="10" fill="#667085">' + esc(labelT(d.t, skala)) + '</text>'; });
    gl.forEach(k => { s += '<polyline fill="none" stroke="' + k.w + '" stroke-width="2" stroke-dasharray="4 3" points="' + seri.map((d, i) => (pl + i * cw + cw / 2) + ',' + y(+d[k.k] || 0)).join(' ') + '"/>' +
      seri.map((d, i) => '<circle cx="' + (pl + i * cw + cw / 2) + '" cy="' + y(+d[k.k] || 0) + '" r="2.5" fill="' + k.w + '"><title>' + esc(k.t + ': ' + fmt(d[k.k])) + '</title></circle>').join(''); });
    s += '</svg><div class="legenda">' + kunci.map(k => '<span><i style="background:' + k.w + (k.garis ? ';height:2px' : '') + '"></i>' + esc(k.t) + '</span>').join('') + '</div>';
    return s;
  }
  const batangH = (rows, lbl, val, w = WARNA.a) => { const m = Math.max(1, ...rows.map(r => +r[val] || 0));
    return rows.length ? '<div class="hbar">' + rows.map(r => '<div class="hb"><span class="hl">' + esc(r[lbl]) + '</span><span class="hv"><i style="width:' + (100 * (+r[val] || 0) / m) + '%;background:' + w + '"></i></span><b>' + fmt(r[val]) + '</b></div>').join('') + '</div>' : '<p class="muted small">Belum ada data.</p>'; };
  const kpi = (judul, nilai, ket, kelas = '') => '<div class="kpi ' + kelas + '"><span>' + esc(judul) + '</span><b>' + nilai + '</b>' + (ket ? '<small>' + ket + '</small>' : '') + '</div>';
  const jumlah = (seri, k, mode) => mode === 'ytd' ? seri.reduce((a, s) => a + (+s[k] || 0), 0) : +(seri[seri.length - 1] || {})[k] || 0;
  const sebelum = (seri, k, mode) => mode === 'ytd' ? null : +(seri[seri.length - 2] || {})[k] || 0;
  const delta = (a, b) => b == null ? '' : a === b ? 'sama dengan periode lalu' : (a > b ? '▲ ' : '▼ ') + fmt(Math.abs(a - b)) + ' dari periode lalu';


  /* ---------- insiden (investigasi) ---------- */
  const lihatInsiden = () => A().isShe() || A().role() === 'viewer';
  const KOL_INS = 'id,nomor,tgl,jam,status,jenis_insiden,nilai_risiko,lokasi_tipe,lokasi,unit,judul,waktu,pelaku_nama,pelaku_perusahaan,pelaku_kat_jabatan,lap_cedera,alat:lap->alat,sebab:lap->sebab,tindakan:lap->tindakan,kerusakan:lap->kerusakan,cedera:lap->cedera';
  async function muatInsiden(dari, sampai) {
    if (!lihatInsiden() || !window.Inv) return null;
    try { return await A().q(A().sb.from('investigasi').select(KOL_INS).gte('tgl', dari).lte('tgl', sampai).neq('status', 'batal').order('tgl').limit(2000)); } catch (e) { return null; }
  }
  const CEDERA = ['first_aid', 'medical', 'lti', 'fatal'];
  const biayaIns = x => (x.kerusakan || []).reduce((a, k) => a + (+k.biaya || 0), 0) + (+(x.cedera || {}).biaya || 0);
  function isiSeriInsiden(seri, ins) {
    const t = seri.map(s => s.t);
    seri.forEach(s => { s.ins = 0; s.ins_nm = 0; s.ins_pd = 0; s.ins_cd = 0; });
    ins.forEach(x => { let i = t.length - 1; while (i > 0 && x.tgl < t[i]) i--; const s = seri[i]; if (!s) return;
      s.ins++; if (x.jenis_insiden === 'nearmiss') s.ins_nm++; else if (x.jenis_insiden === 'property_damage') s.ins_pd++; else if (CEDERA.includes(x.jenis_insiden)) s.ins_cd++; });
  }
  const hitung = (rows, fk) => { const m = {}; rows.forEach(x => [].concat(fk(x)).filter(k => k != null && k !== '').forEach(k => { m[k] = (m[k] || 0) + 1; })); return Object.entries(m).map(([k, n]) => ({ k, n })).sort((a, b) => b.n - a.n); };
  const labelSebab = s => { const S = Inv.SEBAB[s.kat]; return S ? (S[2][s.no - 1] || '?') + (s.lain ? ': ' + s.lain : '') : '?'; };
  function rekapInsiden(ins) {
    const tdk = ins.flatMap(x => (x.tindakan || []).map(t => Object.assign({ nomor: x.nomor }, t)));
    const hari = new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
    return {
      total: ins.length, nm: ins.filter(x => x.jenis_insiden === 'nearmiss').length, pd: ins.filter(x => x.jenis_insiden === 'property_damage').length,
      cedera: ins.filter(x => CEDERA.includes(x.jenis_insiden)).length, lti: ins.filter(x => ['lti', 'fatal'].includes(x.jenis_insiden)).length,
      biaya: ins.reduce((a, x) => a + biayaIns(x), 0),
      proses: ins.filter(x => x.status !== 'selesai').length, selesai: ins.filter(x => x.status === 'selesai').length,
      tdk_open: tdk.filter(t => !t.selesai).length, tdk_telat: tdk.filter(t => !t.selesai && t.batas && t.batas < hari).length, tdk_total: tdk.length,
      jenis: hitung(ins, x => Inv.JENIS[x.jenis_insiden] || x.jenis_insiden),
      risiko: ['AA', 'A', 'B', 'C'].map(k => ({ k: 'Risiko ' + k, n: ins.filter(x => x.nilai_risiko === k).length })).filter(x => x.n),
      tempat: hitung(ins, x => (Inv.TEMPAT.find(t => t[0] === x.lokasi_tipe) || [, 'Belum diisi'])[1]),
      waktu: hitung(ins, x => x.waktu ? x.waktu[0].toUpperCase() + x.waktu.slice(1) : 'Belum diisi'),
      alat: hitung(ins, x => [...new Set((x.alat || []).map(a => (Inv.ALAT.find(z => z[0] === a.kode) || [, a.kode])[1]))]),
      perusahaan: hitung(ins, x => x.pelaku_perusahaan || 'Belum diisi'),
      jabatan: hitung(ins, x => x.pelaku_kat_jabatan || 'Belum diisi'),
      sebab_l: hitung(ins, x => (x.sebab || []).filter(s => s.kat === 'TB' || s.kat === 'KB').map(labelSebab)).slice(0, 8),
      sebab_d: hitung(ins, x => (x.sebab || []).filter(s => s.kat === 'FP' || s.kat === 'FK').map(labelSebab)).slice(0, 8),
      status: hitung(ins, x => Inv.ST[x.status] || x.status)
    };
  }
  /* ---------- commissioning unit ---------- */
  const lihatKom = () => A().isShe() || A().role() === 'viewer';
  const SINGKAT_F = { lv: 'LV', dt: 'DT', he: 'Alat berat', crane: 'Crane', tower: 'Tower lamp', pompa: 'Pompa' };
  const PROSES_K = ['diajukan', 'inspeksi', 'perlu_perbaikan', 'perbaikan_dikirim'];
  const tglWib = ts => ts ? new Date(new Date(ts).getTime() + 7 * 36e5).toISOString().slice(0, 10) : null;
  async function muatKom() {
    if (!lihatKom() || !window.Kom) return null;
    try {
      const [kom, form, insp, item] = await Promise.all([
        A().q(A().sb.from('kom').select('id,nomor,status,form_kode,unit_kode,jenis_unit,type_unit,putaran,pengaju_nama,created_at,updated_at,lolos_at,lolos_nama,nomor_stiker,dicabut_at,dicabut_alasan,perusahaan:perusahaan(kode,nama)').order('created_at').limit(5000)),
        A().q(A().sb.from('kom_form').select('kode,nama,no_form').order('urut')),
        A().q(A().sb.from('kom_inspeksi').select('kom_id,putaran,selesai_at,hasil,jml_fail,petugas_nama').not('selesai_at', 'is', null).limit(10000)),
        A().q(A().sb.from('kom_item').select('kom_id,ref,item,temuan,pernah_gagal').eq('pernah_gagal', true).limit(20000))]);
      const F = {}; form.forEach(f => { F[f.kode] = f; });
      return { kom, F, insp, item };
    } catch (e) { return null; }
  }
  function isiSeriKom(seri, K) {
    const t = seri.map(s => s.t), slot = d => { if (!d || d < t[0]) return null; let i = t.length - 1; while (i > 0 && d < t[i]) i--; return seri[i]; };
    seri.forEach(s => { s.kom_aju = 0; s.kom_insp = 0; s.kom_gagal = 0; s.kom_lolos = 0; });
    K.kom.forEach(k => { if (k.status === 'batal') return; const a = slot(tglWib(k.created_at)); if (a) a.kom_aju++; const l = slot(tglWib(k.lolos_at)); if (l) l.kom_lolos++; });
    K.insp.forEach(x => { const s = slot(tglWib(x.selesai_at)); if (s) { s.kom_insp++; if (x.hasil === 'gagal') s.kom_gagal++; } });
  }
  function rekapKom(K, dari, sampai) {
    const dlm = ts => { const d = tglWib(ts); return d && d >= dari && d <= sampai; };
    const kom = K.kom.filter(k => k.status !== 'batal'), ini = kom.filter(k => dlm(k.created_at)), byId = {}; K.kom.forEach(k => { byId[k.id] = k; });
    const insp = K.insp.filter(x => dlm(x.selesai_at)), p1 = insp.filter(x => x.putaran === 1);
    const lolosP = kom.filter(k => k.lolos_at && dlm(k.lolos_at)), hari = (a, b) => (new Date(b) - new Date(a)) / 864e5;
    const proses = kom.filter(k => PROSES_K.includes(k.status)), now = Date.now();
    const temuanBuka = K.item.filter(i => i.temuan && byId[i.kom_id] && PROSES_K.includes(byId[i.kom_id].status));
    const gagalItem = K.item.filter(i => byId[i.kom_id] && dlm(byId[i.kom_id].created_at));
    const nmF = k => (K.F[k] || {}).nama || k, per = {};
    ini.concat(proses.filter(k => !ini.includes(k))).forEach(k => { const p = (k.perusahaan || {}).nama || '-'; per[p] = per[p] || { k: p, aju: 0, proses: 0, perbaikan: 0, lolos: 0 }; if (ini.includes(k)) per[p].aju++; if (PROSES_K.includes(k.status)) per[p].proses++; if (k.status === 'perlu_perbaikan') per[p].perbaikan++; if (k.status === 'lolos') per[p].lolos++; });
    return {
      kom, ini, proses, lolosP, insp,
      menunggu: kom.filter(k => ['diajukan', 'perbaikan_dikirim'].includes(k.status)).length,
      di_cek: kom.filter(k => k.status === 'inspeksi').length,
      perbaikan: kom.filter(k => k.status === 'perlu_perbaikan').length,
      lolos_aktif: kom.filter(k => k.status === 'lolos').length,
      dicabut: kom.filter(k => k.status === 'dicabut').length,
      temuan_buka: temuanBuka.length,
      fpr: p1.length ? Math.round(100 * p1.filter(x => x.hasil === 'lolos').length / p1.length) : null, n_p1: p1.length,
      rata_putaran: lolosP.length ? lolosP.reduce((a, k) => a + (k.putaran || 1), 0) / lolosP.length : null,
      rata_hari: lolosP.length ? lolosP.reduce((a, k) => a + hari(k.created_at, k.lolos_at), 0) / lolosP.length : null,
      status: PROSES_K.concat(['lolos', 'dicabut']).map(s => ({ k: Kom.ST[s] || s, n: kom.filter(k => k.status === s).length })).filter(x => x.n),
      perusahaan: Object.values(per).sort((a, b) => (b.aju + b.proses) - (a.aju + a.proses)),
      form: hitung(ini, k => nmF(k.form_kode)),
      gagal: hitung(gagalItem, i => i.ref + ' ' + i.item + ' · ' + (SINGKAT_F[(byId[i.kom_id] || {}).form_kode] || '')).slice(0, 10),
      antre: proses.map(k => Object.assign({ lama: Math.floor((now - new Date(k.updated_at || k.created_at)) / 864e5), temuan: temuanBuka.filter(i => i.kom_id === k.id).length }, k)).sort((a, b) => b.lama - a.lama),
      nmF
    };
  }
  const tabelAntre = (rows, maks) => rows.length ? '<table class="tbl"><thead><tr><th>Unit</th><th>Perusahaan</th><th>Status</th><th>Putaran</th><th>Temuan</th><th>Sejak update</th></tr></thead><tbody>' +
    rows.slice(0, maks || rows.length).map(k => '<tr><td><a href="#/komisioning/' + k.id + '"><b>' + esc(k.unit_kode) + '</b></a><br><small class="muted">' + esc(k.nomor) + '</small></td><td>' + esc((k.perusahaan || {}).kode || '') + '</td><td>' + esc(Kom.ST[k.status] || k.status) + '</td><td>' + (k.putaran || '-') + '</td><td>' + (k.temuan ? '<b class="err">' + k.temuan + '</b>' : '0') + '</td><td' + (k.lama >= 3 ? ' class="err"' : '') + '>' + k.lama + ' hari</td></tr>').join('') +
    '</tbody></table>' + (maks && rows.length > maks ? '<p class="small muted">+' + (rows.length - maks) + ' unit lainnya</p>' : '') : '<p class="muted small">Tidak ada unit dalam proses.</p>';
  const tabelPer = rows => rows.length ? '<table class="tbl"><thead><tr><th>Perusahaan</th><th>Diajukan</th><th>Dalam proses</th><th>Perlu perbaikan</th></tr></thead><tbody>' + rows.map(x => '<tr><td>' + esc(x.k) + '</td><td>' + x.aju + '</td><td>' + x.proses + '</td><td' + (x.perbaikan ? ' class="err"' : '') + '>' + x.perbaikan + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted small">Belum ada data.</p>';
  async function view(v, parts, params) {
    if (!(A().isShe() || ['viewer', 'gudang'].includes(A().role()))) { v.innerHTML = '<div class="empty">Dashboard khusus tim SHE / KTT.</div>'; return; }
    const mode = params.get('m') || 'bulan', th = tahunDari(params), r = rentang(mode, th), bag = params.get('s') || 'semua', qth = '&th=' + th;
    const [d, ins, K] = await Promise.all([A().q(A().sb.rpc('dashboard_she', { p_dari: r.dari, p_sampai: r.sampai, p_skala: r.skala })), muatInsiden(r.dari, r.sampai), muatKom()]);
    if (ins) isiSeriInsiden(d.seri, ins);
    if (K) isiSeriKom(d.seri, K);
    const S = d.seri, sk = d.skala, J = k => jumlah(S, k, mode), P = k => sebelum(S, k, mode);
    const secG = '<section class="dsec"><div class="dsec-h"><h2>Gudang Safety &amp; APD</h2><a class="btn sm ghost no-print" href="#/gudang/laporan?' + (th < tahunIni() ? 'p=custom&dari=' + r.dari + '&sampai=' + r.sampai : 'p=' + mode) + '">Laporan barang keluar</a></div>' +
      '<div class="kpis">' + kpi('Barang keluar · ' + r.kini, fmt(J('keluar')), delta(J('keluar'), P('keluar'))) + kpi('APD diserahkan', fmt(J('apd')), 'lewat menu APD') +
        kpi('Barang masuk', fmt(J('masuk')), delta(J('masuk'), P('masuk'))) + kpi('Stok di bawah minimum', d.gudang.kritis.length, d.gudang.jumlah_barang + ' barang aktif', d.gudang.kritis.length ? 'warn' : '') +
        kpi('APD lewat jatuh tempo', fmt(d.apd.lewat_jt), fmt(d.apd.jt_30) + ' jatuh tempo ≤30 hari', d.apd.lewat_jt ? 'warn' : '') +
        kpi('BA & permintaan', fmt(d.apd.ba_proses + d.apd.minta_proses), 'menunggu proses · ' + (d.apd.ba_perlu_ganti + d.apd.minta_belum_serah) + ' belum diserahkan') + '</div>' +
      '<div class="dgrid"><div class="box"><h3>Barang masuk & keluar (' + esc(r.judul) + ')</h3>' + grafik(S, [{ k: 'keluar', t: 'Keluar', w: WARNA.d }, { k: 'masuk', t: 'Masuk', w: WARNA.b }, { k: 'apd', t: 'Keluar untuk APD karyawan', w: WARNA.c, garis: 1 }], sk) + '</div>' +
        '<div class="box"><h3>BA kerusakan/kehilangan & permintaan karyawan baru</h3>' + grafik(S, [{ k: 'ba', t: 'BA APD', w: WARNA.c }, { k: 'minta', t: 'Permintaan karyawan baru', w: WARNA.e }], sk) + '</div>' +
        '<div class="box"><h3>Barang paling banyak keluar</h3>' + batangH(d.gudang.top_keluar, 'nama', 'qty', WARNA.d) + '</div>' +
        '<div class="box"><h3>Barang keluar per departemen</h3>' + batangH(d.gudang.per_dept, 'departemen', 'qty') + '</div>' +
        '<div class="box"><h3>Stok kritis</h3>' + (d.gudang.kritis.length ? '<table class="tbl"><tbody>' + d.gudang.kritis.map(x => '<tr><td>' + esc(x.nama) + '</td><td class="err">' + fmt(x.stok) + ' / min ' + fmt(x.minimum) + ' ' + esc(x.satuan) + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted small">Semua stok aman.</p>') +
          (d.gudang.dipinjam ? '<p class="small">Alat sedang dipinjam: ' + fmt(d.gudang.dipinjam) + (d.gudang.pinjam_telat ? ' · <b class="err">' + d.gudang.pinjam_telat + ' terlambat</b>' : '') + '</p>' : '') + '</div></div></section>';
    const aktif = d.mp.aktif || {};
    const secM = '<section class="dsec"><div class="dsec-h"><h2>Mine Permit</h2><a class="btn sm ghost no-print" href="#/dashboard/laporan?jenis=mp&m=' + mode + qth + '">Laporan Mine Permit</a></div>' +
      '<div class="kpis">' + kpi('Aktif', fmt(d.mp.aktif_total), 'HM ' + fmt((aktif['HM-kimper'] || 0) + (aktif['HM-non_kimper'] || 0)) + ' · HK ' + fmt((aktif['HK-kimper'] || 0) + (aktif['HK-non_kimper'] || 0)) + ' · non-KIMPER ' + fmt((aktif['HM-non_kimper'] || 0) + (aktif['HK-non_kimper'] || 0))) +
        kpi('Terbit baru · ' + r.kini, fmt(J('mp_baru')), delta(J('mp_baru'), P('mp_baru'))) + kpi('Diperpanjang · ' + r.kini, fmt(J('mp_perp')), delta(J('mp_perp'), P('mp_perp'))) +
        kpi('Habis ≤30 hari', fmt(d.mp.habis_30), 'perlu perpanjangan', d.mp.habis_30 ? 'warn' : '') + kpi('Pengajuan diproses', fmt(d.mp.pengajuan_proses), fmt(d.mp.antre_cetak) + ' di antrean cetak') +
        kpi('Pelanggaran · ' + r.kini, fmt(J('plg')), delta(J('plg'), P('plg')), J('plg') ? 'warn' : '') + '</div>' +
      '<div class="dgrid"><div class="box"><h3>Mine Permit terbit, diperpanjang & habis (' + esc(r.judul) + ')</h3>' + grafik(S, [{ k: 'mp_baru', t: 'Terbit baru', w: WARNA.a }, { k: 'mp_perp', t: 'Diperpanjang', w: WARNA.b }, { k: 'mp_habis', t: 'Masa berlaku habis', w: WARNA.d, garis: 1 }], sk) + '</div>' +
        '<div class="box"><h3>Mine Permit aktif per perusahaan</h3>' + batangH(d.mp.per_perusahaan, 'perusahaan', 'n') + '</div>' +
        '<div class="box"><h3>Pelanggaran (' + esc(r.judul) + ')</h3>' + grafik(S, [{ k: 'plg', t: 'Pelanggaran', w: WARNA.d }], sk) + batangH(d.mp.plg_jenis, 'nama', 'n', WARNA.d) + '</div></div></section>';
    const RS = ['rendah', 'sedang', 'tinggi', 'ekstrem'], WR = { rendah: WARNA.b, sedang: WARNA.c, tinggi: WARNA.d, ekstrem: '#7a271a', belum: '#98a2b3' };
    const secH = '<section class="dsec"><div class="dsec-h"><h2>Hazard Report</h2><a class="btn sm ghost no-print" href="#/dashboard/laporan?jenis=hazard&m=' + mode + qth + '">Laporan hazard</a></div>' +
      '<div class="kpis">' + kpi('Dilaporkan · ' + r.kini, fmt(J('hz')), delta(J('hz'), P('hz'))) + kpi('Closed · ' + r.kini, fmt(J('hz_closed')), delta(J('hz_closed'), P('hz_closed'))) +
        kpi('Masih terbuka (saat ini)', fmt(d.hazard.terbuka), (d.hazard.terbuka_lalu ? '<b>' + d.hazard.terbuka_lalu + ' bawaan tahun sebelumnya</b> · ' : '') + Object.entries(d.hazard.per_status || {}).map(([k, n]) => k.replace('_', ' ') + ' ' + n).join(' · ')) + kpi('Lewat batas waktu', fmt(d.hazard.terlambat), 'belum closed', d.hazard.terlambat ? 'warn' : '') +
        kpi('Rata-rata closed', d.hazard.rata_close_hari == null ? '–' : fmt(d.hazard.rata_close_hari) + ' hari', 'dari temuan s/d closed') + '</div>' +
      '<div class="dgrid"><div class="box"><h3>Hazard dilaporkan & closed (' + esc(r.judul) + ')</h3>' + grafik(S, [{ k: 'hz', t: 'Dilaporkan', w: WARNA.c }, { k: 'hz_closed', t: 'Closed', w: WARNA.b }], sk) + '</div>' +
        '<div class="box"><h3>Per tingkat risiko (' + esc(r.judul) + ')</h3>' + batangH([...RS, 'belum'].filter(k => (d.hazard.per_risiko || {})[k]).map(k => ({ k: k === 'belum' ? 'belum diverifikasi' : k, n: d.hazard.per_risiko[k] })), 'k', 'n', WARNA.c) + '</div>' +
        '<div class="box"><h3>Per area (' + esc(r.judul) + ')</h3>' + (d.hazard.per_area.length ? '<table class="tbl"><thead><tr><th>Area</th><th>Temuan</th><th>Closed</th></tr></thead><tbody>' + d.hazard.per_area.map(x => '<tr><td>' + esc(x.nama) + '</td><td>' + x.n + '</td><td>' + x.closed + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted small">Belum ada hazard pada periode ini.</p>') + '</div></div></section>';
    let secI = '';
    if (ins) { const R = rekapInsiden(ins), Ji = k => mode === 'ytd' ? d.seri.reduce((a, s) => a + (s[k] || 0), 0) : (d.seri[d.seri.length - 1] || {})[k] || 0, Pi = k => mode === 'ytd' ? null : (d.seri[d.seri.length - 2] || {})[k] || 0;
      secI = '<section class="dsec"><div class="dsec-h"><h2>Insiden</h2><span class="no-print"><a class="btn sm ghost" href="#/insiden">Daftar insiden</a> <a class="btn sm ghost" href="#/dashboard/laporan?jenis=insiden&m=' + mode + qth + '">Laporan insiden</a></span></div>' +
        '<div class="kpis">' + kpi('Insiden · ' + r.kini, fmt(Ji('ins')), delta(Ji('ins'), Pi('ins')), Ji('ins') ? 'warn' : '') + kpi('Total ' + r.judul.toLowerCase(), fmt(R.total), 'Near miss ' + R.nm + ' · PD ' + R.pd + ' · cedera ' + R.cedera) +
          kpi('LTI / fatal', fmt(R.lti), 'dalam ' + r.judul.toLowerCase(), R.lti ? 'warn' : '') + kpi('Perkiraan biaya', 'Rp ' + fmt(R.biaya), 'kerusakan + cedera') +
          kpi('Investigasi berjalan', fmt(R.proses), R.selesai + ' selesai disetujui KTT') + kpi('Tindakan perbaikan terbuka', fmt(R.tdk_open), R.tdk_telat ? '<span class="err">' + R.tdk_telat + ' lewat batas waktu</span>' : 'dari ' + R.tdk_total + ' tindakan', R.tdk_telat ? 'warn' : '') + '</div>' +
        '<div class="dgrid"><div class="box"><h3>Jumlah insiden (' + esc(r.judul) + ')</h3>' + grafik(d.seri, [{ k: 'ins_pd', t: 'Property damage', w: WARNA.a }, { k: 'ins_cd', t: 'Cedera (FA/MTI/LTI/fatal)', w: WARNA.d }, { k: 'ins_nm', t: 'Near miss', w: WARNA.c }, { k: 'ins', t: 'Total', w: '#344054', garis: 1 }], sk) + '</div>' +
          '<div class="box"><h3>Jenis insiden</h3>' + batangH(R.jenis, 'k', 'n', WARNA.d) + '<h3 style="margin-top:.8rem">Nilai risiko</h3>' + batangH(R.risiko, 'k', 'n', WARNA.c) + '</div>' +
          '<div class="box"><h3>Tempat kejadian</h3>' + batangH(R.tempat, 'k', 'n') + '<h3 style="margin-top:.8rem">Waktu (shift)</h3>' + batangH(R.waktu, 'k', 'n', WARNA.e) + '</div>' +
          '<div class="box"><h3>Alat terlibat</h3>' + batangH(R.alat, 'k', 'n', WARNA.a) + '<h3 style="margin-top:.8rem">Kategori jabatan pelaku</h3>' + batangH(R.jabatan, 'k', 'n', WARNA.e) + '</div>' +
          '<div class="box"><h3>Per perusahaan pelaku</h3>' + batangH(R.perusahaan, 'k', 'n', WARNA.b) + '<h3 style="margin-top:.8rem">Status investigasi</h3>' + batangH(R.status, 'k', 'n', '#667085') + '</div>' +
          '<div class="box"><h3>Sebab langsung terbanyak</h3>' + batangH(R.sebab_l, 'k', 'n', WARNA.d) + '<h3 style="margin-top:.8rem">Sebab dasar terbanyak</h3>' + batangH(R.sebab_d, 'k', 'n', WARNA.c) + '</div></div></section>'; }
    let secK = '';
    if (K) { const R = rekapKom(K, r.dari, r.sampai), J2 = k => jumlah(d.seri, k, mode), P2 = k => sebelum(d.seri, k, mode);
      secK = '<section class="dsec"><div class="dsec-h"><h2>Commissioning unit</h2><span class="no-print"><a class="btn sm ghost" href="#/komisioning">Daftar commissioning</a> <a class="btn sm ghost" href="#/dashboard/laporan?jenis=kom&m=' + mode + qth + '">Laporan commissioning</a></span></div>' +
        '<div class="kpis">' + kpi('Menunggu inspeksi SHE', fmt(R.menunggu), (R.di_cek ? R.di_cek + ' sedang diinspeksi · ' : '') + 'termasuk cek ulang', R.menunggu ? 'warn' : '') +
          kpi('Perlu perbaikan (di PIC)', fmt(R.perbaikan), fmt(R.temuan_buka) + ' temuan belum tuntas', R.perbaikan ? 'warn' : '') +
          kpi('Diajukan · ' + r.kini, fmt(J2('kom_aju')), delta(J2('kom_aju'), P2('kom_aju'))) + kpi('Lolos · ' + r.kini, fmt(J2('kom_lolos')), delta(J2('kom_lolos'), P2('kom_lolos'))) +
          kpi('Unit berstiker aktif', fmt(R.lolos_aktif), R.dicabut ? R.dicabut + ' stiker dicabut' : 'lolos commissioning') +
          kpi('Lolos sekali cek', R.fpr == null ? '–' : R.fpr + '%', R.n_p1 ? 'dari ' + R.n_p1 + ' inspeksi pertama' + (R.rata_hari != null ? ' · rata-rata ' + fmt(R.rata_hari) + ' hari s/d lolos' : '') : 'belum ada inspeksi') + '</div>' +
        '<div class="dgrid"><div class="box"><h3>Pengajuan, inspeksi &amp; lolos (' + esc(r.judul) + ')</h3>' + grafik(d.seri, [{ k: 'kom_aju', t: 'Diajukan', w: WARNA.a }, { k: 'kom_gagal', t: 'Inspeksi tidak lolos', w: WARNA.d }, { k: 'kom_lolos', t: 'Lolos', w: WARNA.b }, { k: 'kom_insp', t: 'Total inspeksi', w: '#344054', garis: 1 }], sk) + '</div>' +
          '<div class="box"><h3>Status unit</h3>' + batangH(R.status, 'k', 'n', WARNA.c) + '<h3 style="margin-top:.8rem">Diajukan per jenis form</h3>' + batangH(R.form, 'k', 'n', WARNA.a) + '</div>' +
          '<div class="box"><h3>Per perusahaan</h3>' + tabelPer(R.perusahaan) + '</div>' +
          '<div class="box"><h3>Item paling sering tidak lolos</h3>' + batangH(R.gagal, 'k', 'n', WARNA.d) + '</div>' +
          '<div class="box lebar"><h3>Antrean unit dalam proses</h3>' + tabelAntre(R.antre, 8) + '</div></div></section>'; }
    v.innerHTML = '<div class="page-head"><div><h1>Dashboard SHE ' + th + '</h1><div class="muted">' + esc(r.judul) + ' · ' + tgl(d.dari) + ' s/d ' + tgl(d.sampai) + '</div></div>' +
      '<div class="actions no-print"><button class="btn ghost" onclick="window.print()">🖨 Cetak</button></div></div>' +
      '<div class="print-only lap-kop"><img src="img/pkg-logo-teks.png" alt=""><div><b>DASHBOARD SHE ' + th + ' — PADANG KARUNIA GROUP</b><br>' + esc(r.judul) + ' · ' + tgl(d.dari) + ' s/d ' + tgl(d.sampai) + '</div></div>' +
      '<div class="seg-tab no-print dash-th"><span class="small muted">Tahun</span>' + Array.from({ length: tahunIni() - TAHUN_AWAL + 1 }, (_, i) => tahunIni() - i).map(y => '<a href="#/dashboard?m=' + mode + '&s=' + bag + '&th=' + y + '" class="' + (y === th ? 'on' : '') + '">' + y + (y === tahunIni() ? ' (berjalan)' : '') + '</a>').join('') + '</div>' +
      (th < tahunIni() ? '<div class="dash-arsip no-print">📁 Menampilkan arsip tahun <b>' + th + '</b>. Angka kejadian hanya dari 1 Jan – 31 Des ' + th + '. <a href="#/dashboard?m=' + mode + '&s=' + bag + '">Kembali ke tahun berjalan</a></div>' : '') +
      '<div class="seg-tab no-print">' + [['minggu', 'Mingguan'], ['bulan', 'Bulanan'], ['ytd', th < tahunIni() ? 'Total tahun' : 'Year to date']].map(([k, t]) => '<a href="#/dashboard?m=' + k + '&s=' + bag + qth + '" class="' + (k === mode ? 'on' : '') + '">' + t + '</a>').join('') +
        '<span class="sep"></span>' + [['semua', 'Semua'], ['insiden', 'Insiden'], ['kom', 'Commissioning'], ['gudang', 'Gudang & APD'], ['mp', 'Mine Permit'], ['hazard', 'Hazard']].filter(([k]) => (k !== 'insiden' || ins) && (k !== 'kom' || K)).map(([k, t]) => '<a href="#/dashboard?m=' + mode + '&s=' + k + qth + '" class="' + (k === bag ? 'on' : '') + '">' + t + '</a>').join('') + '</div>' +
      (bag === 'semua' || bag === 'insiden' ? secI : '') + (bag === 'semua' || bag === 'kom' ? secK : '') + (bag === 'semua' || bag === 'gudang' ? secG : '') + (bag === 'semua' || bag === 'mp' ? secM : '') + (bag === 'semua' || bag === 'hazard' ? secH : '');
  }

  /* ---------- laporan Mine Permit & Hazard (cetak + Excel) ---------- */
  async function viewLaporan(v, params) {
    const jenis = ['hazard', 'insiden', 'kom'].includes(params.get('jenis')) ? params.get('jenis') : 'mp', mode = params.get('m') || 'bulan', thL = tahunDari(params), r0 = rentang(mode, thL), arsip = thL < tahunIni();
    const dari = params.get('dari') || (arsip ? thL + '-01-01' : mode === 'minggu' ? (() => { const t = new Date(hariIni() + 'T00:00:00'); t.setDate(t.getDate() - ((t.getDay() + 6) % 7)); return iso(t); })() : mode === 'ytd' ? r0.dari : hariIni().slice(0, 8) + '01');
    const sampai = params.get('sampai') || (arsip ? thL + '-12-31' : hariIni());
    const d = await A().q(A().sb.rpc('dashboard_she', { p_dari: dari, p_sampai: sampai, p_skala: (new Date(sampai) - new Date(dari)) / 864e5 > 62 ? 'bulan' : (new Date(sampai) - new Date(dari)) / 864e5 > 14 ? 'minggu' : 'hari' }));
    const sum = k => d.seri.reduce((a, s) => a + (+s[k] || 0), 0);
    const ke = (a, b) => a + 'T00:00:00+07:00', sp = b => b + 'T23:59:59+07:00';
    let isi = '', lembar = [];
    if (jenis === 'kom') {
      const K = (await muatKom()) || { kom: [], F: {}, insp: [], item: [] }; isiSeriKom(d.seri, K); const R = rekapKom(K, dari, sampai), D = s => s ? new Date(tglWib(s) + 'T00:00:00') : '';
      const daftar = K.kom.filter(k => k.status !== 'batal' && (R.ini.includes(k) || R.lolosP.includes(k) || PROSES_K.includes(k.status)));
      const byId = {}; K.kom.forEach(k => { byId[k.id] = k; });
      isi = '<div class="kpis">' + kpi('Diajukan', fmt(R.ini.length)) + kpi('Inspeksi dilakukan', fmt(R.insp.length), R.insp.filter(x => x.hasil === 'gagal').length + ' tidak lolos') + kpi('Lolos', fmt(R.lolosP.length)) +
          kpi('Lolos sekali cek', R.fpr == null ? '–' : R.fpr + '%') + kpi('Rata-rata s/d lolos', R.rata_hari == null ? '–' : fmt(R.rata_hari) + ' hari', R.rata_putaran == null ? '' : fmt(R.rata_putaran) + ' kali inspeksi') + kpi('Dalam proses (saat ini)', fmt(R.proses.length), R.perbaikan + ' perlu perbaikan · ' + R.temuan_buka + ' temuan') + '</div>' +
        '<div class="dgrid"><div class="box"><h3>Grafik</h3>' + grafik(d.seri, [{ k: 'kom_aju', t: 'Diajukan', w: WARNA.a }, { k: 'kom_gagal', t: 'Tidak lolos', w: WARNA.d }, { k: 'kom_lolos', t: 'Lolos', w: WARNA.b }], d.skala) + '</div>' +
          '<div class="box"><h3>Per perusahaan</h3>' + tabelPer(R.perusahaan) + '</div><div class="box"><h3>Item paling sering tidak lolos</h3>' + batangH(R.gagal, 'k', 'n', WARNA.d) + '</div></div>' +
        '<div class="box"><h3>Unit (' + daftar.length + ')</h3>' + (daftar.length ? '<table class="tbl"><thead><tr><th>Diajukan</th><th>Nomor</th><th>Unit</th><th>Perusahaan</th><th>Form</th><th>Putaran</th><th>Status</th><th>Stiker</th></tr></thead><tbody>' +
          daftar.map(k => '<tr><td>' + tgl(tglWib(k.created_at)) + '</td><td>' + esc(k.nomor) + '</td><td><b>' + esc(k.unit_kode) + '</b><br><small class="muted">' + esc([k.jenis_unit, k.type_unit].filter(Boolean).join(' · ')) + '</small></td><td>' + esc((k.perusahaan || {}).nama || '') + '</td><td>' + esc(R.nmF(k.form_kode)) + '</td><td>' + (k.putaran || '-') + '</td><td>' + esc(Kom.ST[k.status] || k.status) + (k.lolos_at ? '<br><small class="muted">' + tgl(tglWib(k.lolos_at)) + '</small>' : '') + '</td><td>' + esc(k.nomor_stiker || '-') + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Tidak ada commissioning pada periode ini.</p>') + '</div>';
      lembar = [['Unit', daftar.map(k => ({ 'Tanggal pengajuan': D(k.created_at), 'Nomor': k.nomor, 'Unit': k.unit_kode, 'Jenis': k.jenis_unit || '', 'Type': k.type_unit || '', 'Perusahaan': (k.perusahaan || {}).nama || '', 'Form': R.nmF(k.form_kode), 'Pengaju': k.pengaju_nama || '', 'Jumlah inspeksi': k.putaran || 0, 'Status': Kom.ST[k.status] || k.status, 'Tanggal lolos': D(k.lolos_at), 'Disetujui oleh': k.lolos_nama || '', 'Nomor stiker': k.nomor_stiker || '', 'Dicabut': D(k.dicabut_at), 'Alasan dicabut': k.dicabut_alasan || '' }))],
        ['Inspeksi', R.insp.map(x => ({ 'Tanggal': D(x.selesai_at), 'Nomor': (byId[x.kom_id] || {}).nomor || '', 'Unit': (byId[x.kom_id] || {}).unit_kode || '', 'Inspeksi ke': x.putaran, 'Hasil': x.hasil === 'lolos' ? 'Lolos' : 'Tidak lolos', 'Jumlah temuan': x.jml_fail || 0, 'Petugas': x.petugas_nama || '' }))],
        ['Temuan terbuka', K.item.filter(i => i.temuan && byId[i.kom_id] && PROSES_K.includes(byId[i.kom_id].status)).map(i => ({ 'Nomor': byId[i.kom_id].nomor, 'Unit': byId[i.kom_id].unit_kode, 'Perusahaan': (byId[i.kom_id].perusahaan || {}).nama || '', 'No item': i.ref, 'Item': i.item, 'Status unit': Kom.ST[byId[i.kom_id].status] }))],
        ['Item sering gagal', R.gagal.map(x => ({ 'Item': x.k, 'Jumlah unit': x.n }))],
        ['Per perusahaan', R.perusahaan.map(x => ({ 'Perusahaan': x.k, 'Diajukan (periode)': x.aju, 'Dalam proses': x.proses, 'Perlu perbaikan': x.perbaikan }))]];
    } else if (jenis === 'insiden') {
      const ins = (await muatInsiden(dari, sampai)) || []; isiSeriInsiden(d.seri, ins); const R = rekapInsiden(ins), D = s => s ? new Date(String(s).slice(0, 10) + 'T00:00:00') : '';
      const alatTxt = x => (x.alat || []).map(a => a.nomor).join(', ');
      isi = '<div class="kpis">' + kpi('Insiden', fmt(R.total)) + kpi('Near miss', fmt(R.nm)) + kpi('Property damage', fmt(R.pd)) + kpi('Cedera', fmt(R.cedera), 'LTI / fatal ' + R.lti) + kpi('Perkiraan biaya', 'Rp ' + fmt(R.biaya)) + kpi('Tindakan terbuka', fmt(R.tdk_open), R.tdk_telat + ' lewat batas') + '</div>' +
        '<div class="dgrid"><div class="box"><h3>Grafik</h3>' + grafik(d.seri, [{ k: 'ins_pd', t: 'Property damage', w: WARNA.a }, { k: 'ins_cd', t: 'Cedera', w: WARNA.d }, { k: 'ins_nm', t: 'Near miss', w: WARNA.c }], d.skala) + '</div>' +
        '<div class="box"><h3>Jenis insiden</h3>' + batangH(R.jenis, 'k', 'n', WARNA.d) + '</div><div class="box"><h3>Sebab langsung terbanyak</h3>' + batangH(R.sebab_l, 'k', 'n', WARNA.d) + '</div><div class="box"><h3>Sebab dasar terbanyak</h3>' + batangH(R.sebab_d, 'k', 'n', WARNA.c) + '</div></div>' +
        '<div class="box"><h3>Daftar insiden (' + ins.length + ')</h3>' + (ins.length ? '<table class="tbl"><thead><tr><th>Tanggal</th><th>Nomor</th><th>Kejadian</th><th>Jenis</th><th>Pelaku / perusahaan</th><th>Risiko</th><th>Biaya</th><th>Status</th></tr></thead><tbody>' +
          ins.map(x => '<tr><td>' + tgl(x.tgl) + '</td><td>' + esc(x.nomor) + '</td><td>' + esc(x.judul) + '<br><small class="muted">' + esc(x.lokasi) + '</small></td><td>' + esc(Inv.JENIS[x.jenis_insiden] || '') + '</td><td>' + esc([x.pelaku_nama, x.pelaku_perusahaan].filter(Boolean).join(' / ')) + '</td><td>' + esc(x.nilai_risiko || '-') + '</td><td>' + (biayaIns(x) ? 'Rp ' + fmt(biayaIns(x)) : '-') + '</td><td>' + esc(Inv.ST[x.status] || x.status) + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Tidak ada insiden pada periode ini.</p>') + '</div>';
      const tdk = ins.flatMap(x => (x.tindakan || []).map(t => ({ 'Nomor insiden': x.nomor, 'Tindakan perbaikan': t.uraian, 'PIC': t.pic || '', 'Batas waktu': D(t.batas), 'Tambahan': t.tambahan ? 'ya' : '', 'Selesai': D(t.selesai) })));
      lembar = [['Insiden', ins.map(x => ({ 'Tanggal': D(x.tgl), 'Jam': x.jam ? String(x.jam).slice(0, 5) : '', 'Nomor': x.nomor, 'Kejadian': x.judul, 'Jenis': Inv.JENIS[x.jenis_insiden] || x.jenis_insiden, 'Lokasi': x.lokasi, 'Tempat': (Inv.TEMPAT.find(t => t[0] === x.lokasi_tipe) || [, ''])[1], 'Waktu': x.waktu || '',
          'Unit / alat': x.unit || alatTxt(x), 'Pelaku': x.pelaku_nama || '', 'Perusahaan': x.pelaku_perusahaan || '', 'Kategori jabatan': x.pelaku_kat_jabatan || '', 'Nilai risiko': x.nilai_risiko || '', 'Perkiraan biaya': biayaIns(x),
          'Sebab langsung': (x.sebab || []).filter(s => s.kat === 'TB' || s.kat === 'KB').map(labelSebab).join('; '), 'Sebab dasar': (x.sebab || []).filter(s => s.kat === 'FP' || s.kat === 'FK').map(labelSebab).join('; '), 'Status': Inv.ST[x.status] || x.status }))],
        ['Tindakan perbaikan', tdk], ['Per jenis', R.jenis.map(x => ({ 'Jenis': x.k, 'Jumlah': x.n }))], ['Per perusahaan', R.perusahaan.map(x => ({ 'Perusahaan': x.k, 'Jumlah': x.n }))],
        ['Sebab', R.sebab_l.map(x => ({ 'Golongan': 'Sebab langsung', 'Sebab': x.k, 'Jumlah': x.n })).concat(R.sebab_d.map(x => ({ 'Golongan': 'Sebab dasar', 'Sebab': x.k, 'Jumlah': x.n })))]];
    } else if (jenis === 'mp') {
      const [kp, habis, plg] = await Promise.all([
        A().q(A().sb.from('kimper_pengajuan').select('nomor,jenis,kategori,owner,approved_at,karyawan:karyawan_id(nama,nik,jabatan,perusahaan:perusahaan_id(nama)),kartu:kimper!kimper_pengajuan_kimper_fkey(nomor,berlaku_sampai)').eq('status', 'disetujui').gte('approved_at', ke(dari)).lte('approved_at', sp(sampai)).order('approved_at').limit(2000)),
        A().q(A().sb.from('v_mine_permit').select('nomor,nama,perusahaan,jabatan,owner,kategori,berlaku_sampai,status').gte('berlaku_sampai', dari).lte('berlaku_sampai', sampai).neq('status', 'diganti').order('berlaku_sampai').limit(2000)),
        A().q(A().sb.from('pelanggaran').select('nomor,tgl,lokasi,tindakan,jenis:pelanggaran_jenis(nama),karyawan:karyawan_id(nama),perusahaan:perusahaan_id(nama)').gte('tgl', ke(dari)).lte('tgl', sp(sampai)).order('tgl').limit(2000))]);
      const JN = { baru: 'Baru', perpanjangan: 'Perpanjangan', tambah_unit: 'Tambah unit', ganti_hilang: 'Ganti hilang' };
      isi = '<div class="kpis">' + kpi('Terbit baru', fmt(sum('mp_baru'))) + kpi('Diperpanjang', fmt(sum('mp_perp'))) + kpi('Masa berlaku habis', fmt(sum('mp_habis'))) + kpi('Pelanggaran', fmt(sum('plg'))) + kpi('Aktif saat ini', fmt(d.mp.aktif_total)) + '</div>' +
        '<div class="box"><h3>Grafik</h3>' + grafik(d.seri, [{ k: 'mp_baru', t: 'Terbit baru', w: WARNA.a }, { k: 'mp_perp', t: 'Diperpanjang', w: WARNA.b }, { k: 'mp_habis', t: 'Habis', w: WARNA.d, garis: 1 }], d.skala) + '</div>' +
        '<div class="box"><h3>Mine Permit disetujui (' + kp.length + ')</h3>' + (kp.length ? '<table class="tbl"><thead><tr><th>Tanggal</th><th>Nomor kartu</th><th>Nama</th><th>Perusahaan</th><th>Jenis</th><th>Owner / kategori</th><th>Berlaku s/d</th></tr></thead><tbody>' +
          kp.map(x => '<tr><td>' + tgl(x.approved_at) + '</td><td>' + esc(x.kartu?.nomor || '-') + '</td><td>' + esc(x.karyawan?.nama || '') + '</td><td>' + esc(x.karyawan?.perusahaan?.nama || '') + '</td><td>' + (JN[x.jenis] || x.jenis) + '</td><td>' + esc(x.owner) + ' · ' + (x.kategori === 'non_kimper' ? 'non-KIMPER' : 'KIMPER') + '</td><td>' + (x.kartu?.berlaku_sampai ? tgl(x.kartu.berlaku_sampai) : '-') + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Tidak ada.</p>') + '</div>' +
        '<div class="box"><h3>Masa berlaku habis pada periode (' + habis.length + ')</h3>' + (habis.length ? '<table class="tbl"><thead><tr><th>Habis</th><th>Nomor</th><th>Nama</th><th>Perusahaan</th><th>Status</th></tr></thead><tbody>' +
          habis.map(x => '<tr><td>' + tgl(x.berlaku_sampai) + '</td><td>' + esc(x.nomor) + '</td><td>' + esc(x.nama) + '</td><td>' + esc(x.perusahaan) + '</td><td>' + esc(x.status) + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Tidak ada.</p>') + '</div>' +
        '<div class="box"><h3>Pelanggaran (' + plg.length + ')</h3>' + (plg.length ? '<table class="tbl"><thead><tr><th>Tanggal</th><th>Nomor</th><th>Nama</th><th>Perusahaan</th><th>Jenis</th><th>Tindakan</th></tr></thead><tbody>' +
          plg.map(x => '<tr><td>' + tgl(x.tgl) + '</td><td>' + esc(x.nomor) + '</td><td>' + esc(x.karyawan?.nama || '') + '</td><td>' + esc(x.perusahaan?.nama || '') + '</td><td>' + esc(x.jenis?.nama || '') + '</td><td>' + esc(x.tindakan || '') + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Tidak ada.</p>') + '</div>';
      const D = s => s ? new Date(String(s).slice(0, 10) + 'T00:00:00') : '';
      lembar = [['Disetujui', kp.map(x => ({ 'Tanggal': D(x.approved_at), 'Nomor pengajuan': x.nomor, 'Nomor kartu': x.kartu?.nomor || '', 'Nama': x.karyawan?.nama || '', 'NIK': x.karyawan?.nik || '', 'Jabatan': x.karyawan?.jabatan || '', 'Perusahaan': x.karyawan?.perusahaan?.nama || '', 'Jenis': JN[x.jenis] || x.jenis, 'Owner': x.owner, 'Kategori': x.kategori === 'non_kimper' ? 'non-KIMPER' : 'KIMPER', 'Berlaku s/d': D(x.kartu?.berlaku_sampai) }))],
        ['Habis', habis.map(x => ({ 'Habis': D(x.berlaku_sampai), 'Nomor': x.nomor, 'Nama': x.nama, 'Jabatan': x.jabatan || '', 'Perusahaan': x.perusahaan, 'Owner': x.owner, 'Kategori': x.kategori, 'Status': x.status }))],
        ['Pelanggaran', plg.map(x => ({ 'Tanggal': D(x.tgl), 'Nomor': x.nomor, 'Nama': x.karyawan?.nama || '', 'Perusahaan': x.perusahaan?.nama || '', 'Jenis': x.jenis?.nama || '', 'Lokasi': x.lokasi || '', 'Tindakan': x.tindakan || '' }))],
        ['Ringkasan', [{ 'Periode': dari + ' s/d ' + sampai, 'Terbit baru': sum('mp_baru'), 'Diperpanjang': sum('mp_perp'), 'Habis': sum('mp_habis'), 'Pelanggaran': sum('plg'), 'Aktif saat ini': d.mp.aktif_total }]]];
    } else {
      const hz = await A().q(A().sb.from('hazard').select('nomor,tgl_temuan,pelapor_nama,pelapor_perusahaan,kategori,jenis_bahaya,deskripsi,risiko,status,due_date,closed_at,lokasi_detail,area:area!hazard_area_id_fkey(nama)').gte('tgl_temuan', ke(dari)).lte('tgl_temuan', sp(sampai)).order('tgl_temuan').limit(3000));
      const h = hariIni(), ST = { baru: 'Menunggu verifikasi', diverifikasi: 'Diverifikasi', dikerjakan: 'Dikerjakan', menunggu_verifikasi: 'Menunggu cek SHE', closed: 'Closed', ditolak: 'Ditolak' };
      isi = '<div class="kpis">' + kpi('Dilaporkan', fmt(sum('hz'))) + kpi('Closed (periode)', fmt(sum('hz_closed'))) + kpi('Masih terbuka (saat ini)', fmt(d.hazard.terbuka)) + kpi('Lewat batas waktu', fmt(d.hazard.terlambat)) +
          kpi('Rata-rata closed', d.hazard.rata_close_hari == null ? '–' : fmt(d.hazard.rata_close_hari) + ' hari') + '</div>' +
        '<div class="dgrid"><div class="box"><h3>Grafik</h3>' + grafik(d.seri, [{ k: 'hz', t: 'Dilaporkan', w: WARNA.c }, { k: 'hz_closed', t: 'Closed', w: WARNA.b }], d.skala) + '</div>' +
        '<div class="box"><h3>Per area</h3>' + batangH(d.hazard.per_area, 'nama', 'n', WARNA.c) + '</div></div>' +
        '<div class="box"><h3>Daftar hazard (' + hz.length + ')</h3>' + (hz.length ? '<table class="tbl"><thead><tr><th>Tanggal</th><th>Nomor</th><th>Area</th><th>Temuan</th><th>Risiko</th><th>Status</th><th>Batas</th></tr></thead><tbody>' +
          hz.map(x => '<tr><td>' + tgl(x.tgl_temuan) + '</td><td>' + esc(x.nomor) + '</td><td>' + esc(x.area?.nama || '') + '</td><td>' + esc((x.jenis_bahaya || x.kategori || '') + (x.deskripsi ? ' — ' + x.deskripsi.slice(0, 90) : '')) + '</td><td>' + esc(x.risiko || '-') + '</td><td>' + (ST[x.status] || x.status) +
            (x.status !== 'closed' && x.status !== 'ditolak' && x.due_date && x.due_date < h ? ' <b class="err">terlambat</b>' : '') + '</td><td>' + (x.due_date ? tgl(x.due_date) : '-') + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Tidak ada hazard pada periode ini.</p>') + '</div>';
      const D = s => s ? new Date(String(s).slice(0, 10) + 'T00:00:00') : '';
      lembar = [['Hazard', hz.map(x => ({ 'Tanggal': D(x.tgl_temuan), 'Nomor': x.nomor, 'Area': x.area?.nama || '', 'Lokasi': x.lokasi_detail || '', 'Kategori': x.kategori || '', 'Jenis bahaya': x.jenis_bahaya || '', 'Uraian': x.deskripsi || '', 'Risiko': x.risiko || '',
          'Status': ST[x.status] || x.status, 'Batas waktu': D(x.due_date), 'Closed': D(x.closed_at), 'Terlambat': x.status !== 'closed' && x.status !== 'ditolak' && x.due_date && x.due_date < h ? 'ya' : '', 'Pelapor': x.pelapor_nama || '', 'Perusahaan pelapor': x.pelapor_perusahaan || '' }))],
        ['Per area', d.hazard.per_area.map(x => ({ 'Area': x.nama, 'Temuan': x.n, 'Closed': x.closed }))],
        ['Ringkasan', [{ 'Periode': dari + ' s/d ' + sampai, 'Dilaporkan': sum('hz'), 'Closed': sum('hz_closed'), 'Terbuka saat ini': d.hazard.terbuka, 'Lewat batas': d.hazard.terlambat, 'Rata-rata hari closed': d.hazard.rata_close_hari ?? '' }]]];
    }
    const judul = jenis === 'mp' ? 'Laporan Mine Permit' : jenis === 'insiden' ? 'Laporan Insiden' : jenis === 'kom' ? 'Laporan Commissioning Unit' : 'Laporan Hazard Report';
    v.innerHTML = '<div class="page-head no-print"><div><a href="#/dashboard?m=' + mode + '" class="back">‹ Dashboard</a><h1>' + judul + '</h1></div><div class="actions"><button class="btn" id="lx">Export Excel</button><button class="btn ghost" onclick="window.print()">🖨 Cetak / PDF</button></div></div>' +
      '<form class="filters no-print" id="lp"><input type="hidden" name="jenis" value="' + jenis + '"><input type="hidden" name="m" value="' + mode + '"><select id="lpj"><option value="mp"' + (jenis === 'mp' ? ' selected' : '') + '>Mine Permit</option><option value="hazard"' + (jenis === 'hazard' ? ' selected' : '') + '>Hazard</option>' + (lihatInsiden() ? '<option value="insiden"' + (jenis === 'insiden' ? ' selected' : '') + '>Insiden</option>' : '') + (lihatKom() ? '<option value="kom"' + (jenis === 'kom' ? ' selected' : '') + '>Commissioning</option>' : '') + '</select>' +
      '<input type="date" name="dari" value="' + dari + '"><input type="date" name="sampai" value="' + sampai + '" max="' + hariIni() + '"><button class="btn">Tampilkan</button></form>' +
      '<div class="lap-kop"><img src="img/pkg-logo-teks.png" alt=""><div><b>' + judul.toUpperCase() + '</b><br>Padang Karunia Group (PT HM & PT HK) · Site Muara Teweh<br>Periode ' + tgl(dari) + ' s/d ' + tgl(sampai) + ' · dicetak ' + tgl(hariIni()) + '</div></div>' + isi;
    $('#lp').onsubmit = e => { e.preventDefault(); const q = new URLSearchParams([...new FormData(e.target)]); q.set('jenis', $('#lpj').value); location.hash = '#/dashboard/laporan?' + q.toString(); };
    $('#lx').onclick = async e => { A().busy(e.target, true); try { await window.Gudang.tulisExcel((jenis === 'mp' ? 'Laporan_Mine_Permit_' : jenis === 'insiden' ? 'Laporan_Insiden_' : jenis === 'kom' ? 'Laporan_Commissioning_' : 'Laporan_Hazard_') + dari + '_sd_' + sampai, lembar); } catch (er) { A().toast(A().errMsg(er), 'err'); } A().busy(e.target, false); };
  }

  window.Dash = { view: (v, parts, params) => parts[1] === 'laporan' ? viewLaporan(v, params) : view(v, parts, params) };
})();

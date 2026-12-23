/* Investigasi Insiden (SHE-FO-21) — Personal Statement tanpa akun → interview → laporan tim SHE
   → persetujuan atasan langsung (tanpa akun, komentar + rekomendasi sanksi) → KTT (tanpa akun, keputusan) → selesai. */
(function () {
  const A = () => window.App;
  const P = () => window.Apd; // padTtd, kecilkan, idHP, pubWrap
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => A().esc(s);
  const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', "Jum'at", 'Sabtu'];
  const tglP = s => { if (!s) return '-'; const d = new Date(String(s).slice(0, 10) + 'T00:00:00'); return d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear(); };
  const tglJ = s => { if (!s) return '-'; const d = new Date(new Date(s).toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })); return d.getDate() + ' ' + BLN[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const hariDari = s => s ? HARI[new Date(String(s).slice(0, 10) + 'T00:00:00').getDay()] : '';
  const hariIni = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
  const rp = n => n === '' || n == null || isNaN(+n) ? (n || '') : 'Rp ' + (+n).toLocaleString('id-ID');
  const base = () => location.origin + location.pathname;
  const urlPis = t => base() + '?pis=' + t, urlAtasan = t => base() + '?inv_atasan=' + t, urlKtt = t => base() + '?inv_ktt=' + t;

  const ST = { statement: 'Pengumpulan statement', interview: 'Interview', analisa: 'Analisa & laporan', menunggu_atasan: 'Menunggu atasan', menunggu_ktt: 'Menunggu KTT', selesai: 'Selesai', batal: 'Batal' };
  const stBadge = s => '<span class="badge inv-' + s + '">' + (ST[s] || s) + '</span>';
  const JENIS = { nearmiss: 'Near miss', property_damage: 'Property Damage', first_aid: 'First Aid', medical: 'Medical Treatment', lti: 'Lost Time Injury (LTI)', fatal: 'Fatal', lingkungan: 'Lingkungan', kebakaran: 'Kebakaran', lainnya: 'Lainnya' };
  const PERAN = { pelaku: 'Pelaku', korban: 'Korban', saksi: 'Saksi', lainnya: 'Lainnya' };
  const KAT_JAB = ['Driver DT', 'Driver Sarana', 'Operator Alat Berat', 'Mekanik', 'Pengawas Operasional/PJO', 'Lain-lain', 'Subkontraktor'];
  const UMUR = ['<= 20', '21 - 25', '26 - 30', '31 - 35', '36 - 40', '41 - 45', '46 - 50', '> 50'];
  const LAMA = ['< 1', '1 - 5', '5 - 10', '10 - 15', '15 - 20', '> 20'];
  const WAKTU = [['pagi', 'PAGI'], ['siang', 'SIANG'], ['sore', 'SORE'], ['malam', 'MALAM']];
  const TEMPAT = [['workshop', 'Workshop'], ['tambang', 'Tambang'], ['hauling', 'Hauling'], ['lain', 'Lain-lain']];
  const ALAT = [['DT', 'DT'], ['SRN', 'SRN (sarana)'], ['A2B', 'A2B (alat berat)'], ['OTH', 'OTH'], ['LAIN', 'Lain-lain']];
  const TUBUH = ['Mata', 'Lengan', 'Punggung', 'Batang tubuh', 'Tangan', 'Kaki', 'Tungkai', 'Jari tangan', 'Jari kaki', 'Sistem tubuh', 'Lainnya'];
  const SEBAB = {
    TB: ['Tindakan berbahaya', 'Sebab langsung', ['Mengoperasikan alat yang bukan wewenangnya', 'Gagal memberi peringatan', 'Gagal mengamankan / mengencangkan', 'Beroperasi dengan kecepatan yang salah', 'Membuat alat pengaman tidak berfungsi', 'Menghilangkan / merusak alat pengaman', 'Memakai peralatan yang rusak', 'Tidak memakai / salah menggunakan APD', 'Pemuatan / penyimpanan tidak sesuai', 'Posisi / penempatan tidak sesuai', 'Pengangkatan tidak sesuai', 'Menggunakan / mengoperasikan alat secara tidak benar', 'Berada pada posisi yang salah / tidak aman', 'Memperbaiki alat yang sedang menyala / tidak dikunci', 'Bercanda / bermain-main', 'Di bawah pengaruh obat / alkohol', 'Sebab lain', 'Sebab lain']],
    KB: ['Kondisi berbahaya', 'Sebab langsung', ['Pelindung pada alat tidak memadai', 'APD tidak memadai', 'Alat / material tidak memadai', 'Ruang gerak yang terbatas', 'Sistem peringatan tidak memadai', 'Bahaya ledakan / kebakaran', 'Tata rumah tangga yang buruk', 'Kondisi lingkungan yang berbahaya (gas / kabut / uap / asap / debu / jalan licin / dll.)', '(Terpapar) kebisingan tinggi', 'Terpapar radiasi', 'Suhu ekstrim (terlalu panas / dingin)', 'Penerangan kurang / berlebih', 'Ventilasi kurang', 'Sebab lain']],
    FP: ['Faktor pribadi', 'Sebab dasar', ['Ketidakmampuan fisik', 'Ketidakmampuan mental / psikologis', 'Kurang pengetahuan', 'Kurang keterampilan', 'Stres fisik', 'Stres psikologis', 'Kurangnya motivasi', 'Sebab lain']],
    FK: ['Faktor pekerjaan', 'Sebab dasar', ['Kurangnya pengawasan / supervisi', 'Desain perancangan tidak memadai', 'Spesifikasi pembelian tidak memadai', 'Pemeliharaan tidak memadai', 'Perkakas / peralatan / material tidak memadai', 'Standar / prosedur kerja tidak memadai', 'Aus dan rusak normal', 'Kerusakan akibat kecelakaan', 'Penyalahgunaan / pemaksaan peralatan', 'Sebab lain']]
  };
  const HIER = [['eliminasi', 'Eliminasi bahaya / masalah'], ['perancangan', 'Penanggulangan melalui perancangan'], ['substitusi', 'Substitusi bahaya'], ['pemisahan', 'Pemisahan bahaya / masalah'], ['administratif', 'Kontrol administratif'], ['pelatihan', 'Pelatihan / bimbingan'], ['apd', 'Alat pelindung diri / rambu']];

  const idxJam = j => { if (!j) return 0; const [h, m] = j.split(':').map(Number); const t = h * 60 + m; return t === 0 ? 24 : Math.ceil(t / 60); };
  const idxUmur = u => !u ? 0 : u <= 20 ? 1 : u > 50 ? 8 : Math.ceil((u - 20) / 5) + 1;
  const thnKerja = s => { if (!s) return null; const m = String(s).toLowerCase().match(/([\d.,]+)\s*(th|tahun|thn|bln|bulan)?/); if (!m) return null; const n = parseFloat(m[1].replace(',', '.')); return /bl/.test(m[2] || '') ? n / 12 : n; };
  const idxLama = s => { const n = thnKerja(s); return n == null ? 0 : n < 1 ? 1 : n > 20 ? 6 : Math.min(5, Math.ceil(n / 5) + 1); };

  /* ---------- kanvas diagram (dengan panah Utara yang bisa diputar) ---------- */
  const padDiagram = wrap => window.Sketsa.pad(wrap);


  /* ================= ISIAN TERHUBUNG DATABASE (pilihan & autocomplete) ================= */
  const KAT_ALAT = { DT: 'DT', WT: 'DT', FT: 'DT', LV: 'SRN', BUS: 'SRN', MTR: 'SRN', TRK: 'SRN', EXCA: 'A2B', DOZER: 'A2B', GRADER: 'A2B', COMP: 'A2B', BHL: 'A2B', WL: 'A2B', CRANE: 'OTH', FORK: 'OTH' };
  const SHIFT = ['I', 'II'], STATUS_KRY = ['Tetap', 'Kontrak', 'Harian', 'Magang', 'Subkontraktor'], AMLP = ['Alat', 'Material', 'Proses', 'Lingkungan'], DERAJAT = ['Ringan', 'Sedang', 'Berat', 'Total loss'];
  const shiftDariJam = j => !j ? '' : (+j.slice(0, 2) >= 6 && +j.slice(0, 2) < 18 ? 'I' : 'II');
  const waktuDariJam = j => { if (!j) return ''; const h = +j.slice(0, 2); return h >= 5 && h < 11 ? 'pagi' : h >= 11 && h < 15 ? 'siang' : h >= 15 && h < 18 ? 'sore' : 'malam'; };
  const katJabatan = (jab, subkon) => { const j = (jab || '').toLowerCase(); if (subkon) return 'Subkontraktor';
    return /driver.*(dt|dump|hauling)|dt driver|dump truck/.test(j) ? 'Driver DT' : /driver|sopir|supir/.test(j) ? 'Driver Sarana' : /operator/.test(j) ? 'Operator Alat Berat' : /mekanik|mechanic|helper mek/.test(j) ? 'Mekanik'
      : /pengawas|supervisor|\bspv\b|foreman|\bgl\b|group leader|pjo|superintend|supt/.test(j) ? 'Pengawas Operasional/PJO' : 'Lain-lain'; };
  const lamaKerja = t => { if (!t) return ''; const a = new Date(t + 'T00:00:00'), b = new Date(hariIni() + 'T00:00:00'); let m = (b.getFullYear() - a.getFullYear()) * 12 + b.getMonth() - a.getMonth(); if (b.getDate() < a.getDate()) m--; if (m < 0) return '';
    return (m >= 12 ? Math.floor(m / 12) + ' Tahun' : '') + (m % 12 ? (m >= 12 ? ' ' : '') + (m % 12) + ' Bulan' : (m < 12 ? '0 Bulan' : '')); };
  const cache = {};
  const ambil = (k, f) => cache[k] || (cache[k] = f().catch(e => { delete cache[k]; throw e; }));
  const uniq = a => [...new Set(a.map(x => (x || '').trim()).filter(Boolean))].sort((x, y) => x.localeCompare(y, 'id'));
  const DB = {
    jenisUnit: () => ambil('ju', async () => (A().state.jenisUnit && A().state.jenisUnit.length) ? A().state.jenisUnit : A().q(A().sb.from('kimper_jenis_unit').select('kode,nama').eq('aktif', true).order('urut'))),
    perusahaan: () => ambil('per', async () => A().q(A().sb.from('perusahaan').select('id,nama,kode').eq('aktif', true).order('nama'))),
    departemen: () => ambil('dep', async () => uniq((await A().q(A().sb.from('departemen').select('nama').eq('aktif', true))).map(d => d.nama))),
    jabatan: () => ambil('jab', async () => uniq((await A().q(A().sb.from('karyawan').select('jabatan').not('jabatan', 'is', null).limit(5000))).map(d => d.jabatan))),
    area: () => ambil('area', async () => A().q(A().sb.from('area').select('id,nama').eq('aktif', true).order('nama'))),
    lokasi: () => ambil('lok', async () => uniq([...(await DB.area()).map(a => a.nama), ...(await A().q(A().sb.from('investigasi').select('lokasi').limit(1000))).map(x => x.lokasi)])),
    profil: () => ambil('prof', async () => A().q(A().sb.from('profiles').select('id,nama,jabatan,role').eq('aktif', true)))
  };
  const kKaryawan = k => ({ label: k.nama, sub: [k.jabatan, k.perusahaan?.nama || k.perusahaan, k.subkon].filter(Boolean).join(' · '), id: k.id,
    lain: { karyawan_id: k.id || '', jabatan: k.jabatan || '', perusahaan: (k.perusahaan?.nama || k.perusahaan || '') + (k.subkon ? ' / ' + k.subkon : ''), departemen: k.departemen?.nama || k.departemen || '',
      lama_kerja: lamaKerja(k.tgl_masuk), kat_jabatan: katJabatan(k.jabatan, k.subkon), status: k.subkon ? 'Subkontraktor' : '' } });
  const SRC = {
    karyawan: async q => (await A().q(A().sb.from('karyawan').select('id,nama,jabatan,subkon,tgl_masuk,perusahaan:perusahaan_id(nama),departemen:departemen_id(nama)').ilike('nama', '%' + q + '%').neq('aktif', false).order('nama').limit(12))).map(kKaryawan),
    orang: async q => { const [k, p] = await Promise.all([SRC.karyawan(q), DB.profil()]); const ql = q.toLowerCase();
      const pr = p.filter(x => (x.nama || '').toLowerCase().includes(ql)).map(x => ({ label: x.nama, sub: (x.jabatan || x.role) + ' · akun aplikasi', lain: { jabatan: x.jabatan || '' } }));
      const ada = new Set(k.map(x => x.label.toUpperCase())); return [...pr.filter(x => !ada.has(x.label.toUpperCase())), ...k]; },
    unit: async q => (await A().q(A().sb.from('unit').select('id,kode,jenis,merk_tipe').ilike('kode', '%' + q.replace(/\s+/g, '%') + '%').order('kode').limit(12))).map(u => ({ label: u.kode, sub: [u.jenis, u.merk_tipe].filter(Boolean).join(' · ') || 'master unit', lain: { jenis: u.jenis || '' } })),
    jabatan: async q => (await DB.jabatan()).filter(x => x.toLowerCase().includes(q.toLowerCase())).slice(0, 12).map(x => ({ label: x })),
    perusahaan: async q => (await DB.perusahaan()).filter(x => (x.nama + ' ' + (x.kode || '')).toLowerCase().includes(q.toLowerCase())).map(x => ({ label: x.nama })),
    departemen: async q => (await DB.departemen()).filter(x => x.toLowerCase().includes(q.toLowerCase())).map(x => ({ label: x })),
    lokasi: async q => (await DB.lokasi()).filter(x => x.toLowerCase().includes(q.toLowerCase())).slice(0, 12).map(x => ({ label: x }))
  };
  const MIN = { karyawan: 3, orang: 2, unit: 1, jabatan: 0, perusahaan: 0, departemen: 0, lokasi: 0 };
  const DIKENAL = { perusahaan: async v => (await DB.perusahaan()).some(x => x.nama.toUpperCase() === v.toUpperCase()), departemen: async v => (await DB.departemen()).some(x => x.toUpperCase() === v.toUpperCase()),
    jabatan: async v => (await DB.jabatan()).some(x => x.toUpperCase() === v.toUpperCase()), lokasi: async v => (await DB.lokasi()).some(x => x.toUpperCase() === v.toUpperCase()) };
  // kotak isian dengan daftar pilihan dari database; memilih mengisi isian lain di baris yang sama (data-f / data-o)
  function combo(inp, { cari, min = 2, pilih, kenal, tambah, baru }) {
    if (inp.dataset.cbOk) return; inp.dataset.cbOk = 1; inp.setAttribute('autocomplete', 'off');
    const wrap = document.createElement('div'); wrap.className = 'cb'; wrap.style.flex = inp.style.flex; inp.parentNode.insertBefore(wrap, inp); wrap.appendChild(inp);
    const box = document.createElement('div'); box.className = 'cb-list'; box.hidden = true; wrap.appendChild(box);
    const tanda = document.createElement('small'); tanda.className = 'cb-tanda'; wrap.appendChild(tanda);
    let items = [], aktif = -1, tm, seq = 0;
    const status = () => { const v = inp.value.trim(); tanda.textContent = !v || inp.disabled ? '' : inp.dataset.ok ? '✓ dari database' : (baru || 'belum ada di database — periksa ejaan atau pilih dari daftar'); tanda.className = 'cb-tanda ' + (!v ? '' : inp.dataset.ok ? 'ok' : baru ? 'info' : 'warn'); };
    const render = () => { box.innerHTML = items.length ? items.map((it, i) => '<div class="cb-i' + (i === aktif ? ' on' : '') + '" data-i="' + i + '"><b>' + esc(it.label) + '</b>' + (it.sub ? '<small>' + esc(it.sub) + '</small>' : '') + '</div>').join('') : '<div class="cb-kosong">Tidak ditemukan di database</div>'; box.hidden = false; };
    const run = async () => { const q = (tambah ? inp.value.split(',').pop() : inp.value).trim(); if (q.length < min) { box.hidden = true; return; } const my = ++seq; let r = []; try { r = await cari(q); } catch (e) { } if (my !== seq || document.activeElement !== inp) return; items = r.slice(0, 15); aktif = -1; render(); };
    const baris = () => inp.closest('[data-baris]') || inp.closest('.dyn-r') || inp.closest('form');
    inp.addEventListener('input', () => { delete inp.dataset.ok; const kid = $('[data-f=karyawan_id]', baris()); if (kid && inp.dataset.f === 'nama') kid.value = ''; status(); clearTimeout(tm); tm = setTimeout(run, 180); });
    inp.addEventListener('focus', () => { if (min === 0) run(); });
    inp.addEventListener('keydown', e => { if (box.hidden || !items.length) return;
      if (e.key === 'ArrowDown') { aktif = Math.min(items.length - 1, aktif + 1); render(); e.preventDefault(); } else if (e.key === 'ArrowUp') { aktif = Math.max(0, aktif - 1); render(); e.preventDefault(); }
      else if (e.key === 'Enter' && aktif >= 0) { ambilItem(items[aktif]); e.preventDefault(); } else if (e.key === 'Escape') box.hidden = true; });
    box.addEventListener('pointerdown', e => { const d = e.target.closest('[data-i]'); if (d) { e.preventDefault(); ambilItem(items[+d.dataset.i]); } });
    inp.addEventListener('blur', () => setTimeout(() => { box.hidden = true; status(); }, 200));
    function ambilItem(it) {
      if (tambah) { const ps = inp.value.split(',').map(x => x.trim()); ps.pop(); ps.push(it.label); inp.value = ps.filter(Boolean).join(', ') + ', '; } else inp.value = it.label;
      inp.dataset.ok = 1; box.hidden = true; status();
      const b = baris(); Object.entries(it.lain || {}).forEach(([k, v]) => { const el = b && (b.querySelector('[data-f="' + k + '"]') || b.querySelector('[data-o="' + k + '"]')); if (!el || el === inp) return;
        if (el.tagName === 'SELECT') { if (v && [...el.options].some(o => o.value === v)) el.value = v; } else if (v || k === 'karyawan_id') { el.value = v; if (el.dataset.cbOk) { el.dataset.ok = 1; el.dispatchEvent(new Event('cbstatus')); } } });
      pilih && pilih(it); inp.dispatchEvent(new Event('change', { bubbles: true }));
    }
    inp.addEventListener('cbstatus', status);
    if (inp.value.trim()) { if (inp.dataset.ok) status(); else if (kenal) kenal(inp.value.trim()).then(ok => { if (ok) inp.dataset.ok = 1; status(); }).catch(() => { }); else status(); }
  }
  // pasang combo ke semua input ber-atribut data-cb di dalam el
  function pasangCombo(el) {
    $$('input[data-cb]:not([data-cb-ok])', el).forEach(inp => { const s = inp.dataset.cb;
      combo(inp, { cari: SRC[s], min: MIN[s] ?? 2, kenal: DIKENAL[s], baru: s === 'unit' ? 'unit baru — otomatis masuk master unit saat disimpan' : null }); });
  }
  const opsi = (list, val, kosong) => (kosong ? '<option value="">' + kosong + '</option>' : '') + list.map(x => { const [v, t] = Array.isArray(x) ? x : [x, x]; return '<option value="' + esc(v) + '"' + (String(val ?? '') === String(v) ? ' selected' : '') + '>' + esc(t) + '</option>'; }).join('');
  const jenisUnitOpsi = (ju, val) => '<option value="">— jenis unit —</option>' + ju.map(j => '<option value="' + j.kode + '"' + (val === j.kode ? ' selected' : '') + '>' + esc(j.kode + ' — ' + j.nama) + '</option>').join('');
  const alatDariBaris = (jenis, nomor) => ({ jenis, kode: KAT_ALAT[jenis] || 'LAIN', nomor: nomor.toUpperCase().replace(/\s+/g, ' ').trim() });
  const simpanUnitBaru = async alat => { const rows = alat.filter(a => a.nomor).map(a => ({ kode: a.nomor, jenis: a.jenis || null })); if (!rows.length) return;
    try { await A().sb.from('unit').upsert(rows, { onConflict: 'kode', ignoreDuplicates: true }); } catch (e) { } };
  /* ================= PUBLIK: Personal Statement ================= */
  async function viewPublik(token) {
    const wrapP = inner => { document.body.innerHTML = P().pubWrap('Personal Statement Insiden', inner); };
    wrapP('<div class="loading">Memuat…</div>');
    if (!token || token === '1') {
      let d; try { d = await A().q(A().sb.rpc('inv_publik_daftar')); } catch (e) { wrapP('<div class="note err">' + esc(A().errMsg(e)) + '</div>'); return; }
      wrapP('<h2>Personal Statement</h2><p class="muted">Pernyataan terpisah untuk dilengkapi oleh semua orang yang terlibat dalam kejadian (pelaku / korban) dan para saksi. Pilih insiden yang Anda ketahui:</p>' +
        (d.length ? '<div class="apd-list">' + d.map(x => '<a class="row" href="?pis=' + esc(x.token) + '"><div class="grow"><b>' + esc(x.judul) + '</b><small>' + esc(x.nomor) + ' · ' + tglP(x.tgl) + ' · ' + esc(x.lokasi) + (x.unit ? ' · ' + esc(x.unit) : '') + '</small></div><span>›</span></a>').join('') + '</div>'
          : '<div class="empty">Belum ada insiden yang sedang diinvestigasi. Minta tautan / QR ke tim SHE.</div>') + '<p><a class="btn ghost" href="./">‹ Halaman masuk</a></p>');
      return;
    }
    let r; try { r = await A().q(A().sb.rpc('inv_publik_info', { p_token: token })); } catch (e) { wrapP('<div class="note err">' + esc(A().errMsg(e)) + '</div><a class="btn ghost" href="?pis=1">Daftar insiden</a>'); return; }
    const kirimSaya = ls.get('inv_pis_saya', []).filter(x => x.nomor === r.nomor);
    const info = '<div class="box inv-info"><b>' + esc(r.judul) + '</b><br><small>' + esc(r.nomor) + ' · ' + hariDari(r.tgl) + ', ' + tglP(r.tgl) + (r.jam ? ' · ' + String(r.jam).slice(0, 5) + ' WIB' : '') + ' · ' + esc(r.lokasi) + (r.unit ? ' · ' + esc(r.unit) : '') + '</small></div>';
    if (!r.buka) { wrapP(info + '<div class="note warn">Pengisian personal statement untuk insiden ini sudah ditutup.</div>'); return; }
    const saya = ls.get('inv_identitas', {});
    wrapP(info + (kirimSaya.length ? '<div class="note ok">Dari HP ini sudah terkirim: ' + kirimSaya.map(x => esc(x.nama) + ' (' + PERAN[x.peran] + ')').join(', ') + '. Saksi lain silakan mengisi juga.</div>' : '') +
      '<p class="small muted">Tulis apa yang Anda <b>lihat, dengar dan lakukan</b> sendiri, apa adanya. Satu orang satu statement. Pernyataan ini dibaca oleh tim investigasi.</p>' +
      (() => { const sudah = new Set((r.sudah || []).map(x => x.toUpperCase())), cal = (r.orang || []).filter(o => o.nama && !sudah.has(o.nama.toUpperCase()));
        return cal.length ? '<div class="box pis-cepat"><b>Nama Anda sudah dicatat tim SHE?</b> Ketuk nama Anda:<div class="actions">' + cal.map((o, i) => '<button type="button" class="btn sm" data-cepat="' + i + '">' + esc(o.nama) + ' · ' + PERAN[o.peran] + '</button>').join('') + '</div></div>' : ''; })() +
      '<form id="fpis" class="form" data-baris><div class="lbl">Peran Anda dalam kejadian</div><div class="seg">' + Object.entries(PERAN).map(([k, t]) => '<label><input type="radio" name="peran" value="' + k + '" required><span>' + t + '</span></label>').join('') + '</div>' +
      '<div class="grid2"><label class="lbl">Nama lengkap <small class="muted">ketik min. 3 huruf lalu pilih</small><input name="nama" data-f="nama" required minlength="3" value="' + esc(saya.nama || '') + '"></label><label class="lbl">Jabatan<input name="jabatan" data-f="jabatan" required value="' + esc(saya.jabatan || '') + '"></label></div>' +
      '<div class="grid2"><label class="lbl">Perusahaan<input name="perusahaan" data-f="perusahaan" required value="' + esc(saya.perusahaan || '') + '" placeholder="pilih dari daftar"></label><label class="lbl">No. HP <small class="muted">(opsional)</small><input name="no_hp" inputmode="tel" value="' + esc(saya.no_hp || '') + '"></label></div>' +
      '<label class="lbl">Pernyataan (kronologi kejadian)<textarea name="isi" rows="9" required minlength="40" placeholder="Jam berapa, sedang melakukan apa, di mana posisi Anda, apa yang terjadi, apa yang Anda lakukan setelahnya…"></textarea></label>' +
      '<h3>Diagram</h3><p class="small muted">Harap tunjukkan panah Utara pada diagram. Boleh dikosongkan bila tidak bisa menggambar.</p><div id="dg"></div>' +
      '<label class="cek"><input type="checkbox" name="benar" required> Saya menyatakan pernyataan ini benar sesuai yang saya ketahui.</label>' +
      '<div class="lbl">Tanda tangan</div><div id="ttd"></div><div class="actions"><button class="btn primary" id="kirim">Kirim personal statement</button></div></form>');
    const dg = padDiagram($('#dg')), td = P().padTtd($('#ttd')), f = $('#fpis');
    const cal = (r.orang || []).filter(o => o.nama && !new Set((r.sudah || []).map(x => x.toUpperCase())).has(o.nama.toUpperCase()));
    combo(f.nama, { min: 3, cari: async q => (await A().q(A().sb.rpc('inv_publik_karyawan', { p_token: token, p_q: q }))).map(k => ({ label: k.nama, sub: [k.jabatan, k.perusahaan, k.subkon].filter(Boolean).join(' · '),
      lain: { jabatan: k.jabatan || '', perusahaan: (k.perusahaan || '') + (k.subkon ? ' / ' + k.subkon : '') } })), kenal: async () => !!saya.nama });
    const perList = r.perusahaan || [];
    combo(f.perusahaan, { min: 0, cari: async q => perList.filter(x => x.toLowerCase().includes(q.toLowerCase())).map(x => ({ label: x })), kenal: async v => perList.some(x => v.toUpperCase().startsWith(x.toUpperCase())) });
    $$('[data-cepat]').forEach(b => b.onclick = () => { const o = cal[+b.dataset.cepat]; f.querySelector('input[name=peran][value="' + o.peran + '"]').checked = true;
      f.nama.value = o.nama; f.nama.dataset.ok = 1; f.jabatan.value = o.jabatan || ''; f.perusahaan.value = o.perusahaan || ''; f.perusahaan.dataset.ok = 1;
      [f.nama, f.perusahaan].forEach(i => i.dispatchEvent(new Event('cbstatus'))); f.isi.focus(); A().toast('Identitas terisi — lanjutkan menulis pernyataan'); });
    f.onsubmit = async e => {
      e.preventDefault(); const b = $('#kirim');
      if (td.kosong()) return A().toast('Tanda tangan wajib', 'err');
      const id = { nama: f.nama.value.trim(), jabatan: f.jabatan.value.trim(), perusahaan: f.perusahaan.value.trim(), no_hp: f.no_hp.value.trim() };
      A().busy(b, true, 'Mengirim…');
      try {
        const h = await A().q(A().sb.rpc('inv_statement_kirim', { p_token: token, p: Object.assign({}, id, { peran: f.peran.value, isi: f.isi.value.trim(), diagram: dg.data(), ttd: td.data(), perangkat: await P().idHP() }) }));
        ls.set('inv_identitas', id); ls.set('inv_pis_saya', ls.get('inv_pis_saya', []).concat([{ nomor: h.nomor, nama: id.nama.toUpperCase(), peran: f.peran.value }]).slice(-30));
        wrapP(info + '<div class="note ok"><b>Terima kasih, personal statement terkirim.</b><br>Tim SHE akan menghubungi Anda untuk interview. Bila ada saksi lain, minta mereka mengisi lewat tautan yang sama.</div>' +
          '<div class="actions"><a class="btn" href="?pis=' + esc(token) + '">Isi statement orang lain</a><a class="btn ghost" href="./">Selesai</a></div>');
      } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); }
    };
  }

  /* ================= PERSETUJUAN ATASAN / KTT (tanpa akun) ================= */
  async function viewSetuju(token, siapa) {
    const judul = siapa === 'ktt' ? 'Persetujuan KTT — Investigasi Insiden' : 'Persetujuan Atasan — Investigasi Insiden';
    document.body.innerHTML = P().pubWrap(judul, '<div class="loading">Memuat…</div>');
    const main = () => $('.pub-main');
    let d; try { d = await A().q(A().sb.rpc(siapa === 'ktt' ? 'inv_ktt_info' : 'inv_atasan_info', { p_token: token })); }
    catch (e) { main().innerHTML = '<div class="note err">' + esc(A().errMsg(e)) + '</div><a class="btn ghost" href="./">Ke halaman masuk</a>'; return; }
    document.querySelector('.publik').classList.add('lebar');
    const tunggu = siapa === 'ktt' ? 'menunggu_ktt' : 'menunggu_atasan';
    const simpanan = ls.get('inv_' + siapa, {});
    const form = d.status === tunggu
      ? '<form id="fst" class="form box no-print"><h3>' + (siapa === 'ktt' ? 'Komentar & keputusan Kepala Teknik Tambang' : 'Komentar & rekomendasi atasan langsung') + '</h3>' +
        (siapa === 'atasan' ? '<p class="small muted">Bila pelaku karyawan subkontraktor, persetujuan oleh PJO / pengawas kontraktor yang bertanggung jawab atas subkontraktor tersebut.</p>' : '') +
        '<div class="grid2"><label class="lbl">Nama<input name="nama" required minlength="3" value="' + esc(simpanan.nama || (siapa === 'ktt' ? d.ktt_default || '' : '')) + '"></label><label class="lbl">Jabatan<input name="jabatan" ' + (siapa === 'ktt' ? '' : 'required ') + 'value="' + esc(simpanan.jabatan || (siapa === 'ktt' ? 'Kepala Teknik Tambang' : '')) + '"></label></div>' +
        '<label class="lbl">Komentar<textarea name="komentar" rows="3" required></textarea></label>' +
        '<label class="lbl">' + (siapa === 'ktt' ? 'Keputusan sanksi' : 'Rekomendasi sanksi') + ' <small class="muted">(tulis "Tidak ada" bila tidak ada; tidak wajib bila minta revisi)</small><textarea name="sanksi" rows="2" placeholder="mis. Pembinaan + Surat Peringatan 1"></textarea></label>' +
        '<div class="lbl">Tanda tangan</div><div id="ttd"></div>' +
        '<div class="actions"><button class="btn primary" name="aksi" value="setuju">✓ Setujui</button><button class="btn danger" name="aksi" value="revisi">Minta revisi ke tim SHE</button></div></form>'
      : '<div class="note ' + (d.status === 'selesai' ? 'ok' : 'warn') + ' no-print"><b>' + (ST[d.status] || d.status) + '</b>' + (d.status === 'menunggu_ktt' && siapa === 'atasan' ? ' — sudah Anda setujui, diteruskan ke KTT.' : '') + '</div>';
    main().innerHTML = '<div class="actions no-print"><button class="btn ghost" onclick="window.print()">🖨 Cetak / PDF</button></div>' + laporanHTML(d) + form;
    const f = $('#fst'); if (!f) return;
    const pad = P().padTtd($('#ttd')); let aksi = 'setuju';
    $$('button[name=aksi]', f).forEach(x => x.onclick = () => { aksi = x.value; });
    f.onsubmit = async e => {
      e.preventDefault(); const btn = $('button[value=' + aksi + ']', f);
      if (pad.kosong()) return A().toast('Tanda tangan wajib', 'err');
      if (aksi === 'setuju' && f.sanksi.value.trim().length < 2) return A().toast('Isi ' + (siapa === 'ktt' ? 'keputusan' : 'rekomendasi') + ' sanksi (tulis "Tidak ada" bila tidak ada)', 'err');
      if (aksi === 'revisi' && !confirm('Kembalikan laporan ke tim SHE untuk direvisi?')) return;
      ls.set('inv_' + siapa, { nama: f.nama.value.trim(), jabatan: f.jabatan.value.trim() });
      A().busy(btn, true, 'Mengirim…');
      try {
        const st = await A().q(A().sb.rpc(siapa === 'ktt' ? 'inv_ktt_putus' : 'inv_atasan_putus', { p_token: token, p: { setuju: aksi === 'setuju', nama: f.nama.value.trim(), jabatan: f.jabatan.value.trim(), komentar: f.komentar.value.trim(), sanksi: f.sanksi.value.trim(), ttd: pad.data(), perangkat: await P().idHP() } }));
        A().toast(st === 'analisa' ? 'Dikembalikan ke tim SHE untuk revisi' : st === 'selesai' ? 'Laporan disetujui KTT — selesai' : 'Disetujui — diteruskan ke KTT');
        if (st === 'analisa') { main().innerHTML = '<div class="note warn">Laporan dikembalikan ke tim SHE untuk direvisi. Tautan ini tidak berlaku lagi; tim SHE akan mengirim tautan baru.</div>'; return; }
        viewSetuju(token, siapa);
      } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(btn, false); }
    };
  }

  /* ================= RENDER LAPORAN (cetak / tinjau atasan & KTT) ================= */
  const lingkar = (n, sel) => '<span class="kd' + (sel ? ' on' : '') + '">' + n + '</span>';
  const kodeTabel = (judul, items, sel, extra) => '<table class="kdt"><thead><tr><th colspan="2">' + judul + '</th></tr></thead><tbody>' +
    items.map((t, i) => '<tr><td>' + lingkar(i + 1, sel === i + 1) + '</td><td>' + esc(t) + (extra && extra[i] ? ' <i>' + esc(extra[i]) + '</i>' : '') + '</td></tr>').join('') + '</tbody></table>';
  const ttdBox = (judul, nama, img, at) => '<div class="ttdb"><div class="ttdb-j">' + judul + '</div><div class="ttdb-i">' + (img ? '<img src="' + img + '" alt="">' : '') + '</div><div>Nama : ' + esc(nama || '') + '</div><div>Tgl : ' + (at ? tglP(at) : '') + '</div></div>';
  const kop = (d, hal) => '<div class="lp-kop"><img src="img/pkg-logo-teks.png" alt=""><div class="lp-jdl">LAPORAN INVESTIGASI INSIDEN</div><div class="lp-no"><div>Nomor Laporan : <b>' + esc(d.nomor) + '</b></div><div>Nama Job Site : Muara Teweh Coal Project</div><div>SHE - FO - 21 · Hal ' + hal + '</div></div></div>';
  function laporanHTML(d) {
    const L = d.lap || {}, file = d.file || [];
    const alat = L.alat || [], ced = L.cedera || {}, sebab = L.sebab || [];
    const kdAlat = ALAT.map(a => a[1]); const alatSel = alat.length ? ALAT.findIndex(a => a[0] === alat[0].kode) + 1 : 0;
    const p1 = '<section class="lp-hal">' + kop(d, '1') +
      '<table class="lp-cek"><tr><td>LAPORAN CEDERA</td><td>' + (d.lap_cedera ? '√' : '') + '</td><td>LAPORAN KERUSAKAN</td><td>' + (d.lap_kerusakan ? '√' : '') + '</td><td>LAPORAN KERUGIAN</td><td>' + (d.lap_kerugian ? '√' : '') + '</td></tr></table>' +
      '<table class="lp-info"><tr><th>Nomor Reg. Insiden</th><td>' + esc(d.nomor) + '</td><th>Nama Pelaku / Korban</th><td>' + esc(d.pelaku_nama || '') + '</td></tr>' +
      '<tr><th>Tanggal</th><td>' + hariDari(d.tgl) + ', ' + tglP(d.tgl) + '</td><th>Jabatan</th><td>' + esc(d.pelaku_jabatan || '') + '</td></tr>' +
      '<tr><th>Jam</th><td>' + (d.jam ? String(d.jam).slice(0, 5) + ' WIB' : '-') + '</td><th>Perusahaan / Departemen</th><td>' + esc([d.pelaku_perusahaan, d.pelaku_departemen].filter(Boolean).join(' / ')) + '</td></tr>' +
      '<tr><th>Jenis insiden</th><td>' + esc(JENIS[d.jenis_insiden] || d.jenis_insiden) + '</td><th>Judul</th><td>' + esc(d.judul) + '</td></tr></table>' +
      '<div class="lp-kode">' + kodeTabel('JAM : ' + (d.jam ? String(d.jam).slice(0, 5) : ''), Array.from({ length: 24 }, (_, i) => String(i).padStart(2, '0') + '.01 - ' + String(i + 1).padStart(2, '0') + '.00'), idxJam(d.jam)) +
      '<div>' + kodeTabel('HARI : ' + hariDari(d.tgl), ['SENIN', 'SELASA', 'RABU', 'KAMIS', "JUM'AT", 'SABTU', 'MINGGU'], d.tgl ? ((new Date(d.tgl + 'T00:00:00').getDay() + 6) % 7) + 1 : 0) +
        kodeTabel('SHIFT : ' + esc(d.shift || ''), WAKTU.map(w => w[1]), WAKTU.findIndex(w => w[0] === d.waktu) + 1) + '</div>' +
      '<div>' + kodeTabel('JABATAN : ' + esc(d.pelaku_jabatan || ''), KAT_JAB, KAT_JAB.indexOf(d.pelaku_kat_jabatan) + 1) + kodeTabel('LAMA KERJA : ' + esc(d.pelaku_lama_kerja || ''), LAMA, idxLama(d.pelaku_lama_kerja)) + '</div>' +
      '<div>' + kodeTabel('UMUR : ' + (d.pelaku_umur ? d.pelaku_umur + ' Tahun' : ''), UMUR, idxUmur(d.pelaku_umur)) + kodeTabel('TEMPAT : ' + esc(d.lokasi), TEMPAT.map(t => t[1]), TEMPAT.findIndex(t => t[0] === d.lokasi_tipe) + 1, TEMPAT.map(t => t[0] === d.lokasi_tipe ? d.lokasi : '')) + '</div></div>' +
      '<table class="kdt alat"><thead><tr><th>NOMOR ALAT</th><th colspan="2">ALAT TERLIBAT</th></tr></thead><tbody>' + ALAT.map((a, i) => '<tr><td>' + esc(alat.filter(x => x.kode === a[0]).map(x => (x.jenis ? x.jenis + ' ' : '') + x.nomor).join(', ')) + '</td><td>' + lingkar(i + 1, alat.some(x => x.kode === a[0])) + '</td><td>' + esc(a[1]) + '</td></tr>').join('') + '</tbody></table>' +
      '<h4 class="lp-h">DESKRIPSI BAGAIMANA INSIDEN TERJADI</h4><div class="lp-teks">' + esc(d.deskripsi || '').replace(/\n/g, '<br>') + '</div>' +
      '<h4 class="lp-h">RINCIAN CEDERA</h4><table class="lp-info"><tr><th>Bagian tubuh</th><td>' + TUBUH.map((t, i) => lingkar(i + 1, (ced.bagian || []).includes(i + 1)) + ' ' + t).join(' &nbsp; ') + (ced.lainnya ? ' — ' + esc(ced.lainnya) : '') + '</td></tr>' +
      '<tr><th>Perkiraan hari hilang</th><td>' + esc(ced.hari_hilang || 'NIL') + '</td></tr><tr><th>Perkiraan biaya</th><td>' + rp(ced.biaya || 0) + '</td></tr>' +
      '<tr><th>Rujukan ke RS / Puskesmas / Poliklinik</th><td>' + esc(ced.rujukan || '-') + '</td></tr><tr><th>Dokter yang merawat</th><td>' + esc(ced.dokter || '-') + '</td></tr></table></section>';
    const kr = L.kerusakan || [], komp = L.komponen || [];
    const saksi = (d.statement || []).filter(s => s.peran === 'saksi')[0];
    const p2 = '<section class="lp-hal">' + kop(d, '2') + '<h4 class="lp-h">RINCIAN KERUSAKAN</h4><table class="tbl lp-t"><thead><tr><th>No</th><th>A / M / P / L</th><th>Tipe</th><th>Derajat kerusakan</th><th>Hari hilang</th><th>Perkiraan biaya</th></tr></thead><tbody>' +
      (kr.length ? kr.map((k, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(k.amlp || '') + '</td><td>' + esc(k.tipe || '') + '</td><td>' + esc(k.derajat || '') + '</td><td>' + esc(k.hari_hilang || '') + '</td><td>' + rp(k.biaya) + '</td></tr>').join('') +
        '<tr><th colspan="5">Total</th><th>' + rp(kr.reduce((a, k) => a + (+k.biaya || 0), 0)) + '</th></tr>' : '<tr><td colspan="6" class="muted">Tidak ada kerusakan</td></tr>') + '</tbody></table>' +
      '<h4 class="lp-h">PENJELASAN KERUSAKAN</h4><table class="tbl lp-t"><thead><tr><th>Nama komponen</th><th>Kerusakan</th></tr></thead><tbody>' + (komp.length ? komp.map(k => '<tr><td>' + esc(k.nama) + '</td><td>' + esc(k.kerusakan) + '</td></tr>').join('') : '<tr><td colspan="2" class="muted">-</td></tr>') + '</tbody></table>' +
      '<h4 class="lp-h">SKETSA KEJADIAN / DENAH</h4><div class="lp-foto">' + (file.filter(f => f.jenis === 'sketsa').map(f => '<figure><img src="' + f.data + '" alt=""><figcaption>' + esc(f.keterangan || '') + '</figcaption></figure>').join('') || '<p class="muted">Terlampir pada statement</p>') + '</div>' +
      (L.sketsa_ket ? '<div class="lp-teks">' + esc(L.sketsa_ket).replace(/\n/g, '<br>') + '</div>' : '') +
      '<table class="lp-info"><tr><th>JENIS INSIDEN</th><td>' + esc(JENIS[d.jenis_insiden] || '') + '</td></tr></table>' +
      '<div class="lp-ttd4"><div class="lp-ttd-j">MELAPORKAN</div><div class="lp-ttd-j">MENGETAHUI</div>' +
      ttdBox('SAKSI MATA (JIKA ADA)', saksi ? saksi.nama : '', saksi ? saksi.ttd : null, saksi ? saksi.created_at : null) + ttdBox('ATASAN LANGSUNG FUNGSIONAL', d.atasan_nama, d.atasan_ttd, d.atasan_at) +
      ttdBox('DEPARTEMEN SHE', d.she_nama, d.she_ttd, d.she_at) + ttdBox('KEPALA TEKNIK TAMBANG', d.ktt_nama, d.ktt_ttd, d.ktt_at) + '</div></section>';
    const tabSebab = k => { const [nm, gol, items] = SEBAB[k]; return '<table class="tbl lp-t lp-sebab"><thead><tr><th colspan="2">' + nm.toUpperCase() + ' <small>(' + gol + ')</small></th><th>SEBAB - 1</th><th>PENYEBAB DARI SEBAB - 1 (SEBAB - 2)</th><th>PENYEBAB DARI SEBAB - 2 (SEBAB - 3)</th></tr></thead><tbody>' +
      items.map((t, i) => { const s = sebab.find(x => x.kat === k && x.no === i + 1); return '<tr class="' + (s ? 'on' : '') + '"><td>' + lingkar(i + 1, !!s) + '</td><td>' + esc(t) + (s && s.lain ? ': ' + esc(s.lain) : '') + '</td><td>' + esc(s ? s.s1 || '' : '') + '</td><td>' + esc(s ? s.s2 || '' : '') + '</td><td>' + esc(s ? s.s3 || '' : '') + '</td></tr>'; }).join('') + '</tbody></table>'; };
    const p3 = '<section class="lp-hal">' + kop(d, '3–4') + '<p class="small"><b>Cara mengisi:</b> sebab langsung & sebab dasar yang menjadi faktor penyebab insiden dilingkari, lalu dijelaskan penyebabnya.</p>' + tabSebab('TB') + tabSebab('KB') + tabSebab('FP') + tabSebab('FK') + '</section>';
    const kt = L.kontrol || [];
    const p4 = '<section class="lp-hal">' + kop(d, '4') + '<h4 class="lp-h">HIERARKI PENGENDALIAN RISIKO</h4><table class="tbl lp-t"><thead><tr><th>No</th><th>Sebab teridentifikasi</th><th>Pengendalian</th></tr></thead><tbody>' +
      (kt.length ? kt.map((k, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(k.sebab || '') + '</td><td>' + HIER.filter(h => k[h[0]]).map(h => '<b>' + h[1] + ':</b> ' + esc(k[h[0]])).join('<br>') + '</td></tr>').join('') : '<tr><td colspan="3" class="muted">-</td></tr>') + '</tbody></table></section>';
    const tdk = L.tindakan || [], tim = L.tim || {};
    const tabTdk = rows => '<table class="tbl lp-t"><thead><tr><th>No</th><th>Tindakan perbaikan</th><th>Oleh siapa (PIC)</th><th>Batas waktu</th><th>Status</th></tr></thead><tbody>' +
      (rows.length ? rows.map((t, i) => '<tr><td>' + (i + 1) + '</td><td>' + esc(t.uraian) + '</td><td>' + esc(t.pic || '') + '</td><td>' + (t.batas ? tglP(t.batas) : '') + '</td><td>' + (t.selesai ? 'Selesai ' + tglP(t.selesai) : '') + '</td></tr>').join('') : '<tr><td colspan="5" class="muted">-</td></tr>') + '</tbody></table>';
    const p5 = '<section class="lp-hal">' + kop(d, '5') + '<h4 class="lp-h">TINDAKAN PERBAIKAN</h4>' + tabTdk(tdk.filter(t => !t.tambahan)) + '<h4 class="lp-h">TINDAKAN PERBAIKAN TAMBAHAN</h4>' + tabTdk(tdk.filter(t => t.tambahan)) +
      '<h4 class="lp-h">SUSUNAN TIM INVESTIGASI</h4><table class="lp-info"><tr><th>Ketua</th><td>' + esc((tim.ketua || {}).nama || '') + '</td><th>Jabatan</th><td>' + esc((tim.ketua || {}).jabatan || '') + '</td></tr>' +
      (tim.anggota || []).map((a, i) => '<tr><th>' + (i ? '' : 'Anggota') + '</th><td>' + esc(a.nama) + '</td><th>Jabatan</th><td>' + esc(a.jabatan || '') + '</td></tr>').join('') + '</table>' +
      '<div class="lp-setuju"><div class="lp-ttd3"><div class="lp-ttd-j" style="grid-column:1/-1">PERSETUJUAN MANAJEMEN</div>' + ttdBox('KETUA INVESTIGASI', (tim.ketua || {}).nama, d.ketua_ttd, d.she_at) + ttdBox('SHE DEPARTEMEN', d.she_nama, d.she_ttd, d.she_at) + ttdBox('KTT - PT ' + esc(d.owner), d.ktt_nama, d.ktt_ttd, d.ktt_at) + '</div>' +
      '<div class="lp-risiko"><div>Nilai Risiko Insiden</div><div class="rk">' + ['AA', 'A', 'B', 'C'].map(x => '<span class="' + (d.nilai_risiko === x ? 'on' : '') + '">' + x + '</span>').join('') + '</div><b>NILAI RISIKO = ' + esc(d.nilai_risiko || '-') + '</b></div></div></section>';
    const foto = file.filter(f => f.jenis === 'foto_tkp');
    const p6 = foto.length ? '<section class="lp-hal">' + kop(d, 'foto') + '<h4 class="lp-h">FOTO TKP DAN UNIT</h4><div class="lp-foto">' + foto.map(f => '<figure><img src="' + f.data + '" alt=""><figcaption>' + esc(f.keterangan || '') + '</figcaption></figure>').join('') + '</div></section>' : '';
    const p7 = '<section class="lp-hal">' + kop(d, 'CA') + '<h4 class="lp-h">CONTROL ADMINISTRASI</h4><table class="lp-info"><tr><th>Tanggal</th><td>' + tglP(d.tgl) + '</td><th>Nama pelaku</th><td>' + esc(d.pelaku_nama || '') + '</td></tr>' +
      '<tr><th>Jam</th><td>' + (d.jam ? String(d.jam).slice(0, 5) + ' WIB' : '') + '</td><th>Perusahaan / Dept</th><td>' + esc([d.pelaku_perusahaan, d.pelaku_departemen].filter(Boolean).join(' / ')) + '</td></tr>' +
      '<tr><th>Shift</th><td>' + esc(d.shift || '') + (d.waktu ? ' (' + d.waktu + ')' : '') + '</td><th>Jabatan</th><td>' + esc(d.pelaku_jabatan || '') + '</td></tr>' +
      '<tr><th>Unit</th><td>' + esc(d.unit || '') + '</td><th>Masa kerja / status</th><td>' + esc([d.pelaku_lama_kerja, d.pelaku_status].filter(Boolean).join(' · ')) + '</td></tr></table>' +
      '<h4 class="lp-h">2. Komentar pimpinan departemen terkait (atasan langsung)</h4><table class="lp-info"><tr><th>a. Komentar</th><td>' + esc(d.atasan_komentar || '') + '</td></tr><tr><th>b. Rekomendasi sanksi</th><td>' + esc(d.atasan_sanksi || '') + '</td></tr></table>' +
      '<div class="lp-ttd1">' + ttdBox(esc(d.atasan_jabatan || 'Atasan langsung'), d.atasan_nama, d.atasan_ttd, d.atasan_at) + '</div>' +
      '<h4 class="lp-h">3. Komentar dan keputusan pimpinan (KTT)</h4><table class="lp-info"><tr><th>a. Komentar</th><td>' + esc(d.ktt_komentar || '') + '</td></tr><tr><th>b. Keputusan sanksi</th><td>' + esc(d.ktt_sanksi || '') + '</td></tr></table>' +
      '<div class="lp-ttd1">' + ttdBox(esc(d.ktt_jabatan || 'Kepala Teknik Tambang'), d.ktt_nama, d.ktt_ttd, d.ktt_at) + '</div><p class="small">Tembusan: 1. HRGA</p></section>';
    const ps = (d.statement || []).map(s => '<section class="lp-hal ps"><div class="ps-kop"><b>Padang Karunia Group</b><b>Personal Statement</b></div><p class="small"><i>Suatu pernyataan terpisah untuk dilengkapi oleh semua orang yang terlibat di dalam kejadian, dan para saksi kejadian tersebut.</i></p>' +
      '<table class="lp-info"><tr><th>Insiden</th><td>' + esc(d.nomor) + ' — ' + esc(d.judul) + '</td></tr><tr><th>Peran</th><td>' + PERAN[s.peran] + '</td></tr><tr><th>Jabatan / perusahaan</th><td>' + esc([s.jabatan, s.perusahaan].filter(Boolean).join(' / ')) + '</td></tr></table>' +
      '<div class="ps-isi">' + esc(s.isi).replace(/\n/g, '<br>') + '</div>' + (s.diagram ? '<h4>Diagram</h4><img class="ps-dg" src="' + s.diagram + '" alt="Diagram">' : '') +
      '<div class="ps-ttd">Nama: <b>' + esc(s.nama) + '</b> &nbsp; Tanda tangan: <img src="' + s.ttd + '" alt=""> &nbsp; Tanggal: ' + tglP(s.created_at) + (s.diinput_she ? ' <small>(diinput tim SHE dari lembar kertas)</small>' : '') + '</div></section>').join('');
    const iv = (d.interview || []).length ? '<section class="lp-hal">' + kop(d, 'interview') + '<h4 class="lp-h">CATATAN INTERVIEW</h4>' + d.interview.map((v, i) => '<div class="iv-blok"><b>' + (i + 1) + '. ' + esc(v.nama) + '</b> (' + PERAN[v.peran] + (v.jabatan ? ', ' + esc(v.jabatan) : '') + ') — ' + tglJ(v.waktu) + (v.tempat ? ' · ' + esc(v.tempat) : '') + '<br><small>Pewawancara: ' + esc(v.pewawancara) + '</small>' +
      '<ol class="iv-qa">' + (v.qa || []).map(x => '<li><b>T:</b> ' + esc(x.t) + '<br><b>J:</b> ' + esc(x.j) + '</li>').join('') + '</ol>' + (v.ringkasan ? '<p><b>Kesimpulan:</b> ' + esc(v.ringkasan) + '</p>' : '') + (v.ttd ? '<img class="iv-ttd" src="' + v.ttd + '" alt="">' : '') + '</div>').join('') + '</section>' : '';
    return '<div class="lap-inv">' + p1 + p2 + p3 + p4 + p5 + p6 + p7 + ps + iv + '</div>';
  }

  /* ================= MENU INSIDEN (tim SHE) ================= */
  const KOLOM = 'id,nomor,owner,status,jenis_insiden,tgl,jam,lokasi,unit,judul,pelaku_nama,nilai_risiko,lap,statement_token,atasan_token,ktt_token,catatan_revisi,updated_at';
  async function view(v, parts, params) {
    if (!A().isShe() && A().role() !== 'viewer') { v.innerHTML = '<div class="empty">Khusus tim SHE.</div>'; return; }
    if (parts[1] === 'baru') return formBaru(v);
    if (parts[1]) return detail(v, parts[1], params);
    const st = params.get('st') || '';
    let qy = A().sb.from('investigasi').select(KOLOM).order('tgl', { ascending: false }).order('nomor', { ascending: false }).limit(300);
    if (st === 'proses') qy = qy.in('status', ['statement', 'interview', 'analisa', 'menunggu_atasan', 'menunggu_ktt']); else if (st) qy = qy.eq('status', st);
    const [rows, cnt] = await Promise.all([A().q(qy), A().q(A().sb.from('inv_statement').select('investigasi_id'))]);
    const n = {}; cnt.forEach(x => { n[x.investigasi_id] = (n[x.investigasi_id] || 0) + 1; });
    const tdOpen = r => (r.lap?.tindakan || []).filter(t => !t.selesai).length;
    v.innerHTML = '<div class="page-head"><div><h1>Investigasi Insiden</h1><div class="muted">Personal statement → interview → laporan → atasan → KTT</div></div>' +
      (A().isShe() ? '<div class="actions"><a class="btn primary" href="#/insiden/baru">+ Catat insiden</a><a class="btn ghost" href="?pis=1" target="_blank" rel="noopener">Form personal statement ↗</a></div>' : '') + '</div>' +
      '<div class="seg-tab">' + [['', 'Semua'], ['proses', 'Dalam proses'], ['menunggu_atasan', 'Menunggu atasan'], ['menunggu_ktt', 'Menunggu KTT'], ['selesai', 'Selesai']].map(([k, t]) => '<a href="#/insiden' + (k ? '?st=' + k : '') + '" class="' + (k === st ? 'on' : '') + '">' + t + '</a>').join('') + '</div>' +
      (rows.length ? '<div class="apd-list">' + rows.map(r => '<a class="row" href="#/insiden/' + r.id + '"><div class="grow"><b>' + esc(r.judul) + '</b><small>' + esc(r.nomor) + ' · ' + tglP(r.tgl) + ' · ' + esc(r.lokasi) + (r.pelaku_nama ? ' · ' + esc(r.pelaku_nama) : '') + ' · ' + (n[r.id] || 0) + ' statement' +
        (r.status === 'selesai' && tdOpen(r) ? ' · <b class="warn">' + tdOpen(r) + ' tindakan belum selesai</b>' : '') + (r.catatan_revisi && r.status === 'analisa' ? ' · <b class="err">perlu revisi</b>' : '') + '</small></div>' +
        (r.nilai_risiko ? '<span class="badge">' + r.nilai_risiko + '</span>' : '') + stBadge(r.status) + '</a>').join('') + '</div>' : '<div class="empty">Belum ada insiden.</div>');
  }

  // baris orang terlibat (pelaku / korban / saksi / lainnya) — nama dipilih dari database karyawan
  const orangRow = (o, ro) => '<div class="dyn-r orang-r" data-baris>' +
    '<select data-f="peran"' + (ro ? ' disabled' : '') + ' style="flex:.8">' + opsi(Object.entries(PERAN), o.peran || 'saksi') + '</select>' +
    '<input data-f="nama" data-cb="karyawan" placeholder="Ketik nama (min. 3 huruf)…" value="' + esc(o.nama || '') + '"' + (o.karyawan_id ? ' data-ok="1"' : '') + (ro ? ' disabled' : '') + ' style="flex:2">' +
    '<input data-f="jabatan" data-cb="jabatan" placeholder="Jabatan" value="' + esc(o.jabatan || '') + '"' + (ro ? ' disabled' : '') + ' style="flex:1.3">' +
    '<input data-f="perusahaan" data-cb="perusahaan" placeholder="Perusahaan" value="' + esc(o.perusahaan || '') + '"' + (ro ? ' disabled' : '') + ' style="flex:1.3">' +
    ['karyawan_id', 'departemen', 'lama_kerja', 'kat_jabatan', 'status'].map(k => '<input type="hidden" data-f="' + k + '" value="' + esc(o[k] || '') + '">').join('') +
    (ro ? '' : '<button type="button" class="icon-btn" data-rm aria-label="Hapus">✕</button>') + '</div>';
  const ambilOrang = el => $$('.orang-r', el).map(d => { const o = {}; $$('[data-f]', d).forEach(i => { o[i.dataset.f] = i.value.trim(); }); if (o.nama) o.nama = o.nama.toUpperCase(); return o; }).filter(o => o.nama);
  const alatRow = (ju, a, ro) => { if (!a.jenis && a.nomor) { const m = /^(\S+)\s+(.+)$/.exec(a.nomor); const j = m && ju.find(x => x.kode === m[1].toUpperCase()); if (j) a = Object.assign({}, a, { jenis: j.kode, nomor: m[2] }); }
    return '<div class="dyn-r alat-r" data-baris><select data-f="jenis"' + (ro ? ' disabled' : '') + ' style="flex:1.3">' + jenisUnitOpsi(ju, a.jenis) + '</select>' +
    '<input data-f="nomor" data-cb="unit" placeholder="Nomor unit, mis. R881" value="' + esc(a.nomor || '') + '"' + (a.nomor ? ' data-ok="1"' : '') + (ro ? ' disabled' : '') + ' style="flex:1.5">' + (ro ? '' : '<button type="button" class="icon-btn" data-rm aria-label="Hapus">✕</button>') + '</div>'; };
  const ambilAlat = el => $$('.alat-r', el).map(d => alatDariBaris($('[data-f=jenis]', d).value, $('[data-f=nomor]', d).value)).filter(a => a.nomor);
  const ringkasUnit = alat => alat.map(a => (a.jenis ? a.jenis + ' ' : '') + a.nomor).join(' vs ');

  // satu kali ambil titik GPS (untuk titik kejadian & foto TKP)
  const ambilGPS = () => new Promise((ok, gagal) => {
    if (!navigator.geolocation) return gagal(new Error('HP / browser tidak mendukung GPS'));
    navigator.geolocation.getCurrentPosition(p => ok({ lat: p.coords.latitude, lon: p.coords.longitude, akurasi: Math.round(p.coords.accuracy) }),
      e => gagal(new Error(e.code === 1 ? 'Izin lokasi ditolak — izinkan Lokasi untuk aplikasi ini' : 'GPS belum dapat sinyal. Pindah ke tempat terbuka lalu coba lagi')), { enableHighAccuracy: true, maximumAge: 0, timeout: 25000 });
  });
  const simpanTitik = (id, g) => A().q(A().sb.rpc('inv_set_gps', { p_id: id, p_lat: g.lat, p_lon: g.lon, p_akurasi: g.akurasi }));

  async function formBaru(v) {
    if (!A().isShe()) { location.hash = '#/insiden'; return; }
    const [owners, ju, area] = await Promise.all([A().q(A().sb.from('mp_owner').select('kode,nama').order('urut')), DB.jenisUnit(), DB.area()]);
    v.innerHTML = '<div class="page-head"><div><a class="back" href="#/insiden">‹ Investigasi insiden</a><h1>Catat insiden</h1><div class="muted">Pilih dari daftar agar nama, perusahaan & unit terhubung database. Orang yang dicatat di sini otomatis muncul di form statement & interview.</div></div></div>' +
      '<form id="fb" class="form box"><div class="grid2"><label class="lbl">Owner (penomoran)<select name="owner">' + opsi(owners.map(o => [o.kode, o.nama])) + '</select></label>' +
      '<label class="lbl">Jenis insiden<select name="jenis_insiden">' + opsi(Object.entries(JENIS), 'property_damage') + '</select></label></div>' +
      '<label class="lbl">Judul singkat<input name="judul" required minlength="5" placeholder="mis. PD LV R881 mundur menabrak LV R886"></label>' +
      '<div class="grid3"><label class="lbl">Tanggal<input type="date" name="tgl" required max="' + hariIni() + '" value="' + hariIni() + '"></label><label class="lbl">Jam<input type="time" name="jam"></label>' +
      '<label class="lbl">Shift<select name="shift">' + opsi(SHIFT, '', '—') + '</select></label></div>' +
      '<div class="grid3"><label class="lbl">Waktu<select name="waktu">' + opsi(WAKTU, '', '—') + '</select></label><label class="lbl">Tempat<select name="lokasi_tipe">' + opsi(TEMPAT, '', '—') + '</select></label>' +
      '<label class="lbl">Area<select name="area_id">' + opsi(area.map(a => [a.id, a.nama]), '', '— pilih area —') + '</select></label></div>' +
      '<label class="lbl">Lokasi detail<input name="lokasi" data-cb="lokasi" required placeholder="mis. Jalan hauling KM 25 tikungan unyil-unyil"></label>' +
      '<div class="lbl">Titik GPS lokasi kejadian <small class="muted">— agar insiden tampil di menu Peta</small></div><div id="gps"></div>' +
      '<div class="actions"><button type="button" class="btn sm" id="gpsAmbil">📍 Kunci lokasi saya sebagai titik kejadian</button> <span id="gpsOk" class="small ok-t"></span></div>' +
      '<div class="lbl">Alat / unit terlibat</div><div class="dyn" id="alatB">' + alatRow(ju, {}) + '</div><button type="button" class="btn sm ghost" id="alatT">+ Unit</button>' +
      '<div class="lbl">Orang terlibat <small class="muted">— pelaku, korban & saksi yang sudah diketahui</small></div><div class="dyn" id="orangB">' + orangRow({ peran: 'pelaku' }) + orangRow({ peran: 'saksi' }) + '</div>' +
      '<button type="button" class="btn sm ghost" id="orangT">+ Orang</button>' +
      '<div class="cek-baris"><label class="cek"><input type="checkbox" name="lap_cedera"> Laporan cedera</label><label class="cek"><input type="checkbox" name="lap_kerusakan" checked> Laporan kerusakan</label><label class="cek"><input type="checkbox" name="lap_kerugian"> Laporan kerugian</label></div>' +
      '<div class="actions"><button class="btn primary">Simpan & buat tautan statement</button></div></form>';
    const f = $('#fb');
    let gps = null, titik = null;
    const hentiGps = Hazard.pantauGPS((x, e) => { gps = x; const el = $('#gps'); if (!el) return hentiGps(); el.innerHTML = Hazard.gpsHTML(gps, e); });
    addEventListener('hashchange', hentiGps, { once: true });
    $('#gpsAmbil').onclick = () => { if (!gps) return A().toast('Tunggu lokasi GPS dulu', 'err'); titik = { ...gps }; $('#gpsOk').textContent = '✓ Titik terkunci ±' + titik.akurasi + ' m'; };
    pasangCombo(f);
    f.jam.onchange = () => { if (!f.waktu.value) f.waktu.value = waktuDariJam(f.jam.value); if (!f.shift.value) f.shift.value = shiftDariJam(f.jam.value); };
    f.area_id.onchange = () => { const a = area.find(x => String(x.id) === f.area_id.value); if (a && !f.lokasi.value.trim()) { f.lokasi.value = a.nama; f.lokasi.dataset.ok = 1; f.lokasi.dispatchEvent(new Event('cbstatus')); } };
    $('#alatT').onclick = () => { $('#alatB').insertAdjacentHTML('beforeend', alatRow(ju, {})); pasangCombo(f); };
    $('#orangT').onclick = () => { $('#orangB').insertAdjacentHTML('beforeend', orangRow({ peran: 'saksi' })); pasangCombo(f); };
    f.addEventListener('click', e => { const x = e.target.closest('[data-rm]'); if (x) x.closest('.dyn-r').remove(); });
    f.onsubmit = async e => {
      e.preventDefault(); const b = $('button.primary', f), p = {};
      ['owner', 'jenis_insiden', 'judul', 'tgl', 'jam', 'shift', 'waktu', 'lokasi_tipe', 'area_id', 'lokasi'].forEach(k => { p[k] = f[k].value.trim(); });
      ['lap_cedera', 'lap_kerusakan', 'lap_kerugian'].forEach(k => { p[k] = f[k].checked; });
      p.orang = ambilOrang(f); p.alat = ambilAlat(f); p.unit = ringkasUnit(p.alat);
      if (p.orang.filter(o => o.peran === 'pelaku').length > 1) return A().toast('Pelaku hanya satu orang; korban / saksi pilih peran lain', 'err');
      const belum = $$('.cb-tanda.warn', f).length;
      if (belum && !confirm(belum + ' isian belum cocok dengan database (tanda kuning). Tetap simpan sebagai nama baru?')) return;
      if (!titik && !confirm('Titik GPS belum dikunci — insiden ini tidak akan tampil di Peta. Tetap simpan?')) return;
      A().busy(b, true);
      try { const r = await A().q(A().sb.rpc('inv_buat', { p })); if (titik) await simpanTitik(r.id, titik).catch(er => A().toast('Insiden tersimpan, titik GPS gagal: ' + A().errMsg(er), 'err')); await simpanUnitBaru(p.alat); A().toast('Insiden ' + r.nomor + ' dicatat'); location.hash = '#/insiden/' + r.id; }
      catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); }
    };
  }

  const tabs = (id, t) => '<div class="tabs">' + [['ringkas', 'Ringkasan & tautan'], ['statement', 'Personal statement'], ['interview', 'Interview'], ['laporan', 'Laporan investigasi'], ['cetak', 'Pratinjau / cetak']]
    .map(([k, x]) => '<a href="#/insiden/' + id + '?t=' + k + '" class="' + (t === k ? 'on' : '') + '">' + x + '</a>').join('') + '</div>';
  const bisaUbah = r => A().isShe() && ['statement', 'interview', 'analisa'].includes(r.status);
  const qrSvg = u => { try { const q = qrcode(0, 'M'); q.addData(u); q.make(); return q.createSvgTag({ cellSize: 4, margin: 2, scalable: true }); } catch (e) { return ''; } };
  const bagikan = (judul, u, teksWa) => '<div class="bagi"><div class="bagi-qr">' + qrSvg(u) + '</div><div class="grow"><b>' + judul + '</b><input class="bagi-url" readonly value="' + esc(u) + '">' +
    '<div class="actions"><button type="button" class="btn sm" data-salin="' + esc(u) + '">Salin tautan</button><a class="btn sm ghost" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent(teksWa + '\n' + u) + '">Kirim via WhatsApp</a></div></div></div>';

  async function detail(v, id, params) {
    const t = params.get('t') || 'ringkas';
    const r = await A().q(A().sb.from('investigasi').select('*').eq('id', id).single());
    const head = '<div class="page-head"><div><a class="back" href="#/insiden">‹ Investigasi insiden</a><h1>' + esc(r.judul) + '</h1><div class="muted">' + esc(r.nomor) + ' · ' + hariDari(r.tgl) + ', ' + tglP(r.tgl) + (r.jam ? ' ' + String(r.jam).slice(0, 5) + ' WIB' : '') + ' · ' + esc(r.lokasi) + '</div></div><div>' + stBadge(r.status) + '</div></div>' +
      (r.catatan_revisi && r.status === 'analisa' ? '<div class="note err"><b>Perlu revisi</b> — ' + esc(r.catatan_revisi) + '</div>' : '') + tabs(id, t);
    if (t === 'statement') return tabStatement(v, r, head);
    if (t === 'interview') return tabInterview(v, r, head);
    if (t === 'laporan') return tabLaporan(v, r, head);
    if (t === 'cetak') { const d = await A().q(A().sb.rpc('inv_laporan', { p_id: id })); v.innerHTML = head.replace('<div class="page-head">', '<div class="page-head no-print">').replace('<div class="tabs">', '<div class="tabs no-print">') + '<div class="actions no-print"><button class="btn" onclick="window.print()">🖨 Cetak / simpan PDF</button></div>' + laporanHTML(d); return; }
    // ringkasan
    const [st, iv, log] = await Promise.all([A().q(A().sb.from('inv_statement').select('id,peran,nama,created_at').eq('investigasi_id', id)), A().q(A().sb.from('inv_interview').select('id,nama,peran').eq('investigasi_id', id)), A().q(A().sb.from('inv_log').select('*').eq('investigasi_id', id).order('at'))]);
    const langkah = [['Statement', st.length > 0, st.length + ' terkumpul'], ['Interview', iv.length > 0, iv.length + ' orang'], ['Laporan SHE', !!r.she_at || ['menunggu_atasan', 'menunggu_ktt', 'selesai'].includes(r.status), ''], ['Atasan', !!r.atasan_at, r.atasan_nama || ''], ['KTT', r.status === 'selesai', r.ktt_nama || '']];
    const tdk = r.lap?.tindakan || [];
    v.innerHTML = head + '<ol class="inv-alur">' + langkah.map(([n, ok, ket]) => '<li class="' + (ok ? 'ok' : '') + '"><b>' + n + '</b><small>' + esc(ket) + '</small></li>').join('') + '</ol>' +
      (bisaUbah(r) ? '<div class="box"><h3>Tahap</h3><div class="seg-tab">' + ['statement', 'interview', 'analisa'].map(s => '<a href="#" data-tahap="' + s + '" class="' + (r.status === s ? 'on' : '') + '">' + ST[s] + '</a>').join('') + '</div>' +
        '<label class="cek"><input type="checkbox" id="tutup"' + (r.statement_tutup ? ' checked' : '') + '> Tutup pengisian personal statement</label></div>' : '') +
      (!r.statement_tutup && bisaUbah(r) ? '<div class="box">' + bagikan('Tautan Personal Statement (tanpa akun) — untuk pelaku, korban & saksi', urlPis(r.statement_token), 'Mohon isi Personal Statement insiden ' + r.nomor + ' (' + r.judul + '):') + '</div>' : '') +
      (r.status === 'menunggu_atasan' && r.atasan_token ? '<div class="box">' + bagikan('Tautan persetujuan atasan langsung pelaku (subkontraktor: PJO kontraktor penanggung jawab)', urlAtasan(r.atasan_token), 'Mohon komentar, rekomendasi sanksi & persetujuan laporan investigasi insiden ' + r.nomor + ' (' + r.judul + '):') + '</div>' : '') +
      (r.status === 'menunggu_ktt' && r.ktt_token ? '<div class="box">' + bagikan('Tautan persetujuan KTT', urlKtt(r.ktt_token), 'Mohon keputusan & persetujuan KTT atas laporan investigasi insiden ' + r.nomor + ' (' + r.judul + '):') + '</div>' : '') +
      (tdk.length && ['menunggu_atasan', 'menunggu_ktt', 'selesai'].includes(r.status) ? '<div class="box"><h3>Tindak lanjut perbaikan</h3><div class="apd-list">' + tdk.map((x, i) => '<div class="row"><div class="grow">' + esc(x.uraian) + '<small>PIC ' + esc(x.pic || '-') + ' · batas ' + (x.batas ? tglP(x.batas) : '-') + (x.selesai ? ' · selesai ' + tglP(x.selesai) : x.batas && x.batas < hariIni() ? ' · <b class="err">terlambat</b>' : '') + '</small></div>' +
        (A().isShe() ? '<button class="btn sm' + (x.selesai ? ' ghost' : '') + '" data-tdk="' + i + '" data-v="' + (x.selesai ? 0 : 1) + '">' + (x.selesai ? 'Buka lagi' : '✓ Selesai') + '</button>' : '') + '</div>').join('') + '</div></div>' : '') +
      '<div class="box"><h3>Riwayat</h3><ul class="plain">' + log.map(l => '<li><small class="muted">' + tglJ(l.at) + '</small> — ' + esc(l.aksi) + (l.oleh ? ' · ' + esc(l.oleh) : '') + (l.catatan ? '<br><small>' + esc(l.catatan) + '</small>' : '') + '</li>').join('') + '</ul></div>' +
      (bisaUbah(r) ? '<div class="actions"><button class="btn ghost danger" id="batal">Batalkan insiden ini</button></div>' : '');
    $$('[data-salin]', v).forEach(b => b.onclick = async () => { try { await navigator.clipboard.writeText(b.dataset.salin); A().toast('Tautan disalin'); } catch (e) { b.closest('.bagi').querySelector('input').select(); } });
    $$('[data-tahap]', v).forEach(a => a.onclick = async e => { e.preventDefault(); try { await A().q(A().sb.from('investigasi').update({ status: a.dataset.tahap }).eq('id', id)); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); } });
    const tt = $('#tutup', v); if (tt) tt.onchange = async () => { try { await A().q(A().sb.from('investigasi').update({ statement_tutup: tt.checked }).eq('id', id)); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); } };
    $$('[data-tdk]', v).forEach(b => b.onclick = async () => { A().busy(b, true); try { await A().q(A().sb.rpc('inv_tindakan_selesai', { p_id: id, p_idx: +b.dataset.tdk, p_selesai: b.dataset.v === '1' })); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); } });
    const bt = $('#batal', v); if (bt) bt.onclick = async () => { if (!confirm('Batalkan insiden ' + r.nomor + '? Nomor tetap terpakai.')) return; try { await A().q(A().sb.from('investigasi').update({ status: 'batal', statement_tutup: true }).eq('id', id)); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); } };
  }

  async function tabStatement(v, r, head) {
    const st = await A().q(A().sb.from('inv_statement').select('id,peran,nama,jabatan,perusahaan,no_hp,isi,diagram,ttd,created_at,diinput_she').eq('investigasi_id', r.id).order('created_at'));
    const urut = s => ({ pelaku: 0, korban: 1, saksi: 2, lainnya: 3 })[s.peran];
    st.sort((a, b) => urut(a) - urut(b));
    v.innerHTML = head + '<div class="actions">' + (bisaUbah(r) ? '<button class="btn ghost" id="kertas">+ Input statement dari kertas</button>' : '') + '</div>' +
      (st.length ? st.map(s => '<div class="box ps-kartu"><div class="ps-h"><b>' + esc(s.nama) + '</b> <span class="badge">' + PERAN[s.peran] + '</span><small class="muted">' + esc([s.jabatan, s.perusahaan].filter(Boolean).join(' · ')) + (s.no_hp ? ' · ' + esc(s.no_hp) : '') + ' · ' + tglJ(s.created_at) + (s.diinput_she ? ' · dari kertas' : '') + '</small></div>' +
        '<div class="ps-isi">' + esc(s.isi).replace(/\n/g, '<br>') + '</div>' + (s.diagram ? '<img class="ps-dg" src="' + s.diagram + '" alt="Diagram">' : '') + '<div class="ps-ttd">Tanda tangan: <img src="' + s.ttd + '" alt=""></div>' +
        (bisaUbah(r) ? '<div class="actions"><a class="btn sm" href="#/insiden/' + r.id + '?t=interview&dari=' + s.id + '">Catat interview ' + esc(s.nama.split(' ')[0]) + '</a></div>' : '') + '</div>').join('')
        : '<div class="empty">Belum ada personal statement. Bagikan tautan di tab Ringkasan.</div>');
    const k = $('#kertas'); if (!k) return;
    k.onclick = () => {
      const m = A().modal('<div class="modal-head"><b>Statement dari lembar kertas</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div><form id="fk" class="form">' +
        '<div class="seg">' + Object.entries(PERAN).map(([kk, tt]) => '<label><input type="radio" name="peran" value="' + kk + '" required><span>' + tt + '</span></label>').join('') + '</div>' +
        '<div class="grid2"><label class="lbl">Nama<input name="nama" data-f="nama" data-cb="karyawan" required placeholder="Ketik nama (min. 3 huruf)"></label><label class="lbl">Jabatan<input name="jabatan" data-f="jabatan" data-cb="jabatan"></label></div><label class="lbl">Perusahaan<input name="perusahaan" data-f="perusahaan" data-cb="perusahaan"></label>' +
        '<label class="lbl">Isi statement (ketik ulang)<textarea name="isi" rows="6" required></textarea></label>' +
        '<label class="lbl">Foto lembar statement bertanda tangan<input type="file" name="foto" accept="image/*" required></label><label class="lbl">Foto diagram <small class="muted">(opsional)</small><input type="file" name="dg" accept="image/*"></label>' +
        '<div class="actions"><button class="btn primary">Simpan</button><button type="button" class="btn ghost" data-x>Batal</button></div></form>');
      pasangCombo(m);
      $('#fk', m).onsubmit = async e => {
        e.preventDefault(); const f = e.target, b = $('button.primary', f); A().busy(b, true);
        try { const ttd = await P().kecilkan(f.foto.files[0], 1600), dg = f.dg.files[0] ? await P().kecilkan(f.dg.files[0], 1400) : null;
          await A().q(A().sb.rpc('inv_statement_she', { p_id: r.id, p: { peran: f.peran.value, nama: f.nama.value, jabatan: f.jabatan.value, perusahaan: f.perusahaan.value, isi: f.isi.value, ttd, diagram: dg } }));
          m.remove(); A().toast('Statement tersimpan'); A().route(); }
        catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); }
      };
    };
  }

  async function tabInterview(v, r, head) {
    const [iv, st] = await Promise.all([A().q(A().sb.from('inv_interview').select('*').eq('investigasi_id', r.id).order('urut').order('waktu')), A().q(A().sb.from('inv_statement').select('id,peran,nama,jabatan').eq('investigasi_id', r.id))]);
    const sudah = new Set(iv.map(x => x.nama.toUpperCase()));
    const belum = st.filter(s => !sudah.has(s.nama.toUpperCase())).sort((a, b) => (a.peran === 'pelaku' ? 0 : 1) - (b.peran === 'pelaku' ? 0 : 1));
    v.innerHTML = head + '<p class="muted small">Interview oleh tim SHE bersama atasan pelaku: <b>pelaku lebih dulu</b>, lalu saksi <b>satu per satu secara terpisah</b> agar keterangan objektif.</p>' +
      (bisaUbah(r) ? '<div class="actions"><button class="btn primary" id="ivBaru">+ Catat interview</button>' + belum.map(s => '<button class="btn sm ghost" data-iv="' + s.id + '">' + esc(s.nama) + ' (' + PERAN[s.peran] + ')</button>').join('') + '</div>' : '') +
      (iv.length ? iv.map((x, i) => '<div class="box"><div class="ps-h"><b>' + (i + 1) + '. ' + esc(x.nama) + '</b> <span class="badge">' + PERAN[x.peran] + '</span><small class="muted">' + tglJ(x.waktu) + (x.tempat ? ' · ' + esc(x.tempat) : '') + ' · pewawancara: ' + esc(x.pewawancara) + '</small></div>' +
        '<ol class="iv-qa">' + (x.qa || []).map(q => '<li><b>T:</b> ' + esc(q.t) + '<br><b>J:</b> ' + esc(q.j) + '</li>').join('') + '</ol>' + (x.ringkasan ? '<p><b>Kesimpulan:</b> ' + esc(x.ringkasan) + '</p>' : '') + (x.ttd ? '<img class="iv-ttd" src="' + x.ttd + '" alt="">' : '') +
        (bisaUbah(r) ? '<div class="actions"><button class="btn sm ghost" data-ed="' + x.id + '">Ubah</button><button class="btn sm ghost danger" data-del="' + x.id + '">Hapus</button></div>' : '') + '</div>').join('') : '<div class="empty">Belum ada catatan interview.</div>');
    if (!bisaUbah(r)) return;
    const pewDef = (A().state.profile?.nama || '');
    const lokalOrang = [...st.map(x => ({ nama: x.nama, peran: x.peran, jabatan: x.jabatan || '' })), ...((r.lap || {}).orang || [])].filter((o, i, a) => o.nama && a.findIndex(y => y.nama.toUpperCase() === o.nama.toUpperCase()) === i);
    const cariNamaIv = async q => { const ql = q.toLowerCase(); const lok = lokalOrang.filter(o => o.nama.toLowerCase().includes(ql)).map(o => ({ label: o.nama.toUpperCase(), sub: PERAN[o.peran] + ' di insiden ini' + (o.jabatan ? ' · ' + o.jabatan : ''), lain: { jabatan: o.jabatan || '', peran: o.peran } }));
      const k = q.length >= 3 ? await SRC.karyawan(q) : []; const ada = new Set(lok.map(x => x.label)); return [...lok, ...k.filter(x => !ada.has(x.label.toUpperCase()))]; };
    const form = (x, s) => {
      x = x || {}; const peran0 = x.peran || s?.peran || 'saksi';
      const m = A().modal('<div class="modal-head"><b>' + (x.id ? 'Ubah interview' : 'Catat interview') + '</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div><form id="fiv" class="form">' +
        '<div class="grid2"><label class="lbl">Nama yang diwawancara<input name="nama" data-f="nama" required placeholder="Ketik / pilih nama" value="' + esc(x.nama || s?.nama || '') + '"' + (x.nama || s?.nama ? ' data-ok="1"' : '') + '></label><label class="lbl">Peran<select name="peran" data-f="peran">' + Object.entries(PERAN).map(([k, t]) => '<option value="' + k + '"' + ((x.peran || s?.peran) === k ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label></div>' +
        '<div class="grid2"><label class="lbl">Jabatan<input name="jabatan" data-f="jabatan" data-cb="jabatan" value="' + esc(x.jabatan || s?.jabatan || '') + '"></label><label class="lbl">Waktu<input type="datetime-local" name="waktu" required value="' + (x.waktu ? new Date(new Date(x.waktu).getTime() + 7 * 36e5).toISOString().slice(0, 16) : new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 16)) + '"></label></div>' +
        '<div class="grid2"><label class="lbl">Pewawancara (SHE + atasan pelaku) <small class="muted">pilih satu per satu</small><input name="pewawancara" required data-ok="1" value="' + esc(x.pewawancara || (pewDef ? pewDef + ', ' : '')) + '"></label><label class="lbl">Tempat<input name="tempat" value="' + esc(x.tempat || 'Ruang SHE') + '"></label></div>' +
        '<div class="lbl">Tanya jawab <small class="muted">— pertanyaan sudah disiapkan sesuai peran; cukup tulis jawabannya. Pertanyaan yang tidak dijawab tidak disimpan.</small></div><div id="qa"></div><button type="button" class="btn sm ghost" id="qaT">+ Pertanyaan tambahan</button>' +
        '<label class="lbl">Kesimpulan interview<textarea name="ringkasan" rows="3">' + esc(x.ringkasan || '') + '</textarea></label>' +
        '<div class="lbl">Tanda tangan yang diwawancara <small class="muted">(opsional)</small></div><div id="ivt"></div>' +
        '<div class="actions"><button class="btn primary">Simpan</button><button type="button" class="btn ghost" data-x>Batal</button></div></form>');
      const qaEl = $('#qa', m), fP = $('select[name=peran]', m);
      combo($('input[name=nama]', m), { cari: cariNamaIv, min: 2, pilih: it => { if (it.lain?.peran && fP.value !== it.lain.peran) { fP.value = it.lain.peran; fP.onchange && fP.onchange(); } } });
      combo($('input[name=pewawancara]', m), { cari: SRC.orang, min: 2, tambah: true }); pasangCombo(m);
      const baris = (q, bebas) => { qaEl.insertAdjacentHTML('beforeend', '<div class="qa-b' + (bebas ? ' bebas' : '') + '"><span class="qa-no"></span>' +
          (bebas ? '<input placeholder="Tulis pertanyaan" value="' + esc(q.t) + '">' : '<div class="qa-t">' + esc(q.t) + '</div>') +
          '<textarea rows="2" placeholder="Jawaban…">' + esc(q.j || '') + '</textarea>' + (bebas ? '<button type="button" class="icon-btn" aria-label="Hapus">✕</button>' : '') + '</div>');
        const el = qaEl.lastElementChild, bt = $('button', el); if (bt) bt.onclick = () => { el.remove(); nomori(); }; nomori(); };
      const nomori = () => $$('.qa-b', qaEl).forEach((d, i) => { $('.qa-no', d).textContent = (i + 1) + '.'; });
      const isiTemplate = pr => { qaEl.innerHTML = ''; (TANYA[pr] || TANYA.saksi).forEach(t => baris({ t, j: '' })); };
      if (x.qa && x.qa.length) x.qa.forEach(q => baris(q)); else isiTemplate(peran0);
      fP.onchange = () => { const ada = $$('.qa-b textarea', qaEl).some(t => t.value.trim());
        if (ada && !confirm('Ganti daftar pertanyaan sesuai peran ' + PERAN[fP.value] + '? Jawaban yang sudah ditulis akan hilang.')) return; isiTemplate(fP.value); };
      $('#qaT', m).onclick = () => { baris({ t: '', j: '' }, true); $('.qa-b:last-child input', qaEl).focus(); };
      if (x.qa && x.qa.length) { const sudah = new Set(x.qa.map(q => q.t)); const sisa = (TANYA[peran0] || []).filter(t => !sudah.has(t));
        if (sisa.length) { qaEl.insertAdjacentHTML('beforeend', '<button type="button" class="btn sm ghost" id="qaSisa">+ Tampilkan ' + sisa.length + ' pertanyaan template yang belum dijawab</button>');
          $('#qaSisa', qaEl).onclick = e => { e.target.remove(); sisa.forEach(t => baris({ t, j: '' })); }; } }
      const pad = P().padTtd($('#ivt', m));
      $('#fiv', m).onsubmit = async e => {
        e.preventDefault(); const f = e.target, b = $('button.primary', f);
        const qs = $$('.qa-b', qaEl).map(d => ({ t: ($('input', d)?.value ?? $('.qa-t', d).textContent).trim(), j: $('textarea', d).value.trim() })).filter(q => q.j);
        if (!qs.length && f.ringkasan.value.trim().length < 5) return A().toast('Tulis jawaban minimal satu pertanyaan, atau kesimpulan', 'err');
        const row = { investigasi_id: r.id, nama: f.nama.value.trim().toUpperCase(), peran: f.peran.value, jabatan: f.jabatan.value.trim() || null, waktu: new Date(f.waktu.value + ':00+07:00').toISOString(), pewawancara: f.pewawancara.value.replace(/[,\s]+$/, '').trim(), tempat: f.tempat.value.trim() || null, qa: qs, ringkasan: f.ringkasan.value.trim() || null, statement_id: x.statement_id || s?.id || null, urut: x.urut || (iv.length + 1) };
        if (!pad.kosong()) row.ttd = pad.data();
        A().busy(b, true);
        try { if (x.id) await A().q(A().sb.from('inv_interview').update(row).eq('id', x.id)); else await A().q(A().sb.from('inv_interview').insert(row));
          if (r.status === 'statement') await A().sb.from('investigasi').update({ status: 'interview' }).eq('id', r.id);
          m.remove(); A().toast('Interview tersimpan'); A().route(); }
        catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); }
      };
    };
    $('#ivBaru').onclick = () => form();
    $$('[data-iv]', v).forEach(b => b.onclick = () => form(null, st.find(s => s.id === b.dataset.iv)));
    $$('[data-ed]', v).forEach(b => b.onclick = () => form(iv.find(x => x.id === b.dataset.ed)));
    $$('[data-del]', v).forEach(b => b.onclick = async () => { if (!confirm('Hapus catatan interview ini?')) return; try { await A().q(A().sb.from('inv_interview').delete().eq('id', b.dataset.del)); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); } });
    const dari = new URLSearchParams(location.hash.split('?')[1] || '').get('dari'); if (dari) { const s = st.find(x => x.id === dari); if (s) form(null, s); }
  }

  // template pertanyaan interview per peran — investigator cukup menulis jawaban
  const TANYA = {
    pelaku: ['Sudah berapa lama Anda bekerja di jabatan ini dan di site ini?',
      'Unit / alat apa yang Anda operasikan saat itu? Apakah Mine Permit / SIM Anda masih berlaku untuk unit tersebut?',
      'Jam berapa Anda mulai bekerja di shift tersebut? Berapa jam Anda tidur / istirahat sebelum masuk kerja?',
      'Bagaimana kondisi kesehatan Anda saat itu (lelah, mengantuk, sakit, sedang minum obat)?',
      'Apakah Anda melakukan P2H / pemeriksaan unit sebelum operasi? Apa temuannya?',
      'Pekerjaan apa yang sedang Anda lakukan sesaat sebelum kejadian, dan siapa yang memberi perintah?',
      'Ceritakan kronologi kejadian dari awal sampai akhir.',
      'Di mana posisi Anda, unit Anda, dan unit / orang lain saat kejadian? Berapa kecepatan unit?',
      'Bagaimana kondisi lingkungan saat itu (cuaca, penerangan, kondisi jalan, jarak pandang, rambu)?',
      'Apa yang Anda lihat, dengar atau rasakan sesaat sebelum kejadian?',
      'Tindakan apa yang Anda lakukan untuk menghindari kejadian?',
      'Apakah ada prosedur / IK untuk pekerjaan ini? Apakah Anda sudah dilatih dan memahaminya?',
      'APD apa saja yang Anda pakai saat itu?',
      'Bagaimana komunikasi (radio / pengawas / pemandu) saat itu?',
      'Menurut Anda, apa penyebab kejadian ini?',
      'Apa yang Anda lakukan setelah kejadian (melapor ke siapa, jam berapa)?',
      'Menurut Anda, apa yang perlu dilakukan agar kejadian serupa tidak terulang?'],
    korban: ['Sudah berapa lama Anda bekerja di jabatan ini dan di site ini?',
      'Pekerjaan apa yang sedang Anda lakukan saat kejadian, dan siapa yang memberi tugas?',
      'Ceritakan kronologi kejadian dari awal sampai akhir.',
      'Di mana posisi Anda saat kejadian?',
      'Bagian tubuh mana yang cedera dan bagaimana cedera itu terjadi?',
      'APD apa saja yang Anda pakai saat itu?',
      'Pertolongan pertama apa yang diberikan, oleh siapa, dan kapan dibawa ke klinik / RS?',
      'Bagaimana kondisi Anda sebelum bekerja (istirahat, kesehatan)?',
      'Bagaimana kondisi lingkungan saat itu (cuaca, penerangan, kondisi area)?',
      'Menurut Anda, apa penyebab kejadian ini?',
      'Menurut Anda, apa yang perlu dilakukan agar kejadian serupa tidak terulang?'],
    saksi: ['Apa jabatan Anda dan apa hubungan kerja Anda dengan pelaku / korban?',
      'Di mana posisi Anda saat kejadian dan berapa jarak Anda dari lokasi?',
      'Apa yang sedang Anda kerjakan saat itu?',
      'Apakah Anda melihat kejadian dari awal, atau baru mengetahui setelah kejadian?',
      'Ceritakan apa yang Anda lihat dan dengar secara langsung.',
      'Bagaimana kondisi unit / alat dan pelaku yang Anda lihat sebelum kejadian?',
      'Bagaimana kondisi lingkungan saat itu (cuaca, penerangan, kondisi jalan, jarak pandang)?',
      'Siapa saja orang lain yang berada di sekitar lokasi?',
      'Apa yang dilakukan pelaku / orang di lokasi setelah kejadian?',
      'Menurut Anda, apa penyebab kejadian ini?',
      'Ada informasi lain yang perlu diketahui tim investigasi?'],
    lainnya: ['Apa peran Anda terkait pekerjaan / area tersebut (pengawas, atasan, dll.)?',
      'Instruksi kerja apa yang diberikan sebelum pekerjaan dimulai (briefing / P5M)?',
      'Di mana Anda saat kejadian dan kapan menerima laporan?',
      'Bagaimana kondisi area, unit dan pengawasan saat itu?',
      'Apakah ada prosedur / IK untuk pekerjaan ini, dan apakah pekerja sudah dilatih?',
      'Tindakan apa yang diambil setelah kejadian?',
      'Menurut Anda, apa sebab langsung dan sebab dasar kejadian ini?',
      'Apa rekomendasi perbaikan dari Anda?']
  };
  /* ---------- formulir laporan lengkap ---------- */
  async function tabLaporan(v, r, head) {
    const [files, ju, area] = await Promise.all([A().q(A().sb.from('inv_file').select('id,jenis,keterangan,urut,data').eq('investigasi_id', r.id).order('urut').order('created_at')), DB.jenisUnit(), DB.area()]);
    const L = Object.assign({ alat: [], orang: [], cedera: {}, kerusakan: [], komponen: [], sebab: [], kontrol: [], tindakan: [], tim: { ketua: {}, anggota: [] } }, r.lap || {});
    const ro = !bisaUbah(r), dis = ro ? ' disabled' : '';
    const inp = (n, val, ph, tipe) => '<input name="' + n + '"' + (tipe ? ' type="' + tipe + '"' : '') + ' value="' + esc(val ?? '') + '"' + (ph ? ' placeholder="' + esc(ph) + '"' : '') + dis + '>';
    const lbl = (t, h) => '<label class="lbl">' + t + h + '</label>';
    const sebabHTML = k => { const [nm, gol, items] = SEBAB[k]; return '<details class="sb-kat"' + (L.sebab.some(s => s.kat === k) ? ' open' : '') + '><summary><b>' + nm + '</b> <small class="muted">(' + gol + ')</small> <span class="nbadge">' + (L.sebab.filter(s => s.kat === k).length || '') + '</span></summary>' +
      items.map((t, i) => { const s = L.sebab.find(x => x.kat === k && x.no === i + 1); return '<div class="sb-i' + (s ? ' on' : '') + '" data-k="' + k + '" data-no="' + (i + 1) + '"><label class="cek"><input type="checkbox"' + (s ? ' checked' : '') + dis + '> ' + (i + 1) + '. ' + esc(t) + '</label>' +
        '<div class="sb-isi">' + (/^Sebab lain/.test(t) ? '<input data-f="lain" placeholder="Sebutkan sebab lain" value="' + esc(s?.lain || '') + '"' + dis + '>' : '') + '<textarea data-f="s1" rows="2" placeholder="Sebab-1 (apa yang terjadi)"' + dis + '>' + esc(s?.s1 || '') + '</textarea><textarea data-f="s2" rows="2" placeholder="Penyebab dari sebab-1 (sebab-2)"' + dis + '>' + esc(s?.s2 || '') + '</textarea><textarea data-f="s3" rows="2" placeholder="Penyebab dari sebab-2 (sebab-3)"' + dis + '>' + esc(s?.s3 || '') + '</textarea></div></div>'; }).join('') + '</details>'; };
    const rowsHTML = (id, list, cols, tambahLabel) => '<div class="dyn" id="' + id + '">' + list.map(x => dynRow(cols, x)).join('') + '</div>' + (ro ? '' : '<button type="button" class="btn sm ghost" data-add="' + id + '">+ ' + tambahLabel + '</button>');
    const dynRow = (cols, x) => '<div class="dyn-r" data-baris>' + cols.map(([f, ph, tp, w]) => tp === 'area' ? '<textarea data-f="' + f + '" rows="2" placeholder="' + ph + '"' + dis + ' style="flex:' + (w || 1) + '">' + esc(x[f] ?? '') + '</textarea>'
      : tp === 'cek' ? '<label class="cek kecil"><input type="checkbox" data-f="' + f + '"' + (x[f] ? ' checked' : '') + dis + '> ' + ph + '</label>'
      : /^opt:/.test(tp || '') ? '<select data-f="' + f + '"' + dis + ' style="flex:' + (w || 1) + '">' + opsi(tp.slice(4).split('|'), x[f], ph) + '</select>'
      : /^cb:/.test(tp || '') ? '<input data-f="' + f + '" data-cb="' + tp.slice(3) + '" placeholder="' + ph + '" value="' + esc(x[f] ?? '') + '"' + (x[f] ? ' data-ok="1"' : '') + dis + ' style="flex:' + (w || 1) + '">'
      : '<input data-f="' + f + '"' + (tp ? ' type="' + tp + '"' : '') + ' placeholder="' + ph + '" value="' + esc(x[f] ?? '') + '"' + dis + ' style="flex:' + (w || 1) + '">').join('') + (ro ? '' : '<button type="button" class="icon-btn" data-rm aria-label="Hapus baris">✕</button>') + '</div>';
    const COLS = {
      alat: [['kode', '', 'sel', 1], ['nomor', 'Nomor alat, mis. LV R881', '', 2]],
      kerusakan: [['amlp', '— A/M/P/L —', 'opt:' + AMLP.join('|'), 1], ['tipe', 'Unit / tipe', 'cb:unit', 1.4], ['derajat', '— derajat —', 'opt:' + DERAJAT.join('|'), 1.2], ['hari_hilang', 'Hari hilang', 'number', .8], ['biaya', 'Biaya (Rp)', 'number', 1.1]],
      komponen: [['nama', 'Nama komponen', '', 1], ['kerusakan', 'Kerusakan', '', 1]],
      tindakan: [['uraian', 'Tindakan perbaikan', 'area', 3], ['pic', 'PIC (pilih nama)', 'cb:orang', 1.2], ['batas', '', 'date', 1.1], ['tambahan', 'Tambahan', 'cek']],
      anggota: [['nama', 'Nama anggota', 'cb:orang', 1], ['jabatan', 'Jabatan', 'cb:jabatan', 1]]
    };
    const kontrolHTML = x => '<div class="kt-r"><div class="kt-h"><textarea data-f="sebab" rows="2" placeholder="Sebab teridentifikasi"' + dis + '>' + esc(x.sebab || '') + '</textarea>' + (ro ? '' : '<button type="button" class="icon-btn" data-rm aria-label="Hapus">✕</button>') + '</div>' +
      '<div class="kt-g">' + HIER.map(([k, t]) => '<label class="lbl kecil">' + t + '<textarea data-f="' + k + '" rows="2"' + dis + '>' + esc(x[k] || '') + '</textarea></label>').join('') + '</div></div>';
    const fileHTML = j => '<div class="lp-foto edit">' + files.filter(f => f.jenis === j).map(f => '<figure><img src="' + f.data + '" alt=""><figcaption>' + esc(f.keterangan || '') + (ro ? '' : ' <button type="button" class="icon-btn" data-fdel="' + f.id + '" aria-label="Hapus foto">✕</button>') + '</figcaption></figure>').join('') + '</div>' +
      (ro ? '' : (j === 'sketsa' ? '<button type="button" class="btn sm" id="buatSketsa">✏️ Buat sketsa (gambar tampak atas)</button> ' : '') + (j === 'foto_tkp' ? '<button type="button" class="btn sm" id="kamTkp">📷 Foto TKP (kamera + GPS)</button> ' : '') + '<label class="btn sm ghost">+ ' + (j === 'foto_tkp' ? 'Tambah foto TKP / unit' : 'Unggah foto sketsa / denah') + '<input type="file" accept="image/*" multiple hidden data-fup="' + j + '"></label>');
    v.innerHTML = head + (ro ? '<div class="note">Laporan sudah dikirim — hanya bisa dilihat. Bila atasan / KTT minta revisi, laporan bisa diubah lagi.</div>' : '<p class="small muted">Isi bertahap; tekan <b>Simpan</b> kapan saja. Setelah lengkap, kirim ke atasan di bagian paling bawah.</p>') +
      '<form id="flap" class="form lap-form">' +
      '<section class="box"><h3>1. Data insiden & pelaku</h3>' +
      '<div class="grid2">' + lbl('Judul', inp('judul', r.judul)) + lbl('Jenis insiden', '<select name="jenis_insiden"' + dis + '>' + Object.entries(JENIS).map(([k, t]) => '<option value="' + k + '"' + (r.jenis_insiden === k ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>') + '</div>' +
      '<div class="cek-baris">' + [['lap_cedera', 'Laporan cedera'], ['lap_kerusakan', 'Laporan kerusakan'], ['lap_kerugian', 'Laporan kerugian']].map(([k, t]) => '<label class="cek"><input type="checkbox" name="' + k + '"' + (r[k] ? ' checked' : '') + dis + '> ' + t + '</label>').join('') + '</div>' +
      '<div class="grid3">' + lbl('Tanggal', inp('tgl', r.tgl, '', 'date')) + lbl('Jam', inp('jam', r.jam ? String(r.jam).slice(0, 5) : '', '', 'time')) + lbl('Shift', '<select name="shift"' + dis + '>' + opsi(SHIFT, r.shift, '—') + '</select>') + '</div>' +
      '<div class="grid3">' + lbl('Waktu', '<select name="waktu"' + dis + '><option value="">—</option>' + WAKTU.map(w => '<option value="' + w[0] + '"' + (r.waktu === w[0] ? ' selected' : '') + '>' + w[1] + '</option>').join('') + '</select>') +
        lbl('Tempat', '<select name="lokasi_tipe"' + dis + '><option value="">—</option>' + TEMPAT.map(t => '<option value="' + t[0] + '"' + (r.lokasi_tipe === t[0] ? ' selected' : '') + '>' + t[1] + '</option>').join('') + '</select>') + lbl('Area', '<select name="area_id"' + dis + '>' + opsi(area.map(a => [a.id, a.nama]), r.area_id, '— pilih area —') + '</select>') + '</div>' +
      lbl('Lokasi detail', '<input name="lokasi" data-cb="lokasi" data-ok="1" value="' + esc(r.lokasi || '') + '"' + dis + '>') +
      '<div class="lbl">Titik GPS kejadian</div><div class="small">' + (r.lat ? '<a href="#/peta?fokus=insiden:' + r.id + '">🗺 ' + (+r.lat).toFixed(6) + ', ' + (+r.lon).toFixed(6) + '</a> ±' + Math.round(r.gps_akurasi || 0) + ' m' : '<span class="muted">belum ada — insiden belum tampil di Peta</span>') + '</div>' +
      (ro ? '' : '<button type="button" class="btn sm" id="gpsSet">📍 ' + (r.lat ? 'Perbarui' : 'Ambil') + ' dari lokasi saya sekarang</button>') +
      '<div class="lbl">Alat / unit terlibat <small class="muted">— jenis dari master jenis unit, nomor dari master unit (unit baru otomatis tersimpan)</small></div><div class="dyn" id="alat">' + L.alat.map(a => alatRow(ju, a, ro)).join('') + '</div>' + (ro ? '' : '<button type="button" class="btn sm ghost" id="alatAdd">+ Unit</button>') +
      lbl('Unit terlibat (ringkas, otomatis dari daftar unit bila kosong)', inp('unit', r.unit, 'mis. LV R881 vs LV R886')) +
      '<div data-baris class="pel-blok"><div class="lbl" style="margin-top:.6rem"><b>Pelaku / korban utama</b> <small class="muted">— pilih nama dari database, jabatan / perusahaan / departemen / lama kerja terisi otomatis</small></div>' +
      '<div class="grid3">' + lbl('Nama pelaku / korban', '<input name="pelaku_nama" data-f="nama" data-cb="karyawan" value="' + esc(r.pelaku_nama || '') + '"' + (r.pelaku_karyawan_id ? ' data-ok="1"' : '') + dis + '>') +
        '<input type="hidden" name="pelaku_karyawan_id" data-f="karyawan_id" value="' + esc(r.pelaku_karyawan_id || '') + '">' +
        lbl('Jabatan', '<input name="pelaku_jabatan" data-f="jabatan" data-cb="jabatan" value="' + esc(r.pelaku_jabatan || '') + '"' + dis + '>') +
        lbl('Kategori jabatan', '<select name="pelaku_kat_jabatan" data-f="kat_jabatan"' + dis + '>' + opsi(KAT_JAB, r.pelaku_kat_jabatan, '—') + '</select>') + '</div>' +
      '<div class="grid3">' + lbl('Perusahaan', '<input name="pelaku_perusahaan" data-f="perusahaan" data-cb="perusahaan" value="' + esc(r.pelaku_perusahaan || '') + '"' + dis + '>') +
        lbl('Departemen', '<input name="pelaku_departemen" data-f="departemen" data-cb="departemen" value="' + esc(r.pelaku_departemen || '') + '"' + dis + '>') + lbl('Umur (tahun)', inp('pelaku_umur', r.pelaku_umur, '', 'number')) + '</div>' +
      '<div class="grid2">' + lbl('Lama kerja', '<input name="pelaku_lama_kerja" data-f="lama_kerja" value="' + esc(r.pelaku_lama_kerja || '') + '" placeholder="otomatis dari tanggal masuk bila ada"' + dis + '>') +
        lbl('Status karyawan', '<select name="pelaku_status" data-f="status"' + dis + '>' + opsi(STATUS_KRY, r.pelaku_status, '—') + '</select>') + '</div></div>' +
      '<div class="lbl" style="margin-top:.6rem"><b>Korban lain, saksi & orang terlibat</b></div><div class="dyn" id="orang">' + L.orang.filter(o => o.peran !== 'pelaku').map(o => orangRow(o, ro)).join('') + '</div>' +
        (ro ? '' : '<button type="button" class="btn sm ghost" id="orangAdd">+ Orang</button>') + '</section>' +
      '<section class="box"><h3>2. Deskripsi bagaimana insiden terjadi</h3><textarea name="deskripsi" rows="9"' + dis + ' placeholder="Kronologi lengkap hasil statement & interview">' + esc(r.deskripsi || '') + '</textarea></section>' +
      '<section class="box"><h3>3. Rincian cedera</h3><div class="cek-baris">' + TUBUH.map((t, i) => '<label class="cek kecil"><input type="checkbox" data-tubuh="' + (i + 1) + '"' + ((L.cedera.bagian || []).includes(i + 1) ? ' checked' : '') + dis + '> ' + t + '</label>').join('') + '</div>' +
      '<div class="grid3">' + lbl('Bagian lain (jelaskan)', '<input data-c="lainnya" value="' + esc(L.cedera.lainnya || '') + '"' + dis + '>') + lbl('Perkiraan hari hilang', '<input data-c="hari_hilang" value="' + esc(L.cedera.hari_hilang || '') + '" placeholder="NIL"' + dis + '>') + lbl('Perkiraan biaya (Rp)', '<input data-c="biaya" type="number" value="' + esc(L.cedera.biaya ?? '') + '"' + dis + '>') + '</div>' +
      '<div class="grid2">' + lbl('Rujukan ke RS / Puskesmas / Poliklinik', '<input data-c="rujukan" value="' + esc(L.cedera.rujukan || '') + '"' + dis + '>') + lbl('Dokter yang merawat', '<input data-c="dokter" value="' + esc(L.cedera.dokter || '') + '"' + dis + '>') + '</div></section>' +
      '<section class="box"><h3>4. Rincian kerusakan</h3><p class="small muted">A = Alat, M = Material, P = Proses, L = Lingkungan</p>' + rowsHTML('kerusakan', L.kerusakan, COLS.kerusakan, 'Baris kerusakan') +
      '<h4>Penjelasan kerusakan</h4>' + rowsHTML('komponen', L.komponen, COLS.komponen, 'Komponen') + '</section>' +
      '<section class="box"><h3>5. Sketsa kejadian / denah & foto TKP</h3>' + fileHTML('sketsa') + lbl('Keterangan sketsa', '<textarea name="sketsa_ket" rows="3"' + dis + ' placeholder="1. … 2. … 3. …">' + esc(L.sketsa_ket || '') + '</textarea>') + '<h4>Foto TKP dan unit</h4>' + fileHTML('foto_tkp') + '</section>' +
      '<section class="box"><h3>6. Sebab langsung & sebab dasar</h3><p class="small muted">Centang sebab yang menjadi faktor penyebab, lalu jelaskan sebab-1 → sebab-2 → sebab-3.</p>' + Object.keys(SEBAB).map(sebabHTML).join('') + '</section>' +
      '<section class="box"><h3>7. Hierarki pengendalian risiko</h3><p class="small muted">Untuk setiap sebab teridentifikasi, jelaskan pengendalian yang dipakai (isi yang relevan saja).</p><div class="dyn" id="kontrol">' + L.kontrol.map(kontrolHTML).join('') + '</div>' +
        (ro ? '' : '<button type="button" class="btn sm ghost" id="ktAdd">+ Sebab</button> <button type="button" class="btn sm ghost" id="ktAuto">Ambil dari sebab-2 di atas</button>') + '</section>' +
      '<section class="box"><h3>8. Tindakan perbaikan</h3><p class="small muted">Centang "Tambahan" untuk tindakan perbaikan tambahan.</p>' + rowsHTML('tindakan', L.tindakan, COLS.tindakan, 'Tindakan') + '</section>' +
      '<section class="box"><h3>9. Tim investigasi & nilai risiko</h3><div class="grid2" data-baris>' + lbl('Ketua tim', '<input data-t="ketua_nama" data-cb="orang" value="' + esc(L.tim.ketua?.nama || '') + '"' + (L.tim.ketua?.nama ? ' data-ok="1"' : '') + dis + '>') + lbl('Jabatan ketua', '<input data-t="ketua_jabatan" data-f="jabatan" value="' + esc(L.tim.ketua?.jabatan || 'Ketua Investigasi') + '"' + dis + '>') + '</div>' +
        '<div class="lbl">Anggota</div>' + rowsHTML('anggota', L.tim.anggota || [], COLS.anggota, 'Anggota') +
        '<div class="lbl">Nilai risiko insiden</div><div class="seg">' + ['AA', 'A', 'B', 'C'].map(x => '<label><input type="radio" name="nilai_risiko" value="' + x + '"' + (r.nilai_risiko === x ? ' checked' : '') + dis + '><span>' + x + '</span></label>').join('') + '</div></section>' +
      (ro ? '' : '<div class="lap-simpan"><button class="btn primary" id="simpan">💾 Simpan laporan</button></div>') + '</form>' +
      (ro ? '' : '<section class="box kirim-box"><h3>Kirim ke atasan langsung pelaku</h3><p class="small">Syarat: data pelaku, deskripsi, minimal 1 sebab, 1 tindakan perbaikan, ketua tim, nilai risiko, ada statement & interview. Setelah dikirim, statement ditutup dan laporan terkunci sampai atasan/KTT minta revisi.</p>' +
        '<div class="grid2"><div><div class="lbl">Tanda tangan Departemen SHE (' + esc(A().state.profile?.nama || '') + ')</div><div id="tdSHE"></div></div><div><div class="lbl">Tanda tangan ketua investigasi <small class="muted">(bila hadir)</small></div><div id="tdKetua"></div></div></div>' +
        '<div class="actions"><button class="btn primary" id="kirimAtasan">Simpan & kirim ke atasan</button></div></section>');
    if (ro) return;
    const f = $('#flap');
    const kumpul = () => {
      const p = {}; ['judul', 'jenis_insiden', 'tgl', 'jam', 'shift', 'waktu', 'lokasi_tipe', 'area_id', 'lokasi', 'unit', 'pelaku_karyawan_id', 'pelaku_nama', 'pelaku_jabatan', 'pelaku_kat_jabatan', 'pelaku_perusahaan', 'pelaku_departemen', 'pelaku_umur', 'pelaku_lama_kerja', 'pelaku_status', 'deskripsi']
        .forEach(k => { const val = f[k].value.trim(); p[k] = val === '' ? null : val; });
      if (!p.judul || !p.lokasi || !p.tgl) throw new Error('Judul, tanggal dan lokasi wajib diisi');
      p.pelaku_umur = p.pelaku_umur ? +p.pelaku_umur : null; p.area_id = p.area_id ? +p.area_id : null; if (p.pelaku_nama) p.pelaku_nama = p.pelaku_nama.toUpperCase(); ['lap_cedera', 'lap_kerusakan', 'lap_kerugian'].forEach(k => { p[k] = f[k].checked; });
      p.nilai_risiko = (f.querySelector('[name=nilai_risiko]:checked') || {}).value || null;
      const dyn = (id, cols) => $$('#' + id + ' > .dyn-r', f).map(d => { const o = {}; cols.forEach(([k, , tp]) => { const el = $('[data-f="' + k + '"]', d); o[k] = tp === 'cek' ? el.checked : tp === 'number' ? (el.value === '' ? null : +el.value) : el.value.trim(); }); return o; });
      const lap = Object.assign({}, L);
      lap.alat = ambilAlat(f); if (!p.unit && lap.alat.length) p.unit = ringkasUnit(lap.alat);
      lap.orang = [...(p.pelaku_nama ? [{ peran: 'pelaku', nama: p.pelaku_nama, karyawan_id: p.pelaku_karyawan_id || '', jabatan: p.pelaku_jabatan || '', perusahaan: p.pelaku_perusahaan || '', departemen: p.pelaku_departemen || '' }] : []), ...ambilOrang(f)];
      lap.kerusakan = dyn('kerusakan', COLS.kerusakan).filter(x => x.amlp || x.tipe || x.biaya);
      lap.komponen = dyn('komponen', COLS.komponen).filter(x => x.nama || x.kerusakan);
      const lama = L.tindakan || [];
      lap.tindakan = dyn('tindakan', COLS.tindakan).filter(x => x.uraian).map(x => Object.assign(x, { selesai: (lama.find(o => o.uraian === x.uraian) || {}).selesai || null, batas: x.batas || null }));
      lap.cedera = { bagian: $$('[data-tubuh]', f).filter(c => c.checked).map(c => +c.dataset.tubuh) }; $$('[data-c]', f).forEach(i => { lap.cedera[i.dataset.c] = i.value.trim(); });
      lap.sebab = $$('.sb-i', f).filter(d => $('input[type=checkbox]', d).checked).map(d => { const o = { kat: d.dataset.k, no: +d.dataset.no }; $$('[data-f]', d).forEach(i => { o[i.dataset.f] = i.value.trim(); }); return o; });
      lap.kontrol = $$('#kontrol > .kt-r', f).map(d => { const o = {}; $$('[data-f]', d).forEach(i => { if (i.value.trim()) o[i.dataset.f] = i.value.trim(); }); return o; }).filter(o => Object.keys(o).length);
      lap.tim = { ketua: { nama: $('[data-t=ketua_nama]', f).value.trim(), jabatan: $('[data-t=ketua_jabatan]', f).value.trim() }, anggota: dyn('anggota', COLS.anggota).filter(x => x.nama) };
      lap.sketsa_ket = f.sketsa_ket.value.trim();
      p.lap = lap; return p;
    };
    const simpan = async () => { const p = kumpul(); if (r.status === 'statement' || r.status === 'interview') p.status = 'analisa'; await A().q(A().sb.from('investigasi').update(p).eq('id', r.id)); await simpanUnitBaru(p.lap.alat); };
    pasangCombo(f);
    f.jam.addEventListener('change', () => { if (!f.waktu.value) f.waktu.value = waktuDariJam(f.jam.value); if (!f.shift.value) f.shift.value = shiftDariJam(f.jam.value); });
    f.area_id.addEventListener('change', () => { const a = area.find(x => String(x.id) === f.area_id.value); if (a && !f.lokasi.value.trim()) { f.lokasi.value = a.nama; f.lokasi.dataset.ok = 1; f.lokasi.dispatchEvent(new Event('cbstatus')); } });
    $('#alatAdd').onclick = () => { $('#alat', f).insertAdjacentHTML('beforeend', alatRow(ju, {})); pasangCombo(f); };
    $('#orangAdd').onclick = () => { $('#orang', f).insertAdjacentHTML('beforeend', orangRow({ peran: 'saksi' })); pasangCombo(f); };
    $$('.sb-i input[type=checkbox]', f).forEach(c => c.onchange = () => c.closest('.sb-i').classList.toggle('on', c.checked));
    $$('[data-add]', f).forEach(b => b.onclick = () => { $('#' + b.dataset.add, f).insertAdjacentHTML('beforeend', dynRow(COLS[b.dataset.add], {})); pasangCombo(f); });
    f.addEventListener('click', e => { const x = e.target.closest('[data-rm]'); if (x) x.closest('.dyn-r, .kt-r').remove(); });
    $('#ktAdd').onclick = () => $('#kontrol', f).insertAdjacentHTML('beforeend', kontrolHTML({}));
    $('#ktAuto').onclick = () => { const ada = new Set($$('#kontrol [data-f=sebab]', f).map(t => t.value.trim())); let n = 0;
      $$('.sb-i', f).filter(d => $('input[type=checkbox]', d).checked).forEach(d => { const s = ($('[data-f=s2]', d).value || $('[data-f=s1]', d).value).trim(); if (s && !ada.has(s)) { $('#kontrol', f).insertAdjacentHTML('beforeend', kontrolHTML({ sebab: s })); ada.add(s); n++; } });
      A().toast(n ? n + ' sebab ditambahkan' : 'Tidak ada sebab baru (isi sebab-1/2 dulu)'); };
    $$('[data-fup]', v).forEach(inp => inp.onchange = async () => {
      const lbl2 = inp.closest('label'); lbl2.classList.add('busy');
      try { for (const fl of inp.files) { const ket = prompt('Keterangan ' + (inp.dataset.fup === 'foto_tkp' ? 'foto' : 'sketsa') + ' (opsional)', '') || null;
          await A().q(A().sb.from('inv_file').insert({ investigasi_id: r.id, jenis: inp.dataset.fup, keterangan: ket, data: await P().kecilkan(fl, 1600), urut: files.length + 1 })); }
        await simpan().catch(() => { }); A().toast('Foto ditambahkan'); A().route(); }
      catch (er) { A().toast(A().errMsg(er), 'err'); lbl2.classList.remove('busy'); }
    });
    const gs = $('#gpsSet'); if (gs) gs.onclick = async () => {
      gs.disabled = true;
      try { const g = await ambilGPS(); if (confirm('Lokasi terambil ±' + g.akurasi + ' m. Simpan sebagai titik kejadian?')) { await simpanTitik(r.id, g); await simpan().catch(() => { }); A().toast('Titik GPS tersimpan'); A().route(); } }
      catch (er) { A().toast(A().errMsg(er), 'err'); }
      gs.disabled = false;
    };
    const kt = $('#kamTkp'); if (kt) kt.onclick = async () => {
      kt.disabled = true;
      try {
        const g = await ambilGPS(), at = new Date();
        const blob = await Hazard.kamera(() => ['TKP ' + r.nomor, Hazard.waktu(at), 'GPS ' + g.lat.toFixed(6) + ', ' + g.lon.toFixed(6) + ' ±' + g.akurasi + ' m', 'Oleh: ' + (A().state.profile?.nama || '')], 'Foto otomatis diberi stempel waktu & GPS.');
        if (!blob) { kt.disabled = false; return; }
        const ket = prompt('Keterangan foto (opsional)', '') || null;
        await A().q(A().sb.from('inv_file').insert({ investigasi_id: r.id, jenis: 'foto_tkp', keterangan: [ket, 'GPS ' + g.lat.toFixed(5) + ', ' + g.lon.toFixed(5)].filter(Boolean).join(' · '), data: await P().kecilkan(blob, 1600), urut: files.length + 1 }));
        if (!r.lat) await simpanTitik(r.id, g).catch(() => { });
        await simpan().catch(() => { }); A().toast('Foto TKP ditambahkan'); A().route();
      } catch (er) { A().toast(A().errMsg(er), 'err'); kt.disabled = false; }
    };
    $('#buatSketsa').onclick = () => {
      const m = A().modal('<div class="modal-head"><b>Sketsa kejadian (tampak atas)</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div><div id="skM"></div>' +
        '<label class="lbl">Keterangan<input id="skKet" placeholder="mis. Posisi LV R881 & LV R886 saat benturan"></label><div class="actions"><button class="btn primary" id="skSimpan">Simpan sketsa</button><button type="button" class="btn ghost" data-x>Batal</button></div>');
      m.classList.add('modal-lebar');
      const sk = padDiagram($('#skM', m));
      $('#skSimpan', m).onclick = async e => { if (sk.kosong()) return A().toast('Sketsa masih kosong', 'err'); A().busy(e.target, true);
        try { await simpan().catch(() => { }); await A().q(A().sb.from('inv_file').insert({ investigasi_id: r.id, jenis: 'sketsa', keterangan: $('#skKet', m).value.trim() || null, data: sk.data(), urut: files.length + 1 })); m.remove(); A().toast('Sketsa tersimpan'); A().route(); }
        catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(e.target, false); } };
    };
    $$('[data-fdel]', v).forEach(b => b.onclick = async () => { if (!confirm('Hapus foto ini?')) return; try { await simpan().catch(() => { }); await A().q(A().sb.from('inv_file').delete().eq('id', b.dataset.fdel)); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); } });
    f.onsubmit = async e => { e.preventDefault(); const b = $('#simpan'); A().busy(b, true); try { await simpan(); A().toast('Laporan tersimpan'); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); } };
    const tS = P().padTtd($('#tdSHE')), tK = P().padTtd($('#tdKetua'));
    $('#kirimAtasan').onclick = async () => {
      const b = $('#kirimAtasan'); if (tS.kosong()) return A().toast('Tanda tangan Departemen SHE wajib', 'err');
      if (!confirm('Kirim laporan ' + r.nomor + ' ke atasan? Laporan akan terkunci sampai ada permintaan revisi.')) return;
      A().busy(b, true, 'Mengirim…');
      try { await simpan(); await A().q(A().sb.rpc('inv_kirim_atasan', { p_id: r.id, p_ttd_she: tS.data(), p_ttd_ketua: tK.data() })); A().toast('Terkirim — bagikan tautan ke atasan'); location.hash = '#/insiden/' + r.id + '?t=ringkas'; }
      catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); }
    };
  }

  window.Inv = { viewPublik, viewAtasan: t => viewSetuju(t, 'atasan'), viewKtt: t => viewSetuju(t, 'ktt'), view, laporanHTML, SEBAB, JENIS, ST, ALAT, TEMPAT, WAKTU };
})();

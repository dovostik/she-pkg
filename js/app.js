/* SHE PKG — aplikasi Mine Permit (PT Hamparan Mulya) */
(function () {
  const sb = supabase.createClient(SHE_CONFIG.url, SHE_CONFIG.key, { auth: { persistSession: true, autoRefreshToken: true } });
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const BLN3 = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const tgl = s => { if (!s) return '-'; const d = new Date(String(s).length === 10 ? s + 'T00:00:00' : s); return d.getDate() + ' ' + BLN3[d.getMonth()] + ' ' + d.getFullYear(); };
  const jam = s => { if (!s) return ''; const d = new Date(s); return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const today = () => { const d = new Date(); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0'); };

  const state = { user: null, profile: null, perusahaan: [], jenisUnit: [], syarat: [], setting: {}, pilih: new Set() };
  try { state.pilih = new Set(JSON.parse(localStorage.getItem('mp_pilih') || '[]')); } catch (e) { }
  const simpanPilih = () => { try { localStorage.setItem('mp_pilih', JSON.stringify([...state.pilih])); } catch (e) { } };

  const KARTU_PER_A4 = 6; // kartu 10 x 8 cm → A4 tegak 2 kolom x 3 baris
  const ROLE = { admin: 'Administrator', spv: 'SPV SHE', staff_she: 'Staff SHE HM', pic_kontraktor: 'PIC SHE Kontraktor', pic_hrga: 'PIC HRGA (unit owner)', gudang: 'Admin Gudang', pengawas: 'Pengawas', pekerja: 'Pekerja', viewer: 'Viewer' };
  const role = () => state.profile?.role || '';
  const isShe = () => ['admin', 'spv', 'staff_she'].includes(role());
  const canApprove = () => ['admin', 'spv'].includes(role());
  const canScan = () => isShe() || role() === 'pengawas';
  const isPic = () => role() === 'pic_kontraktor';
  const canAjukan = () => isShe() || isPic();
  const picPer = () => state.perusahaan.find(p => p.id === state.profile?.perusahaan_id);
  // owner Mine Permit: HM (PT Hamparan Mulya) & HK (PT Hamparan Karunia)
  const ownerList = () => { const o = Object.values(state.owners || {}); return o.length ? o : Object.values(MPCard.OWN); };
  const ownerNm = k => ((state.owners || {})[k || 'HM'] || MPCard.OWN[k || 'HM'] || {}).singkat || k;
  const ownBadge = k => '<span class="badge own own-' + esc(k || 'HM') + '">' + esc(ownerNm(k)) + '</span>';
  const kartuOpt = (c, x) => Object.assign({ ow: (state.owners || {})[c.owner || 'HM'], ktt: state.setting.ktt_nama, persetujuan: state.setting.mp_judul_persetujuan, darurat: state.setting.mp_nomor_darurat }, x || {});

  /* ---------- util UI ---------- */
  function toast(msg, kind) {
    let t = $('#toast'); if (!t) { t = document.createElement('div'); t.id = 'toast'; document.body.appendChild(t); }
    const el = document.createElement('div'); el.className = 'toast ' + (kind || ''); el.textContent = msg; t.appendChild(el);
    setTimeout(() => el.remove(), kind === 'err' ? 6000 : 3000);
  }
  const ERR_RAMAH = [[/karyawan_nik_key/, 'NIK ini sudah terdaftar. Cari karyawan lewat kolom pencarian (nama/NIK), jangan tambah baru.'],
    [/kimper_satu_aktif/, 'Karyawan ini sudah punya Mine Permit aktif untuk owner & kategori yang sama — ajukan perpanjangan/tambah unit dari kartunya.'],
    [/duplicate key value/, 'Data yang sama sudah ada di sistem.']];
  const errMsg = e => { const m = (e && (e.message || e.error_description || e.details)) || String(e); const r = ERR_RAMAH.find(([re]) => re.test(m)); return r ? r[1] : m; };
  async function q(promise) { const r = await promise; if (r.error) throw r.error; return r.data; }
  function busy(btn, on, label) { if (!btn) return; if (on) { btn.dataset.lbl = btn.textContent; btn.textContent = label || 'Memproses…'; btn.disabled = true; } else { btn.textContent = btn.dataset.lbl || btn.textContent; btn.disabled = false; } }
  const bisaDash = () => isShe() || ['viewer', 'gudang'].includes(role());
  function modal(html) {
    const m = document.createElement('div'); m.className = 'modal';
    m.innerHTML = '<div class="modal-box">' + html + '</div>'; document.body.appendChild(m);
    let mulai = null; m.addEventListener('pointerdown', e => { mulai = e.target; });
    m.addEventListener('click', e => { if ((e.target === m && mulai === m) || e.target.closest('[data-x]')) m.remove(); });
    return m;
  }
  const statusBadge = s => '<span class="badge st-' + esc(s) + '">' + esc({ aktif: 'Aktif', kadaluarsa: 'Kadaluarsa', diganti: 'Diganti', ditangguhkan: 'Ditangguhkan', dicabut: 'Dicabut', nonaktif: 'Nonaktif' }[s] || s) + '</span>';
  const PST = { draft: 'Draft', diajukan: 'Diajukan', verifikasi_dok: 'Verifikasi dokumen', uji: 'Uji unit', menunggu_approval: 'Menunggu persetujuan', disetujui: 'Disetujui', ditolak: 'Ditolak' };
  const JENIS_P = { baru: 'Baru', perpanjangan: 'Perpanjangan', tambah_unit: 'Tambah unit', ganti_hilang: 'Ganti hilang/rusak' };

  /* ---------- foto (bucket privat, signed URL) ---------- */
  const fotoCache = new Map();
  async function fotoUrls(paths, bucket) {
    bucket = bucket || 'foto';
    const now = Date.now(), need = [...new Set(paths.filter(p => p && !(fotoCache.get(bucket + ':' + p)?.exp > now)))];
    for (let i = 0; i < need.length; i += 100) {
      const { data } = await sb.storage.from(bucket).createSignedUrls(need.slice(i, i + 100), 3600);
      (data || []).forEach(d => { if (d.signedUrl) fotoCache.set(bucket + ':' + d.path, { url: d.signedUrl, exp: now + 3500e3 }); });
    }
    const out = {}; paths.forEach(p => { const c = fotoCache.get(bucket + ':' + p); if (c) out[p] = c.url; }); return out;
  }
  const fotoUrl = async (p, bucket) => (await fotoUrls([p], bucket))[p];
  const clearFotoCache = p => { fotoCache.delete('foto:' + p); };

  /* ---------- data referensi ---------- */
  const simpanLokal = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } };
  const bacaLokal = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } };
  async function loadRef() {
    const c = bacaLokal('she_ref', null);
    if (!navigator.onLine && c) { Object.assign(state, { perusahaan: c.perusahaan, jenisUnit: c.jenisUnit, syarat: c.syarat, owners: c.owners || {} }); Object.assign(state.setting, c.setting || {}); return; }
    try { await loadRefOnline(); simpanLokal('she_ref', { perusahaan: state.perusahaan, jenisUnit: state.jenisUnit, syarat: state.syarat, setting: state.setting, owners: state.owners }); }
    catch (e) { if (!c) throw e; Object.assign(state, { perusahaan: c.perusahaan, jenisUnit: c.jenisUnit, syarat: c.syarat, owners: c.owners || {} }); Object.assign(state.setting, c.setting || {}); }
  }
  async function loadRefOnline() {
    const [per, ju, sy, st, ow] = await Promise.all([
      q(sb.from('perusahaan').select('id,nama,kode,jenis').eq('aktif', true).order('nama')),
      q(sb.from('kimper_jenis_unit').select('kode,nama,kelas,sim_min,urut').eq('aktif', true).order('urut')),
      q(sb.from('kimper_syarat').select('kode,nama,berlaku_untuk,wajib,urut').eq('aktif', true).order('urut')),
      sb.from('setting').select('k,v'),
      sb.from('mp_owner').select('kode,nama,singkat,ktt,persetujuan,logo,ttd,urut').eq('aktif', true).order('urut')
    ]);
    state.perusahaan = per; state.jenisUnit = ju; state.syarat = sy;
    state.owners = Object.fromEntries((ow.data || []).map(o => [o.kode, o]));
    (st.data || []).forEach(r => state.setting[r.k] = r.v);
  }

  /* ---------- kerangka & router ---------- */
  const LOGO = '<svg class="logo" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="10" fill="#fff"/>' +
    '<svg x="6" y="6" width="36" height="36" viewBox="0 0 273 267"><g fill="none" stroke-width="10.8" stroke-linecap="round" stroke-linejoin="round"><path d="M111.1 6.4 L136.0 34.3 L160.9 6.4" stroke="#034896"/><path d="M71.0 27.6 L126.0 81.2" stroke="#034896"/><path d="M201.0 27.6 L146.0 81.2" stroke="#034896"/><path d="M35.7 54.8 L126.0 134.8" stroke="#034896"/><path d="M236.3 54.8 L146.0 134.8" stroke="#034896"/><path d="M6.2 80.3 L126.0 190.2 L126.0 259.6" stroke="#034896"/><path d="M265.8 80.3 L146.0 190.2 L146.0 259.6" stroke="#034896"/><path d="M87.9 14.7 L126.0 53.4" stroke="#017129"/><path d="M184.1 14.7 L146.0 53.4" stroke="#017129"/><path d="M52.9 39.8 L126.0 108.0" stroke="#017129"/><path d="M219.1 39.8 L146.0 108.0" stroke="#017129"/><path d="M20.9 66.6 L126.0 160.8" stroke="#017129"/><path d="M251.1 66.6 L146.0 160.8" stroke="#017129"/></g></svg></svg>';
  const LOGO_BESAR = '<svg class="logo-pkg" viewBox="0 0 273 267" aria-hidden="true"><g fill="none" stroke-width="10.8" stroke-linecap="round" stroke-linejoin="round"><path d="M111.1 6.4 L136.0 34.3 L160.9 6.4" stroke="#034896"/><path d="M71.0 27.6 L126.0 81.2" stroke="#034896"/><path d="M201.0 27.6 L146.0 81.2" stroke="#034896"/><path d="M35.7 54.8 L126.0 134.8" stroke="#034896"/><path d="M236.3 54.8 L146.0 134.8" stroke="#034896"/><path d="M6.2 80.3 L126.0 190.2 L126.0 259.6" stroke="#034896"/><path d="M265.8 80.3 L146.0 190.2 L146.0 259.6" stroke="#034896"/><path d="M87.9 14.7 L126.0 53.4" stroke="#017129"/><path d="M184.1 14.7 L146.0 53.4" stroke="#017129"/><path d="M52.9 39.8 L126.0 108.0" stroke="#017129"/><path d="M219.1 39.8 L146.0 108.0" stroke="#017129"/><path d="M20.9 66.6 L126.0 160.8" stroke="#017129"/><path d="M251.1 66.6 L146.0 160.8" stroke="#017129"/></g></svg>';

  function tandaSinyal() {
    let b = $('#offbar');
    if (navigator.onLine) { if (b) b.remove(); return; }
    if (!b) { b = document.createElement('div'); b.id = 'offbar'; b.className = 'offbar'; document.body.prepend(b); }
    b.textContent = 'Tanpa sinyal — mode offline. Scan & catat pelanggaran tetap jalan, data terkirim otomatis saat ada sinyal.';
  }
  addEventListener('online', () => { tandaSinyal(); if (window.Scan?.syncOffline) Scan.syncOffline(); });
  addEventListener('offline', tandaSinyal);
  /* ---------- notifikasi ---------- */
  async function hitungNotif() {
    if (!navigator.onLine || !state.user) return;
    const { count } = await sb.from('notif').select('id', { count: 'exact', head: true }).is('dibaca_at', null);
    const b = $('#nbadge'); if (b) b.textContent = count ? (count > 99 ? '99+' : count) : '';
  }
  setInterval(hitungNotif, 60000);
  if ('serviceWorker' in navigator) navigator.serviceWorker.addEventListener('message', e => { if (e.data?.t === 'notif') hitungNotif(); });
  const keHash = h => '#' + (h || '/').replace(/^\/kimper\/pengajuan\//, '/pengajuan/').replace(/^\/kimper\//, '/mp/');
  async function bukaNotif() {
    const m = modal('<div class="modal-head"><b>Notifikasi</b><span><button class="btn sm ghost" id="semuabaca">Tandai semua dibaca</button> <button class="icon-btn" data-x aria-label="Tutup">✕</button></span></div>' + (window.Push ? Push.kotak() : '') + '<div id="nlist" class="loading">Memuat…</div>');
    $('[data-pushon]', m)?.addEventListener('click', async e => { if (await Push.aktifkan(e.target)) m.remove(); });
    try {
      const r = await q(sb.from('notif').select('id,judul,isi,href,at,dibaca_at').order('at', { ascending: false }).limit(40));
      const L = $('#nlist', m); L.className = '';
      L.innerHTML = r.length ? '<div class="nlist">' + r.map(n => '<a href="' + esc(keHash(n.href)) + '" data-n="' + n.id + '" class="' + (n.dibaca_at ? '' : 'baru') + '"><b>' + esc(n.judul) + '</b>' + (n.isi ? '<small>' + esc(n.isi) + '</small>' : '') + '<small class="muted">' + tgl(n.at) + ' ' + jam(n.at) + '</small></a>').join('') + '</div>' : '<div class="empty">Belum ada notifikasi.</div>';
      $$('[data-n]', L).forEach(a => a.onclick = () => { sb.from('notif').update({ dibaca_at: new Date().toISOString() }).eq('id', a.dataset.n).then(hitungNotif); m.remove(); });
      $('#semuabaca', m).onclick = async () => { await sb.from('notif').update({ dibaca_at: new Date().toISOString() }).is('dibaca_at', null); hitungNotif(); m.remove(); };
    } catch (e) { $('#nlist', m).innerHTML = '<div class="empty">' + esc(!navigator.onLine ? 'Butuh sinyal untuk memuat notifikasi.' : errMsg(e)) + '</div>'; }
  }
  function shell() {
    const nav = bisaDash() ? [['dashboard', 'Dashboard']] : [];
    if (role() !== 'pic_hrga') nav.push(['mp', 'Mine Permit'], ['pengajuan', 'Pengajuan']);
    if (isShe()) nav.push(['cetak-antrean', 'Antrean cetak <i class="nbadge" id="antreN"></i>']);
    if (canScan()) nav.push(['scan', 'Scan']);
    if (role() !== 'pic_hrga') nav.push(['pelanggaran', 'Pelanggaran']);
    if (isShe() || role() === 'viewer') nav.push(['insiden', 'Insiden']);
    if (isShe() || ['pic_kontraktor', 'pic_hrga', 'viewer'].includes(role())) nav.push(['komisioning', 'Commissioning <i class="nbadge" id="komN"></i>']);
    if (isShe() || role() === 'gudang') nav.push(['apd', 'APD'], ['gudang', 'Gudang <i class="nbadge" id="gudN"></i>']);
    nav.splice(0, 0, ['hazard', 'Hazard'], ['patroli', 'Patroli'], ['inspeksi', 'Inspeksi'], ['peta', 'Peta']);
    if (canApprove()) nav.push(['akun', 'Akun']);
    if (['admin', 'spv'].includes(role())) nav.push(['sampah', '🗑 Sampah']);
    document.body.innerHTML =
      '<header class="top no-print"><a class="brand" href="#/mp">' + LOGO + '<span><b>SHE PKG</b><small>PT Hamparan Mulya · PT Hamparan Karunia</small></span></a>' +
      '<nav>' + nav.map(([h, t]) => '<a href="#/' + h + '" data-nav="' + h + '">' + t + '</a>').join('') + '</nav>' +
      '<div class="me"><button class="btn sm ghost bell" id="bell" title="Notifikasi" aria-label="Notifikasi">🔔<i id="nbadge"></i></button><span>' + esc(state.profile?.nama || state.user?.email) + '<small>' + esc(ROLE[role()] || 'Belum punya peran') + '</small></span><button class="btn sm ghost" id="sandi" title="Ganti kata sandi">Sandi</button><button class="btn sm ghost" id="keluar">Keluar</button></div></header>' +
      '<main id="view"></main>';
    $('#bell').onclick = bukaNotif; hitungNotif(); hitungAntrean();
    if (window.Push) Push.saatMasuk();
    if (window.Pasang) Pasang.render();
    $('#keluar').onclick = async () => { if (window.Push) await Push.lepas(); await sb.auth.signOut(); location.hash = ''; location.reload(); };
    $('#sandi').onclick = () => {
      const m = modal('<div class="modal-head"><b>Ganti kata sandi</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div>' +
        '<form id="fsandi"><label class="lbl">Kata sandi baru (min. 8 karakter)<input type="password" name="a" minlength="8" required autocomplete="new-password"></label>' +
        '<label class="lbl">Ulangi kata sandi baru<input type="password" name="b" minlength="8" required autocomplete="new-password"></label>' +
        '<button class="btn primary block">Simpan kata sandi</button></form>');
      $('#fsandi', m).onsubmit = async e => {
        e.preventDefault(); const f = e.target;
        if (f.a.value !== f.b.value) return toast('Kata sandi tidak sama', 'err');
        const b = $('button', f); busy(b, true);
        const { error } = await sb.auth.updateUser({ password: f.a.value });
        if (error) { toast(errMsg(error), 'err'); busy(b, false); } else { toast('Kata sandi diganti'); m.remove(); }
      };
    };
  }

  async function route() {
    const qsU = new URLSearchParams(location.search).get('ujian');
    if (qsU && window.Ujian) return Ujian.viewPublik(qsU);
    const qsS = new URLSearchParams(location.search);
    if (qsS.get('kom') && window.Kom) return Kom.viewCek(qsS.get('kom'));
    if (qsS.get('inv_atasan') && window.Inv) return Inv.viewAtasan(qsS.get('inv_atasan'));
    if (qsS.get('inv_ktt') && window.Inv) return Inv.viewKtt(qsS.get('inv_ktt'));
    if (qsS.get('pis') && window.Inv) return Inv.viewPublik(qsS.get('pis'));
    if (qsS.get('ba_atasan') && window.Apd) return Apd.viewAtasan(qsS.get('ba_atasan'));
    if (qsS.has('ba') && window.Apd) return Apd.viewPublik();
    if (qsS.get('apd_baru_status') && window.Apd) return Apd.viewMintaStatus(qsS.get('apd_baru_status'));
    if (qsS.has('apd_baru') && window.Apd) return Apd.viewMintaPublik();
    if (/^#(access_token|error)=/.test(location.hash)) history.replaceState(null, '', location.pathname + location.search + '#/');
    if (state.recovery) return state.user ? viewSandiBaru() : viewLogin('Tautan reset sandi tidak valid atau sudah kadaluarsa. Minta tautan baru.');
    if (!state.user) return viewLogin();
    if (!state.profile || !state.profile.aktif || !state.profile.role) return viewMenunggu();
    if (!$('#view')) shell();
    const h = location.hash.replace(/^#\/?/, ''); const [path, qs] = h.split('?'); const parts = path.split('/'); const params = new URLSearchParams(qs || '');
    $$('[data-nav]').forEach(a => a.classList.toggle('on', a.dataset.nav === parts[0] || (!parts[0] && a.dataset.nav === (bisaDash() ? 'dashboard' : role() === 'pic_hrga' ? 'komisioning' : 'mp'))));
    const v = $('#view'); v.innerHTML = '<div class="loading">Memuat…</div>'; window.scrollTo(0, 0);
    if (window.Scan) Scan.stop();
    const jalan = async () => {
      if (!parts[0] && bisaDash()) return await Dash.view(v, ['dashboard'], params);
      if (!parts[0] && role() === 'pic_hrga') return await Kom.view(v, ['komisioning'], params);
      if (parts[0] === 'komisioning') return await Kom.view(v, parts, params);
      if (!parts[0] || parts[0] === 'mp') return await (parts[1] ? viewMPDetail(v, parts[1]) : viewMP(v, params));
      if (parts[0] === 'pengajuan') return await (parts[1] === 'baru' ? viewPengajuanBaru(v, params) : parts[1] ? viewPengajuan(v, parts[1]) : viewPengajuanList(v, params));
      if (parts[0] === 'cetak') return await viewCetak(v, params);
      if (parts[0] === 'cetak-antrean') return await viewAntrean(v, params);
      if (parts[0] === 'scan') return await Scan.view(v);
      if (parts[0] === 'pelanggaran') return await viewPelanggaran(v, params);
      if (parts[0] === 'hazard') return await Hazard.view(v, parts, params, 'hazard');
      if (parts[0] === 'patroli') return await Hazard.view(v, parts, params, 'patroli');
      if (parts[0] === 'peta') return await Peta.view(v, parts, params);
      if (parts[0] === 'inspeksi') return await Insp.view(v, parts, params);
      if (parts[0] === 'apd') return await Apd.view(v, parts, params);
      if (parts[0] === 'gudang') return await Gudang.view(v, parts, params);
      if (parts[0] === 'insiden') return await Inv.view(v, parts, params);
      if (parts[0] === 'dashboard') return await Dash.view(v, parts, params);
      if (parts[0] === 'ujian') return await Ujian.viewBank(v);
      if (parts[0] === 'akun' && canApprove()) return await viewAkun(v, params);
      if (parts[0] === 'sampah') return await Sampah.view(v, parts, params);
      v.innerHTML = '<p>Halaman tidak ditemukan.</p>';
    };
    try {
      await jalan();
      if (window.Sampah && h === location.hash.replace(/^#\/?/, '')) Sampah.pasang(v, parts, params);
    } catch (e) { console.error(e);
      v.innerHTML = !navigator.onLine || /fetch|network|load failed/i.test(errMsg(e))
        ? '<div class="empty"><b>Tanpa sinyal.</b><br>Halaman ini butuh internet.' + (canScan() ? ' <b>Scan Mine Permit</b> & catat pelanggaran tetap bisa dipakai offline.<br><br><a class="btn primary" href="#/scan">Buka Scan</a>' : '') + '</div>'
        : '<div class="empty err">Gagal memuat: ' + esc(errMsg(e)) + '</div>'; }
  }

  /* ---------- login, daftar akun, menunggu persetujuan ---------- */
  const loginWrap = inner => '<div class="login"><div class="login-box">' + LOGO_BESAR + '<div class="pkg-nama">PADANG KARUNIA GROUP</div>' +
    '<h1>SHE PKG</h1><p class="muted">Sistem Mine Permit, SHE &amp; gudang — PT Hamparan Mulya &amp; PT Hamparan Karunia, Site Muara Teweh</p>' + inner + '<div id="pasang"></div></div></div>';
  function viewLogin(pesan) {
    if (new URLSearchParams(location.search).has('lapor') && window.Hazard) return Hazard.viewPublik();
    if (window.Hazard) Hazard.kirimAntrianPublik();
    document.body.innerHTML = loginWrap((pesan ? '<div class="note warn">' + esc(pesan) + '</div>' : '') + '<form id="flogin">' +
      '<label class="lbl">Email<input type="email" name="email" required autocomplete="username"></label>' +
      '<label class="lbl">Kata sandi<input type="password" name="pw" required autocomplete="current-password"></label>' +
      '<button class="btn primary block">Masuk</button><div class="login-err err"></div></form>' +
      '<p class="small center"><a href="#" id="kelupa">Lupa kata sandi?</a></p>' +
      '<div class="pub-btn"><a class="btn warn-btn block" href="?lapor=1">⚠ Lapor hazard tanpa akun</a><small class="muted">Cukup nama, jabatan & perusahaan</small>' +
      '<a class="btn ujian-btn block" href="?ujian=1">📝 Ujian teori Mine Permit</a><small class="muted">Untuk peserta — scan QR dari petugas SHE / PIC</small>' +
      '<a class="btn apd-btn block" href="?ba=1">🦺 BA kerusakan / kehilangan APD</a><small class="muted">Karyawan internal — disetujui atasan & SPV SHE</small>' +
      '<a class="btn inv-btn block" href="?pis=1">🗒️ Personal statement insiden</a><small class="muted">Pelaku, korban & saksi insiden — tanpa akun</small>' +
      '<a class="btn apd-btn block" href="?apd_baru=1">➕ Permintaan APD karyawan baru</a><small class="muted">Diisi atasan — disetujui SPV SHE</small></div>' +
      '<p class="small center">Belum punya akun? <a href="#" id="kedaftar">Daftar di sini</a></p>' +
      '<p class="small center muted versi-app">Versi aplikasi ' + (window.SHE_CONFIG?.versi || '-') + '</p>');
    $('#kedaftar').onclick = e => { e.preventDefault(); viewDaftar(); };
    $('#kelupa').onclick = e => { e.preventDefault(); viewLupa($('#flogin').email.value.trim()); };
    $('#flogin').onsubmit = async e => {
      e.preventDefault(); const f = e.target, b = $('button', f); busy(b, true, 'Masuk…');
      const { error } = await sb.auth.signInWithPassword({ email: f.email.value.trim(), password: f.pw.value });
      if (error) {
        const m = error.message;
        $('.login-err').textContent = m === 'Invalid login credentials' ? 'Email atau kata sandi salah.' : /not confirmed/i.test(m) ? 'Akun Anda belum disetujui SPV SHE.' : /banned/i.test(m) ? 'Akun Anda dinonaktifkan.' : m;
        busy(b, false);
      }
    };
  }
  function viewDaftar() {
    document.body.innerHTML = loginWrap('<h3>Daftar akun baru</h3><p class="small muted">Setelah mendaftar, akun Anda diperiksa dan disetujui SPV SHE. SPV juga menentukan peran / jabatan Anda di aplikasi.</p>' +
      '<form id="fdaftar"><label class="lbl">Nama lengkap<input name="nama" required autocomplete="name"></label>' +
      '<label class="lbl">NIK karyawan <small class="muted">(bila ada)</small><input name="nik"></label>' +
      '<label class="lbl">Perusahaan<input name="perusahaan" list="dlper" placeholder="mis. PT Hamparan Mulya, PT Hamparan Karunia, PT ABA" required></label>' +
      '<datalist id="dlper"><option>PT Hamparan Mulya</option><option>PT Hamparan Karunia</option><option>PT ABA</option><option>PT CSMU</option><option>PT BAT</option></datalist>' +
      '<label class="lbl">Jabatan<input name="jabatan" placeholder="mis. Pengawas Pit, Staff SHE" required></label>' +
      '<label class="lbl">No. HP / WA<input name="hp" type="tel" inputmode="tel"></label>' +
      '<label class="lbl">Email<input type="email" name="email" required autocomplete="email"></label>' +
      '<label class="lbl">Kata sandi (min. 8 karakter)<input type="password" name="pw" minlength="8" required autocomplete="new-password"></label>' +
      '<label class="lbl">Ulangi kata sandi<input type="password" name="pw2" minlength="8" required autocomplete="new-password"></label>' +
      '<button class="btn primary block">Kirim pendaftaran</button><div class="login-err err"></div></form>' +
      '<p class="small center"><a href="#" id="kelogin">‹ Kembali ke halaman masuk</a></p>');
    $('#kelogin').onclick = e => { e.preventDefault(); viewLogin(); };
    $('#fdaftar').onsubmit = async e => {
      e.preventDefault(); const f = e.target, b = $('button', f);
      if (f.pw.value !== f.pw2.value) { $('.login-err').textContent = 'Kata sandi tidak sama.'; return; }
      busy(b, true, 'Mengirim…');
      const { data, error } = await sb.auth.signUp({ email: f.email.value.trim(), password: f.pw.value,
        options: { emailRedirectTo: location.origin + location.pathname,
          data: { nama: f.nama.value.trim(), nik: f.nik.value.trim(), perusahaan: f.perusahaan.value.trim(), jabatan: f.jabatan.value.trim(), no_hp: f.hp.value.trim() } } });
      if (error) { $('.login-err').textContent = /registered/i.test(error.message) ? 'Email ini sudah terdaftar.' : error.message; busy(b, false); return; }
      if (data.session) await sb.auth.signOut();
      document.body.innerHTML = loginWrap('<div class="note ok"><b>Pendaftaran terkirim.</b><br>Akun Anda menunggu persetujuan SPV SHE. Setelah disetujui, Anda bisa masuk dengan email &amp; kata sandi tadi.</div>' +
        '<p class="small center"><a href="#" id="kelogin">‹ Ke halaman masuk</a></p>');
      $('#kelogin').onclick = ev => { ev.preventDefault(); location.reload(); };
    };
  }
  function viewLupa(email) {
    document.body.innerHTML = loginWrap('<h3>Lupa kata sandi</h3><p class="small muted">Masukkan email akun Anda. Permintaan dikirim ke SPV SHE, dan bila email aktif Anda juga menerima tautan untuk membuat kata sandi baru.</p>' +
      '<form id="flupa"><label class="lbl">Email<input type="email" name="email" required autocomplete="email" value="' + esc(email || '') + '"></label>' +
      '<button class="btn primary block">Kirim permintaan</button><div class="login-err err"></div></form>' +
      '<p class="small center"><a href="#" id="kelogin">‹ Kembali ke halaman masuk</a></p>');
    $('#kelogin').onclick = e => { e.preventDefault(); viewLogin(); };
    $('#flupa').onsubmit = async e => {
      e.preventDefault(); const f = e.target, b = $('button', f); busy(b, true, 'Mengirim…');
      const em = f.email.value.trim();
      const r1 = await sb.rpc('minta_reset_sandi', { p_email: em });
      if (r1.error) { $('.login-err').textContent = r1.error.message; busy(b, false); return; }
      sb.auth.resetPasswordForEmail(em, { redirectTo: location.origin + location.pathname + '?reset=1' }).catch(() => {});
      document.body.innerHTML = loginWrap('<div class="note ok"><b>Permintaan terkirim.</b> Bila <b>' + esc(em) + '</b> terdaftar, SPV SHE menerima permintaan reset sandi Anda dan akan memberi <b>sandi sementara</b> lewat WA / telepon.</div>' +
        '<p class="small muted">Bila email Anda aktif, mungkin juga masuk email berisi tautan untuk membuat sandi baru (cek folder Spam).</p>' +
        '<p class="small center"><a href="#" id="kelogin">‹ Ke halaman masuk</a></p>');
      $('#kelogin').onclick = ev => { ev.preventDefault(); viewLogin(); };
    };
  }
  function viewSandiBaru() {
    document.body.innerHTML = loginWrap('<h3>Buat kata sandi baru</h3><p class="small muted">Akun: <b>' + esc(state.user?.email || '') + '</b></p>' +
      '<form id="fbaru2"><label class="lbl">Kata sandi baru (min. 8 karakter)<input type="password" name="pw" minlength="8" required autocomplete="new-password"></label>' +
      '<label class="lbl">Ulangi kata sandi baru<input type="password" name="pw2" minlength="8" required autocomplete="new-password"></label>' +
      '<button class="btn primary block">Simpan kata sandi</button><div class="login-err err"></div></form>');
    $('#fbaru2').onsubmit = async e => {
      e.preventDefault(); const f = e.target, b = $('button', f);
      if (f.pw.value !== f.pw2.value) { $('.login-err').textContent = 'Kata sandi tidak sama.'; return; }
      busy(b, true, 'Menyimpan…');
      const { error } = await sb.auth.updateUser({ password: f.pw.value });
      if (error) { $('.login-err').textContent = /different|same/i.test(error.message) ? 'Kata sandi baru harus berbeda dari yang lama.' : error.message; busy(b, false); return; }
      state.recovery = false; history.replaceState(null, '', location.pathname + '#/');
      toast('Kata sandi baru tersimpan'); document.body.innerHTML = ''; route();
    };
  }
  function viewMenunggu() {
    const p = state.profile || {};
    const pesan = p.status === 'ditolak' ? 'Pendaftaran Anda ditolak' + (p.catatan ? ': ' + esc(p.catatan) : '.') :
      p.status === 'nonaktif' ? 'Akun Anda dinonaktifkan' + (p.catatan ? ': ' + esc(p.catatan) : '.') + ' Hubungi SPV SHE.' :
      'Akun Anda (<b>' + esc(state.user?.email) + '</b>) sedang menunggu persetujuan SPV SHE. Coba masuk lagi setelah disetujui.';
    document.body.innerHTML = loginWrap('<div class="note ' + (p.status === 'menunggu' || !p.status ? 'warn' : 'err') + '">' + pesan + '</div>' +
      '<button class="btn block" id="cekulang">Cek lagi</button> <button class="btn ghost block" id="keluar2">Keluar</button>');
    $('#cekulang').onclick = async () => { await setUser((await sb.auth.getSession()).data.session); document.body.innerHTML = ''; route(); };
    $('#keluar2').onclick = async () => { await sb.auth.signOut(); location.reload(); };
  }

  /* ---------- daftar Mine Permit ---------- */
  async function viewMP(v, params) {
    const f = { q: params.get('q') || '', per: params.get('per') || '', kat: params.get('kat') || '', own: params.get('own') || '', st: params.get('st') || 'aktif', hal: +(params.get('hal') || 0) };
    const N = 40;
    v.innerHTML =
      '<div class="page-head"><h1>Mine Permit' + (isPic() && picPer() ? ' — ' + esc(picPer().nama) : '') + '</h1>' + (canAjukan() ? '<a class="btn primary" href="#/pengajuan/baru">+ Pengajuan baru</a>' : '') + '</div>' +
      '<form class="filters" id="fmp"><input type="search" name="q" placeholder="Cari nama, nomor, atau NIK…" value="' + esc(f.q) + '">' +
      '<select name="per"><option value="">Semua perusahaan</option>' + state.perusahaan.map(p => '<option value="' + p.id + '"' + (String(p.id) === f.per ? ' selected' : '') + '>' + esc(p.nama) + '</option>').join('') + '</select>' +
      '<select name="kat"><option value="">Semua kategori</option><option value="kimper"' + (f.kat === 'kimper' ? ' selected' : '') + '>KIMPER</option><option value="non_kimper"' + (f.kat === 'non_kimper' ? ' selected' : '') + '>Non-KIMPER</option></select>' +
      '<select name="own"><option value="">Semua owner</option>' + ownerList().map(o => '<option value="' + esc(o.kode) + '"' + (o.kode === f.own ? ' selected' : '') + '>' + esc(o.singkat) + '</option>').join('') + '</select>' +
      '<select name="st">' + [['aktif', 'Aktif'], ['habis30', 'Habis ≤ 30 hari'], ['belumcetak', 'Aktif, belum dicetak'], ['kadaluarsa', 'Kadaluarsa'], ['semua', 'Semua status'], ['tidakaktif', 'Tidak aktif (dinonaktifkan)']].map(([k, t]) => '<option value="' + k + '"' + (k === f.st ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>' +
      '<button class="btn">Cari</button></form>' +
      '<div class="printbar no-print" id="pbar"></div><div id="mplist" class="loading">Memuat…</div>';
    $('#fmp').onsubmit = e => { e.preventDefault(); const d = new FormData(e.target); location.hash = '#/mp?' + new URLSearchParams({ q: d.get('q'), per: d.get('per'), kat: d.get('kat'), own: d.get('own'), st: d.get('st') }); };
    renderPilih();
    let qy = filterMP(sb.from('v_mine_permit').select('id,nomor,status,berlaku_sampai,akses_kartu,kategori,owner,nama,nik,jabatan,perusahaan,foto_path,unit,dicetak_at,jml_pelanggaran,nonaktif_alasan', { count: 'exact' }), f)
      .range(f.hal * N, f.hal * N + N - 1);
    const { data, count, error } = await qy; if (error) throw error;
    const urls = await fotoUrls(data.map(r => r.foto_path));
    const L = $('#mplist'); if (!L) return; L.className = '';
    if (!data.length) { L.innerHTML = '<div class="empty">Tidak ada Mine Permit yang cocok.</div>'; return; }
    L.innerHTML = '<div class="list-head"><span class="muted small">' + count + ' Mine Permit' + (isShe() ? ' · centang untuk dicetak' : '') + '</span>' +
      (isShe() ? '<span class="pick-all"><button type="button" class="btn sm ghost" id="pilihhal">Pilih semua di halaman ini (' + data.length + ')</button>' +
        (count > data.length ? '<button type="button" class="btn sm ghost" id="pilihsemua">Pilih semua hasil (' + count + ' → ' + Math.ceil(count / KARTU_PER_A4) + ' lembar)</button>' : '') + '</span>' : '') +
      '</div><div class="mp-list">' + data.map(r =>
      '<div class="mp-row">' + (isShe() ? '<input type="checkbox" class="pick" data-id="' + r.id + '"' + (state.pilih.has(r.id) ? ' checked' : '') + ' aria-label="Pilih untuk dicetak">' : '') +
      '<a href="#/mp/' + r.id + '" class="mp-link"><span class="thumb">' + (urls[r.foto_path] ? '<img loading="lazy" src="' + esc(urls[r.foto_path]) + '" alt="">' : '') + '</span>' +
      '<span class="mp-main"><b>' + esc(r.nama) + '</b><small>' + esc(r.nomor) + ' · ' + esc(r.perusahaan) + '</small>' +
      '<small class="units">' + esc((r.unit || []).map(u => u.kode + ' (' + u.akses + ')').join(', ')) + '</small></span>' +
      '<span class="mp-side">' + statusBadge(r.status) + ownBadge(r.owner) + (r.kategori === 'non_kimper' ? '<span class="badge nk">NON-KIMPER</span>' : r.akses_kartu === 'RESTRICTED' ? '<span class="badge restr">RESTRICTED</span>' : '') +
      '<small>s/d ' + tgl(r.berlaku_sampai) + '</small>' + (r.jml_pelanggaran ? '<small class="warn">' + r.jml_pelanggaran + ' pelanggaran</small>' : '') +
      (r.status === 'aktif' && !r.dicetak_at ? '<small class="muted">belum dicetak</small>' : '') + (r.status === 'nonaktif' ? '<small class="muted">' + esc(r.nonaktif_alasan || '') + '</small>' : '') + '</span></a></div>').join('') + '</div>' +
      pager(f, count, N, 'mp');
    $$('.pick', L).forEach(c => c.onchange = () => { c.checked ? state.pilih.add(c.dataset.id) : state.pilih.delete(c.dataset.id); simpanPilih(); renderPilih(); });
    if ($('#pilihhal')) $('#pilihhal').onclick = () => { data.forEach(r => state.pilih.add(r.id)); $$('.pick', L).forEach(c => c.checked = true); simpanPilih(); renderPilih(); };
    if ($('#pilihsemua')) $('#pilihsemua').onclick = async e => {
      if (count > 400 && !confirm('Pilih ' + count + ' Mine Permit (' + Math.ceil(count / KARTU_PER_A4) + ' lembar A4)?')) return;
      busy(e.target, true);
      try { for (let i = 0; i < count; i += 1000) (await q(filterMP(sb.from('v_mine_permit').select('id'), f).range(i, i + 999))).forEach(r => state.pilih.add(r.id));
        $$('.pick', L).forEach(c => c.checked = true); simpanPilih(); renderPilih(); toast(state.pilih.size + ' Mine Permit dipilih'); }
      catch (er) { toast(errMsg(er), 'err'); } busy(e.target, false);
    };
  }
  // filter daftar Mine Permit (dipakai daftar & "pilih semua hasil"); urutan sama dengan daftar
  function filterMP(qy, f) {
    if (f.q) { const s = f.q.replace(/[%,()]/g, ' ').trim(); qy = qy.or('nama.ilike.%' + s + '%,nomor.ilike.%' + s + '%,nik.ilike.%' + s + '%,nomor_lama.ilike.%' + s + '%'); }
    if (f.per) qy = qy.eq('perusahaan_id', f.per);
    if (f.kat) qy = qy.eq('kategori', f.kat);
    if (f.own) qy = qy.eq('owner', f.own);
    if (f.st === 'aktif') qy = qy.eq('status', 'aktif');
    if (f.st === 'kadaluarsa') qy = qy.eq('status', 'kadaluarsa');
    if (f.st === 'semua') qy = qy.neq('status', 'nonaktif');
    if (f.st === 'tidakaktif') qy = qy.eq('status', 'nonaktif');
    if (f.st === 'belumcetak') qy = qy.eq('status', 'aktif').is('dicetak_at', null);
    if (f.st === 'habis30') { const d = new Date(); d.setDate(d.getDate() + 30); qy = qy.eq('status', 'aktif').lte('berlaku_sampai', d.toISOString().slice(0, 10)); }
    return qy.order(f.st === 'habis30' ? 'berlaku_sampai' : 'nama').order('id');
  }
  function pager(f, count, N, base) {
    const pages = Math.ceil(count / N); if (pages <= 1) return '';
    const p = new URLSearchParams(location.hash.split('?')[1] || '');
    const link = h => { p.set('hal', h); return '#/' + base + '?' + p; };
    return '<div class="pager">' + (f.hal > 0 ? '<a class="btn sm" href="' + link(f.hal - 1) + '">‹ Sebelumnya</a>' : '') + '<span>Hal ' + (f.hal + 1) + ' / ' + pages + '</span>' +
      (f.hal < pages - 1 ? '<a class="btn sm" href="' + link(f.hal + 1) + '">Berikutnya ›</a>' : '') + '</div>';
  }
  function renderPilih() {
    const b = $('#pbar'); if (!b || !isShe()) return;
    const n = state.pilih.size;
    const tdk = new URLSearchParams(location.hash.split('?')[1] || '').get('st') === 'tidakaktif';
    b.innerHTML = n ? '<span><b>' + n + '</b> Mine Permit dipilih' + (tdk ? '' : ' (' + Math.ceil(n / KARTU_PER_A4) + ' lembar A4)') + '</span>' +
      (tdk ? '<button class="btn primary sm" id="aktifkanpilih">Aktifkan kembali terpilih</button>' : '<a class="btn primary sm" href="#/cetak">Cetak terpilih</a><button class="btn sm" id="xlspilih">Export Excel</button><button class="btn sm" id="pindahpilih">Pindah owner</button><button class="btn sm danger" id="nonaktifpilih">Nonaktifkan terpilih</button>') +
      '<button class="btn sm ghost" id="kosong">Kosongkan</button>' : '';
    if (!n) return;
    $('#kosong').onclick = () => { state.pilih.clear(); simpanPilih(); renderPilih(); $$('.pick').forEach(c => c.checked = false); };
    if ($('#xlspilih')) $('#xlspilih').onclick = e => eksporExcel([...state.pilih], e.target);
    if ($('#pindahpilih')) $('#pindahpilih').onclick = () => pindahOwner([...state.pilih], n + ' Mine Permit terpilih', null, () => { state.pilih.clear(); simpanPilih(); });
    const ubahAktif = async (nonaktif, btn) => {
      const alasan = nonaktif ? prompt('Alasan menonaktifkan ' + n + ' Mine Permit (mis. karyawan keluar / pindah site):') : 'Diaktifkan kembali';
      if (!alasan || !alasan.trim()) return nonaktif && alasan !== null ? toast('Alasan wajib diisi', 'err') : null;
      if (!confirm((nonaktif ? 'Nonaktifkan ' : 'Aktifkan kembali ') + n + ' Mine Permit?')) return;
      busy(btn, true);
      try { const jml = await q(sb.rpc('nonaktifkan_mine_permit', { p_ids: [...state.pilih], p_alasan: alasan.trim(), p_nonaktif: nonaktif }));
        state.pilih.clear(); simpanPilih(); toast(jml + ' Mine Permit ' + (nonaktif ? 'dinonaktifkan' : 'diaktifkan kembali')); route(); }
      catch (e) { toast(errMsg(e), 'err'); busy(btn, false); }
    };
    if ($('#nonaktifpilih')) $('#nonaktifpilih').onclick = e => ubahAktif(true, e.target);
    if ($('#aktifkanpilih')) $('#aktifkanpilih').onclick = e => ubahAktif(false, e.target);
  }

  /* ---------- detail Mine Permit ---------- */
  async function viewMPDetail(v, id) {
    const [c] = await q(sb.from('v_mine_permit').select('*').eq('id', id));
    if (!c) { v.innerHTML = '<div class="empty">Mine Permit tidak ditemukan.</div>'; return; }
    const [kr, log, acc, plg] = await Promise.all([
      q(sb.from('karyawan').select('id,nik,nama,jabatan,golongan_darah,foto_path,foto_asli_path,foto_status,foto_zoom,foto_x,foto_y,no_hp').eq('id', c.karyawan_id).single()),
      q(sb.from('kimper_log').select('tipe,keterangan,at').eq('kimper_id', id).order('at', { ascending: false }).limit(50)),
      q(sb.from('kimper_accident').select('tgl,tingkat,warna,dilubangi,keterangan').eq('kimper_id', id).order('tgl')),
      q(sb.from('pelanggaran').select('id,nomor,tgl,lokasi,unit_no,tindakan,keterangan,pelanggaran_jenis(nama)').eq('kimper_id', id).order('tgl', { ascending: false }))
    ]);
    try { (await q(sb.from('kimper_pindah_owner').select('dari,ke,nomor_lama,nomor_baru,alasan,at').eq('kimper_id', id))).forEach(r => log.push({ at: r.at, keterangan: 'Pindah owner ' + ownerNm(r.dari) + ' → ' + ownerNm(r.ke) + ': ' + r.nomor_lama + ' → ' + r.nomor_baru + (r.alasan ? ' (' + r.alasan + ')' : '') })); } catch (e) { /* abaikan */ }
    try { (await q(sb.from('kimper_nonaktif_riwayat').select('nonaktif,alasan,at').eq('kimper_id', id))).forEach(r => log.push({ at: r.at, keterangan: (r.nonaktif ? 'Dinonaktifkan: ' : '') + (r.alasan || '') }));
      log.sort((a, b) => b.at.localeCompare(a.at)); } catch (e) { }
    const url = await fotoUrl(c.foto_path);
    const FS = { otomatis: '', manual: '', resolusi_rendah: 'Foto kurang tajam', wajah_tidak_terdeteksi: 'Foto perlu dicek', kepala_terpotong: 'Kepala terpotong', perlu_diganti: 'Foto wajib diganti' };
    v.innerHTML =
      '<div class="page-head"><div><a href="#/mp" class="back">‹ Mine Permit</a><h1>' + esc(c.nama) + '</h1><div class="muted">' + esc(c.nomor) + ' · ' + esc(c.perusahaan) + (c.subkon ? ' (' + esc(c.subkon) + ')' : '') + ' · NIK ' + esc(c.nik) + '</div></div>' +
      '<div class="head-badges">' + statusBadge(c.status) + ownBadge(c.owner) + (c.kategori === 'non_kimper' ? '<span class="badge nk">NON-KIMPER</span>' : c.akses_kartu === 'RESTRICTED' ? '<span class="badge restr">RESTRICTED</span>' : '<span class="badge full">FULL ACCESS</span>') + '</div></div>' +
      '<div class="detail-grid"><section class="card-preview"><div class="scaler">' + MPCard.renderCard(c, kartuOpt(c, { foto: url, accident: acc })) + '</div>' +
      (FS[kr.foto_status] ? '<div class="note warn">' + FS[kr.foto_status] + '</div>' : '') +
      (c.status === 'nonaktif' ? '<div class="note err"><b>Mine Permit dinonaktifkan</b> ' + tgl(c.nonaktif_at) + ': ' + esc(c.nonaktif_alasan || '-') + '<br><small>Tidak muncul di daftar biasa, dan saat discan dinyatakan TIDAK BOLEH.</small></div>' : '') +
      (() => { const st = c.status_asli || c.status; if (!['aktif', 'kadaluarsa'].includes(st)) return '';
        const sisa = Math.round((new Date(c.berlaku_sampai + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5);
        if (st === 'aktif' && sisa > 30) return '';
        return '<div class="note ' + (sisa < 0 ? 'err' : 'warn') + '"><b>' + (sisa < 0 ? 'Masa berlaku sudah habis ' + (-sisa) + ' hari' : sisa === 0 ? 'Masa berlaku habis HARI INI' : 'Masa berlaku habis ' + sisa + ' hari lagi') + '.</b> ' +
          'Perpanjangan cukup <b>ujian teori</b> (tanpa dokumen)' + (sisa < 0 ? ' — unit tidak boleh dioperasikan sampai diperpanjang.' : ' — ajukan sebelum masa berlaku habis.') +
          (!isShe() && canAjukan() ? ' <a class="btn sm primary" href="#/pengajuan/baru?karyawan=' + c.karyawan_id + '&jenis=perpanjangan&lama=' + c.id + '&kat=' + (c.kategori || 'kimper') + '">Ajukan perpanjangan</a>' : '') + '</div>'; })() +
      (isShe() ? '<div class="actions"><button class="btn primary" id="cetak1">Cetak</button><button class="btn" id="antre1">' + (c.antre_cetak ? 'Keluarkan dari antrean cetak' : '+ Antrean cetak') + '</button><button class="btn" id="foto">Atur foto</button>' +
        (['diganti', 'dicabut'].includes(c.status_asli || c.status) ? '' : '<button class="btn" id="pindah1">Pindah owner</button>') +
        (c.status === 'nonaktif' ? '<button class="btn" id="aktifkan1">Aktifkan kembali</button>' : '<button class="btn danger" id="nonaktif1">Nonaktifkan</button>') +
        (['aktif', 'kadaluarsa'].includes(c.status_asli || c.status) ? '<a class="btn" href="#/pengajuan/baru?karyawan=' + c.karyawan_id + '&jenis=perpanjangan&lama=' + c.id + '&kat=' + (c.kategori || 'kimper') + '">Perpanjang</a>' + (c.kategori === 'non_kimper' ? '' : '<a class="btn" href="#/pengajuan/baru?karyawan=' + c.karyawan_id + '&jenis=tambah_unit&lama=' + c.id + '">Tambah unit</a>') : '') +
        '</div>' : '') + '</section>' +
      '<section class="info">' +
        '<div class="box"><h3>Data</h3><dl>' +
          '<dt>Berlaku sampai</dt><dd>' + tgl(c.berlaku_sampai) + (c.perpanjangan_ke ? ' <span class="muted">(diperpanjang ' + c.perpanjangan_ke + '×)</span>' : '') + '</dd>' +
          (c.telat_perpanjang_ke ? '<dt>Catatan</dt><dd><span class="badge st-dicabut">Telat perpanjang ' + c.telat_perpanjang_ke + '×</span> <small class="muted">terakhir ' + tgl(c.telat_perpanjang_terakhir) + '</small></dd>' : '') +
          '<dt>Owner</dt><dd>' + esc(((state.owners || {})[c.owner || 'HM'] || {}).nama || ownerNm(c.owner)) + '</dd><dt>Kategori</dt><dd>' + (c.kategori === 'non_kimper' ? 'Non-KIMPER (tidak boleh mengoperasikan unit)' : 'KIMPER') + '</dd>' +
          (c.kategori === 'non_kimper' ? '' : '<dt>SIM</dt><dd>' + esc(c.sim_jenis || '-') + ' · ' + esc(c.sim_nomor || '-') + ' · s/d ' + tgl(c.sim_berlaku) + '</dd>') +
          '<dt>Gol. darah</dt><dd>' + (isShe() ? '<select id="gd"><option value="">—</option>' + ['A', 'B', 'AB', 'O', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(g => '<option' + (g === c.golongan_darah ? ' selected' : '') + '>' + g + '</option>').join('') + '</select>' : esc(c.golongan_darah || '-')) + '</dd>' +
          '<dt>Dicetak</dt><dd>' + (c.dicetak_at ? tgl(c.dicetak_at) + ' (' + c.cetak_ke + '×)' : 'Belum') + '</dd>' +
          (c.kategori === 'non_kimper' ? '</dl>' : '<dt>Unit</dt><dd>' + ((c.unit || []).map(u => esc(u.nama) + ' <b>(' + u.akses + ')</b>').join('<br>') || '-') + '</dd></dl>') +
          (isShe() ? '<div class="actions">' + (c.status === 'aktif' ? '<button class="btn sm" data-st="ditangguhkan">Tangguhkan</button><button class="btn sm danger" data-st="dicabut">Cabut</button>' : '') +
            (c.status === 'ditangguhkan' ? '<button class="btn sm" data-st="aktif">Aktifkan kembali</button><button class="btn sm danger" data-st="dicabut">Cabut</button>' : '') + '</div>' : '') +
        '</div>' +
        '<div class="box"><h3>Accident</h3>' + (acc.length ? '<ul class="plain">' + acc.map(a => '<li><span class="dot ' + a.warna + '"></span>' + tgl(a.tgl) + ' — ' + a.tingkat + (a.dilubangi ? '' : ' <span class="muted">(berulang, tidak dilubangi)</span>') + (a.keterangan ? '<br><small>' + esc(a.keterangan) + '</small>' : '') + '</li>').join('') + '</ul>' : '<p class="muted">Belum ada.</p>') +
          (isShe() ? '<form id="facc" class="inline"><select name="tingkat"><option value="ringan">Ringan — hijau</option><option value="berat">Berat — kuning</option><option value="fatal">Fatal — merah</option></select><input name="ket" placeholder="Keterangan / no. insiden"><button class="btn sm">Catat lubang</button></form>' : '') + '</div>' +
        '<div class="box"><h3>Pelanggaran (' + plg.length + ')</h3>' + (plg.length ? '<ul class="plain">' + plg.map(p => '<li><b>' + esc(p.pelanggaran_jenis?.nama) + '</b><br><small>' + esc(p.nomor) + ' · ' + tgl(p.tgl) + ' ' + jam(p.tgl) + (p.lokasi ? ' · ' + esc(p.lokasi) : '') + (p.unit_no ? ' · ' + esc(p.unit_no) : '') + (p.tindakan ? ' · ' + esc(p.tindakan) : '') + '</small></li>').join('') + '</ul>' : '<p class="muted">Belum ada pelanggaran.</p>') + '</div>' +
        '<div class="box"><h3>Riwayat</h3><ul class="plain log">' + log.map(l => '<li><small>' + tgl(l.at) + ' ' + jam(l.at) + '</small> ' + esc(l.keterangan || l.tipe) + '</li>').join('') + '</ul></div>' +
      '</section></div>';
    fitPreview();
    if (!isShe()) return;
    $('#cetak1').onclick = () => { location.hash = '#/cetak?ids=' + c.id; };
    $('#antre1').onclick = async e => { busy(e.target, true); try { await q(sb.rpc('atur_antrean_cetak', { p_ids: [c.id], p_masuk: !c.antre_cetak })); toast(c.antre_cetak ? 'Dikeluarkan dari antrean cetak' : 'Masuk antrean cetak'); hitungAntrean(); route(); } catch (er) { toast(errMsg(er), 'err'); busy(e.target, false); } };
    if ($('#pindah1')) $('#pindah1').onclick = () => pindahOwner([c.id], c.nama + ' — ' + c.nomor, c.owner);
    const satu = async (nonaktif, btn) => {
      const alasan = nonaktif ? prompt('Alasan menonaktifkan Mine Permit ' + c.nama + ' (mis. karyawan keluar / pindah site):') : 'Diaktifkan kembali';
      if (alasan === null) return; if (!alasan.trim()) return toast('Alasan wajib diisi', 'err');
      busy(btn, true); try { await q(sb.rpc('nonaktifkan_mine_permit', { p_ids: [c.id], p_alasan: alasan.trim(), p_nonaktif: nonaktif })); toast(nonaktif ? 'Mine Permit dinonaktifkan' : 'Mine Permit diaktifkan kembali'); route(); } catch (er) { toast(errMsg(er), 'err'); busy(btn, false); } };
    if ($('#nonaktif1')) $('#nonaktif1').onclick = e => satu(true, e.target);
    if ($('#aktifkan1')) $('#aktifkan1').onclick = e => satu(false, e.target);
    $('#foto').onclick = () => FotoEditor.open({ karyawan: kr, sb, onSaved: () => route() });
    $('#gd').onchange = async e => { try { await q(sb.from('karyawan').update({ golongan_darah: e.target.value || null }).eq('id', c.karyawan_id)); toast('Golongan darah disimpan'); route(); } catch (er) { toast(errMsg(er), 'err'); } };
    $$('[data-st]').forEach(b => b.onclick = async () => {
      const st = b.dataset.st, label = { ditangguhkan: 'menangguhkan', dicabut: 'mencabut', aktif: 'mengaktifkan kembali' }[st];
      const alasan = prompt('Alasan ' + label + ' Mine Permit ini:'); if (alasan === null) return;
      if (st !== 'aktif' && !alasan.trim()) return toast('Alasan wajib diisi', 'err');
      try { await q(sb.from('kimper').update({ status: st, catatan_status: (st === 'aktif' ? 'Diaktifkan kembali' : st === 'dicabut' ? 'Dicabut' : 'Ditangguhkan') + (alasan.trim() ? ': ' + alasan.trim() : '') }).eq('id', c.id));
        toast('Status diperbarui'); route(); } catch (er) { toast(errMsg(er), 'err'); }
    });
    $('#facc').onsubmit = async e => {
      e.preventDefault(); const f = e.target;
      if (!confirm('Catat Accident ' + f.tingkat.value + ' untuk ' + c.nama + '? Lubangi bulatan di kartu fisik sesuai warnanya.')) return;
      try { await q(sb.from('kimper_accident').insert({ kimper_id: c.id, tingkat: f.tingkat.value, keterangan: f.ket.value || null })); toast('Accident tercatat'); route(); } catch (er) { toast(errMsg(er), 'err'); }
    };
  }
  function fitPreview() {   // perkecil pratinjau kartu agar muat di layar HP
    $$('.scaler').forEach(s => { const card = s.firstElementChild; if (!card) return;
      const cs = getComputedStyle(s.parentElement); const w = s.parentElement.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
      const k = Math.min(1.6, w / card.offsetWidth);
      s.style.width = card.offsetWidth + 'px'; s.style.transform = 'scale(' + k + ')'; s.style.marginBottom = (card.offsetHeight * (k - 1)) + 'px';
      s.style.marginRight = (card.offsetWidth * (k - 1)) + 'px'; });
  }
  window.addEventListener('resize', fitPreview);

  /* ---------- export Excel Mine Permit terpilih ---------- */
  const muatSkrip = src => new Promise((ok, gagal) => { if ([...document.scripts].some(s => s.src === src)) return ok();
    const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => gagal(new Error('Gagal memuat pustaka Excel (cek sinyal)')); document.head.appendChild(s); });
  async function eksporExcel(ids, btn, label) {
    if (!ids.length) return toast('Belum ada Mine Permit yang dipilih', 'err');
    busy(btn, true, 'Menyiapkan Excel…');
    try {
      await muatSkrip('https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js');
      const rows = [];
      for (let i = 0; i < ids.length; i += 100) rows.push(...await q(sb.from('v_mine_permit').select('*').in('id', ids.slice(i, i + 100))));
      rows.sort((a, b) => (a.owner || '').localeCompare(b.owner || '') || (a.perusahaan || '').localeCompare(b.perusahaan || '') || (a.nama || '').localeCompare(b.nama || ''));
      const tg = d => d ? new Date(String(d).length > 10 ? d : d + 'T00:00:00') : null;
      const unit = (r, ak) => (r.unit || []).filter(u => u.akses === ak).map(u => u.nama).join(', ');
      const data = rows.map((r, i) => ({
        'No': i + 1,
        'Nomor Mine Permit': r.nomor,
        'Nomor lama': r.nomor_lama || '',
        'Owner': ownerNm(r.owner),
        'Kategori': r.kategori === 'non_kimper' ? 'Non-KIMPER' : 'KIMPER',
        'Nama': r.nama,
        'NIK': r.nik,
        'Jabatan': r.jabatan || '',
        'Perusahaan': r.perusahaan || '',
        'Subkon': r.subkon || '',
        'Akses kartu': r.kategori === 'non_kimper' ? '' : (r.akses_kartu === 'RESTRICTED' ? 'RESTRICTED' : 'FULL ACCESS'),
        'Unit FULL (F)': unit(r, 'F'),
        'Unit RESTRICTED (R)': unit(r, 'R'),
        'SIM': r.sim_jenis || '',
        'No. SIM': r.sim_nomor || '',
        'SIM berlaku s/d': tg(r.sim_berlaku),
        'Gol. darah': r.golongan_darah || '',
        'Tgl terbit': tg(r.tgl_terbit),
        'Berlaku s/d': tg(r.berlaku_sampai),
        'Status': r.status,
        'Diperpanjang (x)': r.perpanjangan_ke || 0,
        'Telat perpanjang (x)': r.telat_perpanjang_ke || 0,
        'Pelanggaran': +r.jml_pelanggaran || 0,
        'Dicetak': r.dicetak_at ? tg(r.dicetak_at) : 'Belum',
        'ID QR': (r.token_qr || '').slice(0, 12).toUpperCase()
      }));
      const ws = XLSX.utils.json_to_sheet(data, { cellDates: true, dateNF: 'dd-mm-yyyy' });
      const kol = Object.keys(data[0] || { No: 1 });
      ws['!cols'] = kol.map(k => ({ wch: Math.min(45, Math.max(k.length, ...data.map(d => String(d[k] instanceof Date ? '00-00-0000' : d[k] ?? '').length)) + 2) }));
      ws['!autofilter'] = { ref: XLSX.utils.encode_range({ s: { r: 0, c: 0 }, e: { r: data.length, c: kol.length - 1 } }) };
      ws['!freeze'] = { xSplit: 0, ySplit: 1 };
      const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'Mine Permit');
      const n = new Date(), p2 = x => String(x).padStart(2, '0');
      XLSX.writeFile(wb, 'Mine_Permit_' + (label || 'terpilih') + '_' + n.getFullYear() + p2(n.getMonth() + 1) + p2(n.getDate()) + '_' + p2(n.getHours()) + p2(n.getMinutes()) + '.xlsx', { cellDates: true });
      toast(rows.length + ' Mine Permit diexport ke Excel');
    } catch (e) { toast(errMsg(e), 'err'); }
    busy(btn, false);
  }

  /* ---------- antrean cetak: kartu baru terbit / diperpanjang / pindah owner ---------- */
  async function hitungAntrean() {
    const el = $('#antreN'); if (!el || !isShe()) return;
    try { const { count } = await sb.from('kimper').select('id', { count: 'exact', head: true }).eq('antre_cetak', true); el.textContent = count || ''; } catch (e) { /* offline */ }
    const kn = $('#komN'); if (kn) try { const st = isShe() ? ['diajukan', 'perbaikan_dikirim'] : ['perlu_perbaikan'];
      const { count } = await sb.from('kom').select('id', { count: 'exact', head: true }).in('status', st); kn.textContent = count || ''; } catch (e) { /* offline */ }
    const g = $('#gudN'); if (g) try { const { data } = await sb.from('v_gudang_stok').select('stok,minimum,jenis').eq('aktif', true).eq('jenis', 'habis_pakai');
      const n = (data || []).filter(b => +b.stok < +b.minimum).length; g.textContent = n || ''; g.title = n ? n + ' barang di bawah minimum' : ''; } catch (e) { /* offline */ }
  }
  async function viewAntrean(v, params) {
    if (!isShe()) { v.innerHTML = '<div class="empty">Khusus tim SHE.</div>'; return; }
    const own = params.get('own') || '';
    let qy = sb.from('v_mine_permit').select('id,nomor,status,berlaku_sampai,kategori,owner,nama,nik,jabatan,perusahaan,foto_path,antre_cetak_alasan,antre_cetak_sejak,cetak_ke').eq('antre_cetak', true).order('antre_cetak_sejak', { ascending: true }).limit(500);
    if (own) qy = qy.eq('owner', own);
    const rows = await q(qy);
    const urls = await fotoUrls(rows.map(r => r.foto_path));
    v.innerHTML = '<div class="page-head"><div><h1>Antrean cetak</h1><div class="muted">Mine Permit yang baru terbit, diperpanjang, atau pindah owner dan belum dicetak. Setelah dicetak &amp; ditandai, otomatis keluar dari antrean.</div></div>' +
      '<div class="actions"><select id="aown"><option value="">Semua owner</option>' + ownerList().map(o => '<option value="' + esc(o.kode) + '"' + (o.kode === own ? ' selected' : '') + '>' + esc(o.singkat) + '</option>').join('') + '</select></div></div>' +
      (rows.length ? '<div class="list-head"><label class="cek"><input type="checkbox" id="semua" checked> Pilih semua (' + rows.length + ')</label><span class="muted small" id="ainfo"></span></div>' +
        '<div class="mp-list">' + rows.map(r => '<div class="mp-row"><input type="checkbox" class="pick apick" value="' + r.id + '" checked aria-label="Pilih ' + esc(r.nama) + '">' +
          '<a class="mp-link" href="#/mp/' + r.id + '"><span class="mp-foto">' + (urls[r.foto_path] ? '<img src="' + esc(urls[r.foto_path]) + '" alt="" loading="lazy">' : '') + '</span>' +
          '<span class="mp-main"><b>' + esc(r.nama) + '</b><small>' + esc(r.nomor) + ' · ' + esc(r.perusahaan || '') + (r.kategori === 'non_kimper' ? ' · Non-KIMPER' : '') + '</small>' +
          '<small class="muted">' + esc(r.antre_cetak_alasan || '') + ' · ' + tgl(r.antre_cetak_sejak) + (r.cetak_ke ? ' · cetak ulang' : '') + (r.status !== 'aktif' ? ' · status ' + esc(r.status) : '') + '</small></span>' +
          '<span class="mp-side">' + ownBadge(r.owner) + '</span></a></div>').join('') + '</div>' +
        '<div class="printbar antre-bar"><span id="ainfo2"></span><button class="btn primary" id="acetak">Cetak terpilih</button><button class="btn" id="axls">Export Excel</button><button class="btn" id="akeluar">Keluarkan dari antrean</button></div>'
        : '<div class="empty">Antrean cetak kosong. Kartu yang baru terbit, diperpanjang, atau pindah owner otomatis muncul di sini.</div>');
    $('#aown').onchange = e => { location.hash = '#/cetak-antrean' + (e.target.value ? '?own=' + e.target.value : ''); };
    if (!rows.length) return;
    const terpilih = () => $$('.apick').filter(c => c.checked).map(c => c.value);
    const info = () => { const n = terpilih().length, t = n + ' dipilih · ' + Math.ceil(n / KARTU_PER_A4) + ' lembar A4';
      $('#ainfo').textContent = t; $('#ainfo2').textContent = t; $('#semua').checked = n === rows.length; $('#acetak').disabled = $('#akeluar').disabled = $('#axls').disabled = !n; };
    $$('.apick').forEach(c => c.onchange = info); info();
    $('#semua').onchange = e => { $$('.apick').forEach(c => c.checked = e.target.checked); info(); };
    $('#axls').onclick = e => eksporExcel(terpilih(), e.target, 'antrean_cetak');
    $('#acetak').onclick = () => { simpanLokal('antre_pilih', terpilih()); location.hash = '#/cetak?dari=antrean'; };
    $('#akeluar').onclick = async e => {
      const ids = terpilih(); if (!confirm('Keluarkan ' + ids.length + ' Mine Permit dari antrean cetak tanpa mencetak?')) return;
      busy(e.target, true); try { await q(sb.rpc('atur_antrean_cetak', { p_ids: ids, p_masuk: false })); toast('Dikeluarkan dari antrean'); hitungAntrean(); route(); } catch (er) { toast(errMsg(er), 'err'); busy(e.target, false); }
    };
  }

  /* ---------- pindah owner (PT HM <-> PT HK) ---------- */
  function pindahOwner(ids, judul, dariOwner, sesudah) {
    const pilihan = ownerList().filter(o => o.kode !== dariOwner);
    const m = modal('<div class="modal-head"><b>Pindah owner Mine Permit</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div>' +
      '<form id="fpindah"><p>' + esc(judul) + '</p>' +
      '<fieldset><legend>Pindah ke</legend><div class="seg">' + pilihan.map((o, i) => '<label><input type="radio" name="ke" value="' + esc(o.kode) + '"' + (i ? '' : ' checked') + '><span>' + esc(o.nama) + '</span></label>').join('') + '</div></fieldset>' +
      '<label class="lbl">Alasan (opsional)<input name="alasan" placeholder="mis. karyawan pindah ke proyek PT HK"></label>' +
      '<div class="note">ID &amp; QR kartu tetap. Nomor kartu diganti sesuai format owner tujuan (nomor lama tetap bisa dicari), logo/KTT/tanda tangan ikut owner baru, dan kartu aktif otomatis masuk <b>Antrean cetak</b>.</div>' +
      '<div class="actions"><button class="btn primary">Pindahkan</button><button type="button" class="btn ghost" data-x>Batal</button></div></form>');
    $('#fpindah', m).onsubmit = async e => {
      e.preventDefault(); const f = e.target, b = $('button.primary', f); busy(b, true);
      try {
        const r = await q(sb.rpc('pindah_owner_mine_permit', { p_ids: ids, p_owner: f.ke.value, p_alasan: f.alasan.value.trim() || null }));
        m.remove(); if (sesudah) sesudah();
        const lw = r.dilewati || [];
        toast(r.dipindah + ' Mine Permit dipindah ke ' + ownerNm(f.ke.value) + (lw.length ? '. Dilewati: ' + lw.join('; ') : ''), lw.length && !r.dipindah ? 'err' : undefined);
        hitungAntrean(); route();
      } catch (er) { toast(errMsg(er), 'err'); busy(b, false); }
    };
  }

  /* ---------- cetak A4 ---------- */
  async function viewCetak(v, params) {
    const ids = params.get('ids') ? params.get('ids').split(',') : params.get('dari') === 'antrean' ? (bacaLokal('antre_pilih') || []) : [...state.pilih];
    if (!ids.length) { v.innerHTML = '<div class="empty">Belum ada Mine Permit yang dipilih. Centang di daftar Mine Permit.</div>'; return; }
    const rows = [];
    for (let i = 0; i < ids.length; i += 100) rows.push(...await q(sb.from('v_mine_permit').select('*').in('id', ids.slice(i, i + 100))));
    rows.sort((a, b) => ids.indexOf(a.id) - ids.indexOf(b.id));
    const urls = await fotoUrls(rows.map(r => r.foto_path));
    const noFoto = rows.filter(r => !urls[r.foto_path]);
    const sheets = []; for (let i = 0; i < rows.length; i += KARTU_PER_A4) sheets.push(rows.slice(i, i + KARTU_PER_A4));
    v.innerHTML = '<div class="page-head no-print"><div>' + (params.get('dari') === 'antrean' ? '<a href="#/cetak-antrean" class="back">‹ Antrean cetak</a>' : '<a href="#/mp" class="back">‹ Mine Permit</a>') + '<h1>Cetak Mine Permit</h1><div class="muted">' + rows.length + ' kartu · ' + sheets.length + ' lembar A4 tegak (portrait)</div></div>' +
      '<div class="actions"><button class="btn primary" id="print">Cetak / simpan PDF</button></div></div>' +
      '<div class="note no-print">Di jendela cetak pilih <b>kertas A4, orientasi tegak (portrait), skala 100% (jangan "Fit to page"), margin: None</b>, dan centang <b>Background graphics</b>. Tiap kartu dicetak 10 × 8 cm, lipat di garis putus-putus → kartu 5 × 8 cm (depan kiri, belakang kanan).</div>' +
      (noFoto.length ? '<div class="note warn no-print">' + noFoto.length + ' kartu belum punya foto: ' + esc(noFoto.map(r => r.nama).join(', ')) + '</div>' : '') +
      '<div class="print-area">' + sheets.map((s, i) => '<div class="sheet-lbl no-print">Lembar ' + (i + 1) + ' dari ' + sheets.length + '</div><div class="mp-sheet">' + s.map(c => '<div class="cell">' + MPCard.renderCard(c, kartuOpt(c, { foto: urls[c.foto_path] })) +
        (params.get('ids') || params.get('dari') ? '' : '<button class="btn sm danger buang no-print" data-buang="' + c.id + '" title="Keluarkan dari cetakan">×</button>') + '</div>').join('') + '</div>').join('') + '</div>';
    $$('[data-buang]').forEach(b => b.onclick = () => { state.pilih.delete(b.dataset.buang); simpanPilih(); route(); });
    $('#print').onclick = async () => {
      await Promise.all($$('.print-area img').map(i => i.complete ? 0 : new Promise(r => { i.onload = i.onerror = r; })));
      window.print();
      if (confirm('Tandai ' + rows.length + ' Mine Permit ini sudah dicetak?')) {
        try { await q(sb.rpc('tandai_dicetak', { p_ids: rows.map(r => r.id) })); if (!params.get('ids')) { state.pilih.clear(); simpanPilih(); } toast('Ditandai sudah dicetak — keluar dari antrean cetak'); hitungAntrean(); if (params.get('dari') === 'antrean') location.hash = '#/cetak-antrean'; } catch (e) { toast(errMsg(e), 'err'); }
      }
    };
  }

  /* ---------- pengajuan: daftar ---------- */
  async function viewPengajuanList(v, params) {
    const st = params.get('st') || 'proses';
    v.innerHTML = '<div class="page-head"><h1>Pengajuan Mine Permit</h1><div class="actions">' + (isShe() ? '<a class="btn" href="#/ujian">Bank soal ujian</a>' : '') + (canAjukan() ? '<a class="btn primary" href="#/pengajuan/baru">+ Pengajuan baru</a>' : '') + '</div></div>' +
      '<div class="tabs">' + [['proses', 'Dalam proses'], ['uji', 'Ujian (QR)'], ['menunggu_approval', 'Menunggu persetujuan'], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak'], ['semua', 'Semua']].map(([k, t]) => '<a href="#/pengajuan?st=' + k + '"' + (k === st ? ' class="on"' : '') + '>' + t + '</a>').join('') + '</div><div class="printbar no-print" id="qrbar"></div><div id="plist" class="loading">Memuat…</div>';
    let qy = sb.from('kimper_pengajuan').select('id,ujian_token,nomor,jenis,kategori,owner,status,akses_kartu,created_at,updated_at,karyawan:karyawan_id(nama,nik,perusahaan:perusahaan_id(nama))').order('updated_at', { ascending: false }).limit(st === 'uji' || st === 'proses' ? 1000 : 100);
    if (st === 'proses') qy = qy.in('status', ['draft', 'diajukan', 'verifikasi_dok', 'uji']);
    else if (st !== 'semua') qy = qy.eq('status', st);
    const data = await q(qy); const L = $('#plist'); if (!L) return; L.className = '';
    L.innerHTML = data.length ? '<div class="mp-list">' + data.map(p => '<div class="mp-row">' + (bisaQr(p) ? '<input type="checkbox" class="pick" data-qr="' + p.id + '" aria-label="Pilih QR ujian ' + esc(p.karyawan?.nama) + '">' : '') + '<a class="mp-link" href="#/pengajuan/' + p.id + '"><span class="mp-main"><b>' + esc(p.karyawan?.nama) + '</b><small>' + esc(p.nomor) + ' · ' + (p.owner && p.owner !== 'HM' ? '<b>' + esc(ownerNm(p.owner)) + '</b> · ' : '') + (p.kategori === 'non_kimper' ? 'Non-KIMPER · ' : '') + JENIS_P[p.jenis] + ' · ' + esc(p.karyawan?.perusahaan?.nama) + '</small></span>' +
      '<span class="mp-side"><span class="badge pst-' + p.status + '">' + PST[p.status] + '</span>' + (p.akses_kartu === 'RESTRICTED' ? '<span class="badge restr">RESTRICTED</span>' : '') + '<small>' + tgl(p.updated_at) + '</small></span></a></div>').join('') + '</div>'
      : '<div class="empty">Tidak ada pengajuan.</div>';

    // centang → unduh QR ujian (1 orang 1 JPG, dikumpulkan dalam ZIP)
    const siap = data.filter(bisaQr); if (!siap.length) return;
    const bar = $('#qrbar'), kotak = $$('[data-qr]', L);
    bar.innerHTML = '<label class="cek"><input type="checkbox" id="qrsemua"> Pilih semua (' + siap.length + ')</label><button class="btn primary sm" id="qrzip" disabled>Unduh QR ujian (ZIP)</button>';
    const btn = $('#qrzip'), semua = $('#qrsemua');
    const terpilih = () => { const ids = new Set(kotak.filter(c => c.checked).map(c => c.dataset.qr)); return siap.filter(p => ids.has(p.id)); };
    const segar = () => { const n = terpilih().length; btn.disabled = !n; btn.textContent = 'Unduh QR ujian (ZIP)' + (n ? ' — ' + n + ' orang' : ''); semua.checked = n === siap.length; };
    kotak.forEach(c => c.onchange = segar);
    semua.onchange = () => { kotak.forEach(c => c.checked = semua.checked); segar(); };
    btn.onclick = async () => {
      busy(btn, true, 'Membuat QR…');
      try { await Ujian.unduhQr(terpilih()); toast('File ZIP diunduh'); } catch (e) { toast(errMsg(e), 'err'); }
      busy(btn, false); segar();
    };
  }
  const bisaQr = p => canAjukan() && p.status === 'uji' && !!p.ujian_token;

  /* ---------- pengajuan: baru ---------- */
  async function viewPengajuanBaru(v, params) {
    if (!canAjukan()) { v.innerHTML = '<div class="empty">Pengajuan dibuat oleh tim SHE atau PIC SHE kontraktor.</div>'; return; }
    if (isPic() && !picPer()) { v.innerHTML = '<div class="empty">Akun PIC Anda belum terhubung ke perusahaan. Hubungi SPV SHE.</div>'; return; }
    const jenis = params.get('jenis') || 'baru', kat0 = params.get('kat') === 'non_kimper' ? 'non_kimper' : 'kimper';
    let own0 = params.get('own') || 'HM';
    let kr = null, lama = null;
    if (params.get('karyawan')) kr = await q(sb.from('karyawan').select('id,nik,nama,jabatan,perusahaan_id,golongan_darah,perusahaan:perusahaan_id(nama)').eq('id', params.get('karyawan')).single());
    if (params.get('lama')) [lama] = await q(sb.from('v_mine_permit').select('*').eq('id', params.get('lama')));
    if (lama) own0 = lama.owner || 'HM';
    const unitAda = new Map((lama?.unit || []).map(u => [u.kode, u.akses]));
    v.innerHTML = '<div class="page-head"><div><a href="#/pengajuan" class="back">‹ Pengajuan</a><h1>Pengajuan Mine Permit</h1></div></div>' +
      '<form id="fbaru" class="form">' +
      '<fieldset><legend>Owner (pemberi Mine Permit)</legend><div class="seg">' + ownerList().map(o => '<label><input type="radio" name="own" value="' + esc(o.kode) + '"' + (o.kode === own0 ? ' checked' : '') + (lama ? ' disabled' : '') + '><span>' + esc(o.nama) + '</span></label>').join('') + '</div>' +
        (lama ? '<p class="muted small">Mengikuti owner kartu lama.</p>' : '<p class="muted small">Satu karyawan boleh punya Mine Permit dari masing-masing owner.</p>') + '</fieldset>' +
      '<fieldset><legend>Kategori Mine Permit</legend><div class="seg">' +
        '<label><input type="radio" name="kat" value="kimper"' + (kat0 === 'kimper' ? ' checked' : '') + '><span>KIMPER (mengoperasikan unit)</span></label>' +
        '<label><input type="radio" name="kat" value="non_kimper"' + (kat0 === 'non_kimper' ? ' checked' : '') + '><span>Non-KIMPER (tidak mengoperasikan unit)</span></label></div></fieldset>' +
      '<fieldset><legend>Jenis pengajuan</legend><div class="seg">' + Object.entries(JENIS_P).map(([k, t]) => '<label><input type="radio" name="jenis" value="' + k + '"' + (k === jenis ? ' checked' : '') + '><span>' + t + '</span></label>').join('') + '</div>' +
      (lama ? '<p class="muted small">Mine Permit lama: <b>' + esc(lama.nomor) + '</b>' + (jenis === 'perpanjangan' ? ' — nomor & QR tetap sama setelah diperpanjang.' : '') + '</p>' : '') +
      '<div class="jenis-info"></div></fieldset>' +
      '<fieldset><legend>Karyawan</legend><div id="krpick">' + (kr ? krChip(kr) : '') + '</div>' +
      (kr ? '' : '<input type="search" id="krcari" placeholder="Ketik nama atau NIK karyawan…" autocomplete="off"><div id="krhasil" class="suggest"></div>' +
        '<details id="krbaru"><summary>Karyawan belum terdaftar? Tambah baru</summary><div class="grid2">' +
        '<label class="lbl">NIK<input name="nik"></label><label class="lbl">Nama lengkap<input name="nama"></label>' +
        '<label class="lbl">Perusahaan<select name="perusahaan_id"><option value="">— pilih —</option>' + (isPic() ? [picPer()] : state.perusahaan).map(p => '<option value="' + p.id + '"' + (isPic() ? ' selected' : '') + '>' + esc(p.nama) + '</option>').join('') + '</select></label>' +
        '<label class="lbl">Jabatan<input name="jabatan"></label>' +
        '<label class="lbl">Subkon / vendor (keterangan)<input name="subkon" placeholder="boleh kosong"></label>' +
        '<label class="lbl">Gol. darah<select name="gd"><option value="">—</option>' + ['A', 'B', 'AB', 'O', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'].map(g => '<option>' + g + '</option>').join('') + '</select></label>' +
        '</div></details>') + '</fieldset>' +
      '<fieldset class="kim-only"><legend>SIM</legend><p class="muted small" style="margin:0 0 .4rem">Wajib untuk <b>FULL ACCESS</b> bila unit mensyaratkan SIM. Untuk <b>RESTRICTED</b> boleh dikosongkan.</p><div class="grid3">' +
        '<label class="lbl">Golongan<select name="sim_jenis"><option value="">— tidak ada —</option>' + ['A', 'B I', 'B I Umum', 'B II', 'B II Umum', 'C'].map(s => '<option' + (s === lama?.sim_jenis ? ' selected' : '') + '>' + s + '</option>').join('') + '</select></label>' +
        '<label class="lbl">Nomor SIM<input name="sim_nomor" inputmode="numeric" value="' + esc(lama?.sim_nomor || '') + '"></label>' +
        '<label class="lbl">Berlaku sampai<input type="date" name="sim_berlaku" value="' + esc(lama?.sim_berlaku || '') + '"></label></div></fieldset>' +
      '<fieldset class="kim-only"><legend>Akses Mine Permit</legend><div class="seg">' +
        '<label><input type="radio" name="akses" value="FULL"' + (lama?.akses_kartu !== 'RESTRICTED' ? ' checked' : '') + '><span class="full-t">FULL ACCESS</span></label>' +
        '<label><input type="radio" name="akses" value="RESTRICTED"' + (lama?.akses_kartu === 'RESTRICTED' ? ' checked' : '') + '><span class="restr-t">RESTRICTED</span></label></div></fieldset>' +
      '<fieldset class="kim-only"><legend>Unit yang diajukan</legend><p class="muted small">Centang unit, lalu pilih kode akses: <b>F</b> = full access, <b>R</b> = restricted.' + (lama ? ' Unit di kartu lama sudah tercentang.' : '') + '</p><div class="units-pick">' +
        state.jenisUnit.map(u => '<div class="up"><label><input type="checkbox" name="u" value="' + u.kode + '"' + (unitAda.has(u.kode) ? ' checked' : '') + '> ' + esc(u.nama) + (u.sim_min ? ' <small class="muted">(SIM ' + u.sim_min + ')</small>' : '') + '</label>' +
          '<span class="fr"><label><input type="radio" name="a_' + u.kode + '" value="F"' + (unitAda.get(u.kode) !== 'R' ? ' checked' : '') + '>F</label><label><input type="radio" name="a_' + u.kode + '" value="R"' + (unitAda.get(u.kode) === 'R' ? ' checked' : '') + '>R</label></span></div>').join('') +
      '</div></fieldset>' +
      '<label class="lbl">Catatan<textarea name="catatan" rows="2"></textarea></label>' +
      '<div class="actions"><button class="btn primary" id="simpanbaru">Simpan pengajuan</button></div></form>';
    let pilihKr = kr;
    const infoJenis = () => {
      const nk = $('#fbaru').kat.value === 'non_kimper';
      $$('#fbaru .kim-only').forEach(x => x.hidden = nk);
      const tu = $('#fbaru input[name=jenis][value=tambah_unit]'); if (tu) { tu.closest('label').hidden = nk; if (nk && tu.checked) $('#fbaru input[name=jenis][value=baru]').checked = true; }
      const jn = $('#fbaru').jenis.value, box = $('#fbaru .jenis-info');
      const lewat = lama ? Math.round((new Date(new Date().toDateString()) - new Date(lama.berlaku_sampai + 'T00:00:00')) / 864e5) : 0;
      box.innerHTML = jn === 'perpanjangan'
          ? '<div class="note ok"><b>Perpanjangan cukup ujian teori' + (nk ? ' (General Induksi)' : '') + '.</b> Tidak perlu unggah dokumen, berapa lama pun kartu sudah habis' + (lewat > 0 ? ' (kartu ini habis ' + lewat + ' hari lalu — tercatat telat perpanjang)' : '') + '. Nomor & ID kartu tetap. Peserta ujian scan QR di HP-nya (tanpa akun) seperti pengajuan baru.</div>'
        : jn === 'tambah_unit' ? '<div class="note ok"><b>Tambah unit:</b> wajib <b>surat keterangan kompetensi</b> untuk unit yang ditambahkan, lalu ujian teori.</div>'
        : nk ? '<div class="note ok"><b>Mine Permit non-KIMPER:</b> untuk karyawan yang tidak mengoperasikan unit. Syarat: KTP & pas foto, lalu <b>ujian General Induksi</b> (scan QR, nilai minimal 70).</div>' : '';
    };
    $$('#fbaru input[name=jenis], #fbaru input[name=kat]').forEach(r => r.onchange = infoJenis); infoJenis();
    // karyawan owner sendiri (PT HM / PT HK) → owner Mine Permit otomatis mengikuti perusahaannya
    const ownDariPer = pid => { const kd = (state.perusahaan.find(x => x.id === +pid) || {}).kode; const fb = $('#fbaru');
      if (!fb || !kd || !(state.owners || MPCard.OWN)[kd]) return; const r = $$('input[name=own]', fb).find(x => x.value === kd && !x.disabled); if (r) r.checked = true; };
    const perSel = $('#fbaru select[name=perusahaan_id]'); if (perSel) perSel.addEventListener('change', () => ownDariPer(perSel.value));
    if (kr) ownDariPer(kr.perusahaan_id);
    const cari = $('#krcari');
    if (cari) {
      let t; cari.oninput = () => { clearTimeout(t); t = setTimeout(async () => {
        const s = cari.value.replace(/[%,()]/g, ' ').trim(); if (s.length < 2) { $('#krhasil').innerHTML = ''; return; }
        const r = await q(sb.from('karyawan').select('id,nik,nama,jabatan,perusahaan_id,perusahaan:perusahaan_id(nama)').or('nama.ilike.%' + s + '%,nik.ilike.%' + s + '%').eq('aktif', true).match(isPic() ? { perusahaan_id: state.profile.perusahaan_id } : {}).limit(8));
        $('#krhasil').innerHTML = r.map(k => '<button type="button" data-k=\'' + esc(JSON.stringify(k)) + '\'>' + esc(k.nama) + ' <small>' + esc(k.nik) + ' · ' + esc(k.perusahaan?.nama) + '</small></button>').join('') || '<div class="muted small">Tidak ditemukan — tambah karyawan baru di bawah.</div>';
        $$('#krhasil [data-k]').forEach(b => b.onclick = async () => {
          pilihKr = JSON.parse(b.dataset.k); $('#krpick').innerHTML = krChip(pilihKr); $('#krhasil').innerHTML = ''; cari.value = ''; $('#krbaru').open = false; ownDariPer(pilihKr.perusahaan_id);
          // otomatis isi dari Mine Permit terakhir orang ini
          const [last] = await q(sb.from('v_mine_permit').select('*').eq('karyawan_id', pilihKr.id).eq('kategori', $('#fbaru').kat.value).eq('owner', $('#fbaru').own.value).order('berlaku_sampai', { ascending: false }).limit(1));
          if (last) { lama = last; const f = $('#fbaru'); f.sim_jenis.value = last.sim_jenis || ''; f.sim_nomor.value = last.sim_nomor || ''; f.sim_berlaku.value = last.sim_berlaku || '';
            toast('Data SIM diisi dari Mine Permit terakhir ' + last.nomor); }
        });
      }, 250); };
    }
    $('#fbaru').onsubmit = async e => {
      e.preventDefault(); const f = e.target, b = $('#simpanbaru');
      if (isPic() && pilihKr && pilihKr.perusahaan_id !== state.profile.perusahaan_id) return toast('Karyawan ini bukan dari ' + picPer().nama, 'err');
      const kat = f.kat.value;
      const units = kat === 'non_kimper' ? [] : $$('input[name=u]:checked', f).map(c => ({ jenis_unit: c.value, akses: (f['a_' + c.value].value || 'F') }));
      if (kat === 'kimper' && !units.length) return toast('Pilih minimal satu unit', 'err');
      busy(b, true);
      try {
        let kid = pilihKr?.id;
        if (!kid) {
          if (!f.nik.value.trim() || !f.nama.value.trim() || !f.perusahaan_id.value) throw new Error('Pilih karyawan, atau isi NIK, nama, dan perusahaan karyawan baru');
          // NIK sudah terdaftar (mis. pernah diajukan & ditolak) → pakai data karyawan itu, jangan buat baru
          const [ada] = await q(sb.from('karyawan').select('id,nik,nama,jabatan,perusahaan_id,perusahaan:perusahaan_id(nama)').eq('nik', f.nik.value.trim()).limit(1));
          if (ada) {
            if (isPic() && ada.perusahaan_id !== state.profile.perusahaan_id) throw new Error('NIK ' + ada.nik + ' sudah terdaftar di perusahaan lain. Hubungi tim SHE.');
            pilihKr = ada; $('#krpick').innerHTML = krChip(ada); $('#krbaru').open = false; ownDariPer(ada.perusahaan_id);
            busy(b, false);
            return toast('NIK ' + ada.nik + ' sudah terdaftar atas ' + ada.nama + ' (' + (ada.perusahaan?.nama || '') + '). Karyawan ini sudah dipilih — periksa, lalu tekan Simpan pengajuan lagi.');
          }
          const k = await q(sb.from('karyawan').insert({ nik: f.nik.value.trim(), nama: f.nama.value.trim().toUpperCase(), perusahaan_id: +f.perusahaan_id.value, jabatan: f.jabatan.value.trim().toUpperCase() || null,
            subkon: f.subkon.value.trim() || null, golongan_darah: f.gd.value || null, aktif: true }).select('id').single());
          kid = k.id;
        }
        const jn = f.jenis.value;
        const p = await q(sb.from('kimper_pengajuan').insert({ karyawan_id: kid, jenis: jn, kimper_lama_id: jn !== 'baru' && lama ? lama.id : null,
          kategori: kat, owner: jn !== 'baru' && lama ? (lama.owner || 'HM') : (f.own.value || 'HM'),
          sim_jenis: kat === 'kimper' ? f.sim_jenis.value || null : null, sim_nomor: kat === 'kimper' ? f.sim_nomor.value.trim() || null : null, sim_berlaku: kat === 'kimper' ? f.sim_berlaku.value || null : null,
          akses_kartu: kat === 'kimper' ? f.akses.value : 'FULL', catatan: f.catatan.value || null, status: 'draft', dibuat_oleh: state.user.id }).select('id').single());
        if (units.length) await q(sb.from('kimper_pengajuan_unit').insert(units.map(u => ({ ...u, pengajuan_id: p.id }))));
        toast('Pengajuan tersimpan'); location.hash = '#/pengajuan/' + p.id;
      } catch (er) { toast(errMsg(er), 'err'); busy(b, false); }
    };
  }
  const krChip = k => '<div class="chip"><b>' + esc(k.nama) + '</b> <small>' + esc(k.nik) + ' · ' + esc(k.perusahaan?.nama || '') + (k.jabatan ? ' · ' + esc(k.jabatan) : '') + '</small></div>';

  /* ---------- pengajuan: detail & alur ---------- */
  const ALUR = ['draft', 'diajukan', 'verifikasi_dok', 'uji', 'menunggu_approval', 'disetujui'];
  async function viewPengajuan(v, id) {
    const p = await q(sb.from('kimper_pengajuan').select('*,karyawan:karyawan_id(id,nik,nama,jabatan,golongan_darah,foto_path,foto_asli_path,foto_status,foto_zoom,foto_x,foto_y,perusahaan:perusahaan_id(nama))').eq('id', id).single());
    const [units, docs, kurang, aturan] = await Promise.all([
      q(sb.from('kimper_pengajuan_unit').select('id,jenis_unit,akses,nilai_teori,nilai_praktik,lulus,catatan').eq('pengajuan_id', id)),
      q(sb.from('kimper_dokumen').select('id,syarat_kode,path,status,catatan').eq('pengajuan_id', id)),
      q(sb.rpc('kimper_kekurangan', { p_id: id })),
      sb.rpc('kimper_aturan', { p_id: id }).then(r => r.data || null)
    ]);
    const k = p.karyawan, juMap = Object.fromEntries(state.jenisUnit.map(u => [u.kode, u]));
    const adaBerat = units.some(u => ['berat', 'khusus'].includes(juMap[u.jenis_unit]?.kelas));
    const nkP = p.kategori === 'non_kimper';
    const syarat = state.syarat.filter(s => (s.berlaku_untuk === 'semua' || (s.berlaku_untuk === 'berat' && adaBerat)) && !(nkP && ['KOMPETENSI', 'SERTOP', 'SIM'].includes(s.kode)));
    const docBy = Object.fromEntries(docs.map(d => [d.syarat_kode, d]));
    const fotoU = await fotoUrl(k.foto_path);
    const final = ['disetujui', 'ditolak'].includes(p.status);
    const perp = p.jenis === 'perpanjangan';
    const wajibDok = new Set(aturan?.dokumen || state.syarat.filter(s => s.wajib).map(s => s.kode));
    const telat = !!aturan?.telat;
    const infoAturan = perp
        ? '<div class="note ok"><b>Perpanjangan: cukup ujian teori.</b> Dokumen tidak wajib — unggah hanya bila ada perubahan (mis. SIM baru).' + (telat ? ' Kartu lama habis ' + (aturan?.hari_lewat || p.telat_hari || '?') + ' hari sebelum diajukan — tercatat telat perpanjang.' : '') + '</div>'
      : p.jenis === 'tambah_unit' ? '<div class="note ok"><b>Tambah unit:</b> cukup <b>surat keterangan kompetensi</b> untuk unit yang ditambahkan, lalu ujian teori.</div>' : '';
    const picBoleh = isPic() && ['draft', 'diajukan', 'verifikasi_dok'].includes(p.status);
    const bisaFoto = (isShe() && !final) || picBoleh;
    const idx = ALUR.indexOf(p.status);
    const nl = state.setting.kimper_nilai_lulus || {};
    v.innerHTML = '<div class="page-head"><div><a href="#/pengajuan" class="back">‹ Pengajuan</a><h1>' + esc(k.nama) + '</h1><div class="muted">' + esc(p.nomor) + ' · <b>' + esc(ownerNm(p.owner)) + '</b> · ' + (nkP ? '<b>Non-KIMPER</b> · ' : '') + JENIS_P[p.jenis] + ' · ' + esc(k.perusahaan?.nama) + ' · NIK ' + esc(k.nik) + '</div></div>' +
      '<span class="badge pst-' + p.status + '">' + PST[p.status] + '</span>' + (telat ? ' <span class="badge st-dicabut">Telat perpanjang</span>' : '') + '</div>' +
      (p.status === 'ditolak' ? '<div class="note err">Ditolak: ' + esc(p.alasan_tolak) + '</div>' : '') +
      '<ol class="stepper">' + ALUR.map((s, i) => '<li class="' + (i < idx || p.status === 'disetujui' ? 'done' : i === idx ? 'now' : '') + '">' + PST[s] + '</li>').join('') + '</ol>' +
      '<div class="detail-grid"><section>' +
        '<div class="box"><h3>Pas foto Mine Permit</h3><div class="foto-row"><span class="thumb lg">' + (fotoU ? '<img src="' + esc(fotoU) + '" alt="">' : '') + '</span><div>' +
          (k.foto_path ? '<p class="small">' + ({ otomatis: 'Diatur otomatis dari wajah.', manual: 'Diatur manual.', resolusi_rendah: 'Foto kecil — hasil cetak kurang tajam.', wajah_tidak_terdeteksi: 'Wajah tidak terdeteksi — cek posisi.', kepala_terpotong: 'Kepala terpotong — sebaiknya foto ulang.', perlu_diganti: 'Foto wajib diganti.' }[k.foto_status] || '') + '</p>' : '<p class="small warn">Belum ada foto.</p>') +
          (bisaFoto ? '<button class="btn sm" id="pfoto">' + (k.foto_path ? 'Ganti / atur foto' : 'Ambil / unggah foto') + '</button>' : '') + '</div></div></div>' +
        '<div class="box"><h3>Data pengajuan</h3><dl>' +
          (nkP ? '' : '<dt>Akses</dt><dd>' + ((isShe() && !final) || (isPic() && p.status === 'draft') ? '<select id="pakses"><option' + (p.akses_kartu === 'FULL' ? ' selected' : '') + ' value="FULL">FULL ACCESS</option><option' + (p.akses_kartu === 'RESTRICTED' ? ' selected' : '') + ' value="RESTRICTED">RESTRICTED</option></select>' : esc(p.akses_kartu)) + '</dd>') +
          (nkP ? '' : '<dt>SIM</dt><dd>' + esc(p.sim_jenis || '-') + ' · ' + esc(p.sim_nomor || '-') + ' · s/d ' + tgl(p.sim_berlaku) + '</dd>') +
          '<dt>Gol. darah</dt><dd>' + esc(k.golongan_darah || '-') + '</dd>' +
          (p.catatan ? '<dt>Catatan</dt><dd>' + esc(p.catatan) + '</dd>' : '') +
          (p.kimper_id ? '<dt>Mine Permit</dt><dd><a href="#/mp/' + p.kimper_id + '">Lihat Mine Permit ›</a></dd>' : '') + '</dl></div>' +
        '<div class="box"><h3>Dokumen persyaratan</h3>' + infoAturan + '<ul class="docs">' + syarat.map(s => { const d = docBy[s.kode];
          return '<li><div><b>' + esc(s.nama) + '</b>' + (!s.wajib ? ' <small class="muted">(bila perlu)</small>' : wajibDok.has(s.kode) ? '' : ' <small class="muted">(tidak wajib)</small>') + '<br><small class="doc-st ' + (d?.status || 'belum') + '">' + ({ diunggah: 'Diunggah — menunggu diperiksa', valid: 'Valid', tidak_valid: 'Tidak valid' + (d?.catatan ? ': ' + esc(d.catatan) : '') }[d?.status] || 'Belum diunggah') + '</small></div>' +
            '<div class="doc-act">' + (d?.path ? '<button class="btn sm ghost" data-lihat="' + esc(d.path) + '">Lihat</button>' : '') +
            (picBoleh && d?.status !== 'valid' ? '<label class="btn sm">' + (d ? 'Ganti' : 'Unggah') + '<input type="file" accept="image/*,application/pdf" hidden data-up="' + s.kode + '"></label>' : '') +
            (isShe() && !final ? (s.kode === 'FOTO' && k.foto_path ? '<button class="btn sm" data-pakaifoto="' + s.kode + '">Pakai pas foto</button>' : '') + '<label class="btn sm">Unggah<input type="file" accept="image/*,application/pdf" hidden data-up="' + s.kode + '"></label>' +
              (d && d.status !== 'valid' ? '<button class="btn sm ok" data-valid="' + d.id + '">Valid</button>' : '') + (d && d.status !== 'tidak_valid' ? '<button class="btn sm danger" data-tdk="' + d.id + '">Tidak valid</button>' : '') : '') + '</div></li>'; }).join('') + '</ul></div>' +
      '</section><section>' +
        (nkP ? '' : '<div class="box"><h3>Unit & hasil</h3><p class="muted small">Lulus bila nilai ujian teori ≥ ' + (nl.teori ?? 70) + (aturan && !aturan.kompetensi ? ' (perpanjangan: cukup ujian teori).' : ' dan <b>surat pernyataan kompetensi</b> valid (pengganti uji praktik).') + ' Kode akses: F = full, R = restricted.</p><table class="tbl"><thead><tr><th>Unit</th><th>Akses</th><th>Nilai teori</th><th>Hasil</th></tr></thead><tbody>' +
          units.map(u => '<tr data-uid="' + u.id + '"><td>' + esc(juMap[u.jenis_unit]?.nama || u.jenis_unit) + '</td>' +
            (isShe() && !final ? '<td><select data-f="akses"><option' + (u.akses === 'F' ? ' selected' : '') + '>F</option><option' + (u.akses === 'R' ? ' selected' : '') + '>R</option></select></td>' : '<td>' + u.akses + '</td>') +
            '<td>' + (u.nilai_teori ?? '<span class="muted">dari ujian</span>') + '</td>' +
            '<td>' + (u.lulus === true ? '<span class="badge st-aktif">Lulus</span>' : u.lulus === false ? '<span class="badge st-dicabut">Tidak lulus</span>' : '<span class="muted">—</span>') + '</td></tr>').join('') + '</tbody></table></div>') +
        '<div class="box"><h3>Kelengkapan</h3><div id="kurang">' + ((kurang || []).length ? '<ul class="plain warn-list">' + kurang.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p class="ok-t">Semua syarat lengkap.</p>') + '</div></div>' +
        '<div class="box" id="ujianbox"><h3>Ujian teori</h3><p class="muted small">Memuat…</p></div>' +
        '<div class="box"><h3>Tindakan</h3><div class="actions" id="pact"></div></div>' +
      '</section></div>';

    // tombol alur
    const act = $('#pact'); const btns = [];
    if ((isShe() || isPic()) && p.status === 'draft') btns.push(['diajukan', isPic() ? 'Kirim ke SHE HM' : 'Ajukan', 'primary']);
    if (isShe() && p.status === 'diajukan') btns.push(['verifikasi_dok', perp ? 'Mulai periksa data perpanjangan' : 'Mulai verifikasi dokumen', 'primary']);
    if (isShe() && p.status === 'verifikasi_dok') btns.push(['uji', perp ? '✓ Data sesuai → buka ujian teori' : '✓ Setujui dokumen → buka ujian teori', 'primary']);
    if (isShe() && p.status === 'uji' && (nkP || units.some(u => u.lulus))) btns.push(['menunggu_approval', 'Kirim ke SPV untuk persetujuan', 'primary']);
    if (canApprove() && p.status === 'menunggu_approval') btns.push(['disetujui', p.jenis === 'perpanjangan' ? 'LULUS — setujui & perpanjang' : 'LULUS — terbitkan Mine Permit', 'primary'], ['tidaklulus', 'TIDAK LULUS', 'danger']);
    if (isShe() && !final) btns.push(['ditolak', 'Tolak', 'danger']);
    if (p.status === 'disetujui' && p.kimper_id) btns.push(['lihat', 'Buka Mine Permit', 'primary'], ['cetak', 'Cetak', '']);
    act.innerHTML = btns.map(([s, t, c]) => '<button class="btn ' + c + '" data-go="' + s + '">' + t + '</button>').join('') || '<span class="muted">Tidak ada tindakan untuk peran Anda.</span>';
    Ujian.kotakPermohonan($('#ujianbox'), p, isShe()).catch(e => { const b = $('#ujianbox'); if (b) b.innerHTML = '<h3>Ujian teori</h3><p class="err small">' + esc(errMsg(e)) + '</p>'; });
    $$('[data-go]', act).forEach(b => b.onclick = async () => {
      const s = b.dataset.go;
      if (s === 'lihat') return location.hash = '#/mp/' + p.kimper_id;
      if (s === 'cetak') return location.hash = '#/cetak?ids=' + p.kimper_id;
      try {
        if (s === 'hapus') { if (!confirm('Hapus draft pengajuan ini?')) return; await q(sb.from('kimper_pengajuan').delete().eq('id', id)); location.hash = '#/pengajuan'; return; }
        const upd = { status: s === 'tidaklulus' ? 'ditolak' : s };
        if (s === 'tidaklulus') { const a = prompt('Catatan tidak lulus:', 'Tidak lulus ujian Mine Permit'); if (!a) return; upd.alasan_tolak = a; }
        if (s === 'ditolak') { const a = prompt('Alasan penolakan:'); if (!a) return; upd.alasan_tolak = a; }
        if (s === 'uji' && !confirm('Semua dokumen sudah diperiksa dan disetujui? QR ujian teori akan dibuat.')) return;
        if (s === 'disetujui' && !confirm('Setujui pengajuan ini?')) return;
        busy(b, true); await q(sb.from('kimper_pengajuan').update(upd).eq('id', id));
        toast(s === 'disetujui' ? 'Disetujui — Mine Permit terbit' : 'Status: ' + PST[s]); route();
      } catch (er) { toast(errMsg(er), 'err'); busy(b, false); }
    });
    if ($('#pfoto')) $('#pfoto').onclick = () => FotoEditor.open({ karyawan: k, sb, onSaved: () => route() });
    if ($('#pakses')) $('#pakses').onchange = async e => { try { await q(sb.from('kimper_pengajuan').update({ akses_kartu: e.target.value }).eq('id', id)); toast('Akses diperbarui'); } catch (er) { toast(errMsg(er), 'err'); } };
    $$('tr[data-uid] [data-f]').forEach(inp => inp.onchange = async () => {
      const tr = inp.closest('tr'), val = inp.dataset.f === 'akses' ? inp.value : (inp.value === '' ? null : +inp.value);
      try {
        const r = await q(sb.from('kimper_pengajuan_unit').update({ [inp.dataset.f]: val }).eq('id', tr.dataset.uid).select('lulus').single());
        tr.lastElementChild.innerHTML = r.lulus === true ? '<span class="badge st-aktif">Lulus</span>' : r.lulus === false ? '<span class="badge st-dicabut">Tidak lulus</span>' : '<span class="muted">—</span>';
        const k2 = await q(sb.rpc('kimper_kekurangan', { p_id: id }));
        const kb = $('#kurang'); if (kb) kb.innerHTML = (k2 || []).length ? '<ul class="plain warn-list">' + k2.map(x => '<li>' + esc(x) + '</li>').join('') + '</ul>' : '<p class="ok-t">Semua syarat lengkap.</p>';
      } catch (er) { toast(errMsg(er), 'err'); }
    });
    $$('[data-up]').forEach(inp => inp.onchange = async () => {
      const file = inp.files[0]; if (!file) return; const kode = inp.dataset.up;
      const ext = (file.name.split('.').pop() || 'jpg').toLowerCase(); const path = id + '/' + kode + '-' + Date.now() + '.' + ext;
      try { await q(sb.storage.from('kimper').upload(path, file, { contentType: file.type || undefined }));
        await simpanDok(kode, path, 'diunggah', docBy[kode]); toast('Dokumen diunggah'); route(); } catch (er) { toast(errMsg(er), 'err'); }
    });
    $$('[data-pakaifoto]').forEach(b => b.onclick = async () => { try { await simpanDok('FOTO', 'foto:' + k.foto_path, 'valid', docBy.FOTO); toast('Pas foto dipakai sebagai dokumen'); route(); } catch (er) { toast(errMsg(er), 'err'); } });
    $$('[data-valid]').forEach(b => b.onclick = async () => { try { await q(sb.from('kimper_dokumen').update({ status: 'valid', catatan: null, diperiksa_oleh: state.user.id, diperiksa_at: new Date().toISOString() }).eq('id', b.dataset.valid)); route(); } catch (er) { toast(errMsg(er), 'err'); } });
    $$('[data-tdk]').forEach(b => b.onclick = async () => { const c = prompt('Kenapa tidak valid?'); if (c === null) return; try { await q(sb.from('kimper_dokumen').update({ status: 'tidak_valid', catatan: c, diperiksa_oleh: state.user.id, diperiksa_at: new Date().toISOString() }).eq('id', b.dataset.tdk)); route(); } catch (er) { toast(errMsg(er), 'err'); } });
    async function simpanDok(kode, path, status, ada) {
      const row = { pengajuan_id: id, syarat_kode: kode, path, status, catatan: null };
      if (status === 'valid') { row.diperiksa_oleh = state.user.id; row.diperiksa_at = new Date().toISOString(); }
      if (ada) await q(sb.from('kimper_dokumen').update(row).eq('id', ada.id)); else await q(sb.from('kimper_dokumen').insert(row));
    }
  }
  // lihat dokumen
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-lihat]'); if (!b) return;
    const p = b.dataset.lihat;
    const u = p.startsWith('foto:') ? await fotoUrl(p.slice(5)) : await fotoUrl(p, 'kimper');
    if (u) window.open(u, '_blank'); else toast('Dokumen tidak bisa dibuka', 'err');
  });

  /* ---------- akun pemakai (SPV / Admin) ---------- */
  const PERAN = [['staff_she', 'Staff SHE HM — bawahan SPV SHE: proses pengajuan, dokumen, uji, foto, cetak, scan'], ['pic_kontraktor', 'PIC SHE Kontraktor — mengajukan Mine Permit karyawan & commissioning unit perusahaannya'], ['pic_hrga', 'PIC HRGA — mengajukan commissioning kendaraan / unit owner (HM & HK)'], ['pengawas', 'Pengawas — scan & catat pelanggaran'], ['viewer', 'Viewer — hanya melihat (mis. KTT)'],
    ['gudang', 'Admin gudang'], ['pekerja', 'Pekerja — lihat data sendiri'], ['spv', 'SPV SHE — menyetujui Mine Permit & akun'], ['admin', 'Administrator — semua akses']];
  async function viewAkun(v, params) {
    const st = params.get('st') || 'menunggu';
    v.innerHTML = '<div class="page-head"><h1>Akun pemakai</h1></div><div class="tabs">' +
      [['menunggu', 'Menunggu persetujuan'], ['aktif', 'Aktif'], ['ditolak', 'Ditolak / nonaktif']].map(([k, t]) => '<a href="#/akun?st=' + k + '"' + (k === st ? ' class="on"' : '') + '>' + t + '</a>').join('') + '</div><div id="alist" class="loading">Memuat…</div>';
    let qy = sb.from('profiles').select('id,nama,email,role,jabatan,perusahaan_id,perusahaan_teks,no_hp,nik,status,catatan,created_at,karyawan:karyawan_id(nama,nik)').order('created_at', { ascending: false });
    qy = st === 'ditolak' ? qy.in('status', ['ditolak', 'nonaktif']) : qy.eq('status', st);
    const [data, minta, areas, apic] = await Promise.all([q(qy), q(sb.from('reset_sandi_minta').select('user_id,at').is('selesai_at', null)),
      q(sb.from('area').select('id,nama').eq('aktif', true).order('urut', { nullsFirst: false }).order('nama')), q(sb.from('area_pic').select('area_id,user_id').eq('aktif', true))]);
    const picBy = {}; apic.forEach(x => (picBy[x.user_id] ||= []).push(x.area_id));
    const namaArea = Object.fromEntries(areas.map(x => [x.id, x.nama]));
    const mintaBy = Object.fromEntries(minta.map(m => [m.user_id, m.at]));
    if (st === 'aktif') data.sort((x, y) => (mintaBy[y.id] ? 1 : 0) - (mintaBy[x.id] ? 1 : 0));
    const L = $('#alist'); if (!L) return; L.className = '';
    if (!data.length) { L.innerHTML = '<div class="empty">' + (st === 'menunggu' ? 'Tidak ada pendaftaran yang menunggu.' : 'Tidak ada akun.') + '</div>'; return; }
    const isAdmin = role() === 'admin';
    L.innerHTML = '<div class="mp-list">' + data.map(a => {
      const self = a.id === state.user.id, lock = self || (a.role === 'admin' && !isAdmin);
      return '<div class="box akun" data-id="' + a.id + '"><div class="akun-head"><div><b>' + esc(a.nama) + '</b>' + (a.role ? ' <span class="badge">' + esc(ROLE[a.role] || a.role) + (a.role === 'pic_kontraktor' ? ' · ' + esc(state.perusahaan.find(x => x.id === a.perusahaan_id)?.kode || '?') : '') + '</span>' : '') +
        '<br><small class="muted">' + esc(a.email || '') + (a.no_hp ? ' · ' + esc(a.no_hp) : '') + '</small><br><small>' + esc([a.perusahaan_teks, a.jabatan].filter(Boolean).join(' · ') || '-') +
        (a.nik ? ' · NIK ' + esc(a.nik) : '') + (a.karyawan ? ' · terhubung ke ' + esc(a.karyawan.nama) : '') + '</small>' +
        ((picBy[a.id] || []).length ? '<br><small class="pic-tag">PIC area: ' + esc(picBy[a.id].map(i => namaArea[i] || '?').join(', ')) + '</small>' : '') + (a.catatan ? '<br><small class="err">' + esc(a.catatan) + '</small>' : '') + '</div>' +
        '<small class="muted">Daftar ' + tgl(a.created_at) + '</small></div>' + (mintaBy[a.id] ? '<div class="note warn">Minta reset sandi (' + tgl(mintaBy[a.id]) + '). Tekan <b>Reset sandi</b>, lalu kirim sandi sementara ke orangnya.</div>' : '') +
        (lock ? (self ? '<p class="small muted">Akun Anda sendiri.</p>' : '<p class="small muted">Akun Admin hanya bisa diubah Admin.</p>') :
        '<form class="akun-form"><div class="grid3"><label class="lbl">Peran di aplikasi<select name="role" required><option value="">— pilih —</option>' +
          PERAN.filter(([k]) => k !== 'admin' || isAdmin).map(([k, t]) => '<option value="' + k + '"' + (k === a.role ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></label>' +
          '<label class="lbl per-pic"' + (a.role === 'pic_kontraktor' ? '' : ' hidden') + '>Perusahaan kontraktor<select name="per"><option value="">— pilih —</option>' +
            state.perusahaan.filter(x => x.kode !== 'HM').map(x => '<option value="' + x.id + '" data-kode="' + esc(x.kode || '') + '"' + (x.id === a.perusahaan_id ? ' selected' : '') + '>' + esc(x.nama) + '</option>').join('') + '</select></label>' +
          '<label class="lbl">Jabatan / posisi<input name="jabatan" value="' + esc(a.jabatan || '') + '"></label>' +
          '<label class="lbl">Hubungkan ke data karyawan <small class="muted">(opsional)</small><input name="kcari" placeholder="Ketik NIK / nama" value="' + esc(a.karyawan?.nama || a.nik || '') + '" autocomplete="off"><input type="hidden" name="kid"></label></div>' +
          '<div class="suggest ksug"></div>' +
          '<fieldset class="pic-area"><legend>PIC area hazard <small class="muted">(opsional, maks 2 area — temuan di area ini otomatis ke akun ini)</small></legend><div class="cekbox">' +
            areas.map(x => '<label><input type="checkbox" name="pa" value="' + x.id + '"' + ((picBy[a.id] || []).includes(x.id) ? ' checked' : '') + '> ' + esc(x.nama) + '</label>').join('') + '</div></fieldset>' +
          '<div class="actions"><button class="btn primary sm" name="ok">' + (a.status === 'aktif' ? 'Simpan perubahan' : 'Setujui akun') + '</button>' +
          (a.status === 'menunggu' ? '<button type="button" class="btn danger sm" data-tolak>Tolak</button>' : a.status === 'aktif' ? '<button type="button" class="btn sm" data-reset>Reset sandi</button><button type="button" class="btn danger sm" data-nonaktif>Nonaktifkan</button>' : '') + '</div></form>') + '</div>';
    }).join('') + '</div>';
    $$('.akun').forEach(box => {
      const f = $('form', box); if (!f) return; const id = box.dataset.id;
      const isiJab = () => { const r = f.role.value, kode = f.per.selectedOptions[0]?.dataset.kode, j = f.jabatan.value.trim();
        const otomatis = !j || /^(PIC SHE|PIC HRGA|Staff SHE HM|SPV SHE)\b/i.test(j);
        if (!otomatis) return;
        if (r === 'pic_kontraktor') f.jabatan.value = kode ? 'PIC SHE ' + kode : 'PIC SHE';
        else if (r === 'pic_hrga') f.jabatan.value = 'PIC HRGA';
        else if (r === 'staff_she') f.jabatan.value = 'Staff SHE HM';
        else if (r === 'spv') f.jabatan.value = 'SPV SHE'; };
      f.role.onchange = () => { $('.per-pic', f).hidden = f.role.value !== 'pic_kontraktor'; isiJab(); };
      f.per.onchange = isiJab;
      const batasPA = () => { const c = $$('input[name=pa]', f), n = c.filter(x => x.checked).length; c.forEach(x => x.disabled = !x.checked && n >= 2); };
      $$('input[name=pa]', f).forEach(x => x.onchange = batasPA); batasPA();
      // tebak perusahaan dari isian pendaftar
      if (!f.per.value) { const a0 = data.find(x => x.id === id), tx = (a0?.perusahaan_teks || '').toUpperCase();
        const g = state.perusahaan.find(x => x.kode && !['HM', 'HK'].includes(x.kode) && new RegExp('\\b' + x.kode + '\\b').test(tx)); if (g) f.per.value = g.id; }
      let t; f.kcari.oninput = () => { f.kid.value = ''; clearTimeout(t); t = setTimeout(async () => {
        const s2 = f.kcari.value.replace(/[%,()]/g, ' ').trim(); const sug = $('.ksug', box); if (s2.length < 2) { sug.innerHTML = ''; return; }
        const r = await q(sb.from('karyawan').select('id,nik,nama,jabatan,perusahaan:perusahaan_id(nama)').or('nama.ilike.%' + s2 + '%,nik.ilike.%' + s2 + '%').limit(6));
        sug.innerHTML = r.map(k => '<button type="button" data-k="' + k.id + '" data-n="' + esc(k.nama) + '" data-j="' + esc(k.jabatan || '') + '">' + esc(k.nama) + ' <small>' + esc(k.nik) + ' · ' + esc(k.perusahaan?.nama) + '</small></button>').join('');
        $$('[data-k]', sug).forEach(b => b.onclick = () => { f.kid.value = b.dataset.k; f.kcari.value = b.dataset.n; if (!f.jabatan.value && b.dataset.j) f.jabatan.value = b.dataset.j; sug.innerHTML = ''; });
      }, 250); };
      f.onsubmit = async e => { e.preventDefault(); const b = f.ok; busy(b, true);
        try { if (f.role.value === 'pic_kontraktor' && !f.per.value) throw new Error('Pilih perusahaan kontraktor untuk PIC');
          await q(sb.rpc('setujui_akun', { p_id: id, p_role: f.role.value, p_jabatan: f.jabatan.value, p_karyawan: f.kid.value || null, p_perusahaan: f.role.value === 'pic_kontraktor' ? +f.per.value : null }));
          const pa = $$('input[name=pa]:checked', f).map(c => +c.value), lamaPa = (picBy[id] || []).slice().sort().join(',');
          if (pa.slice().sort().join(',') !== lamaPa) await q(sb.rpc('atur_pic_area', { p_user: id, p_area: pa })); toast('Akun disimpan'); route(); }
        catch (er) { toast(errMsg(er), 'err'); busy(b, false); } };
      const rs = $('[data-reset]', f);
      if (rs) rs.onclick = async () => { const a0 = data.find(x => x.id === id);
        if (!confirm('Buat sandi sementara baru untuk ' + (a0?.nama || 'akun ini') + '? Sandi lama tidak berlaku lagi.')) return;
        try { const pw = await q(sb.rpc('reset_sandi_akun', { p_id: id }));
          const m = document.createElement('div'); m.className = 'modal';
          m.innerHTML = '<div class="modal-box"><h3>Sandi sementara</h3><p class="small">Berikan ke <b>' + esc(a0?.nama || '') + '</b> (' + esc(a0?.email || '') + '). Minta segera diganti lewat tombol <b>Sandi</b> setelah masuk.</p>' +
            '<p class="pw-box">' + esc(pw) + '</p><div class="actions"><button class="btn" id="salinpw">Salin</button><button class="btn primary" id="tutuppw">Tutup</button></div></div>';
          document.body.appendChild(m);
          $('#salinpw', m).onclick = async () => { try { await navigator.clipboard.writeText(pw); toast('Disalin'); } catch (e) { toast('Salin manual', 'err'); } };
          $('#tutuppw', m).onclick = () => m.remove();
        } catch (er) { toast(errMsg(er), 'err'); } };
      const tolak = $('[data-tolak]', f) || $('[data-nonaktif]', f);
      if (tolak) tolak.onclick = async () => { const nonaktif = tolak.hasAttribute('data-nonaktif');
        const a = prompt(nonaktif ? 'Alasan menonaktifkan akun:' : 'Alasan menolak pendaftaran:'); if (a === null) return;
        try { await q(sb.rpc('tolak_akun', { p_id: id, p_alasan: a, p_status: nonaktif ? 'nonaktif' : 'ditolak' })); toast(nonaktif ? 'Akun dinonaktifkan' : 'Pendaftaran ditolak'); route(); }
        catch (er) { toast(errMsg(er), 'err'); } };
    });
  }

  /* ---------- daftar pelanggaran ---------- */
  async function viewPelanggaran(v, params) {
    const f = { per: params.get('per') || '', dari: params.get('dari') || '', q: params.get('q') || '' };
    v.innerHTML = '<div class="page-head"><h1>Pelanggaran</h1>' + (canScan() ? '<a class="btn primary" href="#/scan">Scan Mine Permit</a>' : '') + '</div>' +
      '<form class="filters" id="fpl"><input type="search" name="q" placeholder="Cari nama…" value="' + esc(f.q) + '"><select name="per"><option value="">Semua perusahaan</option>' + state.perusahaan.map(p => '<option value="' + p.id + '"' + (String(p.id) === f.per ? ' selected' : '') + '>' + esc(p.nama) + '</option>').join('') + '</select>' +
      '<input type="date" name="dari" value="' + esc(f.dari) + '" aria-label="Sejak tanggal"><button class="btn">Tampilkan</button></form><div id="pl" class="loading">Memuat…</div>';
    $('#fpl').onsubmit = e => { e.preventDefault(); const d = new FormData(e.target); location.hash = '#/pelanggaran?' + new URLSearchParams({ q: d.get('q'), per: d.get('per'), dari: d.get('dari') }); };
    let qy = sb.from('pelanggaran').select('id,nomor,tgl,lokasi,unit_no,tindakan,keterangan,kimper_id,pelanggaran_jenis(nama),karyawan:karyawan_id!inner(nama,nik),perusahaan:perusahaan_id(nama),kimper:kimper_id(nomor)').order('tgl', { ascending: false }).limit(200);
    if (f.per) qy = qy.eq('perusahaan_id', f.per);
    if (f.dari) qy = qy.gte('tgl', f.dari);
    if (f.q) qy = qy.ilike('karyawan.nama', '%' + f.q.replace(/[%,()]/g, ' ') + '%');
    const data = await q(qy); const L = $('#pl'); if (!L) return; L.className = '';
    L.innerHTML = data.length ? '<div class="mp-list">' + data.map(p => '<a class="mp-row mp-link" href="' + (p.kimper_id ? '#/mp/' + p.kimper_id : '#/pelanggaran') + '"><span class="mp-main"><b>' + esc(p.karyawan?.nama) + '</b><small>' + esc(p.pelanggaran_jenis?.nama) + '</small><small class="muted">' + esc(p.nomor) + ' · ' + esc(p.kimper?.nomor || '') + ' · ' + esc(p.perusahaan?.nama || '') + '</small></span>' +
      '<span class="mp-side"><small>' + tgl(p.tgl) + ' ' + jam(p.tgl) + '</small>' + (p.lokasi ? '<small>' + esc(p.lokasi) + '</small>' : '') + (p.unit_no ? '<small>' + esc(p.unit_no) + '</small>' : '') + (window.Sampah ? Sampah.btn('pelanggaran', p.id, p.nomor) : '') + '</span></a>').join('') + '</div>'
      : '<div class="empty">Belum ada pelanggaran tercatat.</div>';
  }

  /* ---------- mulai ---------- */
  async function setUser(session) {
    state.user = session?.user || null;
    if (state.user) {
      const { data, error } = await sb.from('profiles').select('id,nama,role,aktif,status,catatan,jabatan,karyawan_id,perusahaan_id').eq('id', state.user.id).maybeSingle();
      const simpan = bacaLokal('she_profil', null);
      if (error && simpan && simpan.id === state.user.id) state.profile = simpan; // tanpa sinyal: pakai profil terakhir
      else { state.profile = data; if (data) simpanLokal('she_profil', data); }
      try { await loadRef(); } catch (e) { console.error(e); }
      // PIC SHE kontraktor hanya melihat perusahaannya sendiri di semua pilihan perusahaan
      if (state.profile?.role === 'pic_kontraktor' && state.profile.perusahaan_id && state.perusahaan) state.perusahaan = state.perusahaan.filter(x => x.id === state.profile.perusahaan_id);
    } else state.profile = null;
  }
  window.App = { sb, esc, toast, canAjukan, isPic, canApprove, role, fotoUrl, fotoUrls, clearFotoCache, state, q, errMsg, tgl, jam, isShe, canScan, modal, busy, statusBadge, route };
  (async () => {
    // alamat lama (GitHub Pages) → arahkan ke alamat baru di Cloudflare
    const BARU = 'https://she-pkg.pages.dev/';
    if (/\.github\.io$/i.test(location.hostname)) {
      const tuju = BARU + location.search + location.hash;
      document.body.innerHTML = '<div class="pindah"><img src="img/pkg-logo-teks.png" alt="" width="120"><h1>SHE PKG sudah pindah alamat</h1>' +
        '<p>Mulai sekarang buka aplikasi di:</p><p class="pindah-url">she-pkg.pages.dev</p>' +
        '<a class="btn primary" href="' + esc(tuju) + '">Buka alamat baru</a>' +
        '<p class="small muted">Bila aplikasi terpasang di HP: hapus aplikasi lama, buka alamat baru di browser, lalu pilih <b>Instal / Tambahkan ke layar utama</b>. Setelah itu login lagi dan aktifkan notifikasi.</p>' +
        '<p class="small muted" id="hitung">Dialihkan otomatis dalam 8 detik…</p></div>';
      let n = 8; const t = setInterval(() => { n--; const el = document.getElementById('hitung'); if (el) el.textContent = 'Dialihkan otomatis dalam ' + n + ' detik…'; if (n <= 0) { clearInterval(t); location.replace(tuju); } }, 1000);
      return;
    }
    state.recovery = new URLSearchParams(location.search).has('reset');
    const { data } = await sb.auth.getSession(); await setUser(data.session);
    sb.auth.onAuthStateChange(async (ev, session) => {
      if (ev === 'PASSWORD_RECOVERY') { state.recovery = true; await setUser(session); return viewSandiBaru(); }
      if (state.recovery) return;
      if (ev === 'SIGNED_IN' && !state.user) { await setUser(session); document.body.innerHTML = ''; route(); }
      if (ev === 'SIGNED_OUT') { state.user = null; ['she_profil', 'mp_offline'].forEach(k => { try { localStorage.removeItem(k); } catch (e) { } }); route(); }
    });
    window.addEventListener('hashchange', route);
    await route(); tandaSinyal();
    if (state.user && window.Scan?.syncOffline) Scan.syncOffline();
  })();
})();

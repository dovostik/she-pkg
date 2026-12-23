/* Inspeksi Bulanan (Safety Patrol / PICA): job per bulan → temuan per lokasi → PIC foto perbaikan → CLOSE.
   Temuan yang belum CLOSE terbawa ke job bulan berikutnya (diatur database: db/inspeksi_bulanan.sql). */
(function () {
  const A = () => window.App;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => A().esc(s);
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const namaBulan = p => BLN[+p.slice(5, 7) - 1] + ' ' + p.slice(0, 4);
  const hariIni = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' });
  const telat = t => t.status === 'open' && t.due_date && t.due_date < hariIni();
  const due = t => t.due_date ? A().tgl(t.due_date) : 'Continue';
  const stBadge = t => '<span class="badge ' + (t.status === 'close' ? 'ok">CLOSE' : 'warn">Open') + '</span>' + (telat(t) ? ' <span class="badge st-dicabut">TERLAMBAT</span>' : '');
  const uuid = () => crypto.randomUUID ? crypto.randomUUID() : '10000000-1000-4000-8000-100000000000'.replace(/[018]/g, c => (c ^ crypto.getRandomValues(new Uint8Array(1))[0] & 15 >> c / 4).toString(16));
  const ingat = { get: k => { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } }, set: (k, v) => { try { localStorage.setItem(k, v); } catch (e) { } } };

  async function semua(buat) { // Supabase membatasi 1000 baris per permintaan
    let out = [];
    for (let i = 0; ; i += 1000) { const r = await A().q(buat().range(i, i + 999)); out = out.concat(r); if (r.length < 1000) return out; }
  }
  const daftarArea = () => A().q(A().sb.from('area').select('id,nama,perusahaan_id').eq('aktif', true).order('urut', { nullsFirst: false }).order('nama'));
  const ambilJob = async id => (await A().q(A().sb.from('insp_job').select('*').eq('id', id)))[0];
  const ambilItem = jobId => semua(() => A().sb.from('v_insp_item').select('*').eq('job_id', jobId).order('urut').order('id'));

  /* ---------- saran isian (dari database & isian sebelumnya) ---------- */
  function saran(input, daftar, dipilih) {
    const box = document.createElement('div'); box.className = 'suggest saran'; input.closest('label').after(box);
    const tampil = () => {
      const v = input.value.trim().toLowerCase(), kata = v.split(/\s+/).filter(Boolean);
      const cocok = daftar().filter(x => x.toLowerCase() !== v && kata.every(k => x.toLowerCase().includes(k))).slice(0, 6);
      box.innerHTML = cocok.map(x => '<button type="button">' + esc(x) + '</button>').join('');
      $$('button', box).forEach((b, i) => {
        b.onpointerdown = e => e.preventDefault(); // kolom isian tidak kehilangan fokus sebelum klik
        b.onclick = () => { input.value = cocok[i]; box.innerHTML = ''; if (dipilih) dipilih(cocok[i]); };
      });
    };
    input.addEventListener('focus', tampil); input.addEventListener('input', tampil);
    input.addEventListener('blur', () => { box.innerHTML = ''; });
  }
  // unik, yang paling sering dipakai di depan
  const sering = arr => { const m = new Map(); arr.filter(Boolean).forEach(x => { const k = x.trim().toLowerCase(), o = m.get(k) || { x: x.trim(), n: 0 }; o.n++; m.set(k, o); }); return [...m.values()].sort((a, b) => b.n - a.n).map(o => o.x); };
  async function riwayat() { // semua temuan yang pernah dicatat, terbaru dulu
    const r = await semua(() => A().sb.from('v_insp_item').select('id,lokasi,perusahaan_id,departemen,deskripsi,rekomendasi,tindakan,pic_area_id,created_at').order('created_at', { ascending: false }).order('id'));
    return [...new Map(r.map(x => [x.id, x])).values()];
  }
  const daftarDept = () => A().q(A().sb.from('departemen').select('nama,perusahaan_id').eq('aktif', true).order('nama'));
  const namaPer = id => (A().state.perusahaan || []).find(p => p.id === id)?.nama || '';

  // pantau GPS & tampilkan di #gps; berhenti saat pindah halaman
  function gpsBox(el) {
    let g = null;
    const henti = window.Hazard.pantauGPS((x, e) => { g = x; if (!el.isConnected) return henti(); el.innerHTML = window.Hazard.gpsHTML(g, e); });
    addEventListener('hashchange', henti, { once: true });
    return { ambil: () => g, henti };
  }
  const petaLink = (sumber, id, lat, lon, ak) => lat ? '<a href="#/peta?fokus=' + sumber + ':' + id + '">🗺 ' + (+lat).toFixed(6) + ', ' + (+lon).toFixed(6) + '</a>' + (ak ? ' ±' + Math.round(ak) + ' m' : '') : '-';

  /* ---------- foto ---------- */
  function fotoBox(box, label, gps) {
    const foto = [];
    box.innerHTML = '<div class="foto-grid"></div><button type="button" class="btn">📷 Ambil foto</button>';
    const grid = $('.foto-grid', box), btn = $('button', box);
    const gambar = () => {
      grid.innerHTML = foto.map((x, i) => '<span class="fthumb"><img src="' + x.url + '" alt=""><button type="button" data-h="' + i + '" aria-label="Hapus foto">✕</button></span>').join('');
      $$('[data-h]', grid).forEach(b => b.onclick = () => { foto.splice(+b.dataset.h, 1); gambar(); });
      btn.hidden = foto.length >= 4;
    };
    btn.onclick = async () => {
      const g = gps(); if (!g) return A().toast('Tunggu lokasi GPS dulu (nyalakan GPS & izinkan Lokasi)', 'err');
      const at = new Date(), gg = { ...g };
      const blob = await window.Hazard.kamera(() => [label(), window.Hazard.waktu(at), 'GPS ' + gg.lat.toFixed(6) + ', ' + gg.lon.toFixed(6) + ' ±' + gg.akurasi + ' m', 'Oleh: ' + (A().state.profile?.nama || '')], 'Foto otomatis diberi stempel waktu & GPS.');
      if (blob) { foto.push({ blob, url: URL.createObjectURL(blob), at: at.toISOString(), lat: gg.lat, lon: gg.lon, akurasi: gg.akurasi }); gambar(); }
    };
    return { foto, kosongkan: () => { foto.length = 0; gambar(); } };
  }
  async function unggah(folder, foto) {
    const out = [];
    for (const x of foto) {
      if (!x.path) {
        const path = folder + '/' + uuid() + '.jpg';
        await A().q(A().sb.storage.from('inspeksi').upload(path, x.blob, { contentType: 'image/jpeg' }));
        x.path = path; // bila kirim diulang, tidak diunggah dua kali
      }
      out.push({ path: x.path, at: x.at, lat: x.lat, lon: x.lon, akurasi: x.akurasi });
    }
    return out;
  }
  async function aksi(btn, fn) {
    A().busy(btn, true);
    try { await fn(); } catch (e) { A().toast(/fetch|network|load failed/i.test(A().errMsg(e)) ? 'Tidak ada sinyal. Isian tetap di halaman ini, coba kirim lagi.' : A().errMsg(e), 'err'); A().busy(btn, false); }
  }

  /* ---------- router ---------- */
  async function view(v, parts) {
    try {
      if (!parts[1]) return await viewList(v);
      if (parts[2] === 'baru') return await viewForm(v, parts[1]);
      if (parts[2] === 't' && parts[3]) return await viewTemuan(v, parts[1], parts[3]);
      return await viewJob(v, parts[1]);
    } catch (e) {
      if (/insp_|schema cache|does not exist/i.test(A().errMsg(e)) && /find|exist|schema cache/i.test(A().errMsg(e)))
        v.innerHTML = '<div class="empty"><b>Fitur Inspeksi belum aktif di database.</b><br>Jalankan sekali file <code>db/inspeksi_bulanan.sql</code> di Supabase → SQL Editor.</div>';
      else throw e;
    }
  }

  /* ---------- daftar job ---------- */
  async function viewList(v) {
    const [jobs, items] = await Promise.all([
      A().q(A().sb.from('insp_job').select('*').order('periode', { ascending: false })),
      semua(() => A().sb.from('v_insp_item').select('job_id,id,status,bawaan,due_date').order('job_id').order('id'))]);
    const she = A().isShe(), bulanIni = hariIni().slice(0, 7);
    v.innerHTML = '<div class="page-head"><h1>Inspeksi bulanan</h1></div>' +
      (she ? '<form class="box form" id="fjob"><h3>Buat job inspeksi</h3><div class="grid2"><label class="lbl">Bulan<input type="month" name="bulan" required value="' + bulanIni + '"></label>' +
        '<label class="lbl">Judul<input name="judul" required value="Inspeksi Bulan ' + namaBulan(bulanIni) + '"></label></div>' +
        '<p class="small muted">Temuan yang masih Open otomatis masuk di urutan awal. Job sebelumnya ditutup untuk temuan baru.</p><button class="btn primary">+ Buat job</button></form>' : '') +
      (jobs.length ? '<div class="mp-list">' + jobs.map(j => {
        const it = items.filter(x => x.job_id === j.id), close = it.filter(x => x.status === 'close').length, bawa = it.filter(x => x.bawaan).length, lewat = it.filter(telat).length;
        const pct = it.length ? Math.round(close * 100 / it.length) : 0;
        return '<a class="mp-row mp-link" href="#/inspeksi/' + j.id + '"><span class="mp-main"><b>' + esc(j.judul) + '</b><small>' + it.length + ' temuan · ' + (it.length - close) + ' Open · ' + close + ' CLOSE' + (bawa ? ' · ' + bawa + ' bawaan' : '') + (lewat ? ' · <span class="err">' + lewat + ' terlambat</span>' : '') + '</small>' +
          '<span class="bar"><i style="width:' + pct + '%"></i></span></span><span class="mp-side"><span class="badge ' + (j.status === 'berjalan' ? 'warn">Berjalan' : '">Ditutup') + '</span><small>' + pct + '% closing</small></span></a>';
      }).join('') + '</div>' : '<div class="empty">Belum ada job inspeksi.</div>');
    const f = $('#fjob'); if (!f) return;
    f.bulan.onchange = () => { if (f.bulan.value) f.judul.value = 'Inspeksi Bulan ' + namaBulan(f.bulan.value); };
    f.onsubmit = e => {
      e.preventDefault(); if (!confirm('Buat "' + f.judul.value.trim() + '"?')) return;
      aksi($('button', f), async () => { const id = await A().q(A().sb.rpc('insp_buat_job', { p_periode: f.bulan.value + '-01', p_judul: f.judul.value.trim() })); A().toast('Job inspeksi dibuat'); location.hash = '#/inspeksi/' + id; });
    };
  }

  /* ---------- isi job ---------- */
  async function viewJob(v, id) {
    const [j, items] = await Promise.all([ambilJob(id), ambilItem(id)]);
    if (!j) { v.innerHTML = '<div class="empty">Job inspeksi tidak ditemukan.</div>'; return; }
    const she = A().isShe(), jalan = j.status === 'berjalan';
    const urls = await A().fotoUrls(items.map(t => t.foto?.[0]?.path).filter(Boolean), 'inspeksi');
    const pics = {};
    items.forEach(t => { const p = pics[t.pic_area_id] ||= { nama: t.pic_nama, open: 0, close: 0 }; p[t.status]++; });
    const lokasi = [...new Set(items.map(t => t.lokasi))].sort();
    const f = { st: '', pic: '', lok: '' };
    v.innerHTML = '<div class="page-head"><div><a href="#/inspeksi" class="back">‹ Inspeksi</a><h1>' + esc(j.judul) + '</h1><div class="muted">' + (jalan ? 'Berjalan' : 'Ditutup untuk temuan baru, perbaikan masih bisa dikirim') + '</div></div>' +
      '<div class="actions">' + (she && jalan ? '<a class="btn primary" href="#/inspeksi/' + id + '/baru">+ Catat temuan</a>' : '') + (items.length ? '<button class="btn" id="xls">Export Excel</button>' : '') + '</div></div>' +
      (j.lokasi_selesai.length ? '<div class="box"><b>Area sudah diperiksa:</b> ' + j.lokasi_selesai.map(esc).join(' · ') + '</div>' : '') +
      (items.length ? '<details class="box papan"><summary><b>Progres per PIC</b></summary><table class="tbl"><thead><tr><th>PIC</th><th>Open</th><th>CLOSE</th></tr></thead><tbody>' +
        Object.values(pics).sort((a, b) => b.open - a.open).map(p => '<tr><td>' + esc(p.nama) + '</td><td>' + p.open + '</td><td>' + p.close + '</td></tr>').join('') + '</tbody></table></details>' +
        '<div class="filters" id="fil"><select data-k="st"><option value="">Semua status</option><option value="open">Open</option><option value="close">CLOSE</option></select>' +
        '<select data-k="pic"><option value="">Semua PIC</option>' + Object.entries(pics).map(([k, p]) => '<option value="' + k + '">' + esc(p.nama) + '</option>').join('') + '</select>' +
        '<select data-k="lok"><option value="">Semua lokasi</option>' + lokasi.map(l => '<option>' + esc(l) + '</option>').join('') + '</select></div>' : '') +
      '<div id="ilist"></div>' +
      (!items.length && ['admin', 'spv'].includes(A().role()) && jalan ? '<div class="actions"><button class="btn danger" id="hapusjob">Hapus job kosong</button></div>' : '');
    const gambar = () => {
      const list = items.map((t, i) => ({ t, no: i + 1 })).filter(({ t }) => (!f.st || t.status === f.st) && (!f.pic || String(t.pic_area_id) === f.pic) && (!f.lok || t.lokasi === f.lok));
      $('#ilist').innerHTML = list.length ? '<div class="mp-list">' + list.map(({ t, no }) => '<a class="mp-row mp-link" href="#/inspeksi/' + id + '/t/' + t.id + '"><b>' + no + '</b><span class="thumb">' + (urls[t.foto?.[0]?.path] ? '<img loading="lazy" src="' + esc(urls[t.foto[0].path]) + '" alt="">' : '') + '</span>' +
        '<span class="mp-main">' + (t.bawaan ? '<span class="badge bawaan">Bawaan ' + namaBulan(t.periode_asal) + '</span>' : '') + '<b class="clamp2">' + esc(t.deskripsi) + '</b><small class="muted">' + esc(t.lokasi) + ' · PIC ' + esc(t.pic_nama) + ' · due ' + due(t) + '</small></span>' +
        '<span class="mp-side">' + stBadge(t) + '</span></a>').join('') + '</div>' : '<div class="empty">' + (items.length ? 'Tidak ada yang cocok dengan filter.' : 'Belum ada temuan.') + '</div>';
    };
    gambar();
    $$('#fil select').forEach(s => s.onchange = () => { f[s.dataset.k] = s.value; gambar(); });
    if ($('#xls')) $('#xls').onclick = e => { const b = e.target; aksi(b, async () => { await ekspor(j, items); A().busy(b, false); }); };
    if ($('#hapusjob')) $('#hapusjob').onclick = e => { if (confirm('Hapus job kosong ini?')) aksi(e.target, async () => { await A().q(A().sb.rpc('insp_hapus_job', { p_job: id })); location.hash = '#/inspeksi'; }); };
  }

  /* ---------- catat temuan (berulang, lokasi diingat) ---------- */
  async function viewForm(v, jobId) {
    const [j, areas, items, lama, depts] = await Promise.all([ambilJob(jobId), daftarArea(), ambilItem(jobId), riwayat(), daftarDept()]);
    if (!j || !A().isShe() || j.status !== 'berjalan') { v.innerHTML = '<div class="empty">Temuan hanya bisa dicatat tim SHE pada job yang sedang berjalan.</div>'; return; }
    let clientId = uuid(), jumlah = items.length;
    v.innerHTML = '<div class="page-head"><div><a href="#/inspeksi/' + jobId + '" class="back">‹ ' + esc(j.judul) + '</a><h1>Catat temuan</h1><div class="muted" id="hitung"></div></div></div>' +
      '<form class="form" id="ft" autocomplete="off"><fieldset><legend>Area yang sedang diperiksa</legend><label class="lbl">Lokasi<input name="lokasi" required value="' + esc(ingat.get('insp_lokasi_' + jobId)) + '" placeholder="mis. ABA Workshop"></label>' +
      '<label class="lbl">Perusahaan<select name="perusahaan" required><option value="">— pilih —</option>' + (A().state.perusahaan || []).map(p => '<option value="' + p.id + '">' + esc(p.nama) + '</option>').join('') + '</select></label>' +
      '<label class="lbl">Departemen<input name="departemen" value="' + esc(ingat.get('insp_dept_' + jobId)) + '" placeholder="ketuk untuk memilih"></label></fieldset>' +
      '<fieldset><legend>Temuan</legend><label class="lbl">Deskripsi temuan<textarea name="deskripsi" rows="3" required minlength="5"></textarea></label>' +
      '<label class="lbl">Rencana / rekomendasi perbaikan<textarea name="rekomendasi" rows="2" required minlength="5"></textarea></label>' +
      '<label class="lbl">PIC<select name="pic" required><option value="">— pilih —</option>' + areas.map(a => '<option value="' + a.id + '">' + esc(a.nama) + '</option>').join('') + '</select></label>' +
      '<div class="grid2"><label class="lbl">Due date<input type="date" name="due" required min="' + hariIni() + '"></label><label class="cek"><input type="checkbox" name="cont"> Continue (berkelanjutan, tanpa tanggal)</label></div></fieldset>' +
      '<fieldset><legend>Foto temuan (kamera + GPS, maks 4)</legend><div id="gps"></div><div id="fb"></div></fieldset>' +
      '<div class="actions"><button class="btn primary" id="simpan">Simpan & catat temuan berikutnya</button><button type="button" class="btn" id="areaok">✓ Area ini selesai diperiksa</button></div></form>';
    const f = $('#ft');
    f.perusahaan.value = ingat.get('insp_per_' + jobId);
    const perId = () => +f.perusahaan.value || null;
    const isiPer = id => { if (id && !f.perusahaan.value && (A().state.perusahaan || []).some(p => p.id === id)) f.perusahaan.value = String(id); };
    const isiPic = id => { if (id && !f.pic.value && areas.some(a => a.id === id)) { f.pic.value = String(id); isiPer(areas.find(a => a.id === id).perusahaan_id); } };
    // lokasi yang pernah diisi / nama area → perusahaan, departemen & PIC ikut terisi (hanya yang masih kosong)
    const isiDariLokasi = () => {
      const l = f.lokasi.value.trim().toLowerCase(); if (!l) return;
      const t = lama.find(x => x.lokasi.toLowerCase() === l), a = areas.find(x => x.nama.toLowerCase() === l);
      if (t) { isiPer(t.perusahaan_id); if (!f.departemen.value && t.departemen) f.departemen.value = t.departemen; isiPic(t.pic_area_id); }
      if (a) { isiPer(a.perusahaan_id); isiPic(a.id); }
    };
    saran(f.lokasi, () => sering([...lama.map(t => t.lokasi), ...areas.map(a => a.nama)]), isiDariLokasi);
    f.lokasi.onchange = isiDariLokasi;
    saran(f.departemen, () => { const p = perId(); return [...new Set([...sering(lama.filter(t => !p || t.perusahaan_id === p).map(t => t.departemen)), ...depts.filter(d => !p || d.perusahaan_id === p).map(d => d.nama)])]; });
    f.perusahaan.onchange = () => { f.departemen.value = ''; };
    saran(f.deskripsi, () => sering(lama.map(t => t.deskripsi)), v => {
      const t = lama.find(x => x.deskripsi.trim() === v); if (!t) return;
      if (!f.rekomendasi.value) f.rekomendasi.value = t.rekomendasi;
      isiPic(t.pic_area_id);
    });
    saran(f.rekomendasi, () => sering(lama.map(t => t.rekomendasi)));
    const gb = gpsBox($('#gps'));
    const fb = fotoBox($('#fb'), () => 'INSPEKSI · ' + (f.lokasi.value.trim() || 'lokasi belum diisi'), gb.ambil);
    const hitung = () => { $('#hitung').textContent = jumlah + ' temuan di job ini'; };
    hitung();
    f.cont.onchange = () => { f.due.disabled = f.cont.checked; f.due.required = !f.cont.checked; };
    f.pic.onchange = () => { const a = areas.find(x => String(x.id) === f.pic.value); if (a) isiPer(a.perusahaan_id); };
    isiDariLokasi();
    f.onsubmit = e => {
      e.preventDefault();
      if (!fb.foto.length) return A().toast('Ambil minimal 1 foto temuan', 'err');
      const f0 = fb.foto[0], b = $('#simpan');
      aksi(b, async () => {
        const foto = await unggah('temuan/' + clientId, fb.foto);
        await A().q(A().sb.rpc('insp_tambah_temuan', { p: { client_id: clientId, job_id: jobId, lokasi: f.lokasi.value.trim(), lat: f0.lat, lon: f0.lon, gps_akurasi: f0.akurasi, perusahaan_id: perId(), departemen: f.departemen.value.trim(), deskripsi: f.deskripsi.value.trim(),
          rekomendasi: f.rekomendasi.value.trim(), pic_area_id: +f.pic.value, due_date: f.cont.checked ? null : f.due.value, foto } }));
        ingat.set('insp_lokasi_' + jobId, f.lokasi.value.trim()); ingat.set('insp_dept_' + jobId, f.departemen.value.trim()); ingat.set('insp_per_' + jobId, f.perusahaan.value);
        lama.unshift({ id: clientId, lokasi: f.lokasi.value.trim(), perusahaan_id: perId(), departemen: f.departemen.value.trim(), deskripsi: f.deskripsi.value.trim(), rekomendasi: f.rekomendasi.value.trim(), pic_area_id: +f.pic.value });
        jumlah++; hitung(); clientId = uuid(); fb.kosongkan(); f.deskripsi.value = ''; f.rekomendasi.value = ''; f.pic.value = ''; isiDariLokasi();
        A().busy(b, false); A().toast('Temuan no. ' + jumlah + ' tersimpan'); window.scrollTo(0, 0);
      });
    };
    $('#areaok').onclick = e => {
      const l = f.lokasi.value.trim(), b = e.target;
      if (l.length < 2) return A().toast('Isi lokasi dulu', 'err');
      if ((f.deskripsi.value.trim() || fb.foto.length) && !confirm('Ada isian yang belum disimpan. Tetap pindah area?')) return;
      aksi(b, async () => {
        await A().q(A().sb.rpc('insp_lokasi', { p_job: jobId, p_lokasi: l, p_selesai: true }));
        ingat.set('insp_lokasi_' + jobId, ''); ingat.set('insp_dept_' + jobId, ''); ingat.set('insp_per_' + jobId, '');
        f.reset(); f.lokasi.value = ''; f.perusahaan.value = ''; f.departemen.value = ''; f.due.disabled = false; f.due.required = true; fb.kosongkan(); clientId = uuid();
        A().busy(b, false); A().toast('Area "' + l + '" selesai. Lanjut ke area berikutnya'); window.scrollTo(0, 0);
      });
    };
  }

  /* ---------- detail temuan ---------- */
  async function viewTemuan(v, jobId, id) {
    const [[t], log] = await Promise.all([A().q(A().sb.from('v_insp_item').select('*').eq('job_id', jobId).eq('id', id)),
      A().q(A().sb.from('insp_log').select('aksi,catatan,oleh,at').eq('temuan_id', id).order('at'))]);
    if (!t) { v.innerHTML = '<div class="empty">Temuan tidak ditemukan atau Anda tidak berhak melihatnya.</div>'; return; }
    const she = A().isShe(), open = t.status === 'open', boleh = open && (she || t.saya_pic);
    const urls = await A().fotoUrls([...t.foto, ...t.foto_perbaikan].map(x => x.path), 'inspeksi');
    const fotoHTML = a => '<div class="foto-grid">' + a.map(x => urls[x.path] ? '<a class="fthumb besar" href="' + esc(urls[x.path]) + '" target="_blank" rel="noopener"><img src="' + esc(urls[x.path]) + '" alt=""></a>' : '').join('') + '</div>';
    v.innerHTML = '<div class="page-head"><div><a href="#/inspeksi/' + jobId + '" class="back">‹ Daftar temuan</a><h1>' + esc(t.lokasi) + '</h1><div class="muted">PIC ' + esc(t.pic_nama) + ' · due ' + due(t) + '</div></div><div>' +
      (t.bawaan ? '<span class="badge bawaan">Bawaan ' + namaBulan(t.periode_asal) + '</span> ' : '') + stBadge(t) + '</div></div>' +
      (open && t.catatan_buka ? '<div class="note warn"><b>Perbaikan sebelumnya belum sesuai:</b> ' + esc(t.catatan_buka) + '</div>' : '') +
      '<div class="detail-grid"><section><div class="box"><h3>Foto temuan</h3>' + fotoHTML(t.foto) + '<p>' + esc(t.deskripsi) + '</p><dl><dt>Rekomendasi</dt><dd>' + esc(t.rekomendasi) + '</dd>' +
      (t.perusahaan_id ? '<dt>Perusahaan</dt><dd>' + esc(namaPer(t.perusahaan_id)) + '</dd>' : '') + (t.departemen ? '<dt>Departemen</dt><dd>' + esc(t.departemen) + '</dd>' : '') + '<dt>Dicatat</dt><dd>' + A().tgl(t.created_at) + '</dd><dt>Lokasi GPS 🔒</dt><dd>' + petaLink('inspeksi', t.id, t.lat, t.lon, t.gps_akurasi) + '</dd></dl></div>' +
      (!open ? '<div class="box"><h3>Foto perbaikan</h3>' + fotoHTML(t.foto_perbaikan) + '<p>' + esc(t.tindakan) + '</p><small class="muted">' + esc(t.perbaikan_oleh || '') + ' · ' + A().tgl(t.close_at) + '</small><br><small>Lokasi GPS 🔒 ' + (t.perbaikan_lat ? (+t.perbaikan_lat).toFixed(6) + ', ' + (+t.perbaikan_lon).toFixed(6) + ' ±' + Math.round(t.perbaikan_akurasi || 0) + ' m' : '-') + '</small>' +
        (she ? '<div class="actions"><button class="btn danger" id="buka">Belum sesuai, buka lagi</button></div>' : '') + '</div>' : '') + '</section><section>' +
      (boleh ? '<form class="box form" id="fp"><h3>Kirim hasil perbaikan</h3><div id="gps"></div><div id="fb"></div><label class="lbl">Tindakan perbaikan yang dilakukan<textarea name="tindakan" rows="3" required minlength="5"></textarea></label><button class="btn primary">Kirim, nyatakan selesai</button></form>' : '') +
      (she && open ? '<details class="box"><summary>Ubah / hapus temuan</summary><form class="form" id="fu"><label class="lbl">Deskripsi<textarea name="deskripsi" rows="3" required>' + esc(t.deskripsi) + '</textarea></label><label class="lbl">Rekomendasi<textarea name="rekomendasi" rows="2" required>' + esc(t.rekomendasi) + '</textarea></label>' +
        '<label class="lbl">PIC<select name="pic"></select></label><label class="lbl">Due date <small class="muted">(kosong = Continue)</small><input type="date" name="due" value="' + (t.due_date || '') + '"></label><div class="actions"><button class="btn">Simpan perubahan</button><button type="button" class="btn danger" id="hapus">Hapus</button></div></form></details>' : '') +
      '<div class="box"><h3>Riwayat</h3><ol class="timeline">' + log.map(l => '<li><small class="muted">' + A().tgl(l.at) + ' ' + A().jam(l.at) + ' · ' + esc(l.oleh || '') + '</small><br>' + esc(l.aksi) + (l.catatan ? ': ' + esc(l.catatan) : '') + '</li>').join('') + '</ol></div></section></div>';
    const rpc = (btn, nama, p, pesan) => aksi(btn, async () => { await A().q(A().sb.rpc(nama, p)); A().toast(pesan); A().route(); });
    const fp = $('#fp');
    if (fp) {
      const gb = gpsBox($('#gps'));
      const fb = fotoBox($('#fb'), () => 'PERBAIKAN · ' + t.lokasi, gb.ambil);
      riwayat().then(r => saran(fp.tindakan, () => sering(r.map(x => x.tindakan))));
      fp.onsubmit = e => {
        e.preventDefault();
        if (!fb.foto.length) return A().toast('Ambil foto hasil perbaikan', 'err');
        const b = $('button.primary', fp);
        aksi(b, async () => { const foto = await unggah('perbaikan/' + id, fb.foto); await A().q(A().sb.rpc('insp_selesaikan', { p_id: id, p_tindakan: fp.tindakan.value.trim(), p_foto: foto })); A().toast('Temuan CLOSE'); A().route(); });
      };
    }
    if ($('#buka')) $('#buka').onclick = e => { const c = prompt('Apa yang belum sesuai? (dikirim ke PIC)'); if (c) rpc(e.target, 'insp_buka_lagi', { p_id: id, p_alasan: c }, 'Temuan dibuka lagi'); };
    const fu = $('#fu');
    if (fu) {
      riwayat().then(r => { saran(fu.deskripsi, () => sering(r.map(x => x.deskripsi))); saran(fu.rekomendasi, () => sering(r.map(x => x.rekomendasi))); });
      daftarArea().then(as => { fu.pic.innerHTML = as.map(a => '<option value="' + a.id + '"' + (a.id === t.pic_area_id ? ' selected' : '') + '>' + esc(a.nama) + '</option>').join(''); });
      fu.onsubmit = e => { e.preventDefault(); if (!fu.pic.value) return; rpc($('button', fu), 'insp_ubah_temuan', { p_id: id, p: { deskripsi: fu.deskripsi.value, rekomendasi: fu.rekomendasi.value, pic_area_id: +fu.pic.value, due_date: fu.due.value } }, 'Perubahan disimpan'); };
      $('#hapus').onclick = e => { const b = e.target; if (confirm('Hapus temuan salah input ini?')) aksi(b, async () => { await A().q(A().sb.rpc('insp_hapus_temuan', { p_id: id })); location.hash = '#/inspeksi/' + jobId; }); };
    }
  }

  /* ---------- export Excel, mengikuti form PICA (satu sheet per lokasi) ---------- */
  const muatExcel = () => window.ExcelJS ? Promise.resolve() : new Promise((ok, gagal) => {
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/exceljs@4.4.0/dist/exceljs.min.js';
    s.onload = ok; s.onerror = () => { s.remove(); gagal(new Error('Gagal memuat pembuat Excel. Cek sinyal.')); }; document.head.appendChild(s);
  });
  async function ekspor(j, items) {
    await muatExcel();
    const urls = await A().fotoUrls(items.flatMap(t => [t.foto?.[0]?.path, t.foto_perbaikan?.[0]?.path]).filter(Boolean), 'inspeksi');
    const wb = new window.ExcelJS.Workbook(), garis = { style: 'thin' }, kotak = { top: garis, left: garis, bottom: garis, right: garis };
    const nama = new Set();
    for (const lok of [...new Set(items.map(t => t.lokasi))]) {
      const list = items.filter(t => t.lokasi === lok);
      const dasar = lok.replace(/[\\/?*[\]:']/g, ' ').trim().slice(0, 27) || 'Area'; let sn = dasar, n = 2;
      while (nama.has(sn.toLowerCase())) sn = dasar + ' ' + n++; nama.add(sn.toLowerCase());
      const ws = wb.addWorksheet(sn, { pageSetup: { orientation: 'landscape', paperSize: 9, fitToPage: true, fitToWidth: 1, fitToHeight: 0 } });
      [5.7, 45, 40, 34, 30, 34, 16, 15, 11].forEach((w, i) => ws.getColumn(i + 1).width = w);
      const isi = (rentang, teks, font, align) => { ws.mergeCells(rentang); const c = ws.getCell(rentang.split(':')[0]); c.value = teks; c.font = font; c.alignment = Object.assign({ vertical: 'middle', wrapText: true }, align); };
      isi('A1:I1', 'SAFETY PATROL\nPICA ( Problem Identification & Corrective Action)', { size: 20, bold: true }, { horizontal: 'center' }); ws.getRow(1).height = 62;
      const dept = [...new Set(list.map(t => [namaPer(t.perusahaan_id), t.departemen].filter(Boolean).join(' / ')).filter(Boolean))].join(', ');
      const tglPertama = list.filter(t => !t.bawaan).map(t => t.created_at).sort()[0];
      isi('A2:B2', 'Hari/Tgl', { size: 14, bold: true }); isi('C2:C2', ': ' + (tglPertama ? A().tgl(tglPertama) : namaBulan(j.periode)), { size: 14, bold: true });
      isi('D2:D2', 'Lokasi', { size: 14, bold: true }); isi('E2:I2', ': ' + lok, { size: 14, bold: true });
      isi('A3:B3', 'Perusahaan/Departemen', { size: 14, bold: true }); isi('C3:I3', ': ' + dept, { size: 14, bold: true });
      ['NO.', 'DESKRIPSI', 'REKOMENDASI PERBAIKAN', 'FOTO TEMUAN', 'AFTER', 'FOTO PERBAIKAN', 'PIC', 'DUE DATE', 'STATUS'].forEach((h, i) => {
        const k = 'ABCDEFGHI'[i]; isi(k + '4:' + k + '5', h, { size: 12, bold: true }, { horizontal: 'center' });
        [4, 5].forEach(r => { ws.getCell(k + r).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF00FF00' } }; ws.getCell(k + r).border = kotak; });
      });
      for (let i = 0; i < list.length; i++) {
        const t = list[i], r = 6 + i, row = ws.getRow(r);
        row.values = [i + 1, t.deskripsi + (t.bawaan ? '\n[Bawaan Inspeksi ' + namaBulan(t.periode_asal) + ']' : ''), t.rekomendasi, '', t.tindakan || '', '', t.pic_nama, due(t), t.status === 'close' ? 'CLOSE' : 'Open'];
        row.height = 150;
        for (let c = 1; c <= 9; c++) { const cell = row.getCell(c); cell.border = kotak; cell.alignment = { vertical: 'middle', wrapText: true, horizontal: c === 1 || c >= 7 ? 'center' : 'left' }; }
        if (t.bawaan) row.getCell(2).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFFFE8C2' } };
        for (const [kol, foto] of [[3, t.foto?.[0]], [5, t.foto_perbaikan?.[0]]]) {
          if (!foto || !urls[foto.path]) continue;
          const res = await fetch(urls[foto.path]); if (!res.ok) throw new Error('Foto gagal diunduh, coba lagi');
          const blob = await res.blob(), bmp = await createImageBitmap(blob), s = Math.min(230 / bmp.width, 190 / bmp.height);
          const img = wb.addImage({ buffer: await blob.arrayBuffer(), extension: 'jpeg' });
          ws.addImage(img, { tl: { col: kol + .03, row: r - 1 + .03 }, ext: { width: Math.round(bmp.width * s), height: Math.round(bmp.height * s) }, editAs: 'oneCell' });
        }
      }
    }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([await wb.xlsx.writeBuffer()], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' }));
    a.download = 'PICA ' + j.judul.replace(/[\\/:*?"<>|]/g, ' ') + '.xlsx'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  }

  window.Insp = { view };
})();

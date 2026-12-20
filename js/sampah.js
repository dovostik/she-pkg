/* Batalkan & Hapus (Tempat Sampah): tombol di halaman detail, tombol per baris, halaman #/sampah untuk memulihkan / hapus permanen. */
(function () {
  const A = () => window.App;
  const $ = (s, el) => (el || document).querySelector(s);
  const esc = s => A().esc(s);
  const bisaHapus = () => ['admin', 'spv'].includes(A().role());

  /* halaman detail -> [tabel, id, halaman kembali] */
  function petaRute(parts, params) {
    const [p0, p1, p2] = parts;
    if (params && (params.get('cetak') || params.get('stiker'))) return null;
    if (p0 === 'mp' && p1) return ['kimper', p1, '#/mp'];
    if (p0 === 'pengajuan' && p1 && p1 !== 'baru') return ['kimper_pengajuan', p1, '#/pengajuan'];
    if (p0 === 'hazard' && p1 && !['baru', 'area'].includes(p1)) return ['hazard', p1, '#/hazard'];
    if (p0 === 'insiden' && p1 && p1 !== 'baru') return ['investigasi', p1, '#/insiden'];
    if (p0 === 'komisioning' && p1 && p1 !== 'baru') return ['kom', p1, '#/komisioning'];
    if (p0 === 'apd' && p1 === 'ba' && p2) return ['apd_ba', p2, '#/apd'];
    if (p0 === 'apd' && p1 === 'minta' && p2) return ['apd_minta', p2, '#/apd/minta'];
    if (p0 === 'apd' && p1 === 'k' && p2) return ['karyawan', p2, '#/apd/karyawan'];
    return null;
  }

  async function pasang(v, parts, params) {
    const m = petaRute(parts, params); if (!m || !v || !v.isConnected) return;
    let c; try { c = await A().q(A().sb.rpc('sampah_cek', { p_tabel: m[0], p_id: m[1] })); } catch (e) { return; }
    if (!c || !(c.hapus || c.batal) || !v.isConnected || $('.sampah-zona', v)) return;
    const box = document.createElement('section'); box.className = 'box sampah-zona no-print';
    box.innerHTML = '<div><b>' + (c.hapus ? 'Batalkan / hapus data' : 'Batalkan') + '</b><br><small class="muted">' +
      (c.hapus ? 'Data yang dihapus masuk Tempat Sampah dan masih bisa dipulihkan Administrator / SPV SHE.' : 'Pengajuan yang dibatalkan dipindah ke Tempat Sampah; tim SHE diberi tahu.') + '</small></div>' +
      '<div class="actions">' + (c.batal ? '<button class="btn ghost" data-j="batal">Batalkan</button>' : '') + (c.hapus ? '<button class="btn danger" data-j="hapus">🗑 Hapus</button>' : '') + '</div>';
    v.appendChild(box);
    box.querySelectorAll('[data-j]').forEach(b => { b.onclick = () => dialog(m[0], m[1], b.dataset.j, c, () => { location.hash = m[2]; }); });
  }

  /* tombol kecil per baris (hanya admin / SPV) */
  const btn = (tabel, id, judul) => bisaHapus() ? '<button type="button" class="btn sm ghost danger sampah-btn no-print" data-sampah="' + esc(tabel) + '" data-sid="' + esc(id) + '" title="Hapus ' + esc(judul || '') + '" aria-label="Hapus">🗑</button>' : '';
  document.addEventListener('click', async e => {
    const b = e.target.closest('[data-sampah]'); if (!b) return;
    e.preventDefault(); e.stopPropagation();
    A().busy(b, true);
    try { const c = await A().q(A().sb.rpc('sampah_cek', { p_tabel: b.dataset.sampah, p_id: b.dataset.sid })); A().busy(b, false);
      if (!c.hapus && !c.batal) return A().toast('Anda tidak berhak menghapus data ini', 'err');
      dialog(b.dataset.sampah, b.dataset.sid, c.hapus ? 'hapus' : 'batal', c, () => A().route());
    } catch (er) { A().busy(b, false); A().toast(A().errMsg(er), 'err'); }
  }, true);

  const daftar = (rows, kelas) => (rows || []).length ? '<ul class="sampah-ls ' + kelas + '">' + rows.map(x => '<li><b>' + x.n + '</b> ' + esc(x.label) + '</li>').join('') + '</ul>' : '';
  function dialog(tabel, id, jenis, c, selesai) {
    const hapus = jenis === 'hapus', tolak = (c.tolak || []).length > 0;
    const html = '<h2>' + (hapus ? '🗑 Hapus data' : 'Batalkan') + '</h2><p><b>' + esc(c.judul || '') + '</b></p>' +
      (c.galat ? '<p class="err">' + esc(c.galat) + '</p>' : '') +
      (tolak ? '<div class="sampah-tolak"><b>Tidak bisa dihapus</b> — masih dipakai oleh:' + daftar(c.tolak, '') + '<small>Hapus data tersebut lebih dulu, atau nonaktifkan saja.</small></div>' :
        ((c.ringkas || []).length > 1 || ((c.ringkas || [])[0] || {}).n > 1 ? '<p class="small">Ikut ' + (hapus ? 'terhapus' : 'dibatalkan') + ':</p>' + daftar(c.ringkas, 'ikut') : '') +
        ((c.lepas || []).length ? '<p class="small">Tetap disimpan, hanya tautannya dilepas:</p>' + daftar(c.lepas, 'lepas') : '') +
        (c.peringatan || []).map(p => '<p class="warn small">⚠ ' + esc(p) + '</p>').join('') +
        '<label>Alasan ' + (hapus ? 'penghapusan' : 'pembatalan') + ' <span class="err">*</span><textarea id="sAl" rows="2" required placeholder="mis. salah input, data ganda…"></textarea></label>' +
        '<p class="small muted">' + (hapus ? 'Data dipindah ke Tempat Sampah. Stok / kartu terkait ikut dikembalikan dan semuanya bisa dipulihkan.' : 'Tim SHE akan diberi tahu. Administrator / SPV SHE masih bisa memulihkannya.') + '</p>') +
      '<div class="actions"><button class="btn ghost" data-x>Tutup</button>' + (tolak ? '' : '<button class="btn ' + (hapus ? 'danger' : 'primary') + '" id="sOk">' + (hapus ? 'Hapus' : 'Batalkan pengajuan') + '</button>') + '</div>';
    const md = A().modal(html);
    const ok = $('#sOk', md); if (!ok) return;
    ok.onclick = async () => { const al = $('#sAl', md).value.trim(); if (al.length < 3) { A().toast('Isi alasan dulu', 'err'); $('#sAl', md).focus(); return; }
      A().busy(ok, true);
      try { await A().q(A().sb.rpc('sampah_hapus', { p_tabel: tabel, p_id: String(id), p_alasan: al, p_jenis: jenis }));
        md.remove();
        A().toast(hapus ? 'Data dihapus — bisa dipulihkan dari Tempat Sampah' : 'Dibatalkan'); selesai && selesai();
      } catch (er) { A().busy(ok, false); A().toast(A().errMsg(er), 'err'); } };
  }

  /* ---------- halaman Tempat Sampah ---------- */
  const tglJam = s => s ? new Date(s).toLocaleString('id-ID', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '';
  async function view(v, parts, params) {
    if (!bisaHapus()) { v.innerHTML = '<div class="empty">Tempat Sampah khusus Administrator / SPV SHE.</div>'; return; }
    const tab = params.get('t') || 'ada', cari = params.get('q') || '';
    let qy = A().sb.from('sampah').select('id,jenis,tabel,pk,judul,ringkas,alasan,oleh_nama,at,dipulihkan_at,dipulihkan_nama').order(tab === 'pulih' ? 'dipulihkan_at' : 'at', { ascending: false }).limit(300);
    qy = tab === 'pulih' ? qy.not('dipulihkan_at', 'is', null) : qy.is('dipulihkan_at', null);
    if (cari) qy = qy.or('judul.ilike.%' + cari.replace(/[%,()]/g, ' ') + '%,alasan.ilike.%' + cari.replace(/[%,()]/g, ' ') + '%');
    const rows = await A().q(qy);
    v.innerHTML = '<div class="page-head"><div><h1>🗑 Tempat Sampah</h1><div class="muted">Data yang dihapus atau dibatalkan. Pulihkan untuk mengembalikan persis seperti semula (termasuk stok).</div></div></div>' +
      '<div class="seg-tab">' + [['ada', 'Di tempat sampah'], ['pulih', 'Sudah dipulihkan']].map(([k, t]) => '<a href="#/sampah?t=' + k + '" class="' + (k === tab ? 'on' : '') + '">' + t + '</a>').join('') + '</div>' +
      '<form class="filters" id="sf"><input type="search" name="q" placeholder="Cari nomor, nama, alasan…" value="' + esc(cari) + '"><button class="btn">Cari</button></form>' +
      (rows.length ? '<div class="sampah-list">' + rows.map(r => '<div class="box sampah-it"><div class="grow"><span class="badge ' + (r.jenis === 'batal' ? 'warn' : 'err') + '">' + (r.jenis === 'batal' ? 'Dibatalkan' : 'Dihapus') + '</span> <b>' + esc(r.judul) + '</b>' +
          '<div class="small muted">' + esc(r.oleh_nama || '') + ' · ' + tglJam(r.at) + ' · alasan: ' + esc(r.alasan) + '</div>' +
          ((r.ringkas || []).length > 1 ? '<div class="small muted">Berisi: ' + r.ringkas.map(x => x.n + ' ' + esc(x.label)).join(', ') + '</div>' : '') +
          (r.dipulihkan_at ? '<div class="small ok-t">Dipulihkan oleh ' + esc(r.dipulihkan_nama || '') + ' · ' + tglJam(r.dipulihkan_at) + '</div>' : '') + '</div>' +
          '<div class="actions">' + (r.dipulihkan_at ? '' : '<button class="btn primary sm" data-pulih="' + r.id + '">↩ Pulihkan</button>') + '<button class="btn ghost danger sm" data-buang="' + r.id + '">Hapus permanen</button></div></div>').join('') + '</div>'
        : '<div class="empty">' + (tab === 'pulih' ? 'Belum ada data yang dipulihkan.' : 'Tempat sampah kosong.') + '</div>');
    $('#sf').onsubmit = e => { e.preventDefault(); location.hash = '#/sampah?t=' + tab + '&q=' + encodeURIComponent(e.target.q.value); };
    v.querySelectorAll('[data-pulih]').forEach(b => { b.onclick = async () => {
      if (!confirm('Pulihkan data ini beserta semua yang ikut terhapus?')) return;
      A().busy(b, true);
      try { const r = await A().q(A().sb.rpc('sampah_pulihkan', { p_id: b.dataset.pulih })); A().toast('Data dipulihkan');
        const [t, id] = String(r).split('/'); const ke = { kimper: '#/mp/', kimper_pengajuan: '#/pengajuan/', hazard: '#/hazard/', investigasi: '#/insiden/', kom: '#/komisioning/', apd_ba: '#/apd/ba/', apd_minta: '#/apd/minta/', karyawan: '#/apd/k/' }[t];
        if (ke) location.hash = ke + id; else A().route();
      } catch (er) { A().busy(b, false); A().toast(A().errMsg(er), 'err'); } }; });
    v.querySelectorAll('[data-buang]').forEach(b => { b.onclick = async () => {
      if (!confirm('Hapus PERMANEN? Data ini tidak bisa dipulihkan lagi.')) return;
      A().busy(b, true);
      try { await A().q(A().sb.rpc('sampah_buang', { p_id: b.dataset.buang })); A().toast('Dihapus permanen'); A().route(); } catch (er) { A().busy(b, false); A().toast(A().errMsg(er), 'err'); } }; });
  }

  window.Sampah = { pasang, btn, view, dialog };
})();

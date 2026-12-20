/* APD karyawan internal + Berita Acara Kerusakan/Kehilangan APD (SHE-FO-003).
   Alur BA: karyawan isi tanpa akun (?ba=1) → atasan setuju lewat tautan tanpa akun (?ba_atasan=TOKEN)
   → SPV SHE setuju di web → APD boleh diganti sebelum jatuh tempo (catat penyerahan). */
(function () {
  const A = () => window.App;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => A().esc(s);
  const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };

  const GAMBAR = [['helm', 'Helm', 'img/apd/helm.png'], ['kacamata', 'Kacamata', 'img/apd/kacamata.png'], ['rompi', 'Rompi', 'img/apd/rompi.jpg'],
    ['sepatu-ka', 'Sepatu kanan', 'img/apd/sepatu-ka.png'], ['sepatu-ki', 'Sepatu kiri', 'img/apd/sepatu-ki.png']];
  // APD → gambar sketsa yang boleh ditandai
  const GAMBAR_APD = { HELM: ['helm'], INNER: ['helm'], KCMT: ['kacamata'], ROMPI: ['rompi'], SHOES: ['sepatu-ka', 'sepatu-ki'], BOOTS: ['sepatu-ka', 'sepatu-ki'] };
  const gambarBoleh = kodes => new Set(kodes.flatMap(k => GAMBAR_APD[k] || []));
  const ST = { menunggu_atasan: 'Menunggu atasan', menunggu_she: 'Menunggu SPV SHE', disetujui: 'Disetujui', ditolak: 'Ditolak' };
  const stBadge = s => '<span class="badge ba-' + s + '">' + (ST[s] || s) + '</span>';
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const wib = d => new Date(new Date(d).toLocaleString('en-US', { timeZone: 'Asia/Jakarta' }));
  const tglPanjang = d => { const x = wib(d); return x.getDate() + ' ' + ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'][x.getMonth()] + ' ' + x.getFullYear(); };
  const jamWib = d => { const x = wib(d); return String(x.getHours()).padStart(2, '0') + ':' + String(x.getMinutes()).padStart(2, '0') + ' WIB'; };
  const hari = d => HARI[wib(d).getDay()];
  const tgl = s => A().tgl(s);
  const urlAtasan = tok => location.origin + location.pathname + '?ba_atasan=' + tok;
  const waLink = (nomor, nama, tok) => 'https://wa.me/?text=' + encodeURIComponent('Mohon persetujuan Berita Acara Kerusakan/Kehilangan APD ' + nomor + ' atas nama ' + nama + ':\n' + urlAtasan(tok));
  const idHP = async () => (window.Hazard && Hazard.idPerangkat) ? await Hazard.idPerangkat() : (ls.get('apd_dev') || (() => { const v = (crypto.randomUUID ? crypto.randomUUID() : String(Date.now()) + Math.random().toString(16).slice(2)); ls.set('apd_dev', v); return v; })());
  const pubWrap = (judul, inner) => '<div class="publik"><header class="pub-head"><img class="pub-logo" src="img/pkg-mark.svg" alt=""><b>SHE PKG</b> · ' + esc(judul) + '</header><main class="pub-main">' + inner + '</main></div>';

  /* ---------- sketsa: tandai bagian APD yang rusak ---------- */
  function sketsaHTML(marks, edit, boleh) {
    return '<div class="sketsa' + (edit ? ' edit' : '') + '">' + GAMBAR.map(([g, label, src]) => '<figure data-g="' + g + '"' + (edit && boleh && !boleh.has(g) ? ' class="mati"' : '') + '><div class="sk-img"><img src="' + src + '" alt="' + label + '" draggable="false">' +
      (marks || []).filter(m => m.g === g).map((m, i) => '<i class="sk-x" style="left:' + (m.x * 100) + '%;top:' + (m.y * 100) + '%" data-i="' + (marks.indexOf(m)) + '"></i>').join('') +
      '</div><figcaption>' + label + '</figcaption></figure>').join('') + '</div>';
  }
  function pasangSketsa(wrap, marks, bolehFn) {
    const gambar = () => {
      const boleh = bolehFn ? bolehFn() : null;
      if (boleh) for (let i = marks.length - 1; i >= 0; i--) if (!boleh.has(marks[i].g)) marks.splice(i, 1);
      wrap.innerHTML = (boleh && !boleh.size ? '<p class="small muted">Centang APD yang rusak dulu (helm, kacamata, rompi, atau sepatu) — gambarnya akan aktif untuk ditandai.</p>' : '') + sketsaHTML(marks, true, boleh); ikat(); };
    const ikat = () => $$('figure:not(.mati) .sk-img', wrap).forEach(box => {
      box.onclick = e => {
        if (e.target.classList.contains('sk-x')) { marks.splice(+e.target.dataset.i, 1); return gambar(); }
        const r = box.getBoundingClientRect(); if (marks.length >= 40) return;
        marks.push({ g: box.parentNode.dataset.g, x: +((e.clientX - r.left) / r.width).toFixed(3), y: +((e.clientY - r.top) / r.height).toFixed(3) }); gambar();
      };
    });
    gambar();
    return gambar;
  }

  /* ---------- tanda tangan di layar ---------- */
  function padTtd(wrap) {
    wrap.innerHTML = '<canvas class="ttd-pad" width="600" height="220"></canvas><div class="ttd-aksi"><span class="small muted">Tanda tangan dengan jari / mouse di kotak</span><button type="button" class="btn sm ghost">Ulangi</button></div>';
    const c = $('canvas', wrap), g = c.getContext('2d'); let isi = false, turun = false, last = null;
    g.lineWidth = 3.2; g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#0b2a6f';
    const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * c.width / r.width, (e.clientY - r.top) * c.height / r.height]; };
    c.addEventListener('pointerdown', e => { turun = true; last = pos(e); c.setPointerCapture(e.pointerId); e.preventDefault(); });
    c.addEventListener('pointermove', e => { if (!turun) return; const p = pos(e); g.beginPath(); g.moveTo(last[0], last[1]); g.lineTo(p[0], p[1]); g.stroke(); last = p; isi = true; e.preventDefault(); });
    ['pointerup', 'pointercancel', 'pointerleave'].forEach(t => c.addEventListener(t, () => { turun = false; }));
    $('button', wrap).onclick = () => { g.clearRect(0, 0, c.width, c.height); isi = false; };
    return { kosong: () => !isi, data: () => isi ? c.toDataURL('image/png') : null };
  }

  /* ---------- foto: perkecil sebelum dikirim ---------- */
  async function kecilkan(file, maks = 1280) {
    const img = await new Promise((ok, no) => { const u = URL.createObjectURL(file), i = new Image(); i.onload = () => ok(i); i.onerror = () => no(new Error('Foto tidak bisa dibaca')); i.src = u; });
    const s = Math.min(1, maks / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.round(img.naturalWidth * s); c.height = Math.round(img.naturalHeight * s); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
    let q = .72, d = c.toDataURL('image/jpeg', q); while (d.length > 850000 && q > .35) { q -= .1; d = c.toDataURL('image/jpeg', q); }
    return d;
  }

  const isiTglLokal = d => { const x = wib(d), p = n => String(n).padStart(2, '0'); return x.getFullYear() + '-' + p(x.getMonth() + 1) + '-' + p(x.getDate()) + 'T' + p(x.getHours()) + ':' + p(x.getMinutes()); };
  const dariTglLokal = s => s ? new Date(s + ':00+07:00').toISOString() : null;

  /* ================= HALAMAN PUBLIK: buat BA ================= */
  async function viewPublik() {
    const dev = await idHP();
    const riwayat = ls.get('apd_ba_saya', []);
    document.body.innerHTML = pubWrap('Berita Acara Kerusakan/Kehilangan APD',
      '<p class="small muted">Form SHE-FO-003 untuk karyawan internal Padang Karunia Group (tanpa akun). Setelah dikirim, BA disetujui <b>atasan</b> lewat tautan, lalu <b>SPV SHE</b>. APD yang rusak/hilang boleh diganti setelah BA disetujui.</p>' +
      (riwayat.length ? '<details class="ba-saya"><summary>BA yang pernah dikirim dari HP ini (' + riwayat.length + ')</summary>' + riwayat.slice(-8).reverse().map(r => '<div class="ba-saya-row"><b>' + esc(r.nomor) + '</b> · ' + esc(r.nama) + ' · ' + esc(r.apd || '') + '<br><a href="' + esc(waLink(r.nomor, r.nama, r.token)) + '" target="_blank" rel="noopener">Kirim ulang ke atasan (WhatsApp)</a> · <a href="?ba_atasan=' + esc(r.token) + '">Lihat status</a></div>').join('') + '</details>' : '') +
      '<form id="fba" class="form" autocomplete="off">' +
      '<fieldset><legend>1. Nama karyawan</legend><div id="kpilih"><label class="lbl">Cari nama atau NPK<input id="kcari" placeholder="Ketik minimal 3 huruf…" inputmode="search"></label><div id="khasil" class="kr-hasil"></div></div></fieldset>' +
      '<div id="sisa" hidden>' +
      '<fieldset><legend>2. Kejadian</legend><div class="seg"><label><input type="radio" name="kej" value="rusak" checked><span>Rusak</span></label><label><input type="radio" name="kej" value="hilang"><span>Hilang</span></label></div>' +
        '<div class="grid2"><label class="lbl">Hari, tanggal &amp; waktu<input type="datetime-local" name="waktu" required></label><label class="lbl">Lokasi<input name="lokasi" required minlength="3" placeholder="mis. Pit 3, Workshop ABA"></label></div><p class="small muted" id="harinya"></p></fieldset>' +
      '<fieldset><legend>3. APD yang rusak / hilang</legend><p class="small muted">Centang semua APD yang rusak/hilang (boleh lebih dari satu).</p><div class="serah-grid" id="apdlist"></div></fieldset>' +
      '<fieldset><legend>4. Uraian kejadian</legend><textarea name="uraian" rows="4" required minlength="10" placeholder="Ceritakan bagaimana APD rusak / hilang"></textarea></fieldset>' +
      '<fieldset id="fsk"><legend>5. Sketsa kerusakan</legend><p class="small muted">Ketuk bagian APD yang rusak untuk memberi tanda ✕ (ketuk tanda untuk menghapus).</p><div id="sk"></div></fieldset>' +
      '<fieldset><legend>6. Foto per APD <span id="fwajib" class="small muted"></span></legend><p class="small muted">Satu foto untuk setiap APD yang dicentang (maks 3 per APD). Foto langsung dari kamera — otomatis diberi stempel waktu, nama & APD.</p><div id="fotoapd"></div></fieldset>' +
      '<fieldset><legend>7. Tanda tangan pembuat (yang bersangkutan)</legend><div id="ttd"></div></fieldset>' +
      '<div class="note small">Pengajuan ini menyimpan identitas perangkat & alamat IP untuk mencegah BA atas nama orang lain. Persetujuan atasan wajib dari HP atasan sendiri.</div>' +
      '<div class="actions"><button class="btn primary" id="kirim">Kirim BA</button><a class="btn ghost" href="./">Batal</a></div></div></form>');
    const f = $('#fba'); let kar = null; const marks = [], foto = [];
    f.waktu.value = isiTglLokal(new Date());
    const tHari = () => { $('#harinya').textContent = f.waktu.value ? 'Hari: ' + hari(dariTglLokal(f.waktu.value)) + ', ' + tglPanjang(dariTglLokal(f.waktu.value)) + ' pukul ' + jamWib(dariTglLokal(f.waktu.value)) : ''; };
    f.waktu.oninput = tHari; tHari();
    let gambarSketsa = () => {};
    const ttd = padTtd($('#ttd'));
    let tm = null;
    $('#kcari').oninput = e => {
      clearTimeout(tm); const qv = e.target.value.trim(); if (qv.length < 3) { $('#khasil').innerHTML = ''; return; }
      tm = setTimeout(async () => {
        try { const r = await A().q(A().sb.rpc('apd_publik_cari', { p_q: qv }));
          $('#khasil').innerHTML = r.length ? r.map(k => '<button type="button" class="kr-opt" data-id="' + k.id + '"><b>' + esc(k.nama) + '</b><small>' + esc([k.jabatan, k.departemen, k.perusahaan].filter(Boolean).join(' · ')) + '</small></button>').join('') : '<p class="small muted">Nama tidak ditemukan. Hubungi tim SHE bila nama Anda belum terdaftar.</p>';
          $$('.kr-opt').forEach(b => b.onclick = () => pilih(b.dataset.id));
        } catch (er) { A().toast(A().errMsg(er), 'err'); }
      }, 300);
    };
    async function pilih(id) {
      try {
        kar = await A().q(A().sb.rpc('apd_publik_karyawan', { p_id: id }));
        $('#kpilih').innerHTML = '<div class="kr-kartu"><b>' + esc(kar.nama) + '</b><small>' + esc([kar.jabatan, kar.departemen, kar.perusahaan].filter(Boolean).join(' · ')) + (kar.nik ? ' · NIK/NPK ' + esc(kar.nik) : '') + '</small><button type="button" class="btn sm ghost" id="ganti">Ganti</button></div>';
        $('#ganti').onclick = () => viewPublik();
        $('#apdlist').innerHTML = kar.apd.map(a => '<label class="serah-it"><input type="checkbox" name="apd" value="' + esc(a.kode) + '"> <b>' + esc(a.nama) + '</b><small>terakhir terima: ' + (a.tgl ? tgl(a.tgl) : 'belum tercatat') + '</small>' +
          '<input name="uk_' + esc(a.kode) + '" placeholder="ukuran (mis. 8, L)" value="' + esc(a.ukuran && a.ukuran !== '-' ? a.ukuran : '') + '"></label>').join('');
        gambarSketsa = pasangSketsa($('#sk'), marks, () => gambarBoleh(dipilih().map(x => x.jenis_kode)));
        $$('input[name=apd]', f).forEach(c => c.onchange = () => { gambarSketsa(); gambarFoto(); }); gambarFoto();
        $('#sisa').hidden = false;
      } catch (er) { A().toast(A().errMsg(er), 'err'); }
    }
    const dipilih = () => $$('input[name=apd]:checked', f).map(c => ({ jenis_kode: c.value, ukuran: f['uk_' + c.value].value.trim(), nama: kar.apd.find(a => a.kode === c.value).nama }));
    const kej = () => f.kej.value;
    const sesuaiKej = () => { $('#fwajib').textContent = kej() === 'rusak' ? '(wajib tiap APD)' : '(opsional)'; $('#fsk').style.display = kej() === 'rusak' ? '' : 'none'; };
    $$('input[name=kej]', f).forEach(r => r.onchange = () => { sesuaiKej(); if (kar) gambarFoto(); }); sesuaiKej();
    // foto per APD: [{ jenis_kode, data }]
    const fotoApd = k => foto.filter(x => x.jenis_kode === k);
    const stempel = (nama, at) => ['BA APD · ' + nama + ' (' + kej() + ')', at.toLocaleString('id-ID', { timeZone: 'Asia/Jakarta', day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).replace(/\./g, ':') + ' WIB · ' + (f.lokasi.value.trim() || '-'),
      'Karyawan: ' + kar.nama + ' · ' + dev.slice(0, 8)];
    function gambarFoto() {
      const items = kar ? dipilih() : [];
      for (let i = foto.length - 1; i >= 0; i--) if (!items.some(x => x.jenis_kode === foto[i].jenis_kode)) foto.splice(i, 1);
      $('#fotoapd').innerHTML = items.length ? items.map(x => { const fs = fotoApd(x.jenis_kode);
        return '<div class="foto-apd"><div class="foto-apd-judul"><b>' + esc(x.nama) + '</b> <span class="small ' + (fs.length ? 'muted' : 'err') + '">' + (fs.length ? fs.length + ' foto' : (kej() === 'rusak' ? 'belum ada foto' : 'opsional')) + '</span></div>' +
          '<div class="foto-grid">' + fs.map(d => '<span class="fthumb"><img src="' + d.data + '" alt="Foto ' + esc(x.nama) + '"><button type="button" data-hapus="' + foto.indexOf(d) + '" aria-label="Hapus foto">✕</button></span>').join('') + '</div>' +
          (fs.length < 3 ? '<div class="actions"><button type="button" class="btn primary sm" data-kam="' + esc(x.jenis_kode) + '">📷 Foto ' + esc(x.nama) + '</button><label class="btn ghost sm">Galeri<input type="file" accept="image/*" hidden data-gal="' + esc(x.jenis_kode) + '"></label></div>' : '') + '</div>'; }).join('')
        : '<p class="small muted">Centang APD di bagian 3 dulu.</p>';
      $$('[data-hapus]', $('#fotoapd')).forEach(bt => bt.onclick = () => { foto.splice(+bt.dataset.hapus, 1); gambarFoto(); });
      $$('[data-kam]', $('#fotoapd')).forEach(bt => bt.onclick = async () => {
        if (!window.Hazard?.kamera) return A().toast('Kamera tidak tersedia, pakai Galeri', 'err');
        const kd = bt.dataset.kam, nm = dipilih().find(x => x.jenis_kode === kd).nama, at = new Date();
        const blob = await Hazard.kamera(() => stempel(nm, at), 'Foto ' + nm + ' — otomatis diberi stempel waktu, nama & APD.');
        if (!blob) return;
        try { foto.push({ jenis_kode: kd, data: await kecilkan(blob) }); gambarFoto(); } catch (er) { A().toast(A().errMsg(er), 'err'); }
      });
      $$('[data-gal]', $('#fotoapd')).forEach(inp => inp.onchange = async e => { const fl = e.target.files[0]; e.target.value = ''; if (!fl) return;
        try { foto.push({ jenis_kode: inp.dataset.gal, data: await kecilkan(fl) }); gambarFoto(); } catch (er) { A().toast(A().errMsg(er), 'err'); } });
    }
    f.onsubmit = async e => {
      e.preventDefault(); const b = $('#kirim');
      if (!kar) return A().toast('Pilih nama karyawan dulu', 'err');
      const items = dipilih(); if (!items.length) return A().toast('Centang minimal satu APD yang rusak/hilang', 'err');
      const tanpaFoto = items.filter(x => !fotoApd(x.jenis_kode).length);
      if (kej() === 'rusak' && tanpaFoto.length) return A().toast('Foto wajib untuk setiap APD: ' + tanpaFoto.map(x => x.nama).join(', '), 'err');
      if (ttd.kosong()) return A().toast('Tanda tangan pembuat wajib', 'err');
      const p = { perangkat_id: dev, client_id: (crypto.randomUUID ? crypto.randomUUID() : dev + '-' + Date.now()), karyawan_id: kar.id, jenis_kejadian: kej(),
        kejadian_at: dariTglLokal(f.waktu.value), lokasi: f.lokasi.value.trim(), items: items.map(x => ({ jenis_kode: x.jenis_kode, ukuran: x.ukuran })), uraian: f.uraian.value.trim(),
        sketsa: kej() === 'rusak' ? marks : [], foto, ttd: ttd.data() };
      A().busy(b, true, 'Mengirim…');
      try {
        const r = await A().q(A().sb.rpc('apd_ba_kirim', { p }));
        const apdNm = items.map(x => x.nama).join(', ');
        const rw = ls.get('apd_ba_saya', []); rw.push({ nomor: r.nomor, token: r.token, nama: kar.nama, apd: apdNm, at: new Date().toISOString() }); ls.set('apd_ba_saya', rw.slice(-20));
        $('.pub-main').innerHTML = '<div class="note ok"><b>BA ' + esc(r.nomor) + ' terkirim.</b><br>' + esc(kar.nama) + ' · ' + esc(apdNm) + ' ' + kej() + '.</div>' +
          '<h3>Langkah berikutnya: minta persetujuan atasan</h3><p>Kirim tautan ini ke <b>atasan langsung</b>. Atasan membuka tautan di HP-nya, mengisi nama & jabatan, lalu tanda tangan. Setelah itu BA diteruskan ke SPV SHE.</p>' +
          '<div class="actions"><a class="btn primary" href="' + esc(waLink(r.nomor, kar.nama, r.token)) + '" target="_blank" rel="noopener">Kirim ke atasan via WhatsApp</a><button class="btn" id="salin">Salin tautan</button></div>' +
          '<p class="small muted break">' + esc(urlAtasan(r.token)) + '</p><div class="actions"><a class="btn ghost" href="./?ba=1">Buat BA lain</a><a class="btn ghost" href="./">Ke halaman masuk</a></div>';
        $('#salin').onclick = async () => { try { await navigator.clipboard.writeText(urlAtasan(r.token)); A().toast('Tautan disalin'); } catch (er) { A().toast('Salin manual tautan di bawah', 'err'); } };
        window.scrollTo(0, 0);
      } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); }
    };
  }

  const kelompokFoto = (b, fotos) => { const g = new Map();
    fotos.forEach(x => { const nm = ((b.items || []).find(i => i.jenis_kode === x.jenis_kode) || {}).nama || 'APD'; if (!g.has(nm)) g.set(nm, []); g.get(nm).push(x); });
    return [...g]; };
  /* isi BA (dipakai halaman atasan, detail SHE, dan cetak) */
  function isiBA(b, file) {
    const fotos = file.filter(x => x.jenis === 'foto');
    return '<table class="ba-tabel">' +
      '<tr><th>Nomor</th><td>' + esc(b.nomor) + '</td></tr>' +
      '<tr><th>Kejadian</th><td><b>' + (b.jenis_kejadian === 'hilang' ? 'KEHILANGAN' : 'KERUSAKAN') + '</b> — ' + hari(b.kejadian_at) + ', ' + tglPanjang(b.kejadian_at) + ' · ' + jamWib(b.kejadian_at) + '</td></tr>' +
      '<tr><th>Lokasi</th><td>' + esc(b.lokasi) + '</td></tr>' +
      '<tr><th>Nama</th><td>' + esc(b.nama) + '</td></tr><tr><th>Jabatan</th><td>' + esc(b.jabatan || '-') + (b.departemen ? ' · ' + esc(b.departemen) : '') + (b.perusahaan ? ' · ' + esc(b.perusahaan) : '') + '</td></tr>' +
      '<tr><th>NIK</th><td>' + esc(b.nik || '-') + '</td></tr></table>' +
      '<table class="tbl ba-item"><thead><tr><th>Jenis APD</th><th>Ukuran</th><th>Tgl terakhir terima</th>' + (b.status === 'disetujui' ? '<th>Pengganti</th>' : '') + '</tr></thead><tbody>' +
      (b.items || []).map(i => '<tr><td>' + esc(i.nama || i.jenis_kode) + '</td><td>' + esc(i.ukuran || '-') + '</td><td>' + (i.tgl_terakhir_terima ? tgl(i.tgl_terakhir_terima) : '-') + '</td>' + (b.status === 'disetujui' ? '<td>' + (i.diganti_at ? 'sudah ' + tgl(i.diganti_at) : '<b>belum</b>') + '</td>' : '') + '</tr>').join('') + '</tbody></table>' +
      '<h4>Uraian kejadian</h4><p class="ba-uraian">' + esc(b.uraian) + '</p>' +
      (b.jenis_kejadian === 'rusak' ? '<h4>Sketsa kerusakan</h4>' + sketsaHTML(b.sketsa || [], false) : '') +
      (fotos.length ? '<h4>Foto</h4>' + kelompokFoto(b, fotos).map(([nm, fs]) => '<div class="foto-apd-judul"><b>' + esc(nm) + '</b></div><div class="ba-foto">' + fs.map(x => '<a href="' + x.data + '" target="_blank" rel="noopener"><img src="' + x.data + '" alt="Foto ' + esc(nm) + '"></a>').join('') + '</div>').join('') : '');
  }

  /* ================= HALAMAN PUBLIK: persetujuan atasan ================= */
  async function viewAtasan(token) {
    document.body.innerHTML = pubWrap('Persetujuan BA APD', '<div class="loading">Memuat…</div>');
    let b;
    try { b = await A().q(A().sb.rpc('apd_ba_atasan_info', { p_token: token })); }
    catch (e) { $('.pub-main').innerHTML = '<div class="note err">' + esc(A().errMsg(e)) + '</div><a class="btn ghost" href="./">Ke halaman masuk</a>'; return; }
    const ttdP = (b.file || []).find(x => x.jenis === 'ttd_pembuat');
    const keputusan = b.status === 'menunggu_atasan'
      ? '<form id="fat" class="form"><h3>Persetujuan atasan (Section Head)</h3>' +
        '<div class="grid2"><label class="lbl">Nama atasan<input name="nama" required minlength="3" value="' + esc(ls.get('apd_atasan', {}).nama || '') + '"></label><label class="lbl">Jabatan<input name="jabatan" required value="' + esc(ls.get('apd_atasan', {}).jabatan || '') + '" placeholder="mis. Supt. Produksi"></label></div>' +
        '<label class="lbl">Catatan <small class="muted">(wajib bila menolak)</small><textarea name="catatan" rows="2"></textarea></label>' +
        '<div class="lbl">Tanda tangan atasan</div><div id="ttd"></div>' +
        '<div class="actions"><button class="btn primary" name="aksi" value="setuju">✓ Setujui</button><button class="btn danger" name="aksi" value="tolak" type="submit">Tolak</button></div></form>'
      : '<div class="note ' + (b.status === 'ditolak' ? 'err' : 'ok') + '"><b>' + (ST[b.status] || b.status) + '</b>' +
        (b.atasan_nama ? '<br>Atasan: ' + esc(b.atasan_nama) + ' (' + esc(b.atasan_jabatan || '') + ') · ' + tglPanjang(b.atasan_at) : '') +
        (b.status === 'ditolak' ? '<br>Alasan (' + (b.ditolak_oleh === 'she' ? 'SPV SHE' : 'atasan') + '): ' + esc(b.alasan_tolak || '-') : '') + '</div>';
    $('.pub-main').innerHTML = '<div class="head-badges">' + stBadge(b.status) + '</div><h2>BA ' + (b.jenis_kejadian === 'hilang' ? 'Kehilangan' : 'Kerusakan') + ' APD</h2>' + isiBA(b, b.file || []) +
      (ttdP ? '<h4>Tanda tangan pembuat</h4><img class="ttd-img" src="' + ttdP.data + '" alt="Tanda tangan ' + esc(b.nama) + '">' : '') + keputusan;
    const f = $('#fat'); if (!f) return;
    const pad = padTtd($('#ttd')); let aksi = 'setuju';
    $$('button[name=aksi]', f).forEach(x => x.onclick = () => { aksi = x.value; });
    f.onsubmit = async e => {
      e.preventDefault(); const btn = $('button[value=' + aksi + ']', f);
      if (pad.kosong()) return A().toast('Tanda tangan atasan wajib', 'err');
      if (aksi === 'tolak' && f.catatan.value.trim().length < 3) return A().toast('Isi alasan penolakan di catatan', 'err');
      ls.set('apd_atasan', { nama: f.nama.value.trim(), jabatan: f.jabatan.value.trim() });
      A().busy(btn, true, 'Mengirim…');
      try { await A().q(A().sb.rpc('apd_ba_atasan_putus', { p_token: token, p_setuju: aksi === 'setuju', p_nama: f.nama.value.trim(), p_jabatan: f.jabatan.value.trim(), p_catatan: f.catatan.value.trim() || null, p_ttd: pad.data(), p_perangkat: await idHP() }));
        A().toast(aksi === 'setuju' ? 'BA disetujui — diteruskan ke SPV SHE' : 'BA ditolak'); viewAtasan(token);
      } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(btn, false); }
    };
  }

  /* ================= MENU APD (tim SHE / gudang) ================= */
  const bolehApd = () => A().isShe() || A().role() === 'gudang';
  const bolehSetuju = () => ['spv', 'admin'].includes(A().role());
  const tabs = aktif => '<div class="tabs">' + [['ba', 'BA kerusakan/kehilangan'], ['minta', 'Karyawan baru'], ['karyawan', 'APD karyawan']].map(([k, t]) => '<a href="#/apd/' + k + '" class="' + (aktif === k ? 'on' : '') + '">' + t + '</a>').join('') + '</div>';
  let JENIS = null;
  const jenisList = async () => JENIS || (JENIS = await A().q(A().sb.from('apd_jenis').select('kode,nama,umur_pakai_hari,habis_pakai,pakai_ukuran,ukuran,urut').eq('aktif', true).order('urut')));
  const sisaHari = d => d ? Math.round((new Date(d + 'T00:00:00') - new Date(new Date().toDateString())) / 864e5) : null;
  const chip = (j, a) => {
    if (!a) return '<span class="apd-chip kosong" title="' + esc(j.nama) + ': belum tercatat">' + esc(j.nama) + '<small>—</small></span>';
    const s = a.st !== 'dipakai' ? null : sisaHari(a.jt), kl = a.st === 'rusak' || a.st === 'hilang' ? 'merah' : s === null ? 'abu' : s < 0 ? 'merah' : s <= 30 ? 'kuning' : 'hijau';
    const ket = a.st === 'rusak' || a.st === 'hilang' ? a.st + ' — boleh diganti' : s === null ? 'habis pakai' : s < 0 ? 'lewat ' + (-s) + ' hr' : 'ganti ' + tgl(a.jt);
    return '<span class="apd-chip ' + kl + '" title="' + esc(j.nama + ': terima ' + tgl(a.tgl) + ' · ' + ket) + '">' + esc(j.nama) + '<small>' + tgl(a.tgl) + '</small></span>';
  };

  async function view(v, parts, params) {
    if (!bolehApd()) { v.innerHTML = '<div class="empty">Khusus tim SHE / gudang.</div>'; return; }
    if (parts[1] === 'ba' && parts[2]) return viewBADetail(v, parts[2], params);
    if (parts[1] === 'k' && parts[2]) return viewKaryawan(v, parts[2], params);
    if (parts[1] === 'karyawan') return viewDaftarKaryawan(v, params);
    if (parts[1] === 'minta') return parts[2] ? viewMintaDetail(v, parts[2], params) : viewDaftarMinta(v, params);
    return viewDaftarBA(v, params);
  }

  async function viewDaftarBA(v, params) {
    const st = params.get('st') ?? 'proses';
    let qy = A().sb.from('apd_ba').select('id,nomor,nama,jabatan,perusahaan,jenis_kejadian,jenis_kode,kejadian_at,status,atasan_nama,diganti_at,created_at,apd_ba_item(jenis_kode)').order('created_at', { ascending: false }).limit(300);
    if (st === 'proses') qy = qy.in('status', ['menunggu_atasan', 'menunggu_she']); else if (st === 'ganti') qy = qy.eq('status', 'disetujui').is('diganti_at', null); else if (st) qy = qy.eq('status', st);
    const [rows, jenis] = await Promise.all([A().q(qy), jenisList()]);
    const nmJ = k => (jenis.find(j => j.kode === k) || {}).nama || k;
    const link = location.origin + location.pathname + '?ba=1';
    v.innerHTML = '<div class="page-head"><div><h1>APD</h1><div class="muted">BA kerusakan/kehilangan (SHE-FO-003): karyawan isi tanpa akun → atasan setuju lewat tautan → SPV SHE.</div></div>' +
      '<div class="actions"><button class="btn" id="bagi">Bagikan link form BA</button></div></div>' + tabs('ba') +
      '<div class="filters"><select id="fst">' + [['proses', 'Dalam proses'], ['menunggu_atasan', 'Menunggu atasan'], ['menunggu_she', 'Menunggu SPV SHE'], ['ganti', 'Disetujui — APD belum diganti'], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak'], ['', 'Semua']].map(([k, t]) => '<option value="' + k + '"' + (k === st ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>' +
      (rows.length ? '<div class="apd-list">' + rows.map(r => '<a class="row" href="#/apd/ba/' + r.id + '"><div><b>' + esc(r.nama) + '</b> · ' + esc((r.apd_ba_item || [{ jenis_kode: r.jenis_kode }]).map(i => nmJ(i.jenis_kode)).join(', ')) + ' <span class="muted">' + (r.jenis_kejadian === 'hilang' ? 'hilang' : 'rusak') + '</span>' +
        '<small>' + esc(r.nomor) + ' · ' + esc(r.jabatan || '') + (r.perusahaan ? ' · ' + esc(r.perusahaan) : '') + ' · kejadian ' + tgl(r.kejadian_at) + (r.atasan_nama ? ' · atasan ' + esc(r.atasan_nama) : '') + '</small></div>' +
        '<div>' + stBadge(r.status) + (r.status === 'disetujui' ? (r.diganti_at ? ' <span class="badge ok">sudah diganti</span>' : ' <span class="badge warn">perlu diganti</span>') : '') + '</div></a>').join('') + '</div>'
        : '<div class="empty">Tidak ada BA pada filter ini.</div>');
    $('#fst').onchange = e => { location.hash = '#/apd/ba?st=' + e.target.value; };
    $('#bagi').onclick = () => {
      const m = A().modal('<div class="modal-head"><b>Link form BA kerusakan/kehilangan APD</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div>' +
        '<p>Bagikan ke grup karyawan. Form bisa diisi tanpa akun; juga ada tombolnya di halaman masuk.</p><p class="break"><b>' + esc(link) + '</b></p>' +
        '<div class="actions"><a class="btn primary" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Form Berita Acara Kerusakan/Kehilangan APD (SHE-FO-003), isi tanpa login:\n' + link) + '">Bagikan via WhatsApp</a><button class="btn" id="salin2">Salin</button></div>');
      $('#salin2', m).onclick = async () => { try { await navigator.clipboard.writeText(link); A().toast('Disalin'); } catch (e) { A().toast('Salin manual', 'err'); } };
    };
  }

  async function viewBADetail(v, id, params) {
    const [[b], file, jenis, items] = await Promise.all([A().q(A().sb.from('apd_ba').select('*').eq('id', id)), A().q(A().sb.from('apd_ba_file').select('jenis,jenis_kode,urut,data').eq('ba_id', id).order('urut')), jenisList(),
      A().q(A().sb.from('apd_ba_item').select('jenis_kode,ukuran,tgl_terakhir_terima,diganti_at').eq('ba_id', id))]);
    if (!b) { v.innerHTML = '<div class="empty">BA tidak ditemukan.</div>'; return; }
    const nmJ = k => (jenis.find(j => j.kode === k) || {}).nama || k;
    b.items = items.map(i => ({ ...i, nama: nmJ(i.jenis_kode) })).sort((x, y) => (jenis.findIndex(j => j.kode === x.jenis_kode)) - (jenis.findIndex(j => j.kode === y.jenis_kode)));
    b.apd = b.items.map(i => i.nama).join(', ') || nmJ(b.jenis_kode);
    if (params.get('cetak')) return cetakBA(v, b, file);
    const ttd = k => (file.find(x => x.jenis === k) || {}).data;
    v.innerHTML = '<div class="page-head"><div><a href="#/apd/ba" class="back">‹ BA APD</a><h1>BA ' + (b.jenis_kejadian === 'hilang' ? 'Kehilangan' : 'Kerusakan') + ' APD</h1><div class="head-badges">' + stBadge(b.status) +
      (b.status === 'disetujui' ? (b.diganti_at ? ' <span class="badge ok">APD sudah diganti ' + tgl(b.diganti_at) + '</span>' : ' <span class="badge warn">APD perlu diganti</span>') : '') + '</div></div>' +
      '<div class="actions"><a class="btn" href="#/apd/ba/' + b.id + '?cetak=1">🖨 Cetak BA</a><a class="btn ghost" href="#/apd/k/' + b.karyawan_id + '">APD karyawan</a></div></div>' +
      '<div class="box">' + isiBA(b, file) + '</div>' +
      '<div class="box"><h3>Persetujuan</h3><div class="ttd3">' +
        kotakTtd('Dibuat oleh', 'Bersangkutan', b.nama, ttd('ttd_pembuat'), b.created_at) +
        kotakTtd('Disetujui oleh', 'Section Head ybs', b.atasan_nama ? b.atasan_nama + (b.atasan_jabatan ? ' — ' + b.atasan_jabatan : '') : null, ttd('ttd_atasan'), b.atasan_at, b.status === 'menunggu_atasan' ? 'menunggu' : null) +
        kotakTtd('Mengetahui', 'SHE Section', b.she_nama, ttd('ttd_she'), b.she_at, b.status === 'menunggu_she' ? 'menunggu' : null) + '</div>' +
        (b.atasan_catatan ? '<p class="small">Catatan atasan: ' + esc(b.atasan_catatan) + '</p>' : '') + (b.she_catatan ? '<p class="small">Catatan SPV SHE: ' + esc(b.she_catatan) + '</p>' : '') +
        (b.status === 'ditolak' ? '<div class="note err">Ditolak ' + (b.ditolak_oleh === 'she' ? 'SPV SHE' : 'atasan') + ': ' + esc(b.alasan_tolak || '-') + '</div>' : '') +
        (b.atasan_perangkat && b.atasan_perangkat === b.perangkat_id ? '<div class="note err">Peringatan: persetujuan atasan dari HP yang sama dengan pembuat.</div>' : '') +
        (b.status === 'menunggu_atasan' ? '<div class="note">Menunggu atasan. Tautan persetujuan bisa dikirim ulang:<div class="actions"><a class="btn sm primary" target="_blank" rel="noopener" href="' + esc(waLink(b.nomor, b.nama, b.atasan_token)) + '">Kirim via WhatsApp</a><button class="btn sm" id="salinA">Salin tautan</button></div></div>' : '') +
        (b.status === 'menunggu_she' && bolehSetuju() ? '<form id="fshe" class="form"><h4>Keputusan SPV SHE</h4><label class="lbl">Catatan <small class="muted">(wajib bila menolak)</small><textarea name="catatan" rows="2"></textarea></label><div class="lbl">Tanda tangan SPV SHE (Mengetahui) <small class="muted">— wajib untuk menyetujui</small></div><div id="ttdshe"></div>' +
          '<div class="actions"><button class="btn primary" value="setuju">✓ Setujui — APD boleh diganti</button><button class="btn danger" value="tolak">Tolak</button></div></form>'
          : b.status === 'menunggu_she' ? '<div class="note">Menunggu persetujuan SPV SHE.</div>' : '') +
        (b.status === 'disetujui' && !b.diganti_at ? '<div class="actions"><a class="btn primary" href="#/apd/k/' + b.karyawan_id + '?serah=' + b.items.filter(i => !i.diganti_at).map(i => i.jenis_kode).join(',') + '">Catat penyerahan APD pengganti</a></div>' : '') +
      '</div>' +
      '<div class="box small muted">Dikirim ' + tgl(b.created_at) + ' ' + jamWib(b.created_at) + (b.ip ? ' · IP ' + esc(b.ip) : '') + (b.perangkat_id ? ' · perangkat ' + esc(b.perangkat_id.slice(0, 8)) : '') +
        (b.atasan_at ? '<br>Atasan ' + tgl(b.atasan_at) + ' ' + jamWib(b.atasan_at) + (b.atasan_ip ? ' · IP ' + esc(b.atasan_ip) : '') + (b.atasan_perangkat ? ' · perangkat ' + esc(b.atasan_perangkat.slice(0, 8)) : '') : '') + '</div>';
    if ($('#salinA')) $('#salinA').onclick = async () => { try { await navigator.clipboard.writeText(urlAtasan(b.atasan_token)); A().toast('Tautan disalin'); } catch (e) { A().toast(urlAtasan(b.atasan_token)); } };
    const f = $('#fshe'); if (!f) return;
    const pad = padTtd($('#ttdshe')); let aksi = 'setuju';
    $$('button', f).filter(x => x.value).forEach(x => x.onclick = () => { aksi = x.value; });
    f.onsubmit = async e => {
      e.preventDefault(); const btn = $('button[value=' + aksi + ']', f);
      if (aksi === 'tolak' && f.catatan.value.trim().length < 3) return A().toast('Isi alasan penolakan', 'err');
      if (aksi === 'setuju' && pad.kosong()) return A().toast('Tanda tangan SPV SHE wajib sebelum menyetujui', 'err');
      A().busy(btn, true);
      try { await A().q(A().sb.rpc('apd_ba_she_putus', { p_id: b.id, p_setuju: aksi === 'setuju', p_catatan: f.catatan.value.trim() || null, p_ttd: pad.data() }));
        A().toast(aksi === 'setuju' ? 'BA disetujui — APD boleh diganti' : 'BA ditolak'); A().route();
      } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(btn, false); }
    };
  }
  const kotakTtd = (judul, peran, nama, img, at, tunggu) => '<div class="ttd-box"><div class="small">' + judul + '</div><div class="ttd-ruang">' + (img ? '<img src="' + img + '" alt="">' : tunggu ? '<span class="muted small">menunggu</span>' : '') + '</div>' +
    '<div class="ttd-nama">' + esc(nama || '…………………') + '</div><div class="small muted">(' + peran + ')' + (at ? ' · ' + tgl(at) : '') + '</div></div>';

  function cetakBA(v, b, file) {
    const ttd = k => (file.find(x => x.jenis === k) || {}).data;
    const fotos = file.filter(x => x.jenis === 'foto');
    const baris = (k, isi) => '<tr><td class="k">' + k + '</td><td class="t">:</td><td>' + isi + '</td></tr>';
    v.innerHTML = '<div class="no-print page-head"><div><a href="#/apd/ba/' + b.id + '" class="back">‹ Kembali</a><h1>Cetak BA ' + esc(b.nomor) + '</h1></div><div class="actions"><button class="btn primary" onclick="window.print()">🖨 Cetak / Simpan PDF</button></div></div>' +
      '<div class="ba-cetak"><section class="ba-hal"><header class="ba-kop"><img src="img/pkg-logo-teks.png" alt=""><div><h2>BERITA ACARA KERUSAKAN/KEHILANGAN<br>ALAT PELINDUNG DIRI (APD)</h2><div class="small">SHE-FO-003 · No. ' + esc(b.nomor) + '</div></div></header>' +
      '<div class="ba-kotak"><table class="ba-isi">' +
        baris('Pada Hari', hari(b.kejadian_at) + ' &nbsp; Tgl/Bln/Thn : ' + tglPanjang(b.kejadian_at) + ' &nbsp; Waktu : ' + jamWib(b.kejadian_at)) + baris('Lokasi', esc(b.lokasi)) +
        baris('Nama', esc(b.nama)) + baris('Jabatan', esc(b.jabatan || '-') + (b.departemen ? ' / ' + esc(b.departemen) : '')) + baris('NIK', esc(b.nik || '-')) +
        baris('Jenis APD', esc(b.apd) + ' (' + (b.jenis_kejadian === 'hilang' ? 'hilang' : 'rusak') + ')') +
        baris('Ukuran APD', b.items.map(i => esc(i.nama) + ': ' + esc(i.ukuran || '-')).join('; ')) +
        baris('Tgl Terakhir terima APD', b.items.map(i => esc(i.nama) + ': ' + (i.tgl_terakhir_terima ? tglPanjang(i.tgl_terakhir_terima) : '-')).join('; ')) +
      '</table><div class="ba-urai"><b>Uraian Kejadian :</b><p>' + esc(b.uraian) + '</p></div></div>' +
      '<div class="ba-sk"><b>Sketsa kerusakan APD (beri tanda bagian APD yang rusak) :</b>' + sketsaHTML(b.jenis_kejadian === 'rusak' ? (b.sketsa || []) : [], false) + '</div>' +
      '<p class="ba-penutup">Demikian berita acara kerusakan/kehilangan APD ini dibuat dengan sebenar-benarnya untuk digunakan sesuai keperluan. Atas perhatian dan kerjasamanya diucapkan terima kasih.</p>' +
      '<p>Muara Teweh, ' + tglPanjang(b.created_at) + '</p>' +
      '<div class="ttd3 cetak">' + kotakTtd('Dibuat Oleh,', 'Bersangkutan', b.nama, ttd('ttd_pembuat')) + kotakTtd('Disetujui oleh,', 'Section Head ybs', b.atasan_nama, ttd('ttd_atasan')) +
        kotakTtd('Mengetahui,', 'SHE Section', b.she_nama, ttd('ttd_she')) + '</div></section>' +
      (fotos.length ? '<section class="ba-hal"><header class="ba-kop"><img src="img/pkg-logo-teks.png" alt=""><div><h2>FOTO ' + (b.jenis_kejadian === 'hilang' ? 'KEHILANGAN' : 'KERUSAKAN') + ' APD</h2><div class="small">Lampiran BA ' + esc(b.nomor) + '</div></div></header>' +
        kelompokFoto(b, fotos).map(([nm, fs]) => fs.map(x => '<div class="ba-lamp-ket"><b>' + esc(nm) + '</b></div><div class="ba-lamp"><img src="' + x.data + '" alt=""></div>').join('')).join('') + '</section>' : '') + '</div>';
  }

  /* ---------- daftar APD karyawan internal ---------- */
  async function viewDaftarKaryawan(v, params) {
    const f = { q: params.get('q') || '', per: params.get('per') || '', st: params.get('st') || '' };
    const [jenis, rows] = await Promise.all([jenisList(), A().q(A().sb.from('v_apd_karyawan').select('*').eq('aktif', true).order('nama').limit(1000))]);
    const per = [...new Set(rows.map(r => r.perusahaan))].sort();
    const kolom = jenis.filter(j => rows.some(r => r.apd && r.apd[j.kode]) || ['SHOES', 'HELM', 'ROMPI', 'KCMT'].includes(j.kode));
    const lewat = r => Object.values(r.apd || {}).some(a => a.st === 'dipakai' && a.jt && sisaHari(a.jt) < 0);
    const dekat = r => Object.values(r.apd || {}).some(a => a.st === 'dipakai' && a.jt && sisaHari(a.jt) >= 0 && sisaHari(a.jt) <= 30);
    const ql = f.q.toLowerCase();
    const tampil = rows.filter(r => (!f.per || r.perusahaan === f.per) && (!ql || [r.nama, r.npk, r.jabatan, r.departemen].some(x => (x || '').toLowerCase().includes(ql))) &&
      (!f.st || (f.st === 'lewat' && lewat(r)) || (f.st === 'dekat' && dekat(r)) || (f.st === 'ba' && r.ba_perlu_ganti > 0)));
    v.innerHTML = '<div class="page-head"><div><h1>APD</h1><div class="muted">' + rows.length + ' karyawan internal · warna: <span class="apd-chip hijau">OK</span> <span class="apd-chip kuning">≤30 hari</span> <span class="apd-chip merah">lewat / rusak</span></div></div>' +
      '<div class="actions"><button class="btn" id="xls">Export Excel</button></div></div>' + tabs('karyawan') +
      '<form class="filters" id="ff"><input name="q" placeholder="Cari nama / NPK / jabatan / departemen" value="' + esc(f.q) + '">' +
      '<select name="per"><option value="">Semua perusahaan</option>' + per.map(p => '<option' + (p === f.per ? ' selected' : '') + '>' + esc(p) + '</option>').join('') + '</select>' +
      '<select name="st">' + [['', 'Semua'], ['lewat', 'Ada APD lewat jatuh tempo'], ['dekat', 'Jatuh tempo ≤30 hari'], ['ba', 'BA disetujui, belum diganti']].map(([k, t]) => '<option value="' + k + '"' + (k === f.st ? ' selected' : '') + '>' + t + '</option>').join('') + '</select><button class="btn">Cari</button></form>' +
      '<p class="small muted">' + tampil.length + ' karyawan</p>' +
      (tampil.length ? '<div class="apd-list">' + tampil.map(r => '<a class="row apd-row" href="#/apd/k/' + r.id + '"><div><b>' + esc(r.nama) + '</b>' + (r.ba_perlu_ganti > 0 ? ' <span class="badge warn">BA: perlu diganti</span>' : '') +
        '<small>' + esc([r.npk ? 'NPK ' + r.npk : null, r.jabatan, r.departemen, r.perusahaan].filter(Boolean).join(' · ')) + '</small><div class="apd-chips">' + kolom.map(j => chip(j, (r.apd || {})[j.kode])).join('') + '</div></div></a>').join('') + '</div>'
        : '<div class="empty">Tidak ada data.</div>');
    $('#ff').onsubmit = e => { e.preventDefault(); const d = new FormData(e.target); location.hash = '#/apd/karyawan?' + new URLSearchParams([...d].filter(([, x]) => x)).toString(); };
    $('#xls').onclick = async e => {
      const b = e.target; A().busy(b, true, 'Menyiapkan…');
      try {
        await muatXlsx();
        const data = tampil.map((r, i) => { const o = { 'No': i + 1, 'Nama': r.nama, 'NPK': r.npk || '', 'Jabatan': r.jabatan || '', 'Departemen': r.departemen || '', 'Perusahaan': r.perusahaan };
          kolom.forEach(j => { const a = (r.apd || {})[j.kode]; o[j.nama + ' — terima'] = a ? new Date(a.tgl + 'T00:00:00') : ''; o[j.nama + ' — jatuh tempo'] = a && a.jt ? new Date(a.jt + 'T00:00:00') : ''; });
          return o; });
        const ws = XLSX.utils.json_to_sheet(data, { cellDates: true, dateNF: 'dd-mm-yyyy' }); ws['!cols'] = Object.keys(data[0] || {}).map(k => ({ wch: Math.max(10, Math.min(28, k.length + 2)) }));
        const wb = XLSX.utils.book_new(); XLSX.utils.book_append_sheet(wb, ws, 'APD karyawan');
        XLSX.writeFile(wb, 'Monitoring_APD_' + new Date().toISOString().slice(0, 10) + '.xlsx', { cellDates: true });
      } catch (er) { A().toast(A().errMsg(er), 'err'); }
      A().busy(b, false);
    };
  }
  const muatXlsx = () => window.XLSX ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = ok; s.onerror = () => no(new Error('Gagal memuat pustaka Excel')); document.head.appendChild(s); });

  /* ---------- detail APD satu karyawan + catat penyerahan ---------- */
  async function viewKaryawan(v, id, params) {
    const [[k], peg, bas, jenis] = await Promise.all([
      A().q(A().sb.from('v_apd_karyawan').select('*').eq('id', id)),
      A().q(A().sb.from('apd_pegangan').select('id,jenis_kode,ukuran,tgl_terima,jatuh_tempo,status,sumber,catatan,ba_id').eq('karyawan_id', id).order('tgl_terima', { ascending: false })),
      A().q(A().sb.from('apd_ba').select('id,nomor,jenis_kode,jenis_kejadian,status,diganti_at,created_at,apd_ba_item(jenis_kode,diganti_at)').eq('karyawan_id', id).order('created_at', { ascending: false })),
      jenisList()]);
    if (!k) { v.innerHTML = '<div class="empty">Karyawan tidak ditemukan / bukan karyawan internal.</div>'; return; }
    const nmJ = kd => (jenis.find(j => j.kode === kd) || {}).nama || kd;
    let ukMinta = {}; try { ukMinta = JSON.parse(params.get('uk') || '{}'); } catch (e) { /* abaikan */ }
    const STP = { dipakai: 'dipakai', diganti: 'diganti', rusak: 'rusak (BA)', hilang: 'hilang (BA)' };
    v.innerHTML = '<div class="page-head"><div><a href="#/apd/karyawan" class="back">‹ APD karyawan</a><h1>' + esc(k.nama) + '</h1><div class="muted">' + esc([k.npk ? 'NPK ' + k.npk : null, k.jabatan, k.departemen, k.perusahaan].filter(Boolean).join(' · ')) + '</div></div></div>' +
      '<div class="box"><h3>APD saat ini</h3><div class="apd-chips besar">' + jenis.map(j => chip(j, (k.apd || {})[j.kode])).join('') + '</div></div>' +
      '<div class="box"><h3>Catat penyerahan APD</h3><form id="fserah" class="form"><div class="serah-grid">' + jenis.map(j => {
        const a = (k.apd || {})[j.kode], s = a && a.st === 'dipakai' ? sisaHari(a.jt) : null, ba = bas.find(x => x.status === 'disetujui' && (x.apd_ba_item || []).some(i => i.jenis_kode === j.kode && !i.diganti_at));
        const ket = j.habis_pakai ? 'habis pakai' : !a ? 'belum pernah' : ba ? 'BA ' + ba.nomor + ' disetujui' : a.st !== 'dipakai' ? a.st : s < 0 ? 'jatuh tempo lewat' : 'belum waktunya (s/d ' + tgl(a.jt) + ')';
        const boleh = j.habis_pakai || !a || ba || a.st !== 'dipakai' || s === null || s <= 0;
        return '<label class="serah-it' + (boleh ? '' : ' redup') + '"><input type="checkbox" name="j" value="' + j.kode + '"' + ((params.get('serah') || '').split(',').includes(j.kode) ? ' checked' : '') + '> <b>' + esc(j.nama) + '</b><small>' + esc(ket) + '</small>' +
          '<input name="uk_' + j.kode + '" placeholder="ukuran" value="' + esc(ukMinta[j.kode] || (a && a.uk && a.uk !== '-' ? a.uk : '')) + '"></label>'; }).join('') + '</div>' +
        '<div class="grid2"><label class="lbl">Tanggal penyerahan<input type="date" name="tgl" value="' + new Date().toISOString().slice(0, 10) + '" max="' + new Date().toISOString().slice(0, 10) + '"></label><label class="lbl">Catatan<input name="catatan" placeholder="opsional"></label></div>' +
        '<p class="small muted">Sebelum jatuh tempo, penggantian hanya bisa bila ada BA kerusakan/kehilangan yang sudah disetujui SPV SHE.</p><div class="actions"><button class="btn primary">Simpan penyerahan</button></div></form></div>' +
      (bas.length ? '<div class="box"><h3>Berita acara</h3><div class="apd-list">' + bas.map(x => '<a class="row" href="#/apd/ba/' + x.id + '"><div><b>' + esc(x.nomor) + '</b> · ' + esc((x.apd_ba_item || [{ jenis_kode: x.jenis_kode }]).map(i => nmJ(i.jenis_kode)).join(', ')) + ' ' + x.jenis_kejadian + '<small>' + tgl(x.created_at) + '</small></div><div>' + stBadge(x.status) + '</div></a>').join('') + '</div></div>' : '') +
      '<div class="box"><h3>Riwayat penyerahan</h3>' + (peg.length ? '<table class="tbl"><thead><tr><th>APD</th><th>Ukuran</th><th>Terima</th><th>Jatuh tempo</th><th>Status</th><th>Sumber</th></tr></thead><tbody>' +
        peg.map(p => '<tr><td>' + esc(nmJ(p.jenis_kode)) + '</td><td>' + esc(p.ukuran || '-') + '</td><td>' + tgl(p.tgl_terima) + '</td><td>' + (p.jatuh_tempo ? tgl(p.jatuh_tempo) : '-') + '</td><td>' + (STP[p.status] || p.status) + '</td><td class="small muted">' + (p.sumber === 'impor_excel' ? 'Excel 2026' : 'aplikasi') + (p.catatan ? ' · ' + esc(p.catatan) : '') + (window.Sampah ? ' ' + Sampah.btn('apd_pegangan', p.id, 'penyerahan APD') : '') + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Belum ada riwayat.</p>') + '</div>';
    $('#fserah').onsubmit = async e => {
      e.preventDefault(); const f = e.target, b = $('button.primary', f);
      const items = $$('input[name=j]:checked', f).map(c => ({ jenis: c.value, ukuran: f['uk_' + c.value].value.trim() }));
      if (!items.length) return A().toast('Centang APD yang diserahkan', 'err');
      A().busy(b, true);
      try { const n = await A().q(A().sb.rpc('apd_catat_serah', { p_karyawan: id, p_items: items, p_tgl: f.tgl.value || null, p_catatan: f.catatan.value.trim() || null }));
        A().toast(n + ' APD tercatat diserahkan'); location.hash = '#/apd/k/' + id; A().route();
      } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); }
    };
  }


  /* ================= PERMINTAAN APD KARYAWAN BARU (diisi atasan, tanpa akun) ================= */
  const ST_M = { menunggu_she: 'Menunggu SPV SHE', disetujui: 'Disetujui', ditolak: 'Ditolak' };
  const stM = s => '<span class="badge ba-' + s + '">' + (ST_M[s] || s) + '</span>';
  const urlStatusM = tok => location.origin + location.pathname + '?apd_baru_status=' + tok;
  const STANDAR = ['SHOES', 'HELM', 'ROMPI', 'KCMT'];

  async function viewMintaPublik() {
    const dev = await idHP();
    document.body.innerHTML = pubWrap('Permintaan APD karyawan baru', '<div class="loading">Memuat…</div>');
    let ref;
    try { ref = await A().q(A().sb.rpc('apd_publik_ref')); } catch (e) { $('.pub-main').innerHTML = '<div class="note err">' + esc(A().errMsg(e)) + '</div>'; return; }
    const riwayat = ls.get('apd_minta_saya', []);
    const isiUk = a => a.pakai_ukuran && (a.ukuran || []).length
      ? '<select name="uk_' + esc(a.kode) + '"><option value="">ukuran…</option>' + a.ukuran.map(u => '<option>' + esc(u) + '</option>').join('') + '</select>'
      : '<input name="uk_' + esc(a.kode) + '" placeholder="ukuran (opsional)">';
    $('.pub-main').innerHTML = '<p class="small muted">Diisi oleh <b>atasan</b> karyawan baru (tanpa akun). Permintaan langsung diteruskan ke <b>SPV SHE</b> untuk disetujui, lalu APD diserahkan oleh tim SHE.</p>' +
      (riwayat.length ? '<details class="ba-saya"><summary>Permintaan yang pernah dikirim dari HP ini (' + riwayat.length + ')</summary>' + riwayat.slice(-8).reverse().map(r => '<div class="ba-saya-row"><b>' + esc(r.nomor) + '</b> · ' + esc(r.nama) + ' · <a href="?apd_baru_status=' + esc(r.token) + '">Lihat status</a></div>').join('') + '</details>' : '') +
      '<form id="fmt" class="form" autocomplete="off">' +
      '<fieldset><legend>1. Data karyawan baru</legend>' +
        '<label class="lbl">Nama lengkap<input name="nama" required minlength="3"></label>' +
        '<div class="grid2"><label class="lbl">NPK <small class="muted">(bila sudah ada)</small><input name="npk" inputmode="numeric"></label><label class="lbl">NIK KTP <small class="muted">(opsional)</small><input name="nik_ktp" inputmode="numeric" maxlength="16"></label></div>' +
        '<div class="grid2"><label class="lbl">Perusahaan<select name="perusahaan_id" required><option value="">— pilih —</option>' + ref.perusahaan.map(p => '<option value="' + p.id + '">' + esc(p.nama) + '</option>').join('') + '</select></label>' +
        '<label class="lbl">Departemen<input name="departemen" list="dlist" placeholder="mis. Reklamasi"><datalist id="dlist"></datalist></label></div>' +
        '<div class="grid2"><label class="lbl">Jabatan<input name="jabatan" required></label><label class="lbl">Tanggal masuk kerja<input type="date" name="tgl_masuk" required value="' + new Date().toISOString().slice(0, 10) + '"></label></div></fieldset>' +
      '<fieldset><legend>2. APD yang diminta</legend><p class="small muted">Paket standar sudah dicentang; sesuaikan bila perlu. Ukuran wajib untuk sepatu & rompi.</p><div class="serah-grid">' +
        ref.apd.map(a => '<label class="serah-it"><input type="checkbox" name="apd" value="' + esc(a.kode) + '"' + (STANDAR.includes(a.kode) ? ' checked' : '') + '> <b>' + esc(a.nama) + '</b><small>' + (a.pakai_ukuran ? 'pakai ukuran' : '&nbsp;') + '</small>' + isiUk(a) + '</label>').join('') + '</div>' +
        '<label class="lbl">Catatan <small class="muted">(opsional)</small><textarea name="catatan" rows="2" placeholder="mis. ditempatkan di area pit, perlu sepatu karet"></textarea></label></fieldset>' +
      '<fieldset><legend>3. Atasan yang mengajukan</legend><div class="grid2"><label class="lbl">Nama atasan<input name="pengaju_nama" required minlength="3" value="' + esc(ls.get('apd_atasan', {}).nama || '') + '"></label>' +
        '<label class="lbl">Jabatan<input name="pengaju_jabatan" required value="' + esc(ls.get('apd_atasan', {}).jabatan || '') + '"></label></div><div class="lbl">Tanda tangan atasan</div><div id="ttd"></div></fieldset>' +
      '<div class="actions"><button class="btn primary" id="kirim">Kirim ke SPV SHE</button><a class="btn ghost" href="./">Batal</a></div></form>';
    const f = $('#fmt'), pad = padTtd($('#ttd'));
    f.perusahaan_id.onchange = () => { $('#dlist').innerHTML = ref.departemen.filter(d => d.p === +f.perusahaan_id.value).map(d => '<option value="' + esc(d.nama) + '">').join(''); };
    f.onsubmit = async e => {
      e.preventDefault(); const b = $('#kirim');
      const items = $$('input[name=apd]:checked', f).map(c => ({ jenis_kode: c.value, ukuran: (f['uk_' + c.value].value || '').trim() }));
      if (!items.length) return A().toast('Centang minimal satu APD', 'err');
      const kurang = items.filter(i => ref.apd.find(a => a.kode === i.jenis_kode).pakai_ukuran && !i.ukuran);
      if (kurang.length) return A().toast('Isi ukuran: ' + kurang.map(i => ref.apd.find(a => a.kode === i.jenis_kode).nama).join(', '), 'err');
      if (pad.kosong()) return A().toast('Tanda tangan atasan wajib', 'err');
      ls.set('apd_atasan', { nama: f.pengaju_nama.value.trim(), jabatan: f.pengaju_jabatan.value.trim() });
      const p = { perangkat_id: dev, client_id: (crypto.randomUUID ? crypto.randomUUID() : dev + '-' + Date.now()), nama: f.nama.value.trim(), npk: f.npk.value.trim(), nik_ktp: f.nik_ktp.value.trim(),
        perusahaan_id: +f.perusahaan_id.value, departemen: f.departemen.value.trim(), jabatan: f.jabatan.value.trim(), tgl_masuk: f.tgl_masuk.value, items, catatan: f.catatan.value.trim(),
        pengaju_nama: f.pengaju_nama.value.trim(), pengaju_jabatan: f.pengaju_jabatan.value.trim(), ttd: pad.data() };
      A().busy(b, true, 'Mengirim…');
      try {
        const r = await A().q(A().sb.rpc('apd_minta_kirim', { p }));
        const rw = ls.get('apd_minta_saya', []); rw.push({ nomor: r.nomor, token: r.token, nama: p.nama.toUpperCase(), at: new Date().toISOString() }); ls.set('apd_minta_saya', rw.slice(-30));
        $('.pub-main').innerHTML = '<div class="note ok"><b>Permintaan ' + esc(r.nomor) + ' terkirim ke SPV SHE.</b><br>' + esc(p.nama.toUpperCase()) + ' · ' + items.length + ' APD.</div>' +
          '<p>Status bisa dicek kapan saja lewat tautan ini (simpan / kirim ke karyawan):</p><p class="break"><a href="?apd_baru_status=' + esc(r.token) + '">' + esc(urlStatusM(r.token)) + '</a></p>' +
          '<div class="actions"><a class="btn primary" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Status permintaan APD ' + r.nomor + ' (' + p.nama.toUpperCase() + '):\n' + urlStatusM(r.token)) + '">Bagikan via WhatsApp</a>' +
          '<a class="btn ghost" href="./?apd_baru=1">Ajukan karyawan lain</a><a class="btn ghost" href="./">Ke halaman masuk</a></div>';
        window.scrollTo(0, 0);
      } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); }
    };
  }

  async function viewMintaStatus(token) {
    document.body.innerHTML = pubWrap('Status permintaan APD', '<div class="loading">Memuat…</div>');
    try {
      const m = await A().q(A().sb.rpc('apd_minta_status', { p_token: token }));
      $('.pub-main').innerHTML = '<div class="head-badges">' + stM(m.status) + (m.diserahkan_at ? ' <span class="badge ok">APD sudah diserahkan</span>' : '') + '</div><h2>' + esc(m.nomor) + '</h2>' +
        '<table class="ba-tabel"><tr><th>Karyawan</th><td>' + esc(m.nama) + '</td></tr><tr><th>Jabatan</th><td>' + esc(m.jabatan) + ' · ' + esc(m.perusahaan || '') + '</td></tr><tr><th>Diajukan</th><td>' + esc(m.pengaju_nama) + ' · ' + tgl(m.created_at) + '</td></tr>' +
        (m.she_at ? '<tr><th>SPV SHE</th><td>' + esc(m.she_nama || '') + ' · ' + tgl(m.she_at) + '</td></tr>' : '') + '</table>' +
        (m.status === 'ditolak' ? '<div class="note err">Ditolak: ' + esc(m.alasan_tolak || '-') + '</div>' : '') +
        '<table class="tbl"><thead><tr><th>APD</th><th>Ukuran</th><th>Diserahkan</th></tr></thead><tbody>' + m.items.map(i => '<tr><td>' + esc(i.nama) + '</td><td>' + esc(i.ukuran || '-') + '</td><td>' + (i.diserahkan_at ? tgl(i.diserahkan_at) : '-') + '</td></tr>').join('') + '</tbody></table>' +
        '<div class="actions"><a class="btn ghost" href="./">Ke halaman masuk</a></div>';
    } catch (e) { $('.pub-main').innerHTML = '<div class="note err">' + esc(A().errMsg(e)) + '</div>'; }
  }

  async function viewDaftarMinta(v, params) {
    const st = params.get('st') ?? 'proses';
    let qy = A().sb.from('apd_minta').select('id,nomor,nama,jabatan,perusahaan_id,status,pengaju_nama,diserahkan_at,created_at,karyawan_id,apd_minta_item(jenis_kode,diserahkan_at)').order('created_at', { ascending: false }).limit(300);
    if (st === 'proses') qy = qy.eq('status', 'menunggu_she'); else if (st === 'serah') qy = qy.eq('status', 'disetujui').is('diserahkan_at', null); else if (st) qy = qy.eq('status', st);
    const [rows, jenis] = await Promise.all([A().q(qy), jenisList()]);
    const nmJ = k => (jenis.find(j => j.kode === k) || {}).nama || k, nmP = id => ((A().state.perusahaan || []).find(p => p.id === id) || {}).nama || '';
    const link = location.origin + location.pathname + '?apd_baru=1';
    v.innerHTML = '<div class="page-head"><div><h1>APD</h1><div class="muted">Permintaan APD karyawan baru: diisi atasan tanpa akun → SPV SHE setuju &amp; tanda tangan → karyawan terdaftar → SHE serahkan APD.</div></div>' +
      '<div class="actions"><button class="btn" id="bagiM">Bagikan link form</button></div></div>' + tabs('minta') +
      '<div class="filters"><select id="fstm">' + [['proses', 'Menunggu SPV SHE'], ['serah', 'Disetujui — APD belum diserahkan'], ['disetujui', 'Disetujui'], ['ditolak', 'Ditolak'], ['', 'Semua']].map(([k, t]) => '<option value="' + k + '"' + (k === st ? ' selected' : '') + '>' + t + '</option>').join('') + '</select></div>' +
      (rows.length ? '<div class="apd-list">' + rows.map(r => { const it = r.apd_minta_item || [];
        return '<a class="row" href="#/apd/minta/' + r.id + '"><div><b>' + esc(r.nama) + '</b> · ' + esc(r.jabatan) + '<small>' + esc(r.nomor) + ' · ' + esc(nmP(r.perusahaan_id)) + ' · diajukan ' + esc(r.pengaju_nama) + ' · ' + tgl(r.created_at) + '</small><small>' + esc(it.map(i => nmJ(i.jenis_kode)).join(', ')) + '</small></div>' +
          '<div>' + stM(r.status) + (r.status === 'disetujui' ? (r.diserahkan_at ? ' <span class="badge ok">diserahkan</span>' : ' <span class="badge warn">' + it.filter(i => !i.diserahkan_at).length + ' APD belum diserahkan</span>') : '') + '</div></a>'; }).join('') + '</div>'
        : '<div class="empty">Tidak ada permintaan pada filter ini.</div>');
    $('#fstm').onchange = e => { location.hash = '#/apd/minta?st=' + e.target.value; };
    $('#bagiM').onclick = () => {
      const m = A().modal('<div class="modal-head"><b>Link form permintaan APD karyawan baru</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div>' +
        '<p>Bagikan ke para atasan / section head. Form diisi tanpa akun; juga ada tombolnya di halaman masuk.</p><p class="break"><b>' + esc(link) + '</b></p>' +
        '<div class="actions"><a class="btn primary" target="_blank" rel="noopener" href="https://wa.me/?text=' + encodeURIComponent('Form permintaan APD karyawan baru (diisi atasan, tanpa login):\n' + link) + '">Bagikan via WhatsApp</a><button class="btn" id="salinM">Salin</button></div>');
      $('#salinM', m).onclick = async () => { try { await navigator.clipboard.writeText(link); A().toast('Disalin'); } catch (e) { A().toast('Salin manual', 'err'); } };
    };
  }

  async function viewMintaDetail(v, id, params) {
    const [[m], items, file, jenis] = await Promise.all([A().q(A().sb.from('apd_minta').select('*').eq('id', id)),
      A().q(A().sb.from('apd_minta_item').select('jenis_kode,ukuran,diserahkan_at').eq('minta_id', id)), A().q(A().sb.from('apd_minta_file').select('jenis,data').eq('minta_id', id)), jenisList()]);
    if (!m) { v.innerHTML = '<div class="empty">Permintaan tidak ditemukan.</div>'; return; }
    const nmJ = k => (jenis.find(j => j.kode === k) || {}).nama || k, per = ((A().state.perusahaan || []).find(p => p.id === m.perusahaan_id) || {}).nama || '';
    items.sort((x, y) => jenis.findIndex(j => j.kode === x.jenis_kode) - jenis.findIndex(j => j.kode === y.jenis_kode));
    const ttd = k => (file.find(x => x.jenis === k) || {}).data;
    const tabelApd = '<table class="tbl"><thead><tr><th>APD</th><th>Ukuran</th>' + (m.status === 'disetujui' ? '<th>Diserahkan</th>' : '') + '</tr></thead><tbody>' +
      items.map(i => '<tr><td>' + esc(nmJ(i.jenis_kode)) + '</td><td>' + esc(i.ukuran || '-') + '</td>' + (m.status === 'disetujui' ? '<td>' + (i.diserahkan_at ? tgl(i.diserahkan_at) : '<b>belum</b>') + '</td>' : '') + '</tr>').join('') + '</tbody></table>';
    const data = '<table class="ba-tabel"><tr><th>Nomor</th><td>' + esc(m.nomor) + '</td></tr><tr><th>Nama</th><td>' + esc(m.nama) + '</td></tr><tr><th>NPK / NIK KTP</th><td>' + esc(m.npk || '-') + ' / ' + esc(m.nik_ktp || '-') + '</td></tr>' +
      '<tr><th>Jabatan</th><td>' + esc(m.jabatan) + (m.departemen ? ' · ' + esc(m.departemen) : '') + '</td></tr><tr><th>Perusahaan</th><td>' + esc(per) + '</td></tr><tr><th>Tanggal masuk</th><td>' + (m.tgl_masuk ? tglPanjang(m.tgl_masuk) : '-') + '</td></tr>' +
      (m.catatan ? '<tr><th>Catatan</th><td>' + esc(m.catatan) + '</td></tr>' : '') + '</table>';
    if (params.get('cetak')) {
      v.innerHTML = '<div class="no-print page-head"><div><a href="#/apd/minta/' + m.id + '" class="back">‹ Kembali</a><h1>Cetak ' + esc(m.nomor) + '</h1></div><div class="actions"><button class="btn primary" onclick="window.print()">🖨 Cetak / Simpan PDF</button></div></div>' +
        '<div class="ba-cetak"><section class="ba-hal"><header class="ba-kop"><img src="img/pkg-logo-teks.png" alt=""><div><h2>PERMINTAAN ALAT PELINDUNG DIRI (APD)<br>KARYAWAN BARU</h2><div class="small">No. ' + esc(m.nomor) + '</div></div></header>' +
        '<div class="ba-kotak">' + data + '</div><h4>APD yang diminta</h4>' + tabelApd +
        '<p class="ba-penutup">Demikian permintaan APD untuk karyawan baru ini dibuat untuk dipergunakan sebagaimana mestinya.</p><p>Muara Teweh, ' + tglPanjang(m.created_at) + '</p>' +
        '<div class="ttd3 cetak">' + kotakTtd('Diajukan oleh,', 'Atasan / ' + (m.pengaju_jabatan || ''), m.pengaju_nama, ttd('ttd_pengaju')) + kotakTtd('Disetujui oleh,', 'SPV SHE', m.she_nama, ttd('ttd_she')) +
          kotakTtd('Diterima oleh,', 'Karyawan', m.nama, null) + '</div></section></div>';
      return;
    }
    v.innerHTML = '<div class="page-head"><div><a href="#/apd/minta" class="back">‹ Permintaan karyawan baru</a><h1>Permintaan APD karyawan baru</h1><div class="head-badges">' + stM(m.status) +
      (m.status === 'disetujui' ? (m.diserahkan_at ? ' <span class="badge ok">APD sudah diserahkan</span>' : ' <span class="badge warn">APD belum diserahkan semua</span>') : '') + '</div></div>' +
      '<div class="actions"><a class="btn" href="#/apd/minta/' + m.id + '?cetak=1">🖨 Cetak</a>' + (m.karyawan_id ? '<a class="btn ghost" href="#/apd/k/' + m.karyawan_id + '">APD karyawan</a>' : '') + '</div></div>' +
      '<div class="box">' + data + '<h4>APD yang diminta</h4>' + tabelApd + '</div>' +
      '<div class="box"><h3>Persetujuan</h3><div class="ttd3">' + kotakTtd('Diajukan oleh', 'Atasan — ' + (m.pengaju_jabatan || ''), m.pengaju_nama, ttd('ttd_pengaju'), m.created_at) +
        kotakTtd('Disetujui oleh', 'SPV SHE', m.she_nama, ttd('ttd_she'), m.she_at, m.status === 'menunggu_she' ? 'menunggu' : null) + '</div>' +
        (m.she_catatan ? '<p class="small">Catatan SPV SHE: ' + esc(m.she_catatan) + '</p>' : '') + (m.status === 'ditolak' ? '<div class="note err">Ditolak: ' + esc(m.alasan_tolak || '-') + '</div>' : '') +
        (m.status === 'menunggu_she' && bolehSetuju() ? '<form id="fmshe" class="form"><h4>Keputusan SPV SHE</h4><label class="lbl">Catatan <small class="muted">(wajib bila menolak)</small><textarea name="catatan" rows="2"></textarea></label>' +
          '<div class="lbl">Tanda tangan SPV SHE <small class="muted">— wajib untuk menyetujui</small></div><div id="ttdm"></div>' +
          '<div class="actions"><button class="btn primary" value="setuju">✓ Setujui — daftarkan karyawan</button><button class="btn danger" value="tolak">Tolak</button></div></form>'
          : m.status === 'menunggu_she' ? '<div class="note">Menunggu persetujuan SPV SHE.</div>' : '') +
        (m.status === 'disetujui' && !m.diserahkan_at && m.karyawan_id ? '<div class="actions"><a class="btn primary" href="#/apd/k/' + m.karyawan_id + '?serah=' + items.filter(i => !i.diserahkan_at).map(i => i.jenis_kode).join(',') + '&uk=' + encodeURIComponent(JSON.stringify(Object.fromEntries(items.map(i => [i.jenis_kode, i.ukuran || ''])))) + '">Catat penyerahan APD</a></div>' : '') +
      '</div><div class="box small muted">Dikirim ' + tgl(m.created_at) + ' ' + jamWib(m.created_at) + (m.ip ? ' · IP ' + esc(m.ip) : '') + (m.perangkat_id ? ' · perangkat ' + esc(m.perangkat_id.slice(0, 8)) : '') + '</div>';
    const f = $('#fmshe'); if (!f) return;
    const pad = padTtd($('#ttdm')); let aksi = 'setuju';
    $$('button', f).filter(x => x.value).forEach(x => x.onclick = () => { aksi = x.value; });
    f.onsubmit = async e => {
      e.preventDefault(); const btn = $('button[value=' + aksi + ']', f);
      if (aksi === 'tolak' && f.catatan.value.trim().length < 3) return A().toast('Isi alasan penolakan', 'err');
      if (aksi === 'setuju' && pad.kosong()) return A().toast('Tanda tangan SPV SHE wajib sebelum menyetujui', 'err');
      A().busy(btn, true);
      try { await A().q(A().sb.rpc('apd_minta_she_putus', { p_id: m.id, p_setuju: aksi === 'setuju', p_catatan: f.catatan.value.trim() || null, p_ttd: pad.data() }));
        A().toast(aksi === 'setuju' ? 'Disetujui — karyawan terdaftar, silakan catat penyerahan APD' : 'Permintaan ditolak'); A().route();
      } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(btn, false); }
    };
  }

  window.Apd = { viewPublik, viewAtasan, view, viewMintaPublik, viewMintaStatus, padTtd, kecilkan, idHP, pubWrap };
})();

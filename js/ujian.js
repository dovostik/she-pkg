/* Ujian teori Mine Permit.
   Peserta (tanpa akun): halaman masuk → "Ujian teori" → scan QR dari permohonan → konfirmasi identitas → 30 menit.
   Jawaban tersimpan otomatis di server; nilai pilihan ganda dihitung server, soal rambu dinilai SHE. */
(function () {
  const A = () => window.App;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => A().esc(s);
  const ls = { get: (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch (e) { return d; } }, set: (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { } } };
  const tokenDari = t => ((t || '').match(/(?:ujian=)?([0-9a-f]{24})/) || [])[1] || null;
  const urlUjian = token => location.origin + location.pathname + '?ujian=' + token;
  let stream = null, loopId = null, jsqr = null, timerId = null;
  const hentiKamera = () => { if (loopId) cancelAnimationFrame(loopId); loopId = null; if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };

  function kerangka(isi) {
    document.body.innerHTML = '<div class="publik"><header class="pub-head"><img class="pub-logo" src="img/pkg-mark.svg" alt=""><b>SHE PKG</b> · Ujian teori Mine Permit</header><main class="pub-main" id="ujm">' + isi + '</main></div>';
  }
  const pesan = (t, kind) => kerangka('<div class="note ' + (kind || 'err') + '">' + t + '</div><div class="actions"><a class="btn primary" href="./?ujian=1">Scan QR lagi</a><a class="btn ghost" href="./">Ke halaman masuk</a></div>');

  /* ---------- unduh QR ujian: 1 orang 1 JPG dengan nama di bawah QR, dikumpulkan dalam ZIP ---------- */
  function gambarQr(p) {
    const qr = qrcode(0, 'M'); qr.addData(urlUjian(p.ujian_token)); qr.make();
    const n = qr.getModuleCount(), L = 900, c = document.createElement('canvas'), g = c.getContext('2d');
    const bungkus = (teks, font) => { g.font = font; const baris = ['']; String(teks).split(/\s+/).forEach(k => { const i = baris.length - 1, coba = baris[i] ? baris[i] + ' ' + k : k; if (baris[i] && g.measureText(coba).width > L - 80) baris.push(k); else baris[i] = coba; }); return baris.map(t => ({ t, font })); };
    const teks = [...bungkus(p.karyawan?.nama || '-', 'bold 54px Arial, sans-serif'),
      ...bungkus([p.karyawan?.nik && 'NIK ' + p.karyawan.nik, p.karyawan?.perusahaan?.nama].filter(Boolean).join(' · '), '32px Arial, sans-serif'),
      ...bungkus(p.nomor, '30px Arial, sans-serif'),
      ...bungkus('QR pribadi, jangan diteruskan. Buka ' + location.host + ' → Ujian teori → scan, atau pilih gambar ini dari galeri.', '26px Arial, sans-serif')];
    c.width = L; c.height = 900 + teks.length * 66 + 20;
    g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000'; g.textAlign = 'center';
    g.font = 'bold 36px Arial, sans-serif'; g.fillText('UJIAN TEORI MINE PERMIT', L / 2, 62);
    const sel = Math.floor(760 / n), mulai = Math.round((L - sel * n) / 2);
    for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (qr.isDark(r, k)) g.fillRect(mulai + k * sel, 110 + r * sel, sel, sel);
    teks.forEach((x, i) => { g.font = x.font; g.fillText(x.t, L / 2, 940 + i * 66, L - 60); });
    return new Promise((ok, gagal) => c.toBlob(b => b ? ok(b) : gagal(new Error('Gagal membuat gambar QR')), 'image/jpeg', .92));
  }
  // ZIP tanpa kompresi (JPG sudah padat), nama file UTF-8
  const CRC = Array.from({ length: 256 }, (_, n) => { for (let k = 0; k < 8; k++) n = n & 1 ? 0xEDB88320 ^ (n >>> 1) : n >>> 1; return n >>> 0; });
  function buatZip(files) {
    const enc = new TextEncoder(), isi = [], pusat = [], d = new Date();
    const jam = (d.getHours() << 11) | (d.getMinutes() << 5), tg = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate();
    const rekam = bagian => { const out = new Uint8Array(bagian.reduce((s, [u]) => s + u, 0)), v = new DataView(out.buffer); let o = 0; bagian.forEach(([u, x]) => { u === 2 ? v.setUint16(o, x, true) : v.setUint32(o, x, true); o += u; }); return out; };
    let pos = 0, besarPusat = 0;
    for (const f of files) {
      const nama = enc.encode(f.nama); let crc = -1; for (const b of f.data) crc = CRC[(crc ^ b) & 255] ^ (crc >>> 8); crc = (crc ^ -1) >>> 0;
      const umum = [[2, 20], [2, 0x800], [2, 0], [2, jam], [2, tg], [4, crc], [4, f.data.length], [4, f.data.length], [2, nama.length], [2, 0]];
      const lokal = rekam([[4, 0x04034b50], ...umum]), c = rekam([[4, 0x02014b50], [2, 20], ...umum, [2, 0], [2, 0], [2, 0], [4, 0], [4, pos]]);
      isi.push(lokal, nama, f.data); pusat.push(c, nama); pos += lokal.length + nama.length + f.data.length; besarPusat += c.length + nama.length;
    }
    const akhir = rekam([[4, 0x06054b50], [2, 0], [2, 0], [2, files.length], [2, files.length], [4, besarPusat], [4, pos], [2, 0]]);
    return new Blob([...isi, ...pusat, akhir], { type: 'application/zip' });
  }
  async function unduhQr(list) {
    const files = [], dipakai = new Set();
    for (const p of list) {
      const dasar = String(p.karyawan?.nama || 'peserta').replace(/[\\/:*?"<>|]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60) + ' - ' + String(p.nomor).replace(/[\\/:*?"<>|]/g, '-');
      let nama = dasar, i = 2; while (dipakai.has(nama.toLowerCase())) nama = dasar + ' ' + i++; dipakai.add(nama.toLowerCase());
      files.push({ nama: nama + '.jpg', data: new Uint8Array(await (await gambarQr(p)).arrayBuffer()) });
    }
    const a = document.createElement('a'); a.href = URL.createObjectURL(buatZip(files));
    a.download = 'QR Ujian Mine Permit ' + new Date().toLocaleDateString('en-CA') + ' (' + files.length + ' orang).zip';
    document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 30000);
  }

  const muatJsQR = () => jsqr || (jsqr = new Promise((res, rej) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/jsqr@1.4.0/dist/jsQR.js'; s.onload = res; s.onerror = () => { jsqr = null; s.remove(); rej(new Error('Gagal memuat pembaca QR')); }; document.head.appendChild(s); }));
  // QR yang diterima lewat WhatsApp dibaca dari galeri (HP tidak bisa men-scan layarnya sendiri)
  async function bacaGambar(file) {
    try {
      await muatJsQR();
      const bmp = await createImageBitmap(file), s = Math.min(1, 1200 / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas'); c.width = Math.round(bmp.width * s); c.height = Math.round(bmp.height * s);
      const g = c.getContext('2d'); g.drawImage(bmp, 0, 0, c.width, c.height);
      const tk = tokenDari(jsQR(g.getImageData(0, 0, c.width, c.height).data, c.width, c.height)?.data);
      if (!tk) return A().toast('QR ujian tidak terbaca di gambar ini', 'err');
      hentiKamera(); history.replaceState(null, '', '?ujian=' + tk); return infoPeserta(tk);
    } catch (e) { A().toast(A().errMsg(e), 'err'); }
  }

  /* ---------- masuk dari halaman login ---------- */
  async function viewPublik(param) {
    const token = tokenDari(param);
    if (token) return infoPeserta(token);
    kerangka('<p>Arahkan kamera ke <b>QR ujian</b> yang ditunjukkan petugas SHE / PIC (ada di halaman permohonan Mine Permit).</p>' +
      '<div class="scan-wrap"><video playsinline muted></video><div class="scan-frame"></div><div class="scan-msg">Menyalakan kamera…</div></div>' +
      '<div class="actions"><label class="btn primary">🖼 Pilih gambar QR dari galeri<input type="file" accept="image/*" id="qrfile" hidden></label><a class="btn ghost" href="./">Batal</a></div>');
    $('#qrfile').onchange = e => { const f = e.target.files[0]; e.target.value = ''; if (f) bacaGambar(f); };
    try { stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false }); }
    catch (e) { $('.scan-msg').textContent = 'Kamera tidak bisa dibuka (' + (e.name || e) + '). Izinkan kamera untuk halaman ini.'; return; }
    const v = $('video'); v.srcObject = stream; try { await v.play(); } catch (e) { }
    $('.scan-msg').textContent = 'Arahkan ke QR ujian';
    let det = null; if ('BarcodeDetector' in window) { try { det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) { } }
    if (!det) await muatJsQR();
    if (!v.isConnected) return hentiKamera();
    const c = document.createElement('canvas'), g = c.getContext('2d', { willReadFrequently: true }); let sibuk = false, akhir = 0;
    const tick = async t => {
      loopId = requestAnimationFrame(tick); if (sibuk || t - akhir < 150 || v.readyState < 2) return; akhir = t; sibuk = true;
      try {
        let teks = null;
        if (det) teks = (await det.detect(v))[0]?.rawValue;
        else { const w = 640, h = Math.round(v.videoHeight * 640 / v.videoWidth); c.width = w; c.height = h; g.drawImage(v, 0, 0, w, h); teks = jsQR(g.getImageData(0, 0, w, h).data, w, h, { inversionAttempts: 'dontInvert' })?.data; }
        if (teks) { const tk = tokenDari(teks); if (tk) { navigator.vibrate && navigator.vibrate(80); hentiKamera(); history.replaceState(null, '', '?ujian=' + tk); return infoPeserta(tk); } $('.scan-msg').textContent = 'Ini bukan QR ujian Mine Permit'; }
      } catch (e) { } sibuk = false;
    };
    loopId = requestAnimationFrame(tick);
  }

  /* ---------- konfirmasi identitas (waktu belum berjalan) ---------- */
  const TEKNIS = /column|relation|function|syntax|ambiguous|does not exist|violates|permission denied|JWT|PGRST|unexpected/i;
  const ramah = e => { const m = A().errMsg(e);
    if (!navigator.onLine || /fetch|network|load failed/i.test(m)) return 'Tidak ada sinyal internet. Pastikan HP tersambung internet, lalu scan QR lagi.';
    return TEKNIS.test(m) ? 'Terjadi gangguan sistem saat memeriksa ujian — ini bukan kesalahan Anda. Laporkan ke petugas SHE dan coba scan lagi beberapa saat lagi.<br><small class="muted">Kode: ' + esc(m.slice(0, 80)) + '</small>' : esc(m); };
  async function infoPeserta(token) {
    kerangka('<div class="loading">Memeriksa QR…</div>');
    let i; try { i = await A().q(A().sb.rpc('ujian_info', { p_token: token })); } catch (e) { return pesan(ramah(e)); }
    const p = i.peserta || {};
    if (i.status !== 'uji') return pesan('Ujian untuk permohonan <b>' + esc(i.nomor) + '</b> sudah ditutup.', 'warn');
    if (!i.siap) return pesan('Ujian belum dibuka: kunci jawaban belum dikonfirmasi tim SHE. Hubungi petugas SHE.', 'warn');
    if (i.lulus) return pesan('<b>' + esc(p.nama) + '</b> sudah lulus ujian teori. Hasil ada di permohonan.', 'ok');
    if (i.menunggu) return pesan('Ujian <b>' + esc(p.nama) + '</b> sudah dikerjakan dan sedang dinilai tim SHE. Hasilnya muncul di permohonan.', 'warn');
    if (!i.berjalan && i.maks && i.percobaan >= i.maks) return pesan('Kesempatan ujian <b>' + esc(p.nama) + '</b> sudah habis (' + i.maks + ' kali). Hubungi tim SHE.');
    kerangka('<div class="box"><h3>Peserta ujian</h3><dl><dt>Nama</dt><dd><b class="big">' + esc(p.nama) + '</b></dd><dt>NIK</dt><dd>' + esc(p.nik || '-') + '</dd>' +
      '<dt>Perusahaan</dt><dd>' + esc(p.perusahaan || '-') + '</dd><dt>Jabatan</dt><dd>' + esc(p.jabatan || '-') + '</dd><dt>Unit</dt><dd>' + esc((i.unit || []).join(', ') || '-') + '</dd>' +
      '<dt>Permohonan</dt><dd>' + esc(i.nomor) + '</dd></dl></div>' +
      '<div class="note">' + (i.berjalan ? '<b>Ujian sedang berjalan</b> — lanjutkan di HP ini.' : 'Percobaan ke-<b>' + (i.percobaan + 1) + '</b>' + (i.maks ? ' dari ' + i.maks : '') + '. Waktu <b>' + i.durasi + ' menit</b> mulai berjalan saat Anda menekan <b>Mulai ujian</b>.') +
      '<br>' + (i.kategori === 'non_kimper' ? '<b>Ujian General Induksi</b> (Mine Permit non-KIMPER). ' : '') + 'Soal pilihan ganda A–D. Jawaban tersimpan otomatis. Kerjakan sendiri, tanpa bantuan orang lain.</div>' +
      '<label class="cek"><input type="checkbox" id="saya"> Saya adalah <b>' + esc(p.nama) + '</b> dan akan mengerjakan ujian ini sendiri.</label>' +
      '<div class="actions"><button class="btn primary" id="mulai" disabled>' + (i.berjalan ? 'Lanjutkan ujian' : 'Mulai ujian') + '</button><a class="btn ghost" href="./">Bukan saya</a></div>');
    $('#saya').onchange = e => $('#mulai').disabled = !e.target.checked;
    $('#mulai').onclick = () => mulai(token);
  }

  /* ---------- ujian ---------- */
  async function mulai(token) {
    const btn = $('#mulai'); A().busy(btn, true, 'Membuka soal…');
    let r; try { r = await A().q(A().sb.rpc('ujian_mulai', { p_token: token, p_perangkat: await window.Hazard.idPerangkat(), p_info: await window.Hazard.infoPerangkat() })); }
    catch (e) { return pesan(ramah(e)); }
    const kunciLokal = 'ujian_' + r.sesi, jawab = { ...(r.jawaban || {}), ...ls.get(kunciLokal, {}) };
    const geser = new Date(r.sekarang).getTime() - Date.now(), batas = new Date(r.batas_at).getTime();
    // urutan soal & pilihan diacak per peserta (tetap sama bila halaman dimuat ulang: benih = ID sesi)
    let benih = [...r.sesi].reduce((h, ch) => (Math.imul(h ^ ch.charCodeAt(0), 16777619)) >>> 0, 2166136261);
    const acak = () => { benih = (benih + 0x6D2B79F5) >>> 0; let t = benih; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const kocok = arr => { const a = arr.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(acak() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
    const daftar = kocok(r.soal);
    kerangka('<div class="ujian-bar"><span id="sisa">--:--</span><span id="terisi"></span><span id="simpan" class="small"></span></div>' +
      '<p class="small muted">' + esc(r.peserta?.nama) + ' · ' + esc(r.nomor) + ' · percobaan ke-' + r.percobaan + (r.maks ? '/' + r.maks : '') + ' · ' + daftar.length + ' soal, pilih satu jawaban yang paling benar</p>' +
      daftar.map((s, i) => '<div class="soal" data-id="' + s.id + '"><p><b>' + (i + 1) + '.</b> ' + esc(s.teks) + '</p>' +
        (s.gambar ? '<img class="rambu" src="' + esc(s.gambar) + '" alt="rambu">' : '') +
        ((s.pilihan || []).length ? kocok(s.pilihan).map((o, j) => '<label class="opsi"><input type="radio" name="s' + s.id + '" value="' + o.k + '"' + (jawab[s.id] === o.k ? ' checked' : '') + '><span><b>' + 'ABCD'[j] + '.</b> ' + esc(o.t) + '</span></label>').join('')
          : '<input class="isian" name="s' + s.id + '" maxlength="200" placeholder="Tulis jawaban…" value="' + esc(jawab[s.id] || '') + '">') + '</div>').join('') +
      '<div class="actions"><button class="btn primary" id="kirimujian">Selesai & kirim jawaban</button></div>');
    const total = r.soal.length;
    const hitung = () => { const n = r.soal.filter(s => (jawab[s.id] || '').toString().trim()).length; $('#terisi').textContent = n + '/' + total + ' terjawab'; return n; };
    hitung();
    let tertunda = {}, tSimpan = null;
    const simpan = async () => { const kirim = tertunda; tertunda = {}; if (!Object.keys(kirim).length) return; $('#simpan').textContent = 'menyimpan…';
      try { await A().q(A().sb.rpc('ujian_simpan', { p_sesi: r.sesi, p_token: token, p_jawaban: kirim })); $('#simpan').textContent = '✓ tersimpan'; }
      catch (e) { Object.assign(tertunda, kirim); $('#simpan').textContent = navigator.onLine ? 'gagal simpan' : 'tanpa sinyal — tersimpan di HP'; if (/habis|selesai/i.test(A().errMsg(e))) selesai(token, r, jawab, true); } };
    const ubah = (id, val) => { jawab[id] = val; tertunda[id] = val; ls.set(kunciLokal, jawab); hitung(); clearTimeout(tSimpan); tSimpan = setTimeout(simpan, 1200); };
    $$('input[type=radio]').forEach(x => x.onchange = () => ubah(x.closest('.soal').dataset.id, x.value));
    $$('input.isian').forEach(x => x.oninput = () => ubah(x.closest('.soal').dataset.id, x.value));
    clearInterval(timerId);
    timerId = setInterval(() => { const sisa = batas - (Date.now() + geser); const el = $('#sisa'); if (!el) return clearInterval(timerId);
      if (sisa <= 0) { clearInterval(timerId); el.textContent = '00:00'; return selesai(token, r, jawab, true); }
      const m = Math.floor(sisa / 60000), d = Math.floor(sisa % 60000 / 1000); el.textContent = '⏱ ' + String(m).padStart(2, '0') + ':' + String(d).padStart(2, '0'); el.classList.toggle('err', sisa < 300000); }, 500);
    $('#kirimujian').onclick = () => { const kosong = total - hitung();
      if (!confirm(kosong ? kosong + ' soal belum dijawab. Tetap kirim jawaban?' : 'Kirim semua jawaban? Jawaban tidak bisa diubah lagi.')) return; selesai(token, r, jawab, false); };
  }

  let mengirim = false;
  async function selesai(token, r, jawab, waktuHabis) {
    if (mengirim) return; mengirim = true; clearInterval(timerId);
    kerangka('<div class="loading">' + (waktuHabis ? 'Waktu habis — mengirim jawaban…' : 'Mengirim jawaban…') + '</div>');
    let h, coba = 0;
    while (true) { try { h = await A().q(A().sb.rpc('ujian_selesai', { p_sesi: r.sesi, p_token: token, p_jawaban: jawab })); break; }
      catch (e) { if (++coba > 20 || !/fetch|network|load failed/i.test(A().errMsg(e))) { mengirim = false; return pesan('Jawaban belum terkirim: ' + esc(A().errMsg(e)) + '. Buka lagi QR ujian saat ada sinyal — jawaban yang sudah tersimpan tidak hilang.'); }
        $('.loading').textContent = 'Menunggu sinyal untuk mengirim jawaban… (jangan tutup halaman)'; await new Promise(x => setTimeout(x, 5000)); } }
    try { localStorage.removeItem('ujian_' + r.sesi); } catch (e) { }
    mengirim = false;
    const ul = h.boleh_ulang ? '<div class="note warn">Nilai belum mencapai ' + h.minimal + '. Anda boleh <b>mengulang</b>' + (h.maks ? ' (sisa ' + (h.maks - h.percobaan) + ' kali)' : ' sampai lulus') + ' — sekarang atau nanti dengan QR yang sama.</div><div class="actions"><a class="btn primary" href="./?ujian=' + token + '">Ulangi ujian</a></div>' : '';
    if (h.status === 'menunggu_nilai_rambu')
      kerangka('<div class="note ok"><b>Jawaban terkirim.</b><br>Pilihan ganda: <b>' + h.benar_pg + ' dari ' + h.jumlah_pg + '</b> benar.<br>' + h.jumlah_rambu + ' soal rambu sedang dinilai tim SHE. Nilai akhir muncul di permohonan Mine Permit.</div><div class="actions"><a class="btn ghost" href="./">Selesai</a></div>');
    else
      kerangka('<div class="note ' + (h.lulus ? 'ok' : 'err') + '"><b>' + (h.lulus ? 'LULUS' : 'BELUM LULUS') + '</b> ujian teori — nilai <b>' + h.nilai + '</b> (minimal ' + h.minimal + ').<br>Jawaban benar: ' + h.benar_pg + ' dari ' + h.jumlah_pg + ' soal.' + (h.lulus ? '<br>Permohonan diteruskan ke SPV SHE untuk persetujuan.' : '') + '</div>' + ul +
        (!h.lulus && !h.boleh_ulang ? '<div class="note">Kesempatan ujian sudah habis. Hubungi tim SHE.</div>' : '') + '<div class="actions"><a class="btn ghost" href="./">Selesai</a></div>');
  }

  /* ---------- di permohonan: QR, hasil, penilaian rambu ---------- */
  async function kotakPermohonan(el, p, she) {
    const sb = A().sb, q = A().q;
    const [sesi, soalR] = await Promise.all([q(sb.from('ujian_sesi').select('id,percobaan,mulai_at,selesai_at,status,jawaban,benar_pg,jumlah_pg,jumlah_rambu,nilai,lulus,nilai_rambu').eq('pengajuan_id', p.id).order('percobaan')),
      she ? q(sb.from('ujian_soal').select('id,no,teks,gambar,kunci,pilihan').eq('aktif', true).order('no')).then(x => x.filter(s => !(s.pilihan || []).length)) : Promise.resolve([])]);
    if (p.status !== 'uji' && !sesi.length) { el.remove(); return; }
    const siap = !!A().state.setting[p.kategori === 'non_kimper' ? 'ujian_kunci_siap_non_kimper' : 'ujian_kunci_siap'], min = (A().state.setting.kimper_nilai_lulus || {}).teori ?? 70;
    let html = '<h3>Ujian teori</h3>';
    if (p.status === 'uji' && p.ujian_token) {
      let svg = ''; try { const qr = qrcode(0, 'M'); qr.addData(urlUjian(p.ujian_token)); qr.make(); svg = qr.createSvgTag({ cellSize: 5, margin: 2, scalable: true }); } catch (e) { }
      html += (siap ? '' : '<div class="note warn">Ujian belum bisa dimulai — kunci jawaban belum dikonfirmasi SHE (menu <b>Pengajuan → Bank soal ujian</b>).</div>') +
        '<div class="ujian-qr"><div class="qrbox">' + svg + '</div><div class="small"><b>Cara ujian:</b><ol><li>Peserta membuka web SHE PKG di HP-nya.</li><li>Di halaman masuk, tekan <b>📝 Ujian teori Mine Permit</b>.</li><li>Scan QR ini, cek nama, lalu mulai (' + (A().state.setting.ujian_durasi_menit || 30) + ' menit).</li></ol>' +
        '<p class="muted">QR khusus orang ini — kirim hanya ke yang bersangkutan. Bisa juga dibuka dengan kamera HP biasa.</p></div></div>';
    }
    html += sesi.length ? '<table class="tbl"><thead><tr><th>Ke</th><th>Waktu</th><th>Benar</th><th>Nilai</th></tr></thead><tbody>' + sesi.map(s => '<tr><td>' + s.percobaan + '</td><td><small>' + A().tgl(s.mulai_at) + ' ' + A().jam(s.mulai_at) + '</small></td>' +
      '<td>' + (s.benar_pg != null ? s.benar_pg + '/' + s.jumlah_pg + ' benar' : '—') + '</td><td>' + (s.status === 'berjalan' ? '<span class="badge">sedang ujian</span>' : s.status === 'menunggu_nilai_rambu' ? '<span class="badge hz-baru">menunggu nilai rambu</span>' :
        '<b class="' + (s.lulus ? 'ok-t' : 'err') + '">' + s.nilai + '</b> ' + (s.lulus ? 'Lulus' : 'Belum lulus')) + '</td></tr>').join('') + '</tbody></table><p class="small muted">Nilai = jawaban benar ÷ jumlah soal × 100. Lulus bila ≥ ' + min + '. Praktik: diganti surat pernyataan kompetensi.</p>'
      : (p.status === 'uji' ? '<p class="muted small">Belum ada peserta yang mengerjakan.</p>' : '');
    const tunggu = sesi.find(s => s.status === 'menunggu_nilai_rambu');
    if (she && tunggu) {
      html += '<form id="frambu" class="box-in"><h4>Nilai soal rambu — percobaan ke-' + tunggu.percobaan + '</h4>' + soalR.map((s, i) => '<div class="rambu-nilai"><img src="' + esc(s.gambar) + '" alt=""><div><small class="muted">Rambu ' + (i + 1) + ' · acuan: ' + esc(s.kunci || '-') + '</small>' +
        '<div class="jwb">' + esc(tunggu.jawaban?.[s.id] || '(tidak dijawab)') + '</div><span class="seg kecil"><label><input type="radio" name="r' + s.id + '" value="1" required><span>Benar</span></label><label><input type="radio" name="r' + s.id + '" value="0"><span>Salah</span></label></span></div></div>').join('') +
        '<p class="small">Pilihan ganda: ' + tunggu.benar_pg + '/' + tunggu.jumlah_pg + ' benar.</p><button class="btn primary">Simpan nilai rambu</button></form>';
    }
    el.innerHTML = html;
    const f = $('#frambu', el);
    if (f) f.onsubmit = async e => { e.preventDefault(); const nilai = {}; soalR.forEach(s => nilai[s.id] = f['r' + s.id].value); A().busy($('button', f), true);
      try { const h = await q(sb.rpc('ujian_nilai_rambu', { p_sesi: tunggu.id, p_nilai: nilai })); A().toast('Nilai akhir ' + h.nilai + (h.lulus ? ' — LULUS, diteruskan ke SPV' : ' — belum lulus')); A().route(); }
      catch (er) { A().toast(A().errMsg(er), 'err'); A().busy($('button', f), false); } };
  }

  /* ---------- bank soal (tim SHE) ---------- */
  async function viewBank(v) {
    if (!A().isShe()) { v.innerHTML = '<div class="empty">Khusus tim SHE.</div>'; return; }
    const sb = A().sb, q = A().q;
    const bank = new URLSearchParams(location.hash.split('?')[1] || '').get('bank') === 'non_kimper' ? 'non_kimper' : 'kimper', kSiap = bank === 'non_kimper' ? 'ujian_kunci_siap_non_kimper' : 'ujian_kunci_siap';
    const [soal, st] = await Promise.all([q(sb.from('ujian_soal').select('*').eq('bank', bank).order('tipe').order('no')), q(sb.from('setting').select('k,v').in('k', [kSiap, 'ujian_durasi_menit', 'ujian_maks_percobaan', 'kimper_nilai_lulus']))]);
    const S = Object.fromEntries(st.map(x => [x.k, x.v])), siap = !!S[kSiap];
    const pg = soal.filter(s => s.tipe === 'pg'), rb = soal.filter(s => s.tipe === 'rambu'), aktif = soal.filter(s => s.aktif);
    const tanpa = aktif.filter(s => (s.pilihan || []).length && !['a', 'b', 'c', 'd'].includes(s.kunci)).length;
    const kartuSoal = (s, label) => '<div class="box soal-bank" data-id="' + s.id + '"><p><b>' + label + '.</b> ' + esc(s.teks) + '</p>' + (s.gambar ? '<img class="rambu" src="' + esc(s.gambar) + '" alt="">' : '') +
      ((s.pilihan || []).length ? s.pilihan.map(o => '<label class="opsi' + (s.kunci === o.k ? ' kunci' : '') + '"><input type="radio" name="k' + s.id + '" value="' + o.k + '"' + (s.kunci === o.k ? ' checked' : '') + '><span><b>' + o.k + '.</b> ' + esc(o.t) + '</span></label>').join('')
        : '<label class="lbl">Jawaban acuan (dinilai SHE)<input name="acuan" value="' + esc(s.kunci || '') + '"></label>') + '</div>';
    v.innerHTML = '<div class="page-head"><div><a href="#/pengajuan" class="back">‹ Pengajuan</a><h1>Bank soal — ' + (bank === 'non_kimper' ? 'Non-KIMPER (General Induksi)' : 'KIMPER') + '</h1><div class="muted">' + aktif.length + ' soal (' + pg.length + ' umum + ' + rb.length + ' rambu) · pilihan a–d · urutan soal & pilihan diacak per peserta · ' + (S.ujian_durasi_menit || 30) + ' menit · ' + (+S.ujian_maks_percobaan > 0 ? 'maks ' + S.ujian_maks_percobaan + ' percobaan' : 'ujian ulang tanpa batas sampai lulus') + ' · lulus ≥ ' + ((S.kimper_nilai_lulus || {}).teori ?? 70) + '</div></div></div>' +
      '<div class="seg bank-tab"><a class="btn sm' + (bank === 'kimper' ? ' primary' : '') + '" href="#/ujian">Soal KIMPER</a><a class="btn sm' + (bank === 'non_kimper' ? ' primary' : '') + '" href="#/ujian?bank=non_kimper">Soal Non-KIMPER (General Induksi)</a></div>' +
      '<div class="note ' + (siap ? 'ok' : 'warn') + '">' + (siap ? '<b>Ujian DIBUKA.</b> Peserta dengan QR permohonan bisa mengerjakan ujian.' : '<b>Ujian DITUTUP.</b> ' + (tanpa ? tanpa + ' soal belum punya kunci jawaban.' : 'Semua kunci sudah diisi — periksa lalu tekan Konfirmasi.')) +
      ' <button class="btn sm ' + (siap ? 'danger' : 'primary') + '" id="siap"' + (!siap && tanpa ? ' disabled' : '') + '>' + (siap ? 'Tutup ujian' : 'Konfirmasi kunci & buka ujian') + '</button></div>' +
      '<p class="small muted">Klik pilihan untuk menandai kunci jawaban (hijau, tersimpan otomatis). Kunci tidak pernah dikirim ke HP peserta.</p>' +
      pg.map(s => kartuSoal(s, s.no)).join('') + (rb.length ? '<h3>Soal rambu</h3>' + rb.map(s => kartuSoal(s, 'Rambu ' + s.no)).join('') : '');
    $$('.soal-bank input[type=radio]').forEach(x => x.onchange = async () => { const box = x.closest('.soal-bank');
      try { await q(sb.from('ujian_soal').update({ kunci: x.value, diubah_oleh: A().state.user.id, diubah_at: new Date().toISOString() }).eq('id', box.dataset.id));
        $$('.opsi', box).forEach(l => l.classList.toggle('kunci', $('input', l).checked)); A().toast('Kunci soal disimpan'); } catch (e) { A().toast(A().errMsg(e), 'err'); } });
    $$('.soal-bank input[name=acuan]').forEach(x => x.onchange = async () => { try { await q(sb.from('ujian_soal').update({ kunci: x.value.trim(), diubah_oleh: A().state.user.id, diubah_at: new Date().toISOString() }).eq('id', x.closest('.soal-bank').dataset.id)); A().toast('Acuan disimpan'); } catch (e) { A().toast(A().errMsg(e), 'err'); } });
    $('#siap').onclick = async e => { if (!confirm(siap ? 'Tutup ujian? Peserta tidak bisa memulai ujian baru.' : 'Kunci jawaban sudah benar dan ujian dibuka?')) return;
      try { await q(sb.rpc('ujian_atur_siap', { p_siap: !siap, p_bank: bank })); A().state.setting[kSiap] = !siap; A().toast(siap ? 'Ujian ditutup' : 'Ujian dibuka'); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); } };
  }

  window.Ujian = { viewPublik, kotakPermohonan, viewBank, urlUjian, unduhQr };
})();

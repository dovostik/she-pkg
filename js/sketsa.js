/* Sketsa lokasi kejadian (tampak atas): coretan bebas + pustaka gambar yang bisa ditaruh, digeser, diputar, diperbesar.
   Dipakai di Personal Statement dan sketsa laporan investigasi. API: Sketsa.pad(el) → { kosong(), data() } */
(function () {
  const W = 900, H = 600;
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
  const rr = (g, x, y, w, h, r) => { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); };
  const garis = '#1d2939';
  const isi = (g, warna, tebal = 2) => { g.fillStyle = warna; g.fill(); g.lineWidth = tebal; g.strokeStyle = garis; g.stroke(); };
  const roda = (g, pos, w = 7, h = 13) => { g.fillStyle = '#111'; pos.forEach(([x, y]) => { rr(g, x - w / 2, y - h / 2, w, h, 2); g.fill(); }); };
  const tulis = (g, t, y = 0, uk = 11, warna = garis) => { g.save(); g.fillStyle = warna; g.font = 'bold ' + uk + 'px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, 0, y); g.restore(); };
  // setiap gambar: w,h = ukuran dasar (px, hadap ke atas = arah maju), d(g) menggambar di sekitar titik (0,0)
  const OBJ = {
    lv: { n: 'Mobil LV', k: 'unit', w: 30, h: 56, d: g => { roda(g, [[-15, -16], [15, -16], [-15, 17], [15, 17]], 6, 12); rr(g, -13, -28, 26, 56, 7); isi(g, '#ffffff');
      g.beginPath(); g.moveTo(-10, -12); g.lineTo(10, -12); g.lineTo(8, -4); g.lineTo(-8, -4); g.closePath(); isi(g, '#9ec5fe', 1.2); rr(g, -9, 4, 18, 18, 2); g.lineWidth = 1; g.strokeStyle = '#667085'; g.stroke();
      g.fillStyle = '#f5b301'; g.fillRect(-4, -27, 8, 3); } },
    dt: { n: 'Dump Truck', k: 'unit', w: 50, h: 100, d: g => { roda(g, [[-24, -32], [24, -32], [-24, 18], [24, 18], [-24, 36], [24, 36]], 9, 16);
      rr(g, -20, -50, 40, 24, 4); isi(g, '#f5b301'); g.fillStyle = '#9ec5fe'; g.fillRect(-15, -46, 30, 6);
      rr(g, -23, -22, 46, 72, 3); isi(g, '#fcd34d'); g.strokeStyle = '#b45309'; g.lineWidth = 1.2; for (let y = -12; y < 48; y += 10) { g.beginPath(); g.moveTo(-19, y); g.lineTo(19, y); g.stroke(); } tulis(g, 'DT', 15, 13); } },
    tangki: { n: 'Fuel / Water Truck', k: 'unit', w: 44, h: 92, d: g => { roda(g, [[-21, -28], [21, -28], [-21, 20], [21, 20], [-21, 34], [21, 34]], 8, 14);
      rr(g, -18, -46, 36, 22, 4); isi(g, '#e4e7ec'); g.fillStyle = '#9ec5fe'; g.fillRect(-13, -42, 26, 5); rr(g, -17, -20, 34, 66, 15); isi(g, '#bfdbfe'); tulis(g, 'FT/WT', 13, 10); } },
    bus: { n: 'Bus / Manhaul', k: 'unit', w: 34, h: 96, d: g => { roda(g, [[-17, -30], [17, -30], [-17, 30], [17, 30]], 6, 13); rr(g, -15, -48, 30, 96, 6); isi(g, '#ffffff');
      g.fillStyle = '#9ec5fe'; g.fillRect(-12, -44, 24, 8); for (let y = -30; y < 44; y += 12) { g.fillRect(-14, y, 3, 8); g.fillRect(11, y, 3, 8); } tulis(g, 'BUS', 4, 11); } },
    motor: { n: 'Sepeda motor', k: 'unit', w: 14, h: 40, d: g => { g.fillStyle = '#111'; rr(g, -3, -20, 6, 10, 2); g.fill(); rr(g, -3, 10, 6, 10, 2); g.fill(); rr(g, -5, -12, 10, 24, 4); isi(g, '#ef4444', 1.5);
      g.lineWidth = 3; g.strokeStyle = garis; g.beginPath(); g.moveTo(-9, -12); g.lineTo(9, -12); g.stroke(); } },
    exca: { n: 'Excavator', k: 'unit', w: 64, h: 130, d: g => { g.fillStyle = '#344054'; rr(g, -32, -6, 15, 66, 4); g.fill(); rr(g, 17, -6, 15, 66, 4); g.fill();
      g.strokeStyle = '#98a2b3'; g.lineWidth = 1; for (let y = 0; y < 58; y += 6) { g.beginPath(); g.moveTo(-31, y); g.lineTo(-18, y); g.moveTo(18, y); g.lineTo(31, y); g.stroke(); }
      rr(g, -22, 2, 44, 44, 6); isi(g, '#f5b301'); rr(g, -18, 6, 14, 14, 2); isi(g, '#9ec5fe', 1); rr(g, -6, -58, 12, 64, 3); isi(g, '#f59e0b');
      g.beginPath(); g.moveTo(-14, -58); g.lineTo(14, -58); g.lineTo(10, -70); g.lineTo(-10, -70); g.closePath(); isi(g, '#667085'); } },
    dozer: { n: 'Bulldozer', k: 'unit', w: 66, h: 86, d: g => { g.fillStyle = '#344054'; rr(g, -28, -22, 14, 62, 4); g.fill(); rr(g, 14, -22, 14, 62, 4); g.fill();
      rr(g, -15, -18, 30, 54, 4); isi(g, '#f5b301'); rr(g, -11, 8, 22, 16, 2); isi(g, '#9ec5fe', 1); g.beginPath(); g.moveTo(-33, -38); g.quadraticCurveTo(0, -30, 33, -38); g.lineTo(33, -30); g.quadraticCurveTo(0, -22, -33, -30); g.closePath(); isi(g, '#667085'); } },
    grader: { n: 'Motor Grader', k: 'unit', w: 46, h: 120, d: g => { roda(g, [[-19, -50], [19, -50], [-19, 30], [19, 30], [-19, 48], [19, 48]], 8, 14);
      rr(g, -5, -58, 10, 70, 3); isi(g, '#f5b301'); rr(g, -17, 18, 34, 42, 4); isi(g, '#f5b301'); rr(g, -12, 22, 24, 14, 2); isi(g, '#9ec5fe', 1);
      g.save(); g.rotate(-0.35); rr(g, -26, -12, 52, 6, 2); isi(g, '#667085'); g.restore(); } },
    loader: { n: 'Wheel Loader', k: 'unit', w: 52, h: 96, d: g => { roda(g, [[-22, -16], [22, -16], [-22, 26], [22, 26]], 10, 18); rr(g, -17, -26, 34, 66, 5); isi(g, '#f5b301');
      rr(g, -12, 4, 24, 16, 2); isi(g, '#9ec5fe', 1); rr(g, -26, -48, 52, 14, 3); isi(g, '#667085'); g.fillStyle = garis; g.fillRect(-10, -36, 4, 10); g.fillRect(6, -36, 4, 10); } },
    crane: { n: 'Crane', k: 'unit', w: 46, h: 140, d: g => { roda(g, [[-21, -10], [21, -10], [-21, 12], [21, 12], [-21, 34], [21, 34]], 8, 14); rr(g, -18, -24, 36, 72, 4); isi(g, '#e4e7ec');
      rr(g, -5, -70, 10, 76, 2); isi(g, '#f59e0b'); g.beginPath(); g.arc(0, 10, 13, 0, 7); isi(g, '#fcd34d'); } },
    orang: { n: 'Orang', k: 'orang', w: 28, h: 20, d: g => { g.beginPath(); g.ellipse(0, 1, 14, 8, 0, 0, 7); isi(g, '#f97316', 1.5); g.beginPath(); g.arc(0, 0, 6.5, 0, 7); isi(g, '#fde047', 1.5); } },
    jalan: { n: 'Jalan lurus', k: 'dasar', w: 90, h: 300, d: g => { g.fillStyle = '#cfc4b2'; g.fillRect(-45, -150, 90, 300); g.fillStyle = '#a8957a'; g.fillRect(-45, -150, 6, 300); g.fillRect(39, -150, 6, 300);
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([16, 14]); g.beginPath(); g.moveTo(0, -150); g.lineTo(0, 150); g.stroke(); g.setLineDash([]); } },
    tikungan: { n: 'Tikungan', k: 'dasar', w: 220, h: 220, d: g => { const R = 160; g.save(); g.translate(-110, 110); g.beginPath(); g.arc(0, 0, R + 45, -Math.PI / 2, 0); g.arc(0, 0, R - 45, 0, -Math.PI / 2, true); g.closePath(); g.fillStyle = '#cfc4b2'; g.fill();
      g.strokeStyle = '#a8957a'; g.lineWidth = 6; g.beginPath(); g.arc(0, 0, R + 42, -Math.PI / 2, 0); g.stroke(); g.beginPath(); g.arc(0, 0, R - 42, -Math.PI / 2, 0); g.stroke();
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([16, 14]); g.beginPath(); g.arc(0, 0, R, -Math.PI / 2, 0); g.stroke(); g.setLineDash([]); g.restore(); } },
    simpang: { n: 'Persimpangan', k: 'dasar', w: 300, h: 300, d: g => { g.fillStyle = '#cfc4b2'; g.fillRect(-45, -150, 90, 300); g.fillRect(-150, -45, 300, 90);
      g.strokeStyle = '#fff'; g.lineWidth = 3; g.setLineDash([16, 14]); g.beginPath(); g.moveTo(0, -150); g.lineTo(0, -48); g.moveTo(0, 48); g.lineTo(0, 150); g.moveTo(-150, 0); g.lineTo(-48, 0); g.moveTo(48, 0); g.lineTo(150, 0); g.stroke(); g.setLineDash([]); } },
    tanggul: { n: 'Tanggul / berm', k: 'dasar', w: 24, h: 200, d: g => { g.fillStyle = '#92400e'; rr(g, -12, -100, 24, 200, 10); g.fill(); g.strokeStyle = '#fbbf24'; g.lineWidth = 1.5; for (let y = -92; y < 96; y += 10) { g.beginPath(); g.moveTo(-9, y); g.lineTo(9, y + 6); g.stroke(); } } },
    lereng: { n: 'Lereng / tebing', k: 'dasar', w: 220, h: 40, d: g => { g.strokeStyle = '#7c2d12'; g.lineWidth = 3; g.beginPath(); g.moveTo(-110, -14); g.lineTo(110, -14); g.stroke(); g.lineWidth = 1.5;
      for (let x = -104, i = 0; x <= 104; x += 12, i++) { g.beginPath(); g.moveTo(x, -14); g.lineTo(x, i % 2 ? 0 : 10); g.stroke(); } tulis(g, 'turun', 16, 9, '#7c2d12'); } },
    air: { n: 'Genangan / lumpur', k: 'dasar', w: 110, h: 70, d: g => { g.beginPath(); g.moveTo(-50, 0); g.bezierCurveTo(-55, -35, 10, -40, 30, -28); g.bezierCurveTo(60, -20, 58, 25, 25, 30); g.bezierCurveTo(-5, 38, -48, 30, -50, 0); g.fillStyle = 'rgba(59,130,246,.35)'; g.fill(); g.strokeStyle = '#2563eb'; g.lineWidth = 1.5; g.stroke(); } },
    pohon: { n: 'Pohon', k: 'lain', w: 46, h: 46, d: g => { g.fillStyle = '#16a34a'; [[0, -10], [10, 2], [-10, 4], [5, 12], [-6, -4]].forEach(([x, y]) => { g.beginPath(); g.arc(x, y, 13, 0, 7); g.fill(); }); g.strokeStyle = '#14532d'; g.lineWidth = 1.5; g.beginPath(); g.arc(0, 0, 21, 0, 7); g.stroke(); g.fillStyle = '#78350f'; g.beginPath(); g.arc(0, 0, 4, 0, 7); g.fill(); } },
    bangunan: { n: 'Bangunan / rumah', k: 'lain', w: 90, h: 70, d: g => { rr(g, -45, -35, 90, 70, 2); isi(g, '#fecaca'); g.strokeStyle = '#7f1d1d'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-45, -35); g.lineTo(-25, 0); g.lineTo(-45, 35); g.moveTo(45, -35); g.lineTo(25, 0); g.lineTo(45, 35); g.moveTo(-25, 0); g.lineTo(25, 0); g.stroke(); } },
    pos: { n: 'Pos / kantor', k: 'lain', w: 60, h: 50, d: g => { rr(g, -30, -25, 60, 50, 2); isi(g, '#e0e7ff'); g.strokeStyle = '#3730a3'; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-30, -25); g.lineTo(30, 25); g.moveTo(30, -25); g.lineTo(-30, 25); g.stroke(); tulis(g, 'POS', 0, 11, '#3730a3'); } },
    pagar: { n: 'Pagar / safety line', k: 'lain', w: 200, h: 14, d: g => { g.strokeStyle = '#dc2626'; g.lineWidth = 3; g.setLineDash([14, 8]); g.beginPath(); g.moveTo(-100, 0); g.lineTo(100, 0); g.stroke(); g.setLineDash([]); g.fillStyle = garis; for (let x = -100; x <= 100; x += 25) { g.beginPath(); g.arc(x, 0, 3, 0, 7); g.fill(); } } },
    rambu: { n: 'Rambu', k: 'lain', w: 26, h: 26, d: g => { g.beginPath(); g.arc(0, 0, 12, 0, 7); g.fillStyle = '#fff'; g.fill(); g.lineWidth = 4; g.strokeStyle = '#dc2626'; g.stroke(); tulis(g, '!', 1, 13, '#dc2626'); } },
    cone: { n: 'Safety cone', k: 'lain', w: 18, h: 18, d: g => { g.beginPath(); g.arc(0, 0, 8.5, 0, 7); isi(g, '#f97316', 1.2); g.beginPath(); g.arc(0, 0, 4.5, 0, 7); g.fillStyle = '#fff'; g.fill(); g.beginPath(); g.arc(0, 0, 2, 0, 7); g.fillStyle = '#f97316'; g.fill(); } },
    lampu: { n: 'Lampu / tower lamp', k: 'lain', w: 30, h: 30, d: g => { g.beginPath(); g.arc(0, 0, 14, 0, 7); g.fillStyle = 'rgba(253,224,71,.45)'; g.fill(); g.beginPath(); g.arc(0, 0, 5, 0, 7); isi(g, '#facc15', 1.5); } },
    panah: { n: 'Arah gerak', k: 'tanda', w: 30, h: 110, d: g => { g.beginPath(); g.moveTo(0, -55); g.lineTo(15, -28); g.lineTo(5, -28); g.lineTo(5, 55); g.lineTo(-5, 55); g.lineTo(-5, -28); g.lineTo(-15, -28); g.closePath(); g.fillStyle = '#2563eb'; g.fill(); } },
    mundur: { n: 'Arah mundur', k: 'tanda', w: 30, h: 110, d: g => { g.setLineDash([8, 6]); g.strokeStyle = '#7c3aed'; g.lineWidth = 5; g.beginPath(); g.moveTo(0, 40); g.lineTo(0, -40); g.stroke(); g.setLineDash([]);
      g.beginPath(); g.moveTo(0, -55); g.lineTo(14, -32); g.lineTo(-14, -32); g.closePath(); g.fillStyle = '#7c3aed'; g.fill(); tulis(g, 'R', 50, 11, '#7c3aed'); } },
    tabrak: { n: 'Titik benturan', k: 'tanda', w: 44, h: 44, d: g => { g.beginPath(); for (let i = 0; i < 16; i++) { const r = i % 2 ? 9 : 21, a = i * Math.PI / 8; g.lineTo(Math.cos(a) * r, Math.sin(a) * r); } g.closePath(); isi(g, '#dc2626', 1.5); tulis(g, '!', 1, 14, '#fff'); } },
    teks: { n: 'Teks / label', k: 'tanda', w: 0, h: 0, teks: true, d: () => { } }
  };
  const GOL = [['unit', 'Unit'], ['orang', 'Orang'], ['dasar', 'Jalan & medan'], ['lain', 'Benda'], ['tanda', 'Tanda']];
  const DASAR = new Set(Object.keys(OBJ).filter(k => OBJ[k].k === 'dasar'));
  const ikonCache = {};
  const ikon = k => { if (ikonCache[k]) return ikonCache[k]; const o = OBJ[k], c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d');
    if (o.teks) { g.fillStyle = '#1d2939'; g.font = 'bold 30px serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('Aa', 32, 34); }
    else { const s = 54 / Math.max(o.w, o.h); g.translate(32, 32); g.scale(s, s); o.d(g); }
    return (ikonCache[k] = c.toDataURL()); };

  function pad(wrap) {
    wrap.innerHTML = '<div class="sk-alat"><div class="seg sk-mode"><label><input type="radio" name="skm" value="pilih" checked><span>✋ Pilih / geser</span></label><label><input type="radio" name="skm" value="pen"><span>✏️ Gambar</span></label><label><input type="radio" name="skm" value="hapus"><span>⌫ Penghapus</span></label></div>' +
      '<span class="sk-obj-alat" hidden><button type="button" class="btn sm ghost" data-a="kiri" title="Putar kiri">⟲</button><button type="button" class="btn sm ghost" data-a="kanan" title="Putar kanan">⟳</button>' +
      '<button type="button" class="btn sm ghost" data-a="kecil" title="Perkecil">−</button><button type="button" class="btn sm ghost" data-a="besar" title="Perbesar">+</button><button type="button" class="btn sm ghost" data-a="label" title="Beri label">🏷 Label</button>' +
      '<button type="button" class="btn sm ghost" data-a="salin" title="Duplikat">⧉</button><button type="button" class="btn sm ghost danger" data-a="hapus" title="Hapus gambar">🗑</button></span>' +
      '<span class="sk-kanan"><button type="button" class="btn sm ghost" data-a="penuh" title="Layar penuh">⛶ Layar penuh</button><button type="button" class="btn sm ghost" data-a="utara">🧭 Putar panah Utara</button><button type="button" class="btn sm ghost" data-a="undo">↶ Urungkan</button><button type="button" class="btn sm ghost" data-a="bersih">Bersihkan</button></span></div>' +
      '<div class="sk-pustaka"><div class="sk-tab">' + GOL.map(([g, t], i) => '<button type="button" class="' + (i ? '' : 'on') + '" data-gol="' + g + '">' + t + '</button>').join('') + '</div>' +
        GOL.map(([g], i) => '<div class="sk-ikon" data-golisi="' + g + '"' + (i ? ' hidden' : '') + '>' + Object.entries(OBJ).filter(([, o]) => o.k === g).map(([k, o]) => '<button type="button" class="sk-i" data-obj="' + k + '" title="' + esc(o.n) + '"><img src="' + ikon(k) + '" alt=""><span>' + esc(o.n) + '</span></button>').join('') + '</div>').join('') + '</div>' +
      '<div class="dg-wrap"><canvas class="dg-pad" width="' + W + '" height="' + H + '"></canvas></div>' +
      '<small class="muted">Ketuk gambar di atas untuk menaruhnya di sketsa, lalu geser dengan jari. Pegang bulatan biru untuk memutar. Putar panah merah U agar menunjuk arah Utara sebenarnya.</small>';
    const c = wrap.querySelector('canvas'), g = c.getContext('2d');
    const coret = document.createElement('canvas'); coret.width = W; coret.height = H; const gc = coret.getContext('2d'); gc.lineCap = gc.lineJoin = 'round';
    let objs = [], sel = null, mode = 'pilih', utara = 0, aksi = null, adaCoret = false; const riwayat = [];
    const simpanRiwayat = () => { riwayat.push({ objs: JSON.stringify(objs), coret: gc.getImageData(0, 0, W, H), utara }); if (riwayat.length > 30) riwayat.shift(); };
    const skala = o => o.s || 1;
    const gambarObj = (gg, o) => { const d = OBJ[o.t]; gg.save(); gg.translate(o.x, o.y); gg.rotate(o.r * Math.PI / 180); gg.scale(skala(o), skala(o)); d.d(gg); gg.restore();
      if (o.label) { gg.save(); gg.translate(o.x, o.y); const ofs = d.teks ? 0 : (Math.max(d.w, d.h) * skala(o)) / 2 + 12; gg.font = 'bold ' + Math.round((d.teks ? 18 : 13) * (d.teks ? skala(o) : 1)) + 'px sans-serif'; gg.textAlign = 'center'; gg.textBaseline = 'middle';
        const tw = gg.measureText(o.label).width + 8, ty = d.teks ? 0 : ofs; gg.fillStyle = 'rgba(255,255,255,.88)'; gg.fillRect(-tw / 2, ty - 10 * (d.teks ? skala(o) : 1), tw, 20 * (d.teks ? skala(o) : 1)); gg.fillStyle = '#101828'; gg.fillText(o.label, 0, ty); gg.restore(); } };
    const ukuranObj = o => { const d = OBJ[o.t]; if (d.teks) { g.font = 'bold ' + Math.round(18 * skala(o)) + 'px sans-serif'; return [g.measureText(o.label || 'Teks').width + 10, 26 * skala(o)]; } return [d.w * skala(o), d.h * skala(o)]; };
    const panahUtara = gg => { gg.save(); gg.translate(W - 46, 56); gg.rotate(utara * Math.PI / 180); gg.fillStyle = '#b42318'; gg.beginPath(); gg.moveTo(0, -38); gg.lineTo(14, 14); gg.lineTo(0, 5); gg.lineTo(-14, 14); gg.closePath(); gg.fill();
      gg.fillStyle = '#101828'; gg.font = 'bold 20px sans-serif'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText('U', 0, 32); gg.restore(); };
    const render = (gg = g, tandai = true) => {
      gg.fillStyle = '#fff'; gg.fillRect(0, 0, W, H);
      objs.filter(o => DASAR.has(o.t)).forEach(o => gambarObj(gg, o)); gg.drawImage(coret, 0, 0); objs.filter(o => !DASAR.has(o.t)).forEach(o => gambarObj(gg, o)); panahUtara(gg);
      if (tandai && sel) { const [w, h] = ukuranObj(sel); gg.save(); gg.translate(sel.x, sel.y); gg.rotate(sel.r * Math.PI / 180); gg.setLineDash([6, 4]); gg.strokeStyle = '#2563eb'; gg.lineWidth = 2; gg.strokeRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12); gg.setLineDash([]);
        gg.beginPath(); gg.moveTo(0, -h / 2 - 6); gg.lineTo(0, -h / 2 - 26); gg.stroke(); gg.beginPath(); gg.arc(0, -h / 2 - 34, 10, 0, 7); gg.fillStyle = '#2563eb'; gg.fill(); gg.fillStyle = '#fff'; gg.font = 'bold 12px sans-serif'; gg.textAlign = 'center'; gg.textBaseline = 'middle'; gg.fillText('⟳', 0, -h / 2 - 34); gg.restore(); }
      wrap.querySelector('.sk-obj-alat').hidden = !sel;
    };
    const pos = e => { const r = c.getBoundingClientRect(); return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height]; };
    const lokal = (o, x, y) => { const a = -o.r * Math.PI / 180, dx = x - o.x, dy = y - o.y; return [dx * Math.cos(a) - dy * Math.sin(a), dx * Math.sin(a) + dy * Math.cos(a)]; };
    const kena = (x, y) => { for (let i = objs.length - 1; i >= 0; i--) { const o = objs[i]; if (DASAR.has(o.t)) continue; const [lx, ly] = lokal(o, x, y), [w, h] = ukuranObj(o); if (Math.abs(lx) <= w / 2 + 8 && Math.abs(ly) <= h / 2 + 8) return o; }
      for (let i = objs.length - 1; i >= 0; i--) { const o = objs[i]; if (!DASAR.has(o.t)) continue; const [lx, ly] = lokal(o, x, y), [w, h] = ukuranObj(o); if (Math.abs(lx) <= w / 2 && Math.abs(ly) <= h / 2) return o; } return null; };
    const kenaPutar = (x, y) => { if (!sel) return false; const [lx, ly] = lokal(sel, x, y), [, h] = ukuranObj(sel); return Math.hypot(lx, ly + h / 2 + 34) < 20; };
    c.addEventListener('pointerdown', e => {
      const [x, y] = pos(e); c.setPointerCapture(e.pointerId); e.preventDefault();
      if (mode === 'pilih') {
        if (kenaPutar(x, y)) { simpanRiwayat(); aksi = { jenis: 'putar' }; return; }
        const o = kena(x, y); sel = o; if (o) { simpanRiwayat(); aksi = { jenis: 'geser', dx: x - o.x, dy: y - o.y }; objs = objs.filter(z => z !== o).concat([o]); } render(); return;
      }
      simpanRiwayat(); aksi = { jenis: 'coret', last: [x, y] }; gc.beginPath(); gc.arc(x, y, (mode === 'pen' ? 1.8 : 13), 0, 7); gc.fillStyle = mode === 'pen' ? '#0b2a6f' : '#000';
      gc.globalCompositeOperation = mode === 'pen' ? 'source-over' : 'destination-out'; gc.fill(); if (mode === 'pen') adaCoret = true; render();
    });
    c.addEventListener('pointermove', e => { if (!aksi) return; const [x, y] = pos(e); e.preventDefault();
      if (aksi.jenis === 'geser' && sel) { sel.x = Math.max(0, Math.min(W, x - aksi.dx)); sel.y = Math.max(0, Math.min(H, y - aksi.dy)); }
      else if (aksi.jenis === 'putar' && sel) { let a = Math.atan2(x - sel.x, -(y - sel.y)) * 180 / Math.PI; if (!e.shiftKey) a = Math.round(a / 5) * 5; sel.r = (a + 360) % 360; }
      else if (aksi.jenis === 'coret') { gc.strokeStyle = mode === 'pen' ? '#0b2a6f' : '#000'; gc.lineWidth = mode === 'pen' ? 3.5 : 26; gc.beginPath(); gc.moveTo(aksi.last[0], aksi.last[1]); gc.lineTo(x, y); gc.stroke(); aksi.last = [x, y]; }
      render(); });
    ['pointerup', 'pointercancel'].forEach(t => c.addEventListener(t, () => { aksi = null; gc.globalCompositeOperation = 'source-over'; }));
    wrap.querySelectorAll('input[name=skm]').forEach(r => r.onchange = () => { mode = r.value; c.style.cursor = mode === 'pilih' ? 'grab' : 'crosshair'; if (mode !== 'pilih') { sel = null; render(); } });
    const setMode = m => { mode = m; const r = wrap.querySelector('input[name=skm][value="' + m + '"]'); if (r) r.checked = true; };
    wrap.querySelectorAll('[data-gol]').forEach(b => b.onclick = () => { wrap.querySelectorAll('[data-gol]').forEach(x => x.classList.toggle('on', x === b)); wrap.querySelectorAll('[data-golisi]').forEach(x => { x.hidden = x.dataset.golisi !== b.dataset.gol; }); });
    wrap.querySelectorAll('[data-obj]').forEach(b => b.onclick = () => {
      const t = b.dataset.obj, d = OBJ[t]; let label = '';
      if (d.teks) { label = (prompt('Tulis teks / label (mis. LV R881, Pos jaga, KM 25):', '') || '').trim(); if (!label) return; }
      simpanRiwayat(); const n = objs.filter(o => !DASAR.has(o.t)).length;
      const o = { t, x: W / 2 + (n % 5) * 30 - 60, y: H / 2 + (n % 4) * 24 - 36, r: 0, s: 1.4, label };
      if (DASAR.has(t)) objs.unshift(o); else objs.push(o); sel = o; setMode('pilih'); render();
    });
    wrap.querySelectorAll('[data-a]').forEach(b => b.onclick = () => {
      const a = b.dataset.a;
      if (a === 'penuh') { const on = wrap.classList.toggle('sk-full'); b.textContent = on ? '✕ Tutup layar penuh' : '⛶ Layar penuh'; document.body.classList.toggle('sk-kunci', on); return; }
      if (a === 'utara') { simpanRiwayat(); utara = (utara + 45) % 360; return render(); }
      if (a === 'undo') { const h = riwayat.pop(); if (!h) return; objs = JSON.parse(h.objs); gc.putImageData(h.coret, 0, 0); utara = h.utara; sel = null; return render(); }
      if (a === 'bersih') { if ((objs.length || adaCoret) && !confirm('Hapus semua isi sketsa?')) return; simpanRiwayat(); objs = []; gc.clearRect(0, 0, W, H); adaCoret = false; sel = null; return render(); }
      if (!sel) return; simpanRiwayat();
      if (a === 'kiri') sel.r = (sel.r + 345) % 360; else if (a === 'kanan') sel.r = (sel.r + 15) % 360;
      else if (a === 'besar') sel.s = Math.min(4, skala(sel) * 1.15); else if (a === 'kecil') sel.s = Math.max(.3, skala(sel) / 1.15);
      else if (a === 'label') { const l = prompt('Label untuk ' + OBJ[sel.t].n + ' (mis. LV R881, Sdr. Joko, DT 693):', sel.label || ''); if (l !== null) sel.label = l.trim(); if (OBJ[sel.t].teks && !sel.label) { objs = objs.filter(o => o !== sel); sel = null; } }
      else if (a === 'salin') { const o = Object.assign({}, sel, { x: Math.min(W - 20, sel.x + 30), y: Math.min(H - 20, sel.y + 30) }); if (DASAR.has(o.t)) objs.unshift(o); else objs.push(o); sel = o; }
      else if (a === 'hapus') { objs = objs.filter(o => o !== sel); sel = null; }
      render();
    });
    document.addEventListener('keydown', e => { if (!sel || !wrap.isConnected || /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return; if (e.key === 'Delete' || e.key === 'Backspace') { simpanRiwayat(); objs = objs.filter(o => o !== sel); sel = null; render(); e.preventDefault(); } });
    c.style.cursor = 'grab'; render();
    return {
      kosong: () => !adaCoret && !objs.length,
      data: () => { if (!adaCoret && !objs.length) return null; const o = document.createElement('canvas'); o.width = W; o.height = H; render(o.getContext('2d'), false); return o.toDataURL('image/jpeg', .88); }
    };
  }
  window.Sketsa = { pad, OBJ };
})();

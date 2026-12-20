/* Stiker lolos komisioning untuk printer label thermal (ribbon resin, hitam murni):
   - unduhPdf: PDF vektor jsPDF, halaman pasti 100 × 50 mm landscape, satu stiker per halaman (sama seperti tag QR di WebGIS reklamasi)
   - cetakLangsung: dialog Print dengan halaman terkunci 100 × 50 mm (opsi putar 90° untuk driver yang kertasnya diatur 50 × 100) */
(function () {
  const W = 100, H = 50;
  const muat = src => new Promise((ok, gagal) => { if (window.jspdf) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => gagal(new Error('Gagal memuat ' + src + '. Butuh sinyal sekali.')); document.head.appendChild(s); });
  const dataUrl = async src => { const r = await fetch(src); const b = await r.blob(); return new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); };
  const ukuranGbr = src => new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok([4, 1]); i.src = src; });
  function matriks(teks) { const q = qrcode(0, 'M'); q.addData(teks); q.make(); const n = q.getModuleCount(), m = []; for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(q.isDark(r, c)); m.push(row); } return m; }

  /* d = { unit, jenis, perusahaan, tanggal, nomor, url, owner_nama, logo (dataURL), logoWH } */
  function gambar(pdf, d) {
    const k = 0.3528; // pt -> mm
    const teks = (s, x, y, pt, gaya = 'bold', align = 'left') => { pdf.setFont('helvetica', gaya); pdf.setFontSize(pt); pdf.text(String(s), x, y, { align, baseline: 'alphabetic' }); };
    const muatkan = (s, maks, pt, min = 4) => { pdf.setFont('helvetica', 'bold'); let p = pt; while (p > min && pdf.getTextWidth(String(s)) * (p / pdf.getFontSize()) > maks) p -= 0.2; return p; };
    // bingkai luar
    pdf.setDrawColor(0); pdf.setLineWidth(1.4); pdf.roundedRect(0.7, 0.7, W - 1.4, H - 1.4, 2, 2, 'S');
    // blok kiri hitam
    const bx = 2.7, by = 2.7, bw = 24, bh = 40.6;
    pdf.setFillColor(0, 0, 0); pdf.roundedRect(bx, by, bw, bh, 1, 1, 'F');
    // logo PT wilayah IUP di chip putih
    pdf.setFillColor(255, 255, 255); pdf.roundedRect(bx + 0.8, by + 0.9, bw - 1.6, 7.4, 0.8, 0.8, 'F');
    if (d.logo) { const [iw, ih] = d.logoWH; let w = bw - 3.2, h = w * ih / iw; if (h > 5.6) { h = 5.6; w = h * iw / ih; } pdf.addImage(d.logo, 'PNG', bx + bw / 2 - w / 2, by + 0.9 + 3.7 - h / 2, w, h, undefined, 'FAST'); }
    pdf.setTextColor(255, 255, 255);
    teks('LOLOS', bx + bw / 2, 24.6, muatkan('LOLOS', bw - 2, 15), 'bold', 'center');
    teks('KOMISIONING', bx + bw / 2, 28.6, muatkan('KOMISIONING', bw - 2, 7.4), 'bold', 'center');
    teks('SHE DEPT · PKG', bx + bw / 2, 41.6, 5.6, 'bold', 'center');
    pdf.setTextColor(0, 0, 0);
    // QR kanan (vektor)
    const qs = 19.5, qx = W - 2.7 - 21 + (21 - qs) / 2, qy = 9.6, mat = matriks(d.url), n = mat.length, mod = qs / n;
    pdf.setFillColor(0, 0, 0);
    for (let r = 0; r < n; r++) { let c = 0; while (c < n) { if (!mat[r][c]) { c++; continue; } let e = c; while (e < n && mat[r][e]) e++; pdf.rect(qx + c * mod, qy + r * mod, (e - c) * mod + 0.02, mod + 0.02, 'F'); c = e; } }
    teks('Scan cek keabsahan', qx + qs / 2, qy + qs + 2.6, 5.2, 'bold', 'center');
    // data tengah
    const x0 = bx + bw + 1.6, x1 = W - 2.7 - 21 - 1.6, cw = (x1 - x0 - 1.6) / 2, x2 = x0 + cw + 1.6;
    teks('NO. LAMBUNG', x0, 10.6, 5.4);
    teks(d.unit, x0, 17.0, muatkan(d.unit, x1 - x0, 16));
    pdf.setLineWidth(0.35); pdf.line(x0, 18.9, x1, 18.9);
    const nilai = (s, x, y, pt) => { pdf.setFont('helvetica', 'bold'); pdf.setFontSize(pt); const ls = pdf.splitTextToSize(String(s || '-'), cw).slice(0, 2); pdf.text(ls, x, y, { lineHeightFactor: 1.1 }); return ls.length; };
    teks('JENIS / TYPE', x0, 22.4, 5.4); teks('PERUSAHAAN', x2, 22.4, 5.4);
    const b1 = Math.max(nilai(d.jenis, x0, 25.3, 6.8), nilai(d.perusahaan, x2, 25.3, 6.8));
    const y2 = 25.3 + (b1 - 1) * 2.7 + 4.4;
    teks('TANGGAL LOLOS', x0, y2, 5.4); teks('NO. STIKER', x2, y2, 5.4);
    nilai(d.tanggal, x0, y2 + 2.9, 6.8);
    teks(d.nomor, x2, y2 + 2.9, muatkan(d.nomor, cw, 6.4));
    // kaki
    pdf.line(2.7, 44.2, W - 2.7, 44.2);
    const kaki = 'WILAYAH IUP ' + String(d.owner_nama || '').toUpperCase() + ' — DICABUT BILA BAGIAN KRITIS HILANG / RUSAK';
    teks(kaki, W / 2, 46.9, muatkan(kaki, W - 6, 5.2), 'bold', 'center');
    void k;
  }

  async function siapkan(d) { if (d.logoSrc) { d.logo = await dataUrl(d.logoSrc); d.logoWH = await ukuranGbr(d.logo); } return d; }

  async function unduhPdf(d, salinan, namaFile) {
    await muat('lib/jspdf.umd.min.js');
    await siapkan(d);
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: [W, H], orientation: 'landscape', compress: true });
    pdf.setProperties({ title: namaFile, subject: 'Stiker lolos komisioning 100 x 50 mm', creator: 'SHE PKG' });
    for (let i = 0; i < salinan; i++) { if (i) pdf.addPage([W, H], 'landscape'); gambar(pdf, d); }
    pdf.save(namaFile.replace(/[\\/:*?"<>|]+/g, '-') + '.pdf');
  }

  /* cetak langsung: isi = HTML stiker (.kom-stiker), css = URL app.css */
  function cetakLangsung(isiHTML, salinan, putar, judul) {
    const css = new URL('css/app.css', location.href).href, base = new URL('./', location.href).href;
    const pw = putar ? H : W, ph = putar ? W : H;
    const body = Array.from({ length: salinan }, () => '<div class="pg"><div class="lbl">' + isiHTML + '</div></div>').join('');
    const html = '<!doctype html><html><head><meta charset="utf-8"><base href="' + base + '"><title>' + judul + '</title><link rel="stylesheet" href="' + css + '"><style>' +
      '@page { size: ' + pw + 'mm ' + ph + 'mm; margin: 0; } * { box-sizing: border-box; } html, body { margin: 0; padding: 0; width: ' + pw + 'mm; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
      '.pg { position: relative; width: ' + pw + 'mm; height: ' + ph + 'mm; overflow: hidden; page-break-after: always; break-after: page; } .pg:last-child { page-break-after: auto; break-after: auto; }' +
      '.lbl { position: absolute; left: 0; top: 0; width: ' + W + 'mm; height: ' + H + 'mm; ' + (putar ? 'transform-origin: 0 0; transform: translate(' + H + 'mm, 0) rotate(90deg);' : '') + '}' +
      '.kom-stiker { page: auto !important; margin: 0 !important; break-after: auto !important; }</style></head><body>' + body + '</body></html>';
    document.getElementById('stkPrintFrame')?.remove();
    const f = document.createElement('iframe'); f.id = 'stkPrintFrame';
    f.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
    document.body.appendChild(f);
    const doc = f.contentDocument; doc.open(); doc.write(html); doc.close();
    return new Promise(ok => {
      let sudah = false; const jalan = () => { if (sudah) return; sudah = true; setTimeout(() => { f.contentWindow.focus(); f.contentWindow.print(); ok(); }, 200); };
      const imgs = Array.from(doc.images), link = doc.querySelector('link');
      Promise.all([new Promise(r => { if (link.sheet) r(); else { link.onload = r; link.onerror = r; } }), ...imgs.map(i => i.complete ? 0 : new Promise(r => { i.onload = r; i.onerror = r; }))]).then(jalan);
      setTimeout(jalan, 4000);
    });
  }

  window.StikerKom = { unduhPdf, cetakLangsung, gambar, W, H };
})();

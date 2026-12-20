/* Stiker lolos commissioning untuk printer label thermal (ribbon resin, hitam murni):
   - unduhPdf: PDF vektor jsPDF, halaman pasti 100 × 50 mm landscape, satu stiker per halaman (sama seperti tag QR di WebGIS reklamasi)
   - cetakLangsung: dialog Print dengan halaman terkunci 100 × 50 mm (opsi putar 90° untuk driver yang kertasnya diatur 50 × 100) */
(function () {
  const W = 100, H = 50;
  const muat = src => new Promise((ok, gagal) => { if (window.jspdf) return ok(); const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => gagal(new Error('Gagal memuat ' + src + '. Butuh sinyal sekali.')); document.head.appendChild(s); });
  const dataUrl = async src => { const r = await fetch(src); const b = await r.blob(); return new Promise(ok => { const f = new FileReader(); f.onload = () => ok(f.result); f.readAsDataURL(b); }); };
  const ukuranGbr = src => new Promise(ok => { const i = new Image(); i.onload = () => ok([i.naturalWidth, i.naturalHeight]); i.onerror = () => ok([4, 1]); i.src = src; });
  function matriks(teks) { const q = qrcode(0, 'M'); q.addData(teks); q.make(); const n = q.getModuleCount(), m = []; for (let r = 0; r < n; r++) { const row = []; for (let c = 0; c < n; c++) row.push(q.isDark(r, c)); m.push(row); } return m; }

  /* logo PT Hamparan Mulya digambar ulang sebagai vektor (viewBox 300 × 44, sama dengan SVG di stiker HTML) */
  function logoHM(pdf, x, y, h) {
    const k = h / 44, rr = (rx, ry, w, hh, r) => pdf.roundedRect(x + rx * k, y + ry * k, w * k, hh * k, r * k, r * k, 'F');
    pdf.setFillColor(0, 0, 0);
    rr(0, 0, 8.6, 42.5, 4.3); rr(7.5, 18.2, 13, 6.2, 3.1); rr(19.4, 0, 9.2, 42.5, 4.6); rr(30.2, 0, 10, 42.5, 5); rr(40.2, 8.6, 10, 26.5, 5); rr(50.8, 0, 9.6, 42.5, 4.8);
    pdf.setFont('helvetica', 'bold'); const t = 'PT Hamparan Mulya', lebar = 230 * k; let pt = 12; pdf.setFontSize(pt);
    pt = pt * lebar / pdf.getTextWidth(t); pdf.setFontSize(pt); pdf.setTextColor(0, 0, 0); pdf.text(t, x + 68 * k, y + 34 * k);
    return 300 * k;
  }

  /* d = { unit, jenis, perusahaan, tanggal, nomor, url, owner, owner_nama, logo (dataURL HK), logoWH } */
  function gambar(pdf, d) {
    const teks = (s, x, y, pt, gaya = 'bold', align = 'left') => { pdf.setFont('helvetica', gaya); pdf.setFontSize(pt); pdf.text(String(s), x, y, { align, baseline: 'alphabetic' }); };
    const muatkan = (s, maks, pt, min = 4) => { pdf.setFont('helvetica', 'bold'); pdf.setFontSize(pt); const w = pdf.getTextWidth(String(s)); return w > maks ? Math.max(min, pt * maks / w) : pt; };
    pdf.setDrawColor(0); pdf.setTextColor(0, 0, 0);
    pdf.setLineWidth(1.4); pdf.roundedRect(0.7, 0.7, W - 1.4, H - 1.4, 2, 2, 'S');
    // blok kiri hitam: LOLOS COMMISSIONING
    const bx = 2.7, by = 2.7, bw = 22, bh = 40.6, cx = bx + bw / 2;
    pdf.setFillColor(0, 0, 0); pdf.roundedRect(bx, by, bw, bh, 1, 1, 'F');
    pdf.setTextColor(255, 255, 255);
    teks('LOLOS', cx, 21.4, muatkan('LOLOS', bw - 2, 14), 'bold', 'center');
    teks('COMMISSIONING', cx, 25.6, muatkan('COMMISSIONING', bw - 1.6, 6), 'bold', 'center');
    teks('SHE DEPT · PKG', cx, 41.4, 5.2, 'bold', 'center');
    pdf.setTextColor(0, 0, 0);
    // QR besar kanan + nomor stiker
    const kx = W - 2.7 - 27, qs = 25.5, qx = kx + (27 - qs) / 2, qy = 5.2, mat = matriks(d.url), n = mat.length, mod = qs / n;
    pdf.setFillColor(0, 0, 0);
    for (let r = 0; r < n; r++) { let c = 0; while (c < n) { if (!mat[r][c]) { c++; continue; } let e = c; while (e < n && mat[r][e]) e++; pdf.rect(qx + c * mod, qy + r * mod, (e - c) * mod + 0.02, mod + 0.02, 'F'); c = e; } }
    teks('Scan cek keabsahan', kx + 13.5, qy + qs + 2.4, 5, 'bold', 'center');
    teks(d.nomor, kx + 13.5, qy + qs + 5.3, muatkan(d.nomor, 27, 6.4), 'bold', 'center');
    // data tengah
    const x0 = bx + bw + 1.6, x1 = kx - 1.6, cw = (x1 - x0 - 1.4) / 2, x2 = x0 + cw + 1.4;
    if (d.owner === 'HK' && d.logo) { const [iw, ih] = d.logoWH; let h = 5.6, w = h * iw / ih; if (w > x1 - x0) { w = x1 - x0; h = w * ih / iw; } pdf.addImage(d.logo, 'PNG', x0, 4.6 + (5.6 - h) / 2, w, h, undefined, 'FAST'); }
    else logoHM(pdf, x0, 4.6, 5.6);
    teks('NO. LAMBUNG', x0, 13.6, 5.2);
    teks(d.unit, x0, 19.2, muatkan(d.unit, x1 - x0, 15));
    pdf.setLineWidth(0.35); pdf.line(x0, 20.8, x1, 20.8);
    const nilai = (s, x, y, pt) => { pdf.setFont('helvetica', 'bold'); pdf.setFontSize(pt); const ls = pdf.splitTextToSize(String(s || '-'), cw).slice(0, 2); pdf.text(ls, x, y, { lineHeightFactor: 1.1 }); return ls.length; };
    teks('JENIS / TYPE', x0, 23.9, 5.2); teks('PERUSAHAAN', x2, 23.9, 5.2);
    const b1 = Math.max(nilai(d.jenis, x0, 26.7, 6.8), nilai(d.perusahaan, x2, 26.7, 6.8));
    const y2 = 26.7 + (b1 - 1) * 2.6 + 4.0;
    teks('TANGGAL LOLOS', x0, y2, 5.2); teks(d.tanggal, x0, y2 + 2.8, 6.8);
    // kaki
    pdf.line(2.7, 44.2, W - 2.7, 44.2);
    const kaki = 'WILAYAH IUP ' + String(d.owner_nama || '').toUpperCase() + ' — DICABUT BILA BAGIAN KRITIS HILANG / RUSAK';
    teks(kaki, W / 2, 46.9, muatkan(kaki, W - 6, 5.2), 'bold', 'center');
  }

  /* stiker besar: desain horizontal 150 × 100 mm (dicetak di kertas 100 mm, panjang 150 mm, isi diputar 90°) */
  function gambarBesar(pdf, d) {
    const BW = 150, BH = 100;
    const teks = (s, x, y, pt, align = 'left') => { pdf.setFont('helvetica', 'bold'); pdf.setFontSize(pt); pdf.text(String(s), x, y, { align, baseline: 'alphabetic' }); };
    const muatkan = (s, maks, pt, min = 5) => { pdf.setFont('helvetica', 'bold'); pdf.setFontSize(pt); const w = pdf.getTextWidth(String(s)); return w > maks ? Math.max(min, pt * maks / w) : pt; };
    pdf.setDrawColor(0); pdf.setTextColor(0, 0, 0);
    pdf.setLineWidth(2.2); pdf.roundedRect(1.1, 1.1, BW - 2.2, BH - 2.2, 3.2, 3.2, 'S');
    // pita judul hitam
    pdf.setFillColor(0, 0, 0); pdf.roundedRect(4, 4, BW - 8, 19, 1.8, 1.8, 'F');
    pdf.setTextColor(255, 255, 255);
    const pL = muatkan('LOLOS', 40, 34); teks('LOLOS', 8, 18.4, pL);
    pdf.setFont('helvetica', 'bold'); pdf.setFontSize(pL); const wL = pdf.getTextWidth('LOLOS');
    teks('COMMISSIONING', 8 + wL + 4, 18.4, muatkan('COMMISSIONING', BW - 8 - 4 - (8 + wL + 4) - 32, 22));
    teks('SHE DEPT', BW - 8, 12.6, 9, 'right'); teks('PKG', BW - 8, 18.4, 9, 'right');
    pdf.setTextColor(0, 0, 0);
    // QR besar kanan
    const qs = 47, qx = BW - 6 - qs, qy = 27, mat = matriks(d.url), n = mat.length, mod = qs / n;
    pdf.setFillColor(0, 0, 0);
    for (let r = 0; r < n; r++) { let c = 0; while (c < n) { if (!mat[r][c]) { c++; continue; } let e = c; while (e < n && mat[r][e]) e++; pdf.rect(qx + c * mod, qy + r * mod, (e - c) * mod + 0.03, mod + 0.03, 'F'); c = e; } }
    teks('Scan cek keabsahan', qx + qs / 2, qy + qs + 4.6, 8.5, 'center');
    teks(d.nomor, qx + qs / 2, qy + qs + 10.4, muatkan(d.nomor, qs + 2, 13), 'center');
    // kiri: logo, unit, data
    const x0 = 7, x1 = qx - 6, cw = (x1 - x0 - 4) / 2, x2 = x0 + cw + 4;
    if (d.owner === 'HK' && d.logo) { const [iw, ih] = d.logoWH; let h = 9, w = h * iw / ih; if (w > x1 - x0) { w = x1 - x0; h = w * ih / iw; } pdf.addImage(d.logo, 'PNG', x0, 27.5 + (9 - h) / 2, w, h, undefined, 'FAST'); }
    else logoHM(pdf, x0, 27.5, 9);
    teks('NO. LAMBUNG', x0, 44, 8.5);
    teks(d.unit, x0, 56.5, muatkan(d.unit, x1 - x0, 38));
    pdf.setLineWidth(0.6); pdf.line(x0, 59.6, x1, 59.6);
    const nilai = (s, x, y, pt) => { pdf.setFont('helvetica', 'bold'); pdf.setFontSize(pt); const ls = pdf.splitTextToSize(String(s || '-'), cw).slice(0, 2); pdf.text(ls, x, y, { lineHeightFactor: 1.08 }); return ls.length; };
    teks('JENIS / TYPE', x0, 65.2, 8.5); teks('PERUSAHAAN', x2, 65.2, 8.5);
    const b1 = Math.max(nilai(d.jenis, x0, 71, 13), nilai(d.perusahaan, x2, 71, 13));
    const y2 = 71 + (b1 - 1) * 4.9 + 7.4;
    teks('TANGGAL LOLOS', x0, y2, 8.5); teks(d.tanggal, x0, y2 + 5.8, 13);
    // kaki
    pdf.setLineWidth(0.6); pdf.line(4, BH - 9.6, BW - 4, BH - 9.6);
    const kaki = 'WILAYAH IUP ' + String(d.owner_nama || '').toUpperCase() + ' — DICABUT BILA BAGIAN KRITIS HILANG / RUSAK';
    teks(kaki, BW / 2, BH - 4.4, muatkan(kaki, BW - 10, 9.5), 'center');
  }

  /* ukuran: 'besar' = desain 150 × 100 (kertas 100 × 150, default), 'kecil' = 100 × 50 */
  const UKURAN = { besar: { dw: 150, dh: 100, putarDefault: true, gambar: (p, d) => gambarBesar(p, d) }, kecil: { dw: 100, dh: 50, putarDefault: false, gambar: (p, d) => gambar(p, d) } };

  async function siapkan(d) { if (d.logoSrc) { d.logo = await dataUrl(d.logoSrc); d.logoWH = await ukuranGbr(d.logo); } return d; }

  async function unduhPdf(d, salinan, namaFile, ukuran = 'besar', balik = false) {
    await muat('lib/jspdf.umd.min.js');
    await siapkan(d);
    const U = UKURAN[ukuran] || UKURAN.besar, putar = U.putarDefault !== !!balik;
    const pw = putar ? U.dh : U.dw, ph = putar ? U.dw : U.dh;
    const { jsPDF } = window.jspdf;
    const pdf = new jsPDF({ unit: 'mm', format: [pw, ph], orientation: pw > ph ? 'landscape' : 'portrait', compress: true });
    pdf.setProperties({ title: namaFile, subject: 'Stiker lolos commissioning ' + pw + ' x ' + ph + ' mm', creator: 'SHE PKG' });
    const k = pdf.internal.scaleFactor;
    for (let i = 0; i < salinan; i++) {
      if (i) pdf.addPage([pw, ph], pw > ph ? 'landscape' : 'portrait');
      if (putar) pdf.internal.write('q 0 -1 1 0 ' + ((U.dh - U.dw) * k).toFixed(4) + ' ' + (U.dw * k).toFixed(4) + ' cm');
      U.gambar(pdf, d);
      if (putar) pdf.internal.write('Q');
    }
    pdf.save(namaFile.replace(/[\\/:*?"<>|]+/g, '-') + '.pdf');
  }

  /* cetak langsung: isi = HTML stiker (.kom-stiker), css = URL app.css */
  function cetakLangsung(isiHTML, salinan, balik, judul, ukuran = 'besar') {
    const css = new URL('css/app.css', location.href).href, base = new URL('./', location.href).href;
    const U = UKURAN[ukuran] || UKURAN.besar, putar = U.putarDefault !== !!balik, DW = U.dw, DH = U.dh;
    const pw = putar ? DH : DW, ph = putar ? DW : DH;
    const body = Array.from({ length: salinan }, () => '<div class="pg"><div class="lbl">' + isiHTML + '</div></div>').join('');
    const html = '<!doctype html><html><head><meta charset="utf-8"><base href="' + base + '"><title>' + judul + '</title><link rel="stylesheet" href="' + css + '"><style>' +
      '@page { size: ' + pw + 'mm ' + ph + 'mm; margin: 0; } * { box-sizing: border-box; } html, body { margin: 0; padding: 0; width: ' + pw + 'mm; background: #fff; -webkit-print-color-adjust: exact; print-color-adjust: exact; }' +
      '.pg { position: relative; width: ' + pw + 'mm; height: ' + ph + 'mm; overflow: hidden; page-break-after: always; break-after: page; } .pg:last-child { page-break-after: auto; break-after: auto; }' +
      '.lbl { position: absolute; left: 0; top: 0; width: ' + DW + 'mm; height: ' + DH + 'mm; ' + (putar ? 'transform-origin: 0 0; transform: translate(' + DH + 'mm, 0) rotate(90deg);' : '') + '}' +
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

  window.StikerKom = { unduhPdf, cetakLangsung, gambar, gambarBesar, UKURAN, W, H };
})();

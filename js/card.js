/* Render kartu Mine Permit (HTML) — dipakai untuk pratinjau & cetak */
(function () {
  const BLN = ['', 'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const SIM = { 'B II Umum': 'B II U', 'B I Umum': 'B I U' };
  const UN = {
    'Crane / crane truck': 'CRANE TRUCK', 'Bus / Manhaul': 'BUS / MANHAUL',
    'Truk ringan / lainnya (Dutro, truck PS)': 'TRUK RINGAN (DUTRO / PS)', 'Sepeda motor trail (Honda CRF dsb.)': 'MOTOR TRAIL'
  };
  const PR = { 'PT Hamparan Mulya': 'PT HM', 'PT Hamparan Karunia': 'PT HK' };
  // owner Mine Permit (PT HM / PT HK — keduanya di bawah Padang Karunia Group); opt.ow dari tabel mp_owner
  const OWN = {
    HM: { kode: 'HM', nama: 'PT Hamparan Mulya', singkat: 'PT HM', ktt: 'AM. HARJANTO', persetujuan: 'MENYETUJUI KTT PT HM', logo: 'img/hm.png', ttd: 'img/ttd.png' },
    HK: { kode: 'HK', nama: 'PT Hamparan Karunia', singkat: 'PT HK', ktt: 'DANI AL QADARY', persetujuan: 'MENYETUJUI KTT PT HK', logo: 'img/hk.png', ttd: 'img/ttd-hk.png' }
  };
  const owner = (c, opt) => Object.assign({}, OWN[(c && c.owner) || 'HM'] || OWN.HM, (opt && opt.ow) || {});
  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const tglPanjang = s => { if (!s) return '-'; const d = new Date(s + 'T00:00:00'); return String(d.getDate()).padStart(2, '0') + ' ' + BLN[d.getMonth() + 1] + ' ' + d.getFullYear(); };
  const tglPendek = s => { if (!s) return '-'; const [y, m, d] = s.split('-'); return d + '/' + m + '/' + y.slice(2); };
  const tglQr = s => { if (!s) return '-'; const [y, m, d] = s.split('-'); return d + '-' + m + '-' + y; };
  const fs = (t, base, limit) => { const n = String(t || '').length; return n <= limit ? base : +(base * limit / n).toFixed(2); };

  function qrSvg(text) {
    const q = qrcode(0, 'M');
    q.addData(text, 'Byte');
    q.make();
    return q.createSvgTag({ cellSize: 2, margin: 0, scalable: true });
  }

  function qrText(c) {
    // ringkas agar QR besar & mudah dipindai di kartu 5 x 8 cm (nama & masa berlaku diambil dari data saat scan)
    return 'MINE PERMIT ' + owner(c).singkat + '\nNo: ' + c.nomor + '\nID: ' + String(c.token_qr || '').slice(0, 12).toUpperCase();
  }

  /* c = baris v_mine_permit; opt = {foto: url, ktt: 'AM. HARJANTO', persetujuan: 'MENYETUJUI KTT PT HM', accident: [{warna}]} */
  function renderCard(c, opt) {
    opt = opt || {};
    const ow = owner(c, opt);
    // ktt/persetujuan lama (setting) hanya berlaku untuk HM
    if (ow.kode === 'HM') { if (opt.ktt) ow.ktt = opt.ktt; if (opt.persetujuan) ow.persetujuan = opt.persetujuan; }
    const full = (c.akses_kartu || 'FULL') === 'FULL';
    const nk = c.kategori === 'non_kimper';   // Mine Permit non-KIMPER: tanpa pita akses, belakang tanpa SIM & unit
    const jab = ((c.jabatan || '').toUpperCase() + ' - ' + (PR[c.perusahaan] || c.perusahaan || '')).replace(/^ - /, '');
    const units = (c.unit || []).map(u => (UN[u.nama] || u.nama).toUpperCase() + ' (' + u.akses + ')');
    const ul = units.length ? units.map((u, i) => '<li>' + (i + 1) + '. ' + esc(u) + '</li>').join('') : '<li>-</li>';
    const bolong = new Set((opt.accident || []).filter(a => a.dilubangi !== false).map(a => a.warna));
    return '<div class="mpc">' +
      '<div class="front' + (nk ? ' nk' : '') + '">' +
        '<div class="hdr"><img src="' + esc(ow.logo) + '" class="hm ow-' + esc(ow.kode) + '" alt=""><img src="img/k3.png" class="k3" alt=""></div>' +
        '<div class="title">MINE PERMIT</div>' +
        (nk ? '<div class="acc nk"></div>' : '<div class="acc ' + (full ? 'full' : 'restr') + '">' + (full ? 'FULL ACCESS' : 'RESTRICTED') + '</div>') +
        '<div class="co">' + esc(ow.nama.replace(/^PT\.?\s*/i, 'PT. ').toUpperCase()) + '</div>' +
        '<div class="no" style="font-size:' + fs(c.nomor, 2.18, 24) + 'mm">' + esc(c.nomor) + '</div>' +
        '<div class="foto">' + (opt.foto ? '<img src="' + esc(opt.foto) + '" alt="">' : '') + '</div>' +
        '<div class="nama" style="font-size:' + fs(c.nama, 3.19, 18) + 'mm">' + esc(c.nama) + '</div>' +
        '<div class="jab" style="font-size:' + fs(jab, 2.18, 30) + 'mm">' + esc(jab) + '</div>' +
        '<div class="ber">Berlaku Sampai ' + tglPendek(c.berlaku_sampai) + '</div>' +
      '</div>' +
      (nk ? backNonKimper(c, opt, bolong, ow) : '<div class="back">' +
        '<div class="kv r1"><span>SIM POL</span><b>: ' + esc(SIM[c.sim_jenis] || c.sim_jenis || '-') + '</b></div>' +
        '<div class="kv r2"><span>No. SIM</span><b>: ' + esc(c.sim_nomor || '-') + '</b></div>' +
        '<div class="kv r3"><span>Masa Berlaku</span><b>: ' + tglPanjang(c.sim_berlaku) + '</b></div>' +
        '<div class="kv r4"><span>Gol. Darah</span><b>: ' + esc(c.golongan_darah || '') + '</b></div>' +
        '<div class="ops"><div class="opt">MENGOPERASIKAN</div><ul>' + ul + '</ul></div>' +
        '<div class="appr"><div class="wajib">MINE PERMIT wajib dibawa selama mengoperasikan unit</div>' +
          '<div class="mt">' + esc(ow.persetujuan) + '</div><img src="' + esc(ow.ttd) + '" class="ttd" alt="">' +
          '<div class="ktt">' + esc(ow.ktt) + '</div></div>' +
        '<div class="qr"><div class="qrimg">' + qrSvg(qrText(c)) + '</div><div class="qi">' +
          '<div class="ql">ID MINE PERMIT</div><div class="qn" style="font-size:' + fs(c.nomor, 1.93, 22) + 'mm">' + esc(c.nomor) + '</div>' +
          '<div class="acd"><div class="acl">Accident</div><div class="dots">' +
            '<i class="g' + (bolong.has('hijau') ? ' bolong' : '') + '"></i><i class="y' + (bolong.has('kuning') ? ' bolong' : '') + '"></i><i class="r' + (bolong.has('merah') ? ' bolong' : '') + '"></i>' +
          '</div></div></div></div>' +
      '</div>') + '</div>';
  }

  const KETENTUAN = ow => ['Setiap karyawan yang memasuki area ' + ow.nama + ' wajib membawa MINE PERMIT',
    'Apabila mine permit ini hilang wajib melaporkan kepada departemen SHE',
    'Jika masa berlaku telah habis wajib melakukan safety induction',
    'Wajib mematuhi seluruh aturan Keselamatan dan Kesehatan Kerja yang berlaku'];
  function backNonKimper(c, opt, bolong, ow) {
    return '<div class="back nk">' +
      '<div class="kh">KETENTUAN</div>' +
      '<ol class="ket">' + (opt.ketentuan || KETENTUAN(ow)).map((t, i) => '<li><span>' + (i + 1) + '.</span>' + esc(t) + '</li>').join('') + '</ol>' +
      '<div class="dar">Nomor Keadaan Darurat :<b>' + esc(opt.darurat || '0812-5569-424') + '</b></div>' +
      '<div class="appr"><div class="mt">' + esc(ow.persetujuan) + '</div><img src="' + esc(ow.ttd) + '" class="ttd" alt="">' +
        '<div class="ktt">' + esc(ow.ktt) + '</div></div>' +
      '<div class="qr"><div class="qrimg">' + qrSvg(qrText(c)) + '</div><div class="qi">' +
        '<div class="ql">ID MINE PERMIT</div><div class="qn" style="font-size:' + fs(c.nomor, 1.93, 22) + 'mm">' + esc(c.nomor) + '</div>' +
        '<div class="acd"><div class="acl">Accident</div><div class="dots">' +
          '<i class="g' + (bolong.has('hijau') ? ' bolong' : '') + '"></i><i class="y' + (bolong.has('kuning') ? ' bolong' : '') + '"></i><i class="r' + (bolong.has('merah') ? ' bolong' : '') + '"></i>' +
        '</div></div></div></div>' +
    '</div>';
  }

  window.MPCard = { renderCard, qrText, tglPanjang, tglPendek, OWN };
})();

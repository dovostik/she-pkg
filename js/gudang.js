/* Gudang Safety (tim SHE): stok barang & APD, masuk/keluar, opname, barang baru/hapus, peminjaman alat,
   laporan barang keluar + export Excel. Penyerahan APD di menu APD otomatis menjadi barang keluar. */
(function () {
  const A = () => window.App;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => A().esc(s);
  const tgl = s => A().tgl(s);
  const fmt = n => (Math.round((+n || 0) * 100) / 100).toLocaleString('id-ID');
  const hariIni = () => new Date(Date.now() + 7 * 36e5).toISOString().slice(0, 10);
  const KAT = ['APD', 'Alat', 'Perlengkapan darurat', 'Rambu & barikade', 'P3K', 'Lainnya'];
  const TIPE = { masuk: 'Masuk', keluar: 'Keluar', opname: 'Opname', rusak: 'Rusak', hilang: 'Hilang', perbaikan: 'Diperbaiki' };
  let BRG = [];
  const muatBarang = async () => (BRG = await A().q(A().sb.from('v_gudang_stok').select('*').eq('aktif', true).order('kategori').order('nama')));
  const status = b => b.jenis === 'alat' ? (b.stok - b.dipinjam > 0 ? ['ok', 'Tersedia ' + fmt(b.stok - b.dipinjam)] : ['warn', b.stok > 0 ? 'Semua dipinjam' : 'Kosong'])
    : b.stok <= 0 ? ['merah', 'Kosong'] : b.stok < b.minimum ? ['warn', 'Di bawah minimum'] : ['ok', 'Aman'];
  const tabs = aktif => '<div class="tabs">' + [['', 'Stok'], ['pinjam', 'Peminjaman'], ['laporan', 'Laporan & riwayat'], ['opname', 'Opname']]
    .map(([k, t]) => '<a href="#/gudang' + (k ? '/' + k : '') + '" class="' + (aktif === k ? 'on' : '') + '">' + t + '</a>').join('') + '</div>';
  const muatXlsx = () => window.XLSX ? Promise.resolve() : new Promise((ok, no) => { const s = document.createElement('script'); s.src = 'https://cdnjs.cloudflare.com/ajax/libs/xlsx/0.18.5/xlsx.full.min.js'; s.onload = ok; s.onerror = () => no(new Error('Gagal memuat pustaka Excel (cek sinyal)')); document.head.appendChild(s); });
  async function tulisExcel(nama, lembar) {
    await muatXlsx(); const wb = XLSX.utils.book_new();
    lembar.forEach(([judul, data]) => { const ws = XLSX.utils.json_to_sheet(data.length ? data : [{ Keterangan: 'Tidak ada data' }], { cellDates: true, dateNF: 'dd-mm-yyyy' });
      ws['!cols'] = Object.keys(data[0] || { Keterangan: 1 }).map(k => ({ wch: Math.max(10, Math.min(40, Math.max(k.length, ...data.map(d => String(d[k] instanceof Date ? '00-00-0000' : d[k] ?? '').length)) + 2)) }));
      XLSX.utils.book_append_sheet(wb, ws, judul.slice(0, 31)); });
    XLSX.writeFile(wb, nama + '_' + hariIni() + '.xlsx', { cellDates: true });
  }
  const tglD = s => s ? new Date(String(s).slice(0, 10) + 'T00:00:00') : '';

  async function view(v, parts, params) {
    if (!A().isShe() && !['viewer', 'gudang'].includes(A().role())) { v.innerHTML = '<div class="empty">Khusus tim SHE.</div>'; return; }
    await muatBarang();
    if (parts[1] === 'pinjam') return viewPinjam(v);
    if (parts[1] === 'laporan') return viewLaporan(v, params);
    if (parts[1] === 'opname') return viewOpname(v);
    return viewStok(v, params);
  }
  const boleh = () => A().isShe();

  /* ---------- stok ---------- */
  function viewStok(v, params) {
    const f = { q: params.get('q') || '', kat: params.get('kat') || '', st: params.get('st') || '' };
    const ql = f.q.toLowerCase();
    const rows = BRG.filter(b => (!ql || (b.nama + ' ' + (b.kode || '')).toLowerCase().includes(ql)) && (!f.kat || b.kategori === f.kat) &&
      (!f.st || (f.st === 'kritis' && b.jenis === 'habis_pakai' && b.stok < b.minimum) || (f.st === 'alat' && b.jenis === 'alat')));
    const kritis = BRG.filter(b => b.jenis === 'habis_pakai' && b.stok < b.minimum).length;
    const kats = [...new Set(BRG.map(b => b.kategori))];
    v.innerHTML = '<div class="page-head"><div><h1>Gudang Safety</h1><div class="muted">' + BRG.length + ' barang · ' + (kritis ? '<b class="err">' + kritis + ' di bawah minimum</b>' : 'stok aman') + '. Penyerahan APD di menu APD otomatis mengurangi stok.</div></div>' +
      '<div class="actions">' + (boleh() ? '<button class="btn primary" id="gMasuk">+ Barang masuk</button><button class="btn" id="gKeluar">Barang keluar</button><button class="btn ghost" id="gBaru">+ Barang baru</button>' : '') + '<button class="btn ghost" id="gXls">Export Excel</button></div></div>' + tabs('') +
      '<form class="filters" id="gf"><input name="q" placeholder="Cari barang" value="' + esc(f.q) + '"><select name="kat"><option value="">Semua kategori</option>' + kats.map(k => '<option' + (k === f.kat ? ' selected' : '') + '>' + esc(k) + '</option>').join('') + '</select>' +
      '<select name="st">' + [['', 'Semua'], ['kritis', 'Di bawah minimum'], ['alat', 'Alat (dipinjamkan)']].map(([k, t]) => '<option value="' + k + '"' + (k === f.st ? ' selected' : '') + '>' + t + '</option>').join('') + '</select><button class="btn">Cari</button></form>' +
      (rows.length ? '<div class="apd-list">' + rows.map(b => { const [c, t] = status(b);
        return '<div class="row gd-row"><div class="grow"><b>' + esc(b.nama) + '</b>' + (b.kode ? ' <span class="muted small">' + esc(b.kode) + '</span>' : '') +
          '<small>' + esc(b.kategori) + ' · stok <b>' + fmt(b.stok) + ' ' + esc(b.satuan) + '</b>' + (b.jenis === 'habis_pakai' ? ' · min ' + fmt(b.minimum) : '') + (b.dipinjam > 0 ? ' · dipinjam ' + fmt(b.dipinjam) : '') + (b.rusak > 0 ? ' · <span class="err">rusak ' + fmt(b.rusak) + '</span>' : '') +
          (b.opname_at ? ' · opname ' + tgl(b.opname_at) : '') + '</small>' +
          (b.pakai_ukuran ? '<div class="uk-chips">' + (b.ukuran || []).map(u => { const n = +(b.per_ukuran || {})[u] || 0; return '<span class="uk' + (n ? '' : ' nol') + '">' + esc(u) + ': ' + fmt(n) + '</span>'; }).join('') + '</div>' : '') + '</div>' +
          '<div class="gd-aksi"><span class="apd-chip ' + (c === 'ok' ? 'hijau' : c === 'warn' ? 'kuning' : 'merah') + '">' + t + '</span>' +
          (boleh() ? '<button class="btn sm" data-m="' + b.id + '">Masuk</button><button class="btn sm" data-k="' + b.id + '"' + (b.stok > 0 ? '' : ' disabled') + '>Keluar</button>' +
            (b.jenis === 'alat' ? '<button class="btn sm" data-p="' + b.id + '"' + (b.stok - b.dipinjam > 0 ? '' : ' disabled') + '>Pinjam</button>' : '') +
            '<button class="btn sm ghost" data-e="' + b.id + '">Ubah</button><button class="btn sm ghost danger" data-h="' + b.id + '">Hapus</button>' : '') + '</div></div>'; }).join('') + '</div>'
        : '<div class="empty">Tidak ada barang.</div>');
    $('#gf').onsubmit = e => { e.preventDefault(); location.hash = '#/gudang?' + new URLSearchParams([...new FormData(e.target)].filter(([, x]) => x)).toString(); };
    if (boleh()) {
      $('#gMasuk').onclick = () => formTx('masuk'); $('#gKeluar').onclick = () => formTx('keluar'); $('#gBaru').onclick = () => formBarang(null);
      $$('[data-m]').forEach(b => b.onclick = () => formTx('masuk', +b.dataset.m)); $$('[data-k]').forEach(b => b.onclick = () => formTx('keluar', +b.dataset.k));
      $$('[data-p]').forEach(b => b.onclick = () => formPinjam(+b.dataset.p)); $$('[data-e]').forEach(b => b.onclick = () => formBarang(BRG.find(x => x.id === +b.dataset.e)));
      $$('[data-h]').forEach(b => b.onclick = () => hapusBarang(BRG.find(x => x.id === +b.dataset.h)));
    }
    $('#gXls').onclick = async e => { A().busy(e.target, true); try {
      const data = []; BRG.forEach(b => (b.pakai_ukuran ? b.ukuran : ['-']).forEach(u => data.push({ 'Kode': b.kode || '', 'Barang': b.nama, 'Kategori': b.kategori, 'Ukuran': u, 'Stok': b.pakai_ukuran ? +(b.per_ukuran || {})[u] || 0 : +b.stok, 'Satuan': b.satuan,
        'Minimum (total)': b.jenis === 'habis_pakai' ? +b.minimum : '', 'Status': status(b)[1], 'Dipinjam': +b.dipinjam || 0, 'Rusak': +b.rusak || 0, 'Opname terakhir': b.opname_at ? tglD(b.opname_at) : '' })));
      await tulisExcel('Stok_Gudang_Safety', [['Stok', data]]); } catch (er) { A().toast(A().errMsg(er), 'err'); } A().busy(e.target, false); };
  }

  /* ---------- form barang masuk / keluar (banyak barang sekaligus) ---------- */
  function formTx(tipe, pilih) {
    const opsi = (sel) => BRG.map(b => '<option value="' + b.id + '"' + (b.id === sel ? ' selected' : '') + '>' + esc(b.nama) + (tipe === 'keluar' ? ' (stok ' + fmt(b.stok) + ')' : '') + '</option>').join('');
    const baris = sel => '<div class="tx-baris"><select name="b">' + '<option value="">— barang —</option>' + opsi(sel) + '</select><select name="u" hidden></select><input name="n" type="number" min="0" step="any" inputmode="decimal" placeholder="jumlah"><button type="button" class="icon-btn" data-x-row aria-label="Hapus baris">✕</button></div>';
    const m = A().modal('<div class="modal-head"><b>' + (tipe === 'masuk' ? 'Barang masuk' : 'Barang keluar') + '</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div>' +
      '<form id="ftx" class="form"><div id="rows">' + baris(pilih) + '</div><button type="button" class="btn sm ghost" id="tambahRow">+ Tambah barang</button>' +
      (tipe === 'masuk' ? '<div class="grid2"><label class="lbl">Sumber / No. PO / surat jalan<input name="sumber" required placeholder="mis. PO-2026-123, CV Maju"></label><label class="lbl">Tanggal<input type="date" name="tgl" value="' + hariIni() + '" max="' + hariIni() + '"></label></div>'
        : '<div class="grid2"><label class="lbl">Penerima<input name="penerima" required placeholder="nama penerima"></label><label class="lbl">Departemen<input name="departemen" placeholder="mis. Produksi"></label></div>' +
          '<div class="grid2"><label class="lbl">Keperluan<input name="keperluan" required placeholder="mis. cadangan pos jaga, kegiatan pit"></label><label class="lbl">Tanggal<input type="date" name="tgl" value="' + hariIni() + '" max="' + hariIni() + '"></label></div>' +
          '<p class="small muted">APD untuk karyawan internal sebaiknya diserahkan lewat menu APD (riwayat & jatuh tempo ikut tercatat).</p>') +
      '<label class="lbl">Keterangan<input name="keterangan" placeholder="opsional"></label><div class="actions"><button class="btn primary">Simpan</button><button type="button" class="btn ghost" data-x>Batal</button></div></form>');
    const f = $('#ftx', m);
    const ikat = () => $$('.tx-baris:not([data-ok])', f).forEach(r => {
      r.dataset.ok = 1;
      const sb = $('[name=b]', r), su = $('[name=u]', r);
      sb.onchange = () => { const b = BRG.find(x => x.id === +sb.value); su.hidden = !(b && b.pakai_ukuran);
        su.innerHTML = b && b.pakai_ukuran ? '<option value="">ukuran</option>' + b.ukuran.map(u => '<option value="' + esc(u) + '">' + esc(u) + (tipe === 'keluar' ? ' (' + fmt((b.per_ukuran || {})[u]) + ')' : '') + '</option>').join('') : ''; };
      sb.onchange(); $('[data-x-row]', r).onclick = () => { if ($$('.tx-baris', f).length > 1) r.remove(); };
    });
    ikat(); $('#tambahRow', m).onclick = () => { $('#rows', m).insertAdjacentHTML('beforeend', baris()); ikat(); };
    f.onsubmit = async e => {
      e.preventDefault(); const b = $('button.primary', f);
      const items = $$('.tx-baris', f).map(r => ({ barang_id: +$('[name=b]', r).value, ukuran: $('[name=u]', r).value || '', qty: +$('[name=n]', r).value })).filter(x => x.barang_id && x.qty > 0);
      if (!items.length) return A().toast('Pilih barang dan isi jumlah', 'err');
      const kurangUk = items.filter(x => BRG.find(y => y.id === x.barang_id).pakai_ukuran && !x.ukuran); if (kurangUk.length) return A().toast('Pilih ukuran untuk ' + kurangUk.map(x => BRG.find(y => y.id === x.barang_id).nama).join(', '), 'err');
      A().busy(b, true);
      try { const n = await A().q(A().sb.rpc('gudang_catat', { p: { tipe, items, sumber: f.sumber?.value, penerima: f.penerima?.value, departemen: f.departemen?.value, keperluan: f.keperluan?.value, tgl: f.tgl.value, keterangan: f.keterangan.value } }));
        m.remove(); A().toast(n + ' barang ' + (tipe === 'masuk' ? 'masuk' : 'keluar') + ' tercatat'); A().route();
      } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); }
    };
  }

  function formBarang(b) {
    const m = A().modal('<div class="modal-head"><b>' + (b ? 'Ubah ' + esc(b.nama) : 'Barang baru') + '</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div>' +
      '<form id="fbr" class="form"><div class="grid2"><label class="lbl">Nama barang<input name="nama" required value="' + esc(b?.nama || '') + '"></label><label class="lbl">Kode <small class="muted">(opsional)</small><input name="kode" value="' + esc(b?.kode || '') + '"' + (b ? ' disabled' : '') + '></label></div>' +
      '<div class="grid2"><label class="lbl">Kategori<input name="kategori" list="katlist" value="' + esc(b?.kategori || '') + '" required><datalist id="katlist">' + KAT.map(k => '<option value="' + k + '">').join('') + '</datalist></label>' +
      '<label class="lbl">Jenis<select name="jenis"><option value="habis_pakai"' + (b?.jenis !== 'alat' ? ' selected' : '') + '>Habis pakai / dibagikan</option><option value="alat"' + (b?.jenis === 'alat' ? ' selected' : '') + '>Alat (dipinjamkan & kembali)</option></select></label></div>' +
      '<div class="grid2"><label class="lbl">Satuan<input name="satuan" value="' + esc(b?.satuan || 'pcs') + '"></label><label class="lbl">Minimum stok (notifikasi)<input name="minimum" type="number" min="0" value="' + (b ? +b.minimum : 10) + '"></label></div>' +
      '<label class="cek"><input type="checkbox" name="pu"' + (b?.pakai_ukuran ? ' checked' : '') + '> Stok dicatat per ukuran</label><label class="lbl" id="ukl"' + (b?.pakai_ukuran ? '' : ' hidden') + '>Daftar ukuran (pisahkan koma)<input name="ukuran" value="' + esc((b?.ukuran || []).join(', ')) + '" placeholder="mis. 6, 7, 8, 9 atau M, L, XL"></label>' +
      '<label class="lbl">Keterangan<input name="keterangan" value="' + esc(b?.keterangan || '') + '"></label>' +
      (b?.apd_kode ? '<p class="small muted">Barang ini terhubung ke APD "' + esc(b.apd_kode) + '": penyerahan APD otomatis mengurangi stoknya.</p>' : '') +
      '<div class="actions"><button class="btn primary">Simpan</button><button type="button" class="btn ghost" data-x>Batal</button></div></form>');
    const f = $('#fbr', m); f.pu.onchange = () => { $('#ukl', m).hidden = !f.pu.checked; };
    f.onsubmit = async e => {
      e.preventDefault(); const btn = $('button.primary', f); A().busy(btn, true);
      try { await A().q(A().sb.rpc('gudang_barang_simpan', { p: { id: b?.id || null, nama: f.nama.value, kode: f.kode.value, kategori: f.kategori.value, jenis: f.jenis.value, satuan: f.satuan.value,
          minimum: +f.minimum.value || 0, pakai_ukuran: f.pu.checked, ukuran: f.ukuran.value.split(',').map(x => x.trim()).filter(Boolean), keterangan: f.keterangan.value } }));
        m.remove(); A().toast(b ? 'Barang diubah' : 'Barang baru ditambahkan (stok 0 — catat barang masuk / opname)'); A().route();
      } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(btn, false); }
    };
  }

  function hapusBarang(b) {
    const m = A().modal('<div class="modal-head"><b>Hapus ' + esc(b.nama) + '</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div>' +
      '<form id="fh" class="form"><p>Barang disembunyikan dari daftar; riwayat transaksinya tetap tersimpan.' + (b.stok > 0 ? ' <b>Stok masih ' + fmt(b.stok) + ' ' + esc(b.satuan) + '.</b>' : '') + (b.apd_kode ? ' <b>Barang ini terhubung ke APD — penyerahan APD tidak akan lagi mengurangi stok.</b>' : '') + '</p>' +
      '<label class="lbl">Alasan<input name="alasan" required minlength="3" placeholder="mis. tidak dipakai lagi, salah input"></label><div class="actions"><button class="btn danger">Hapus barang</button><button type="button" class="btn ghost" data-x>Batal</button></div></form>');
    $('#fh', m).onsubmit = async e => { e.preventDefault(); const btn = $('button.danger', m); A().busy(btn, true);
      try { await A().q(A().sb.rpc('gudang_barang_hapus', { p_id: b.id, p_alasan: e.target.alasan.value })); m.remove(); A().toast('Barang dihapus'); A().route(); }
      catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(btn, false); } };
  }

  /* ---------- peminjaman ---------- */
  function formPinjam(bid) {
    const alat = BRG.filter(b => b.jenis === 'alat' && b.stok - b.dipinjam > 0);
    if (!alat.length) return A().toast('Belum ada alat yang tersedia. Tambah barang jenis "Alat" lalu catat barang masuk.', 'err');
    const m = A().modal('<div class="modal-head"><b>Pinjam alat</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div>' +
      '<form id="fpj" class="form"><label class="lbl">Alat<select name="b">' + alat.map(b => '<option value="' + b.id + '"' + (b.id === bid ? ' selected' : '') + '>' + esc(b.nama) + ' (tersedia ' + fmt(b.stok - b.dipinjam) + ')</option>').join('') + '</select></label>' +
      '<div class="grid2"><label class="lbl">Nama peminjam<input name="peminjam" required minlength="3"></label><label class="lbl">Departemen<input name="departemen"></label></div>' +
      '<div class="grid2"><label class="lbl">Keperluan<input name="keperluan" required placeholder="mis. uji gas confined space"></label><label class="lbl">Rencana kembali<input type="date" name="kembali" min="' + hariIni() + '"></label></div>' +
      '<div class="grid2"><label class="lbl">Jumlah<input type="number" name="qty" min="1" value="1"></label><span></span></div>' +
      '<div class="actions"><button class="btn primary">Catat peminjaman</button><button type="button" class="btn ghost" data-x>Batal</button></div></form>');
    $('#fpj', m).onsubmit = async e => { e.preventDefault(); const f = e.target, btn = $('button.primary', f); A().busy(btn, true);
      try { await A().q(A().sb.rpc('gudang_pinjam_catat', { p: { barang_id: +f.b.value, peminjam: f.peminjam.value, departemen: f.departemen.value, keperluan: f.keperluan.value, rencana_kembali: f.kembali.value || null, qty: +f.qty.value || 1 } }));
        m.remove(); A().toast('Peminjaman tercatat'); location.hash = '#/gudang/pinjam'; A().route(); }
      catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(btn, false); } };
  }

  async function viewPinjam(v) {
    const rows = await A().q(A().sb.from('gudang_pinjam').select('*').order('at', { ascending: false }).limit(300));
    const nmB = id => (BRG.find(b => b.id === id) || {}).nama || 'Barang dihapus';
    const aktif = rows.filter(r => !r.kembali_at), selesai = rows.filter(r => r.kembali_at), h = hariIni();
    v.innerHTML = '<div class="page-head"><div><h1>Gudang Safety</h1><div class="muted">Alat yang dipinjamkan (jenis "Alat"): stok tidak berkurang, hanya tersedia berkurang sampai dikembalikan.</div></div>' +
      (boleh() ? '<div class="actions"><button class="btn primary" id="pjBaru">+ Pinjam alat</button></div>' : '') + '</div>' + tabs('pinjam') +
      '<h3>Sedang dipinjam (' + aktif.length + ')</h3>' + (aktif.length ? '<div class="apd-list">' + aktif.map(r => '<div class="row"><div class="grow"><b>' + esc(nmB(r.barang_id)) + '</b>' + (r.qty > 1 ? ' ×' + fmt(r.qty) : '') +
        '<small>' + esc(r.peminjam) + (r.departemen ? ' · ' + esc(r.departemen) : '') + ' · ' + esc(r.keperluan) + ' · sejak ' + tgl(r.at) + (r.rencana_kembali ? ' · kembali ' + tgl(r.rencana_kembali) : '') + '</small></div>' +
        (r.rencana_kembali && r.rencana_kembali < h ? '<span class="apd-chip merah">terlambat</span>' : '') + (boleh() ? '<button class="btn sm" data-kb="' + r.id + '">Kembali</button>' : '') + (window.Sampah ? Sampah.btn('gudang_pinjam', r.id, 'peminjaman') : '') + '</div>').join('') + '</div>' : '<p class="muted">Tidak ada alat yang dipinjam.</p>') +
      '<h3>Riwayat</h3>' + (selesai.length ? '<table class="tbl"><thead><tr><th>Alat</th><th>Peminjam</th><th>Keperluan</th><th>Pinjam</th><th>Kembali</th><th>Kondisi</th></tr></thead><tbody>' +
        selesai.map(r => '<tr><td>' + esc(nmB(r.barang_id)) + '</td><td>' + esc(r.peminjam) + '</td><td>' + esc(r.keperluan) + '</td><td>' + tgl(r.at) + '</td><td>' + tgl(r.kembali_at) + '</td><td>' + esc(r.kembali_kondisi) + (r.kembali_catatan ? ' — ' + esc(r.kembali_catatan) : '') + (window.Sampah ? ' ' + Sampah.btn('gudang_pinjam', r.id, 'peminjaman') : '') + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Belum ada.</p>');
    if (!boleh()) return;
    $('#pjBaru').onclick = () => formPinjam();
    $$('[data-kb]').forEach(b => b.onclick = () => {
      const m = A().modal('<div class="modal-head"><b>Pengembalian alat</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div><form id="fkb" class="form">' +
        '<div class="seg"><label><input type="radio" name="k" value="baik" checked><span>Baik</span></label><label><input type="radio" name="k" value="rusak"><span>Rusak</span></label><label><input type="radio" name="k" value="hilang"><span>Hilang</span></label></div>' +
        '<label class="lbl">Catatan<input name="catatan" placeholder="wajib bila rusak/hilang"></label><div class="actions"><button class="btn primary">Simpan</button><button type="button" class="btn ghost" data-x>Batal</button></div></form>');
      $('#fkb', m).onsubmit = async e => { e.preventDefault(); const f = e.target, btn = $('button.primary', f);
        if (f.k.value !== 'baik' && f.catatan.value.trim().length < 3) return A().toast('Isi catatan kondisi', 'err');
        A().busy(btn, true); try { await A().q(A().sb.rpc('gudang_kembali', { p_id: b.dataset.kb, p_kondisi: f.k.value, p_catatan: f.catatan.value || null })); m.remove();
          A().toast(f.k.value === 'baik' ? 'Alat kembali' : f.k.value === 'rusak' ? 'Alat kembali — tercatat rusak' : 'Tercatat hilang, stok berkurang'); A().route(); }
        catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(btn, false); } };
    });
  }

  /* ---------- opname massal ---------- */
  function viewOpname(v) {
    const baris = []; BRG.forEach(b => (b.pakai_ukuran ? b.ukuran : ['-']).forEach(u => baris.push({ b, u, sys: b.pakai_ukuran ? +(b.per_ukuran || {})[u] || 0 : +b.stok })));
    v.innerHTML = '<div class="page-head"><div><h1>Gudang Safety</h1><div class="muted">Stock opname: isi hasil hitung fisik. Baris yang dikosongkan tidak diubah; selisih tercatat di riwayat.</div></div></div>' + tabs('opname') +
      (boleh() ? '<form id="fop"><table class="tbl op-tbl"><thead><tr><th>Barang</th><th>Ukuran</th><th>Stok sistem</th><th>Hitung fisik</th><th>Selisih</th></tr></thead><tbody>' +
        baris.map((x, i) => '<tr><td>' + esc(x.b.nama) + '</td><td>' + esc(x.u) + '</td><td>' + fmt(x.sys) + ' ' + esc(x.b.satuan) + '</td><td><input type="number" min="0" step="any" inputmode="decimal" data-i="' + i + '" aria-label="Fisik ' + esc(x.b.nama + ' ' + x.u) + '"></td><td class="sel" data-s="' + i + '"></td></tr>').join('') +
        '</tbody></table><label class="lbl">Keterangan<input name="ket" placeholder="mis. opname akhir bulan Desember"></label><div class="actions"><button class="btn primary">Simpan hasil opname</button></div></form>' : '<div class="empty">Khusus tim SHE.</div>');
    const f = $('#fop'); if (!f) return;
    $$('input[data-i]', f).forEach(inp => inp.oninput = () => { const x = baris[+inp.dataset.i], s = inp.value === '' ? '' : +inp.value - x.sys; const td = $('[data-s="' + inp.dataset.i + '"]', f);
      td.textContent = s === '' ? '' : (s > 0 ? '+' : '') + fmt(s); td.className = 'sel ' + (s === '' || s === 0 ? '' : s < 0 ? 'err' : 'ok'); });
    f.onsubmit = async e => {
      e.preventDefault(); const items = $$('input[data-i]', f).filter(i => i.value !== '').map(i => { const x = baris[+i.dataset.i]; return { barang_id: x.b.id, ukuran: x.u, qty: +i.value }; });
      if (!items.length) return A().toast('Isi hasil hitung fisik minimal satu barang', 'err');
      if (!confirm('Simpan hasil opname ' + items.length + ' baris? Stok sistem akan disesuaikan.')) return;
      const btn = $('button.primary', f); A().busy(btn, true);
      try { const n = await A().q(A().sb.rpc('gudang_catat', { p: { tipe: 'opname', items, keterangan: f.ket.value || null } })); A().toast(n + ' baris opname tersimpan'); location.hash = '#/gudang'; A().route(); }
      catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(btn, false); }
    };
  }

  /* ---------- laporan & riwayat transaksi ---------- */
  const PRESET = () => { const t = new Date(hariIni() + 'T00:00:00'), d = new Date(t); const senin = new Date(t); senin.setDate(t.getDate() - ((t.getDay() + 6) % 7));
    const iso = x => x.getFullYear() + '-' + String(x.getMonth() + 1).padStart(2, '0') + '-' + String(x.getDate()).padStart(2, '0'); d.setDate(1);
    return { minggu: [iso(senin), iso(t)], bulan: [iso(d), iso(t)], ytd: [t.getFullYear() + '-01-01', iso(t)] }; };
  async function viewLaporan(v, params) {
    const pr = PRESET(), p = params.get('p') || 'bulan';
    const dari = params.get('dari') || (pr[p] || pr.bulan)[0], sampai = params.get('sampai') || (pr[p] || pr.bulan)[1], tipe = params.get('tipe') ?? 'keluar', brg = params.get('b') || '';
    let qy = A().sb.from('gudang_tx').select('*').gte('tgl', dari).lte('tgl', sampai).order('at', { ascending: false }).limit(5000);
    if (tipe) qy = qy.eq('tipe', tipe); if (brg) qy = qy.eq('barang_id', +brg);
    const [rows, semua] = await Promise.all([A().q(qy), A().q(A().sb.from('gudang_barang').select('id,nama,satuan'))]);
    const nmB = id => (semua.find(b => b.id === id) || {}).nama || '?', satB = id => (semua.find(b => b.id === id) || {}).satuan || '';
    const rekap = {}; rows.forEach(r => { const k = r.barang_id; rekap[k] = (rekap[k] || 0) + (+r.qty || 0); });
    const perDept = {}; rows.filter(r => r.tipe === 'keluar').forEach(r => { const k = r.departemen || '-'; perDept[k] = (perDept[k] || 0) + (+r.qty || 0); });
    v.innerHTML = '<div class="page-head"><div><h1>Gudang Safety</h1><div class="muted">Laporan transaksi gudang per periode. Barang keluar termasuk penyerahan APD dari menu APD.</div></div>' +
      '<div class="actions"><button class="btn" id="lXls">Export Excel</button><button class="btn ghost" onclick="window.print()">🖨 Cetak</button></div></div>' + tabs('laporan') +
      '<form class="filters no-print" id="lf"><select name="p">' + [['minggu', 'Minggu ini'], ['bulan', 'Bulan ini'], ['ytd', 'Year to date'], ['custom', 'Pilih tanggal']].map(([k, t]) => '<option value="' + k + '"' + (k === p ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>' +
      '<input type="date" name="dari" value="' + dari + '"><input type="date" name="sampai" value="' + sampai + '">' +
      '<select name="tipe">' + [['keluar', 'Barang keluar'], ['masuk', 'Barang masuk'], ['opname', 'Opname'], ['', 'Semua transaksi']].map(([k, t]) => '<option value="' + k + '"' + (k === tipe ? ' selected' : '') + '>' + t + '</option>').join('') + '</select>' +
      '<select name="b"><option value="">Semua barang</option>' + semua.map(b => '<option value="' + b.id + '"' + (String(b.id) === brg ? ' selected' : '') + '>' + esc(b.nama) + '</option>').join('') + '</select><button class="btn">Tampilkan</button></form>' +
      '<div class="print-only lap-kop"><img src="img/pkg-logo-teks.png" alt=""><div><b>LAPORAN ' + (TIPE[tipe] || 'TRANSAKSI').toUpperCase() + ' GUDANG SAFETY</b><br>Periode ' + tgl(dari) + ' s/d ' + tgl(sampai) + '</div></div>' +
      '<div class="lap-ring"><div class="box"><h3>Ringkasan per barang</h3>' + (Object.keys(rekap).length ? '<table class="tbl"><thead><tr><th>Barang</th><th>Jumlah</th></tr></thead><tbody>' +
        Object.entries(rekap).sort((a, b) => b[1] - a[1]).map(([k, n]) => '<tr><td>' + esc(nmB(+k)) + '</td><td>' + fmt(n) + ' ' + esc(satB(+k)) + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Tidak ada transaksi.</p>') + '</div>' +
      (Object.keys(perDept).length ? '<div class="box"><h3>Barang keluar per departemen</h3><table class="tbl"><thead><tr><th>Departemen</th><th>Jumlah</th></tr></thead><tbody>' +
        Object.entries(perDept).sort((a, b) => b[1] - a[1]).map(([k, n]) => '<tr><td>' + esc(k) + '</td><td>' + fmt(n) + '</td></tr>').join('') + '</tbody></table></div>' : '') + '</div>' +
      '<div class="box"><h3>Rincian (' + rows.length + ' transaksi)</h3>' + (rows.length ? '<table class="tbl"><thead><tr><th>Tanggal</th><th>Jenis</th><th>Barang</th><th>Ukuran</th><th>Jumlah</th><th>Penerima / sumber</th><th>Departemen</th><th>Keperluan / ket.</th></tr></thead><tbody>' +
        rows.map(r => '<tr><td>' + tgl(r.tgl) + '</td><td>' + (TIPE[r.tipe] || r.tipe) + '</td><td>' + esc(nmB(r.barang_id)) + '</td><td>' + esc(r.ukuran) + '</td><td>' + (r.tipe === 'opname' ? (r.selisih > 0 ? '+' : '') + fmt(r.selisih) + ' → ' + fmt(r.stok_akhir) : fmt(r.qty)) + '</td>' +
          '<td>' + esc(r.penerima || r.sumber || '') + '</td><td>' + esc(r.departemen || '') + '</td><td>' + esc([r.keperluan, r.keterangan].filter(Boolean).join(' — ')) + (window.Sampah ? ' ' + Sampah.btn('gudang_tx', r.id, 'transaksi') : '') + '</td></tr>').join('') + '</tbody></table>' : '<p class="muted">Tidak ada transaksi pada periode ini.</p>') + '</div>';
    $('#lf').onsubmit = e => { e.preventDefault(); const d = new FormData(e.target); const pp = d.get('p');
      if (pp !== 'custom') { d.set('dari', pr[pp][0]); d.set('sampai', pr[pp][1]); }
      location.hash = '#/gudang/laporan?' + new URLSearchParams([...d]).toString(); };
    $('#lf').p.onchange = () => { if ($('#lf').p.value !== 'custom') $('#lf').requestSubmit(); };
    $('#lXls').onclick = async e => { A().busy(e.target, true); try {
      await tulisExcel('Laporan_Gudang_' + (tipe || 'semua') + '_' + dari + '_sd_' + sampai, [
        ['Rincian', rows.map(r => ({ 'Tanggal': tglD(r.tgl), 'Jenis': TIPE[r.tipe] || r.tipe, 'Barang': nmB(r.barang_id), 'Ukuran': r.ukuran, 'Jumlah': +r.qty, 'Selisih': r.selisih == null ? '' : +r.selisih, 'Stok akhir': r.stok_akhir == null ? '' : +r.stok_akhir,
          'Satuan': satB(r.barang_id), 'Penerima': r.penerima || '', 'Departemen': r.departemen || '', 'Perusahaan': r.perusahaan || '', 'Keperluan': r.keperluan || '', 'Sumber / PO': r.sumber || '', 'Keterangan': r.keterangan || '', 'Dari penyerahan APD': r.pegangan_id ? 'ya' : '' }))],
        ['Ringkasan per barang', Object.entries(rekap).map(([k, n]) => ({ 'Barang': nmB(+k), 'Jumlah': n, 'Satuan': satB(+k) }))],
        ['Per departemen', Object.entries(perDept).map(([k, n]) => ({ 'Departemen': k, 'Jumlah keluar': n }))]]);
    } catch (er) { A().toast(A().errMsg(er), 'err'); } A().busy(e.target, false); };
  }

  window.Gudang = { view, tulisExcel, muatXlsx };
})();

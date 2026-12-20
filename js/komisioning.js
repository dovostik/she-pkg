/* Commissioning unit (kendaraan / alat berat / mesin).
   PIC SHE kontraktor (CSMU, ABA, …) / PIC HRGA (unit owner HM & HK) mengajukan → tim SHE PKG inspeksi ceklis sesuai form
   → item gagal wajib foto → PIC kirim foto perbaikan → SHE cek ulang item gagal → … → lolos: stiker + QR (cek publik ?kom=TOKEN). */
(function () {
  const A = () => window.App, P = () => window.Apd;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => A().esc(s);
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const tglP = s => { if (!s) return '-'; const d = new Date(new Date(s).toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })); return d.getDate() + ' ' + BLN[d.getMonth()] + ' ' + d.getFullYear(); };
  const tglJ = s => { if (!s) return '-'; const d = new Date(new Date(s).toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })); return d.getDate() + ' ' + BLN[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear() + ' ' + String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0'); };
  const ST = { diajukan: 'Menunggu inspeksi', inspeksi: 'Sedang diinspeksi', perlu_perbaikan: 'Perlu perbaikan', perbaikan_dikirim: 'Perbaikan dikirim — menunggu cek ulang', lolos: 'LOLOS commissioning', dicabut: 'Stiker dicabut', batal: 'Dibatalkan' };
  const stB = s => '<span class="badge kom-' + s + '">' + (ST[s] || s) + '</span>';
  const HASIL = { pass: 'Pass', fail: 'Fail', na: 'N/A' };
  const FORM_JENIS = { LV: 'lv', BUS: 'lv', TRK: 'lv', MTR: 'lv', DT: 'dt', WT: 'dt', FT: 'dt', EXCA: 'he', DOZER: 'he', GRADER: 'he', COMP: 'he', BHL: 'he', WL: 'he', CRANE: 'crane' };
  const role = () => A().role();
  const isPicKom = () => ['pic_kontraktor', 'pic_hrga'].includes(role());
  const boleh = k => A().isShe() || (role() === 'pic_kontraktor' && A().state.profile?.perusahaan_id === k.perusahaan_id) || (role() === 'pic_hrga' && k.per_jenis === 'owner');
  let FORMS = null, PER = null, OWN = null; const ketDraft = {};
  const muat = async () => { if (!FORMS) FORMS = await A().q(A().sb.from('kom_form').select('kode,nama,no_form,judul,warna,items,urut').eq('aktif', true).order('urut'));
    if (!PER) PER = await A().q(A().sb.from('perusahaan').select('id,nama,kode,jenis').eq('aktif', true).order('nama'));
    if (!OWN) OWN = await A().q(A().sb.from('mp_owner').select('kode,nama,singkat,logo').eq('aktif', true).order('urut')); };
  const own = kd => (OWN || []).find(o => o.kode === kd) || { kode: kd || '', nama: kd ? 'PT ' + kd : '-', singkat: kd || '-', logo: 'img/hm.png' };
  const perNama = id => (PER.find(p => p.id === id) || {}).nama || '-';
  const perBoleh = () => A().isShe() ? PER : role() === 'pic_hrga' ? PER.filter(p => p.jenis === 'owner') : PER.filter(p => p.id === A().state.profile?.perusahaan_id);
  const foto = async (judul) => { let blob = null; if (window.Hazard?.kamera) blob = await Hazard.kamera(() => [judul, new Date().toLocaleString('id-ID', { timeZone: 'Asia/Jakarta' }) + ' WIB', A().state.profile?.nama || ''], judul);
    return blob ? P().kecilkan(blob) : null; };
  const pilihFile = () => new Promise(res => { const i = document.createElement('input'); i.type = 'file'; i.accept = 'image/*'; i.onchange = async () => { res(i.files[0] ? await P().kecilkan(i.files[0]) : null); }; i.click(); });
  const thumbs = (fs, hapus) => '<div class="kom-thumbs">' + fs.map(f => '<span class="fthumb"><img src="' + f.data + '" alt="" data-zoom>' + (hapus ? '<button type="button" data-fhapus="' + f.id + '" aria-label="Hapus foto">✕</button>' : '') + '</span>').join('') + '</div>';
  const zoom = el => el.addEventListener('click', e => { const im = e.target.closest('img[data-zoom]'); if (im) A().modal('<div class="modal-head"><b>Foto</b><button class="icon-btn" data-x aria-label="Tutup">✕</button></div><img src="' + im.src + '" style="width:100%">'); });

  /* ================= daftar ================= */
  async function view(v, parts, params) {
    const r = role();
    if (!(A().isShe() || isPicKom() || r === 'viewer')) { v.innerHTML = '<div class="empty">Commissioning untuk tim SHE, PIC SHE kontraktor dan PIC HRGA.</div>'; return; }
    await muat();
    if (parts[1] === 'baru') return formBaru(v);
    if (parts[1]) return detail(v, parts[1], params);
    const tab = params.get('t') || (A().isShe() ? 'tindak' : 'aktif'), cari = (params.get('q') || '').trim().toUpperCase();
    let qy = A().sb.from('kom').select('id,nomor,perusahaan_id,form_kode,unit_kode,jenis_unit,type_unit,status,putaran,pengaju_nama,nomor_stiker,lolos_at,created_at,updated_at').order('updated_at', { ascending: false }).limit(500);
    const tindak = A().isShe() ? ['diajukan', 'perbaikan_dikirim', 'inspeksi'] : ['perlu_perbaikan'];
    if (tab === 'tindak') qy = qy.in('status', tindak); else if (tab === 'aktif') qy = qy.in('status', ['diajukan', 'inspeksi', 'perlu_perbaikan', 'perbaikan_dikirim']);
    else if (tab === 'lolos') qy = qy.eq('status', 'lolos'); else if (tab === 'tutup') qy = qy.in('status', ['dicabut', 'batal']);
    if (cari) qy = qy.ilike('unit_kode', '%' + cari + '%');
    const [rows, fails] = await Promise.all([A().q(qy), A().q(A().sb.from('kom_item').select('kom_id').eq('temuan', true).limit(5000))]);
    const nTem = {}; fails.forEach(x => { nTem[x.kom_id] = (nTem[x.kom_id] || 0) + 1; });
    const fNama = k => (FORMS.find(f => f.kode === k) || {}).nama || k;
    v.innerHTML = '<div class="page-head"><div><h1>Commissioning unit</h1><div class="muted">Kendaraan, alat berat & mesin wajib lolos commissioning sebelum beroperasi.</div></div>' +
      '<div class="actions">' + (A().isShe() || isPicKom() ? '<a class="btn primary" href="#/komisioning/baru">+ Ajukan commissioning</a>' : '') + '<button class="btn ghost" id="kxls">Export Excel</button></div></div>' +
      '<div class="seg-tab">' + [['tindak', A().isShe() ? 'Perlu tindakan SHE' : 'Perlu perbaikan'], ['aktif', 'Dalam proses'], ['lolos', 'Lolos'], ['tutup', 'Dicabut / batal'], ['semua', 'Semua']].map(([k, t]) => '<a href="#/komisioning?t=' + k + '" class="' + (k === tab ? 'on' : '') + '">' + t + '</a>').join('') + '</div>' +
      '<form class="filters" id="kf"><input name="q" placeholder="Cari nomor lambung / unit" value="' + esc(cari) + '"><button class="btn">Cari</button></form>' +
      (rows.length ? '<div class="apd-list">' + rows.map(k => '<a class="row" href="#/komisioning/' + k.id + '"><div class="grow"><b>' + esc(k.unit_kode) + '</b> <span class="muted small">' + esc([k.jenis_unit, k.type_unit].filter(Boolean).join(' · ')) + '</span>' +
        '<small><b>' + esc(own(k.owner).singkat) + '</b> · ' + esc(perNama(k.perusahaan_id)) + ' · ' + esc(fNama(k.form_kode)) + ' · ' + esc(k.nomor) + (k.putaran > 1 ? ' · cek ke-' + k.putaran : '') + (nTem[k.id] && k.status !== 'lolos' ? ' · <b class="err">' + nTem[k.id] + ' temuan</b>' : '') +
        (k.nomor_stiker ? ' · stiker ' + esc(k.nomor_stiker) : '') + ' · ' + tglP(k.updated_at) + '</small></div>' + stB(k.status) + '</a>').join('') + '</div>' : '<div class="empty">Tidak ada data.</div>');
    $('#kf').onsubmit = e => { e.preventDefault(); location.hash = '#/komisioning?t=' + tab + '&q=' + encodeURIComponent(e.target.q.value); };
    $('#kxls').onclick = async e => { A().busy(e.target, true); try {
      const all = await A().q(A().sb.from('kom').select('nomor,owner,perusahaan_id,form_kode,unit_kode,jenis_unit,type_unit,tahun_buat,warna,status,putaran,pengaju_nama,nomor_stiker,lolos_at,lolos_nama,dicabut_alasan,created_at').order('created_at').limit(5000));
      const D = s => s ? new Date(String(s).slice(0, 10) + 'T00:00:00') : '';
      await Gudang.tulisExcel('Commissioning_unit', [['Commissioning', all.map(k => ({ 'Nomor': k.nomor, 'Tanggal ajuan': D(k.created_at), 'Wilayah IUP': own(k.owner).singkat, 'Perusahaan': perNama(k.perusahaan_id), 'Form': fNama(k.form_kode), 'No. lambung': k.unit_kode, 'Jenis unit': k.jenis_unit || '',
        'Type': k.type_unit || '', 'Tahun': k.tahun_buat || '', 'Warna': k.warna || '', 'Status': ST[k.status] || k.status, 'Jumlah inspeksi': k.putaran, 'Temuan terbuka': nTem[k.id] || 0, 'No. stiker': k.nomor_stiker || '', 'Tanggal lolos': D(k.lolos_at),
        'Petugas lolos': k.lolos_nama || '', 'Diajukan oleh': k.pengaju_nama || '', 'Alasan cabut': k.dicabut_alasan || '' }))]]);
    } catch (er) { A().toast(A().errMsg(er), 'err'); } A().busy(e.target, false); };
  }

  /* ================= ajukan ================= */
  async function formBaru(v) {
    if (!(A().isShe() || isPicKom())) { location.hash = '#/komisioning'; return; }
    const pers = perBoleh(); if (!pers.length) { v.innerHTML = '<div class="empty">Akun Anda belum terhubung ke perusahaan. Hubungi SPV SHE.</div>'; return; }
    const [ju, units] = await Promise.all([A().q(A().sb.from('kimper_jenis_unit').select('kode,nama').eq('aktif', true).order('urut')), A().q(A().sb.from('unit').select('kode,jenis,merk_tipe,perusahaan_id').order('kode').limit(3000))]);
    let fotoUnit = null;
    const jenisList = ju.map(j => ({ kode: j.kode, nama: j.nama, form: FORM_JENIS[j.kode] || 'he' })).concat([{ kode: 'POMPA', nama: 'Unit pompa', form: 'pompa' }, { kode: 'TL', nama: 'Tower lamp', form: 'tower' }]);
    v.innerHTML = '<div class="page-head"><div><a class="back" href="#/komisioning">‹ Commissioning</a><h1>Ajukan commissioning</h1><div class="muted">Setelah diajukan, tim SHE PKG menjadwalkan inspeksi ceklis di lapangan.</div></div></div>' +
      '<form id="fk" class="form box"><div class="grid2"><label class="lbl">Perusahaan pemilik unit<select name="per" required>' + (pers.length > 1 ? '<option value="">— pilih —</option>' : '') + pers.map(p => '<option value="' + p.id + '">' + esc(p.nama) + '</option>').join('') + '</select></label>' +
      '<label class="lbl">Jenis unit / mesin<select name="jenis" required><option value="">— pilih —</option>' + FORMS.map(fm => { const js = jenisList.filter(j => j.form === fm.kode); return js.length ? '<optgroup label="' + esc(fm.nama) + '">' + js.map(j => '<option value="' + j.kode + '">' + esc(j.kode + ' — ' + j.nama) + '</option>').join('') + '</optgroup>' : ''; }).join('') + '</select></label></div>' +
      '<div class="lbl">Penempatan wilayah kerja IUP <span class="err">*</span></div><div class="kom-own">' + OWN.map(o => '<label class="kom-own-op"><input type="radio" name="owner" value="' + o.kode + '" required><img src="' + esc(o.logo) + '" alt=""><span>' + esc(o.nama) + '</span></label>').join('') + '</div>' +
      '<input type="hidden" name="form"><div id="fmInfo" class="kom-fminfo muted small">Form ceklis otomatis mengikuti jenis unit yang dipilih.</div>' +
      '<div class="grid3"><label class="lbl">No. lambung / kode unit<input name="unit" required list="dlu" placeholder="mis. LV R881, DT 693" style="text-transform:uppercase"><datalist id="dlu">' + units.map(u => '<option value="' + esc(u.kode) + '">' + esc([u.jenis, u.merk_tipe].filter(Boolean).join(' · ')) + '</option>').join('') + '</datalist></label>' +
      '<label class="lbl">Type / merk<input name="type" placeholder="mis. Toyota Hilux 2.4"></label><label class="lbl">Tahun pembuatan<input name="tahun" type="number" min="1980" max="2100" inputmode="numeric"></label></div>' +
      '<div class="grid3"><label class="lbl">Warna unit<select name="warna"></select></label><label class="lbl">No. rangka <small class="muted">(opsional)</small><input name="rangka"></label><label class="lbl">No. mesin <small class="muted">(opsional)</small><input name="mesin"></label></div>' +
      '<div class="lbl">Foto unit <small class="muted">— nomor lambung harus terlihat</small></div><div id="fu"></div>' +
      '<label class="lbl">Catatan untuk tim SHE <small class="muted">(lokasi unit, jadwal siap dicek, dll.)</small><textarea name="catatan" rows="2"></textarea></label>' +
      '<div class="actions"><button class="btn primary">Kirim pengajuan</button></div></form>';
    const f = $('#fk');
    const isiWarna = () => { const fm = FORMS.find(x => x.kode === f.form.value); const w = (fm && fm.warna.length ? fm.warna : ['Kuning', 'Orange', 'Merah', 'Putih']);
      f.warna.innerHTML = '<option value="">— pilih —</option>' + w.map(x => '<option>' + esc(x) + '</option>').join('') + '<option value="lain">Lainnya…</option>'; };
    isiWarna();
    f.warna.addEventListener('change', () => { if (f.warna.value === 'lain') { const w = (prompt('Warna unit:') || '').trim(); if (w) { f.warna.insertAdjacentHTML('afterbegin', '<option>' + esc(w) + '</option>'); f.warna.value = w; } else f.warna.value = ''; } });
    f.jenis.onchange = () => { const j = jenisList.find(x => x.kode === f.jenis.value), fm = j && FORMS.find(x => x.kode === j.form);
      f.form.value = fm ? fm.kode : ''; isiWarna();
      $('#fmInfo').innerHTML = fm ? '✓ Form ceklis: <b>' + esc(fm.nama) + '</b> · ' + esc(fm.no_form || '') + ' · ' + fm.items.length + ' item' : 'Form ceklis otomatis mengikuti jenis unit yang dipilih.';
      $('#fmInfo').classList.toggle('muted', !fm); };
    f.unit.onchange = () => { f.unit.value = f.unit.value.toUpperCase().replace(/\s+/g, ' ').trim(); const u = units.find(x => x.kode === f.unit.value); if (u) { if (u.jenis && !f.jenis.value && jenisList.some(x => x.kode === u.jenis)) { f.jenis.value = u.jenis; f.jenis.onchange(); } if (u.merk_tipe && !f.type.value) f.type.value = u.merk_tipe; if (u.perusahaan_id && pers.some(p => p.id === u.perusahaan_id)) f.per.value = u.perusahaan_id; } };
    const gFoto = () => { $('#fu').innerHTML = (fotoUnit ? '<span class="fthumb besar"><img src="' + fotoUnit + '" alt="Foto unit"><button type="button" id="fuX" aria-label="Hapus">✕</button></span>' : '') +
      '<div class="actions"><button type="button" class="btn sm" id="fuK">📷 Foto unit</button><button type="button" class="btn sm ghost" id="fuG">Galeri</button></div>';
      $('#fuK').onclick = async () => { const d = await foto('Commissioning · ' + (f.unit.value || 'unit')); if (d) { fotoUnit = d; gFoto(); } };
      $('#fuG').onclick = async () => { const d = await pilihFile(); if (d) { fotoUnit = d; gFoto(); } };
      const x = $('#fuX'); if (x) x.onclick = () => { fotoUnit = null; gFoto(); }; };
    gFoto();
    f.onsubmit = async e => {
      e.preventDefault(); const b = $('button.primary', f);
      if (!f.owner.value) return A().toast('Pilih penempatan wilayah kerja IUP (PT HM / PT HK)', 'err');
      if (!f.form.value) return A().toast('Pilih jenis unit / mesin dulu', 'err');
      if (!fotoUnit) return A().toast('Foto unit wajib', 'err');
      A().busy(b, true);
      try { const r = await A().q(A().sb.rpc('kom_ajukan', { p: { perusahaan_id: +f.per.value, owner: f.owner.value, form_kode: f.form.value, unit_kode: f.unit.value, jenis_unit: f.jenis.value, type_unit: f.type.value, tahun_buat: f.tahun.value,
          warna: f.warna.value, no_rangka: f.rangka.value, no_mesin: f.mesin.value, foto_unit: fotoUnit, catatan: f.catatan.value } }));
        A().toast('Pengajuan ' + r.nomor + ' terkirim ke tim SHE'); location.hash = '#/komisioning/' + r.id; }
      catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); }
    };
  }

  /* ================= detail ================= */
  async function detail(v, id, params) {
    const [k, items, fotos, insp, log] = await Promise.all([
      A().q(A().sb.from('kom').select('*').eq('id', id).single()),
      A().q(A().sb.from('kom_item').select('*').eq('kom_id', id).order('urut')),
      A().q(A().sb.from('kom_foto').select('id,item_id,jenis,putaran,data,keterangan,oleh,oleh_nama,at').eq('kom_id', id).order('at')),
      A().q(A().sb.from('kom_inspeksi').select('*').eq('kom_id', id).order('putaran')),
      A().q(A().sb.from('kom_log').select('*').eq('kom_id', id).order('at'))]);
    k.per_jenis = (PER.find(p => p.id === k.perusahaan_id) || {}).jenis;
    const fm = FORMS.find(f => f.kode === k.form_kode) || { nama: k.form_kode, items: [] };
    if (params.get('cetak') === '1') return cetakLaporan(v, k, fm, items, fotos, insp);
    if (params.get('stiker') === '1') return cetakStiker(v, k, fm);
    const fotoItem = (iid, jenis, put) => fotos.filter(f => f.item_id === iid && f.jenis === jenis && (put == null || f.putaran === put));
    const temuan = items.filter(i => i.temuan), she = A().isShe(), bisa = boleh(k);
    const langkah = [['Diajukan', true], ['Inspeksi', k.putaran > 0], ['Perbaikan', items.some(i => i.pernah_gagal) ? (k.status === 'lolos' || !temuan.length) : null], ['Lolos', k.status === 'lolos']].filter(x => x[1] !== null);
    const head = '<div class="page-head"><div><a class="back" href="#/komisioning">‹ Commissioning</a><h1>' + esc(k.unit_kode) + ' <small class="muted">' + esc([k.jenis_unit, k.type_unit].filter(Boolean).join(' · ')) + '</small></h1>' +
      '<div class="muted">' + esc(k.nomor) + ' · <b>' + esc(own(k.owner).singkat) + '</b> · ' + esc(perNama(k.perusahaan_id)) + ' · ' + esc(fm.nama) + ' (' + esc(fm.no_form || '') + ')</div></div><div>' + stB(k.status) + '</div></div>';
    if (k.status === 'inspeksi' && she) return viewInspeksi(v, k, fm, items, fotos, insp, head);
    let aksi = '';
    if (she && ['diajukan', 'perbaikan_dikirim', 'perlu_perbaikan'].includes(k.status)) aksi += '<button class="btn primary" id="mulai">' + (k.putaran ? '🔍 Mulai cek ulang (' + temuan.length + ' temuan)' : '🔍 Mulai inspeksi ceklis') + '</button>';
    if (k.status === 'inspeksi' && !she) aksi += '<span class="muted">Tim SHE sedang melakukan inspeksi.</span>';
    if (k.status === 'lolos') aksi += '<a class="btn primary" href="#/komisioning/' + id + '?stiker=1">🏷 Cetak stiker lolos</a>' + (she ? '<button class="btn ghost danger" id="cabut">Cabut stiker</button>' : '');
    if (k.putaran) aksi += '<a class="btn ghost" href="#/komisioning/' + id + '?cetak=1">🖨 Laporan ceklis</a>';
    if (bisa && ['diajukan', 'perlu_perbaikan', 'perbaikan_dikirim'].includes(k.status)) aksi += '<button class="btn ghost danger" id="batal">Batalkan</button>';
    const blokPerbaikan = k.status === 'perlu_perbaikan' && bisa;
    v.innerHTML = head +
      '<ol class="inv-alur">' + langkah.map(([n, ok]) => '<li class="' + (ok ? 'ok' : '') + '"><b>' + n + '</b></li>').join('') + '</ol>' +
      (k.status === 'perlu_perbaikan' ? '<div class="note warn"><b>' + temuan.length + ' temuan belum lolos.</b> ' + (bisa ? 'Perbaiki unit, lalu unggah foto hasil perbaikan untuk setiap temuan di bawah dan tekan <b>Kirim hasil perbaikan</b>.' : 'Menunggu PIC mengirim foto hasil perbaikan.') + '</div>' : '') +
      (k.status === 'perbaikan_dikirim' ? '<div class="note">PIC sudah mengirim foto perbaikan. ' + (she ? 'Periksa fotonya di bawah, lalu lakukan cek ulang langsung ke unit.' : 'Menunggu cek ulang tim SHE.') + '</div>' : '') +
      (k.status === 'dicabut' ? '<div class="note err"><b>Stiker dicabut ' + tglP(k.dicabut_at) + '</b> — ' + esc(k.dicabut_alasan) + '. Ajukan commissioning ulang setelah diperbaiki.</div>' : '') +
      (k.status === 'lolos' ? '<div class="note ok"><b>Lolos commissioning ' + tglP(k.lolos_at) + '</b> — nomor stiker <b>' + esc(k.nomor_stiker) + '</b> · petugas ' + esc(k.lolos_nama || '') + '</div>' : '') +
      '<div class="actions">' + aksi + '</div>' +
      '<div class="dgrid"><div class="box"><h3>Data unit</h3><div class="kom-unit"><img src="' + k.foto_unit + '" alt="Foto unit" data-zoom><table class="tbl"><tbody>' +
        [['Wilayah IUP', own(k.owner).nama], ['Perusahaan', perNama(k.perusahaan_id)], ['No. lambung', k.unit_kode], ['Jenis', k.jenis_unit], ['Type / merk', k.type_unit], ['Tahun', k.tahun_buat], ['Warna', k.warna], ['No. rangka', k.no_rangka], ['No. mesin', k.no_mesin], ['Diajukan', (k.pengaju_nama || '') + ' · ' + tglJ(k.created_at)], ['Catatan', k.catatan]]
          .filter(x => x[1]).map(([a, b]) => '<tr><th>' + a + '</th><td>' + esc(b) + '</td></tr>').join('') + '</tbody></table></div>' +
        (A().isShe() && !['batal', 'dicabut'].includes(k.status) ? '<div class="kom-ubahown no-print"><small class="muted">Koreksi wilayah IUP:</small> <select id="kOwn">' + OWN.map(o => '<option value="' + o.kode + '"' + (o.kode === k.owner ? ' selected' : '') + '>' + esc(o.nama) + '</option>').join('') + '</select></div>' : '') + '</div>' +
      '<div class="box"><h3>Ringkasan ceklis</h3>' + ringkas(items) + (insp.length ? '<h4>Riwayat inspeksi</h4><ul class="plain">' + insp.map(x => '<li><b>' + (x.putaran === 1 ? 'Inspeksi awal' : 'Cek ulang ke-' + (x.putaran - 1)) + '</b> · ' + tglJ(x.selesai_at || x.mulai_at) + ' · ' + esc(x.petugas_nama || '') +
        ' · ' + (x.hasil ? (x.hasil === 'lolos' ? '<b class="ok">LOLOS</b>' : '<b class="err">GAGAL ' + x.jml_fail + ' item</b>') : '<i>berlangsung</i>') + (x.rekomendasi ? '<br><small>' + esc(x.rekomendasi) + '</small>' : '') + '</li>').join('') + '</ul>' : '') + '</div></div>' +
      (items.some(i => i.pernah_gagal) ? '<section class="box"><h3>Temuan & perbaikan</h3>' + items.filter(i => i.pernah_gagal).map(i => {
        const putaran = [...new Set(fotos.filter(f => f.item_id === i.id).map(f => f.putaran))].sort((a, b) => a - b);
        return '<div class="kom-temuan ' + (i.temuan ? 'buka' : 'tutup') + '" data-item="' + i.id + '"><div class="kt-judul"><b>' + esc(i.ref) + ' ' + esc(i.item) + '</b> ' + (i.temuan ? '<span class="badge kom-perlu_perbaikan">belum lolos</span>' : '<span class="badge kom-lolos">sudah lolos</span>') + '<small class="muted">' + esc(i.sec || '') + '</small></div>' +
          (i.komentar ? '<p class="small">Catatan SHE: ' + esc(i.komentar) + '</p>' : '') +
          putaran.map(pu => { const t = fotoItem(i.id, 'temuan', pu), pb = fotoItem(i.id, 'perbaikan', pu); return '<div class="kt-putaran"><small class="muted">' + (pu === 1 ? 'Inspeksi awal' : 'Cek ulang ke-' + (pu - 1)) + '</small>' +
            (t.length ? '<div><small><b>Foto temuan</b></small>' + thumbs(t) + '</div>' : '') + (pb.length ? '<div><small><b>Foto perbaikan</b> — ' + esc(pb[0].oleh_nama || '') + '</small>' + thumbs(pb, blokPerbaikan && pu === k.putaran && pb.some(f => f.oleh === A().state.user?.id)) + '</div>' : '') + '</div>'; }).join('') +
          (blokPerbaikan && i.temuan ? '<div class="kt-isi"><textarea data-ket="' + i.id + '" rows="2" placeholder="Keterangan perbaikan (apa yang diganti / diperbaiki)">' + esc(ketDraft[i.id] ?? i.perbaikan_ket ?? '') + '</textarea>' +
            '<div class="actions"><button type="button" class="btn sm primary" data-fk="' + i.id + '">📷 Foto hasil perbaikan</button><button type="button" class="btn sm ghost" data-fg="' + i.id + '">Galeri</button>' + (fotoItem(i.id, 'perbaikan', k.putaran).length ? '<span class="ok small">✓ ' + fotoItem(i.id, 'perbaikan', k.putaran).length + ' foto</span>' : '<span class="err small">belum ada foto</span>') + '</div></div>'
            : (i.perbaikan_ket ? '<p class="small">Perbaikan: ' + esc(i.perbaikan_ket) + '</p>' : '')) + '</div>'; }).join('') +
        (blokPerbaikan ? '<label class="lbl">Catatan untuk tim SHE<textarea id="kpCat" rows="2" placeholder="mis. unit siap dicek ulang di workshop ABA jam 10"></textarea></label><div class="actions"><button class="btn primary" id="kirimPb">Kirim hasil perbaikan ke SHE</button></div>' : '') + '</section>' : '') +
      '<details class="box"><summary><b>Ceklis lengkap (' + items.length + ' item)</b></summary>' + tabelCeklis(items) + '</details>' +
      '<details class="box"><summary><b>Riwayat lengkap</b></summary><ul class="plain">' + log.map(l => '<li><small class="muted">' + tglJ(l.at) + '</small> — ' + esc(l.aksi) + (l.oleh ? ' · ' + esc(l.oleh) : '') + (l.catatan ? '<br><small>' + esc(l.catatan) + '</small>' : '') + '</li>').join('') + '</ul></details>';
    zoom(v);
    const ko = $('#kOwn'); if (ko) ko.onchange = async () => { if (!confirm('Ubah wilayah IUP unit ini menjadi ' + own(ko.value).nama + '?' + (k.status === 'lolos' ? ' Stiker perlu dicetak ulang.' : ''))) { ko.value = k.owner; return; }
      try { await A().q(A().sb.rpc('kom_ubah_owner', { p_id: id, p_owner: ko.value })); A().toast('Wilayah IUP diubah'); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); ko.value = k.owner; } };
    const mulai = $('#mulai'); if (mulai) mulai.onclick = async () => { A().busy(mulai, true); try { await A().q(A().sb.rpc('kom_mulai', { p_id: id })); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(mulai, false); } };
    const cb = $('#cabut'); if (cb) cb.onclick = async () => { const a = (prompt('Alasan mencabut stiker (temuan bagian kritis saat inspeksi):') || '').trim(); if (!a) return; try { await A().q(A().sb.rpc('kom_cabut', { p_id: id, p_alasan: a })); A().toast('Stiker dicabut, PIC diberi tahu'); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); } };
    const bt = $('#batal'); if (bt) bt.onclick = async () => { const a = (prompt('Alasan membatalkan pengajuan:') || '').trim(); if (!a) return; try { await A().q(A().sb.rpc('kom_batal', { p_id: id, p_alasan: a })); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); } };
    const unggah = async (iid, d) => { if (!d) return; try { await A().q(A().sb.rpc('kom_foto_tambah', { p_kom: id, p_item: +iid, p_jenis: 'perbaikan', p_data: d, p_ket: ($('[data-ket="' + iid + '"]') || {}).value || null })); A().toast('Foto perbaikan tersimpan'); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); } };
    $$('[data-ket]', v).forEach(t => t.oninput = () => { ketDraft[t.dataset.ket] = t.value; });
    $$('[data-fk]', v).forEach(b => b.onclick = async () => unggah(b.dataset.fk, await foto('Perbaikan · ' + k.unit_kode)));
    $$('[data-fg]', v).forEach(b => b.onclick = async () => unggah(b.dataset.fg, await pilihFile()));
    $$('[data-fhapus]', v).forEach(b => b.onclick = async e => { e.stopPropagation(); if (!confirm('Hapus foto ini?')) return; try { await A().q(A().sb.rpc('kom_foto_hapus', { p_id: b.dataset.fhapus })); A().route(); } catch (er) { A().toast(A().errMsg(er), 'err'); } });
    const kp = $('#kirimPb'); if (kp) kp.onclick = async () => { A().busy(kp, true);
      try { await A().q(A().sb.rpc('kom_kirim_perbaikan', { p_id: id, p: { catatan: $('#kpCat').value, items: $$('[data-ket]', v).map(t => ({ id: +t.dataset.ket, ket: t.value })) } })); A().toast('Terkirim — tim SHE akan cek ulang'); A().route(); }
      catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(kp, false); } };
  }
  const ringkas = items => { const n = h => items.filter(i => i.hasil === h).length, kosong = items.filter(i => !i.hasil).length;
    return '<div class="kom-ring"><span class="p">Pass <b>' + n('pass') + '</b></span><span class="f">Fail <b>' + n('fail') + '</b></span><span class="n">N/A <b>' + n('na') + '</b></span>' + (kosong ? '<span>Belum dicek <b>' + kosong + '</b></span>' : '') + '</div>'; };
  const tabelCeklis = items => { let sec = ''; return '<table class="tbl kom-tbl"><thead><tr><th>Ref</th><th>Item</th><th>Hasil</th><th>Catatan</th></tr></thead><tbody>' + items.map(i => (i.sec !== sec ? '<tr class="kom-sec"><td colspan="4">' + esc(sec = i.sec) + '</td></tr>' : '') +
    '<tr><td>' + esc(i.ref) + '</td><td>' + esc(i.item) + '</td><td class="h-' + (i.hasil || '') + '">' + (HASIL[i.hasil] || '–') + '</td><td>' + esc(i.komentar || '') + '</td></tr>').join('') + '</tbody></table>'; };

  /* ================= inspeksi ceklis (tim SHE di lapangan) ================= */
  function viewInspeksi(v, k, fm, items, fotos, insp, head) {
    const ulang = k.putaran > 1, cek = i => !ulang || i.temuan || i.putaran_cek === k.putaran;
    let semua = !ulang;
    const render = () => {
      let sec = '';
      const daftar = items.filter(i => semua || cek(i));
      $('#ceklis').innerHTML = daftar.map(i => {
        const fs = fotos.filter(f => f.item_id === i.id && f.jenis === 'temuan' && f.putaran === k.putaran), lama = fotos.filter(f => f.item_id === i.id && f.putaran < k.putaran);
        const h = (i.sec !== sec ? '<h3 class="kom-sec-h">' + esc(sec = i.sec) + (!ulang ? ' <button type="button" class="btn sm ghost" data-semuapass="' + esc(i.sec) + '">✓ Sisa di bagian ini Pass</button>' : '') + '</h3>' : '');
        return h + '<div class="kom-i hasil-' + (i.hasil || 'kosong') + '" data-i="' + i.id + '"><div class="kom-i-t"><span class="ref">' + esc(i.ref) + '</span> ' + esc(i.item) + (ulang && i.temuan ? ' <span class="badge kom-perlu_perbaikan">cek ulang</span>' : '') + '</div>' +
          '<div class="kom-pfn">' + ['pass', 'fail', 'na'].map(x => '<button type="button" data-h="' + x + '" class="' + (i.hasil === x ? 'on' : '') + '">' + HASIL[x] + '</button>').join('') + '</div>' +
          (i.hasil === 'fail' || i.komentar ? '<input class="kom-kom" placeholder="Catatan temuan (mis. lampu sein kiri mati)" value="' + esc(i.komentar || '') + '">' : '') +
          (i.hasil === 'fail' ? '<div class="kom-foto">' + thumbs(fs, true) + '<button type="button" class="btn sm ' + (fs.length ? 'ghost' : 'primary') + '" data-fot>📷 Foto temuan' + (fs.length ? '' : ' (wajib)') + '</button><button type="button" class="btn sm ghost" data-gal>Galeri</button></div>' : '') +
          (ulang && lama.length ? '<details class="small"><summary>Foto sebelumnya (' + lama.length + ')</summary>' + thumbs(lama) + (i.perbaikan_ket ? '<p>Perbaikan PIC: ' + esc(i.perbaikan_ket) + '</p>' : '') + '</details>' : '') + '</div>';
      }).join('');
      const kosong = items.filter(i => !i.hasil).length, gagal = items.filter(i => i.hasil === 'fail'), tanpaFoto = gagal.filter(i => !fotos.some(f => f.item_id === i.id && f.jenis === 'temuan' && f.putaran === k.putaran));
      $('#kstat').innerHTML = ringkas(items) + (kosong ? '<span class="muted small">' + kosong + ' item belum dicek</span>' : tanpaFoto.length ? '<span class="err small">' + tanpaFoto.length + ' item gagal belum difoto</span>' : '<span class="ok small">Siap diselesaikan — hasil: <b>' + (gagal.length ? 'TIDAK LOLOS' : 'LOLOS') + '</b></span>');
    };
    const ins = insp.find(x => x.putaran === k.putaran) || {};
    v.innerHTML = head + '<div class="note">' + (ulang ? '<b>Cek ulang ke-' + (k.putaran - 1) + '</b> — periksa langsung item yang sebelumnya gagal. Item lain tetap lolos; tekan "Tampilkan semua item" bila menemukan masalah baru.' : '<b>Inspeksi commissioning</b> — pilih Pass / Fail / N/A untuk setiap item. Item <b>Fail wajib difoto</b>. Isian tersimpan otomatis.') + '</div>' +
      '<div class="kom-bar"><div id="kstat"></div>' + (ulang ? '<label class="cek"><input type="checkbox" id="ksemua"> Tampilkan semua item</label>' : '') + '</div><div id="ceklis"></div>' +
      '<section class="box"><h3>Selesaikan inspeksi</h3><div class="grid2"><label class="lbl">Lokasi pemeriksaan<input id="klok" value="' + esc(ins.lokasi || '') + '" placeholder="mis. Workshop ABA"></label><label class="lbl">Tim commissioning <small class="muted">(nama, pisahkan koma)</small><input id="ktim" value="' + esc((ins.tim || []).map(t => t.nama).join(', ') || A().state.profile?.nama || '') + '"></label></div>' +
      '<label class="lbl">Rekomendasi<textarea id="krek" rows="2" placeholder="mis. Perbaiki lampu sein kiri & ganti ban depan kanan sebelum cek ulang"></textarea></label>' +
      '<div class="grid2"><div><div class="lbl">Tanda tangan petugas commissioning (wajib)</div><div id="kttd"></div></div><div><label class="lbl">Perwakilan kontraktor / pemilik unit<input id="kwak" placeholder="nama (opsional)"></label><div id="kttw"></div></div></div>' +
      '<div class="actions"><button class="btn primary" id="kselesai">Selesaikan & tetapkan hasil</button></div></section>';
    zoom(v);
    const tp = P().padTtd($('#kttd')), tw = P().padTtd($('#kttw'));
    const simpanItem = async (i, hasil, kom) => { const lama = { hasil: i.hasil, komentar: i.komentar }; i.hasil = hasil; i.komentar = kom; render();
      try { await A().q(A().sb.rpc('kom_item_isi', { p_item: i.id, p_hasil: hasil, p_komentar: kom || null })); if (hasil === 'fail') { i.temuan = true; i.pernah_gagal = true; } else i.temuan = false; i.putaran_cek = k.putaran; }
      catch (er) { Object.assign(i, lama); render(); A().toast(A().errMsg(er), 'err'); } };
    const tambahFoto = async (i, d) => { if (!d) return; try { const fid = await A().q(A().sb.rpc('kom_foto_tambah', { p_kom: k.id, p_item: i.id, p_jenis: 'temuan', p_data: d, p_ket: i.komentar || null }));
      fotos.push({ id: fid, item_id: i.id, jenis: 'temuan', putaran: k.putaran, data: d, oleh: A().state.user?.id }); render(); } catch (er) { A().toast(A().errMsg(er), 'err'); } };
    $('#ceklis').addEventListener('click', async e => {
      const el = e.target.closest('[data-i]'); const sp = e.target.closest('[data-semuapass]');
      if (sp) { const sisa = items.filter(i => i.sec === sp.dataset.semuapass && !i.hasil); if (!sisa.length) return A().toast('Tidak ada item kosong di bagian ini');
        if (!confirm('Tandai ' + sisa.length + ' item yang belum dicek di bagian ini sebagai Pass?')) return; for (const i of sisa) await simpanItem(i, 'pass', null); return; }
      if (!el) return; const i = items.find(x => x.id === +el.dataset.i);
      const hb = e.target.closest('[data-h]'); if (hb) return simpanItem(i, i.hasil === hb.dataset.h ? null : hb.dataset.h, i.komentar);
      if (e.target.closest('[data-fot]')) return tambahFoto(i, await foto(i.ref + ' ' + i.item.slice(0, 40) + ' · ' + k.unit_kode));
      if (e.target.closest('[data-gal]')) return tambahFoto(i, await pilihFile());
      const fh = e.target.closest('[data-fhapus]'); if (fh) { e.stopPropagation(); try { await A().q(A().sb.rpc('kom_foto_hapus', { p_id: fh.dataset.fhapus })); const ix = fotos.findIndex(f => f.id === fh.dataset.fhapus); if (ix >= 0) fotos.splice(ix, 1); render(); } catch (er) { A().toast(A().errMsg(er), 'err'); } return; }
      const im = e.target.closest('img[data-zoom]'); if (im) return;
    });
    $('#ceklis').addEventListener('change', e => { const inp = e.target.closest('.kom-kom'); if (!inp) return; const i = items.find(x => x.id === +inp.closest('[data-i]').dataset.i); simpanItem(i, i.hasil, inp.value.trim()); });
    const ks = $('#ksemua'); if (ks) ks.onchange = () => { semua = ks.checked; render(); };
    render();
    $('#kselesai').onclick = async () => {
      const b = $('#kselesai'); if (tp.kosong()) return A().toast('Tanda tangan petugas wajib', 'err');
      const gagal = items.filter(i => i.hasil === 'fail').length;
      if (!confirm(gagal ? 'Tetapkan TIDAK LOLOS dengan ' + gagal + ' temuan? Temuan dikirim ke PIC untuk diperbaiki.' : 'Semua item lolos. Tetapkan LOLOS commissioning dan terbitkan nomor stiker?')) return;
      A().busy(b, true);
      try { const h = await A().q(A().sb.rpc('kom_selesai', { p_id: k.id, p: { lokasi: $('#klok').value, tim: $('#ktim').value.split(',').map(x => x.trim()).filter(Boolean).map(nama => ({ nama })), rekomendasi: $('#krek').value,
          ttd_petugas: tp.data(), wakil_nama: $('#kwak').value, ttd_wakil: tw.kosong() ? null : tw.data() } }));
        A().toast(h === 'lolos' ? 'LOLOS commissioning — cetak stiker' : 'Tidak lolos — temuan dikirim ke PIC'); location.hash = '#/komisioning/' + k.id + (h === 'lolos' ? '?stiker=1' : ''); A().route(); }
      catch (er) { A().toast(A().errMsg(er), 'err'); A().busy(b, false); }
    };
  }

  /* ================= cetak laporan ceklis (format form) ================= */
  function cetakLaporan(v, k, fm, items, fotos, insp) {
    const akhir = insp.filter(x => x.selesai_at).slice(-1)[0] || {};
    let sec = '';
    v.innerHTML = '<div class="actions no-print"><a class="btn ghost" href="#/komisioning/' + k.id + '">‹ Kembali</a><button class="btn" onclick="window.print()">🖨 Cetak / PDF</button></div>' +
      '<div class="kom-lap"><div class="kom-lap-kop"><img src="' + esc(own(k.owner).logo) + '" alt=""><div><b>' + esc(own(k.owner).nama.toUpperCase()) + '</b><br>SHE - DEPARTEMEN<br><i>' + esc(fm.judul || fm.nama) + '</i></div><small>' + esc(fm.no_form || '') + '</small></div>' +
      '<h2>Commissioning Inspection Check List</h2><table class="lp-info"><tr><th>Tanggal pelaksanaan</th><td>' + tglP(akhir.selesai_at || akhir.mulai_at) + '</td><th>Nomor</th><td>' + esc(k.nomor) + '</td></tr>' +
      '<tr><th>Perusahaan</th><td>' + esc(perNama(k.perusahaan_id)) + '</td><th>Type unit</th><td>' + esc([k.jenis_unit, k.type_unit].filter(Boolean).join(' · ')) + '</td></tr>' +
      '<tr><th>No. kode unit</th><td>' + esc(k.unit_kode) + '</td><th>Tahun pembuatan</th><td>' + esc(k.tahun_buat || '') + '</td></tr><tr><th>Warna unit</th><td>' + esc(k.warna || '') + '</td><th>Hasil</th><td><b>' + (k.status === 'lolos' ? 'LOLOS — stiker ' + esc(k.nomor_stiker) : ST[k.status]) + '</b></td></tr></table>' +
      '<table class="tbl kom-tbl cetak"><thead><tr><th>Ref</th><th>Item</th><th>Comment</th><th>Pass</th><th>Fail</th><th>N/A</th></tr></thead><tbody>' + items.map(i => (i.sec !== sec ? '<tr class="kom-sec"><td colspan="6">' + esc(sec = i.sec) + '</td></tr>' : '') +
        '<tr><td>' + esc(i.ref) + '</td><td>' + esc(i.item) + '</td><td>' + esc([i.komentar, i.perbaikan_ket ? 'Perbaikan: ' + i.perbaikan_ket : ''].filter(Boolean).join(' · ')) + '</td>' + ['pass', 'fail', 'na'].map(h => '<td class="c">' + (i.hasil === h ? '✓' : '') + '</td>').join('') + '</tr>').join('') + '</tbody></table>' +
      '<p><b>Rekomendasi:</b> ' + esc(akhir.rekomendasi || '-') + '</p>' +
      '<table class="tbl"><thead><tr><th>Inspeksi</th><th>Tanggal</th><th>Team commissioning</th><th>Hasil</th><th>Tanda tangan</th><th>Perwakilan</th></tr></thead><tbody>' + insp.filter(x => x.selesai_at).map(x => '<tr><td>' + (x.putaran === 1 ? 'Awal' : 'Ulang ke-' + (x.putaran - 1)) + '</td><td>' + tglJ(x.selesai_at) + '</td><td>' + esc((x.tim || []).map(t => t.nama).join(', ') || x.petugas_nama) + '</td><td>' + (x.hasil === 'lolos' ? 'LOLOS' : 'GAGAL (' + x.jml_fail + ')') + '</td>' +
        '<td>' + (x.ttd_petugas ? '<img class="ttd-kecil" src="' + x.ttd_petugas + '" alt="">' : '') + '</td><td>' + esc(x.wakil_nama || '') + (x.ttd_wakil ? '<br><img class="ttd-kecil" src="' + x.ttd_wakil + '" alt="">' : '') + '</td></tr>').join('') + '</tbody></table>' +
      (items.some(i => i.pernah_gagal) ? '<h3>Foto temuan & perbaikan</h3>' + items.filter(i => i.pernah_gagal).map(i => '<div class="kom-lap-foto"><b>' + esc(i.ref + ' ' + i.item) + '</b><div class="kom-thumbs">' + fotos.filter(f => f.item_id === i.id).map(f => '<figure><img src="' + f.data + '" alt=""><figcaption>' + (f.jenis === 'temuan' ? 'Temuan' : 'Perbaikan') + ' · ' + tglP(f.at) + '</figcaption></figure>').join('') + '</div></div>').join('') : '') +
      '<p class="small"><i>Catatan: Jika suatu hari Staff PT. HM melakukan inspeksi dan ternyata ditemukan satu atau lebih bagian kritis ada yang hilang atau rusak, maka unit tersebut harus diperbaiki terlebih dahulu dan commissioning ulang akan dilakukan.</i></p></div>';
  }

  /* ================= stiker lolos + QR ================= */
  const LOGO_HM = '<svg class="ks-hm" viewBox="0 0 300 44" role="img" aria-label="PT Hamparan Mulya"><g fill="#000"><rect x="0" y="0" width="8.6" height="42.5" rx="4.3"/><circle cx="14" cy="21.25" r="4.3"/><rect x="19.4" y="0" width="9.2" height="42.5" rx="4.6"/><rect x="31" y="0" width="9" height="42.5" rx="4.5"/><rect x="42" y="8.6" width="7.6" height="26.5" rx="3.8"/><rect x="51.6" y="0" width="9" height="42.5" rx="4.5"/></g><text x="68" y="34" font-family="Arial, Helvetica, sans-serif" font-weight="700" font-size="27" textLength="230" lengthAdjust="spacingAndGlyphs" fill="#000">PT Hamparan Mulya</text></svg>';
  const logoOwner = kd => kd === 'HK' ? '<img class="ks-hk" src="img/hk-bw.png" alt="PT Hamparan Karunia">' : '<img class="ks-hk" src="img/hm-bw.png" alt="PT Hamparan Mulya">';
  const tglS = s => { if (!s) return '-'; const d = new Date(new Date(s).toLocaleString('en-US', { timeZone: 'Asia/Jakarta' })); return d.getDate() + ' ' + BLN[d.getMonth()].slice(0, 3) + ' ' + d.getFullYear(); };
  function stikerHTML(k, fm) {
    const url = location.origin + location.pathname + '?kom=' + k.token_qr;
    let qr = ''; try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); } catch (e) { }
    return '<div class="kom-stiker"><div class="ks-kiri"><div class="ks-judul"><b>LOLOS</b><span>COMMISSIONING</span></div><small>SHE DEPT · PKG</small></div>' +
      '<div class="ks-data"><div class="ks-own">' + logoOwner(k.owner) + '</div><div class="ks-u"><small>No. lambung</small><b class="ks-unit">' + esc(k.unit_kode) + '</b></div>' +
      '<div><small>Jenis / type</small><b>' + esc([k.jenis_unit, k.type_unit].filter(Boolean).join(' · ') || fm.nama) + '</b></div><div><small>Perusahaan</small><b>' + esc(perNama(k.perusahaan_id)) + '</b></div>' +
      '<div class="ks-tgl"><small>Tanggal lolos</small><b>' + tglS(k.lolos_at) + '</b></div></div>' +
      '<div class="ks-qr">' + qr + '<small>Scan cek keabsahan</small><b class="ks-no">' + esc(k.nomor_stiker) + '</b></div>' +
      '<div class="ks-kaki">WILAYAH IUP ' + esc(own(k.owner).nama.toUpperCase()) + ' — DICABUT BILA BAGIAN KRITIS HILANG / RUSAK</div></div>';
  }
  /* stiker besar: horizontal 150 × 100 mm (dicetak di kertas label 100 mm × 150 mm) */
  function stikerBesarHTML(k, fm) {
    const url = location.origin + location.pathname + '?kom=' + k.token_qr;
    let qr = ''; try { const q = qrcode(0, 'M'); q.addData(url); q.make(); qr = q.createSvgTag({ cellSize: 3, margin: 0, scalable: true }); } catch (e) { }
    return '<div class="kom-stb"><div class="sb-kop"><div class="sb-logo">' + logoOwner(k.owner) + '</div><div class="sb-idt"><b>SHE DEPARTMENT</b><small>PADANG KARUNIA GROUP</small></div></div>' +
      '<div class="sb-pita">LOLOS COMMISSIONING</div>' +
      '<div class="sb-kiri"><small>No. lambung</small><div class="sb-unit">' + esc(k.unit_kode) + '</div>' +
      '<div class="sb-grid"><div><small>Jenis / type</small><b>' + esc([k.jenis_unit, k.type_unit].filter(Boolean).join(' · ') || fm.nama) + '</b></div><div><small>Perusahaan</small><b>' + esc(perNama(k.perusahaan_id)) + '</b></div>' +
      '<div><small>Tanggal lolos</small><b>' + tglS(k.lolos_at) + '</b></div><div><small>No. stiker</small><b class="nw">' + esc(k.nomor_stiker) + '</b></div></div></div>' +
      '<div class="sb-qr">' + qr + '<small>Scan cek keabsahan</small></div>' +
      '<div class="sb-kaki">WILAYAH IUP ' + esc(own(k.owner).nama.toUpperCase()) + ' — DICABUT BILA BAGIAN KRITIS HILANG / RUSAK</div></div>';
  }
  function cetakStiker(v, k, fm) {
    if (k.status !== 'lolos') { v.innerHTML = '<div class="empty">Stiker hanya untuk unit yang lolos commissioning.</div>'; return; }
    const data = () => ({ unit: k.unit_kode, jenis: [k.jenis_unit, k.type_unit].filter(Boolean).join(' · ') || fm.nama, perusahaan: perNama(k.perusahaan_id), tanggal: tglS(k.lolos_at), nomor: k.nomor_stiker, owner: k.owner || 'HM',
      url: location.origin + location.pathname + '?kom=' + k.token_qr, owner_nama: own(k.owner).nama, logoSrc: k.owner === 'HK' ? 'img/hk-bw.png' : 'img/hm-bw.png' });
    const UK = { besar: { t: '100 × 150 mm — default', ket: 'Kertas label lebar <b>100 mm</b>, panjang <b>150 mm</b>. Isi stiker diputar sehingga saat ditempel terbaca <b>horizontal 150 × 100 mm</b>.', balik: 'Jangan diputar (driver printer kertasnya diatur 150 × 100 landscape)' },
      kecil: { t: '100 × 50 mm', ket: 'Kertas label 100 × 50 mm landscape.', balik: 'Putar 90° (driver kertasnya diatur 50 × 100)' } };
    let uk = 'besar';
    v.innerHTML = '<div class="page-head no-print"><div><a class="back" href="#/komisioning/' + k.id + '">‹ ' + esc(k.unit_kode) + '</a><h1>Cetak stiker lolos commissioning</h1>' +
      '<div class="muted">Hitam murni untuk printer thermal transfer ribbon resin · 1 stiker per halaman</div></div></div>' +
      '<div class="box no-print kom-cetak"><div class="seg-tab" id="ukTab">' + Object.keys(UK).map(x => '<a href="#" data-uk="' + x + '" class="' + (x === uk ? 'on' : '') + '">' + UK[x].t + '</a>').join('') + '</div>' +
      '<p class="small" id="ukKet"></p><label class="lbl" style="margin:0">Jumlah stiker<input type="number" id="jml" min="1" max="20" value="1" inputmode="numeric"></label>' +
      '<label class="cek"><input type="checkbox" id="putar"> <span class="small" id="ukBalik"></span></label>' +
      '<div class="actions"><button class="btn primary" id="sPdf"></button><button class="btn" id="sLs">🖨 Cetak langsung ke printer label</button></div>' +
      '<p class="small muted">Buka PDF lalu cetak dengan skala <b>Actual size / 100%</b>. Cetak langsung memakai ukuran halaman terkunci, margin 0.</p></div>' +
      '<div class="kom-lembar" id="pratinjau"></div>';
    const tampil = () => { $('#ukKet').innerHTML = UK[uk].ket; $('#ukBalik').textContent = UK[uk].balik; $('#sPdf').textContent = '⬇ Unduh PDF stiker (' + (uk === 'besar' ? '100×150' : '100×50') + ' mm)';
      $('#pratinjau').innerHTML = uk === 'besar' ? stikerBesarHTML(k, fm) : stikerHTML(k, fm); $('#putar').checked = false;
      v.querySelectorAll('#ukTab a').forEach(a => a.classList.toggle('on', a.dataset.uk === uk)); };
    v.querySelectorAll('#ukTab a').forEach(a => { a.onclick = e => { e.preventDefault(); uk = a.dataset.uk; tampil(); }; });
    tampil();
    const jml = () => Math.min(20, Math.max(1, +$('#jml').value || 1));
    $('#sPdf').onclick = async e => { const b = e.target; A().busy(b, true);
      try { await window.StikerKom.unduhPdf(data(), jml(), 'Stiker commissioning ' + k.unit_kode + ' ' + k.nomor_stiker + ' (' + jml() + 'x ' + (uk === 'besar' ? '100x150' : '100x50') + ' mm)', uk, $('#putar').checked); A().toast('PDF stiker diunduh'); }
      catch (er) { A().toast(A().errMsg(er), 'err'); } A().busy(b, false); };
    $('#sLs').onclick = async () => { try { await window.StikerKom.cetakLangsung(uk === 'besar' ? stikerBesarHTML(k, fm) : stikerHTML(k, fm), jml(), $('#putar').checked, 'Stiker ' + esc(k.unit_kode), uk); } catch (er) { A().toast(A().errMsg(er), 'err'); } };
  }

  /* ================= publik: cek stiker via QR ================= */
  async function viewCek(token) {
    document.body.innerHTML = P().pubWrap('Cek stiker commissioning', '<div class="loading">Memuat…</div>');
    const main = () => $('.pub-main');
    try { const d = await A().q(A().sb.rpc('kom_cek', { p_token: token }));
      const ok = d.status === 'lolos';
      main().innerHTML = '<div class="kom-cek ' + (ok ? 'ok' : 'gagal') + '"><div class="kc-status">' + (ok ? '✓ LOLOS COMMISSIONING' : d.status === 'dicabut' ? '✕ STIKER DICABUT' : '✕ TIDAK BERLAKU') + '</div>' +
        (d.status === 'dicabut' ? '<p>Dicabut ' + tglP(d.dicabut_at) + ': ' + esc(d.dicabut_alasan || '') + '<br><b>Unit tidak boleh beroperasi sebelum commissioning ulang.</b></p>' : '') +
        '<img src="' + d.foto_unit + '" alt="Foto unit" class="kc-foto"><table class="tbl"><tbody>' + [['Wilayah IUP', d.owner_nama], ['No. lambung', d.unit_kode], ['Jenis / type', [d.jenis_unit, d.type_unit].filter(Boolean).join(' · ')], ['Perusahaan', d.perusahaan], ['Form', d.form], ['No. stiker', d.nomor_stiker],
          ['Tanggal lolos', tglP(d.lolos_at)], ['Petugas', d.lolos_nama]].filter(x => x[1]).map(([a, b]) => '<tr><th>' + a + '</th><td>' + esc(b) + '</td></tr>').join('') + '</tbody></table>' +
        '<p class="small muted">Pastikan nomor lambung & foto sama dengan unit di depan Anda.</p></div>';
    } catch (e) { main().innerHTML = '<div class="kom-cek gagal"><div class="kc-status">✕ ' + esc(A().errMsg(e)) + '</div><p>Stiker tidak dikenali sistem SHE PKG. Laporkan ke tim SHE.</p></div>'; }
  }

  window.Kom = { view, viewCek, ST };
})();

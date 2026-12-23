/* Peta temuan: semua pekerjaan ber-foto GPS (Hazard, Patroli, Inspeksi, Insiden) pada satu peta, dibatasi per bulan.
   Merah = belum closing, hijau = closed. Tombol GPS menampilkan posisi Anda, jarak & arah ke temuan, dan membuka navigasi. */
(function () {
  const A = () => window.App;
  const $ = (s, el) => (el || document).querySelector(s);
  const $$ = (s, el) => Array.from((el || document).querySelectorAll(s));
  const esc = s => A().esc(s);
  const BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const SUMBER = { hazard: { nama: 'Hazard', h: 'H' }, patroli: { nama: 'Patroli', h: 'P' }, inspeksi: { nama: 'Inspeksi', h: 'I' }, insiden: { nama: 'Insiden', h: '!' } };
  const namaBulan = ym => BLN[+ym.slice(5, 7) - 1] + ' ' + ym.slice(0, 4);
  const bulanIni = () => new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Jakarta' }).slice(0, 7);
  const geser = (ym, d) => { const t = +ym.slice(0, 4) * 12 + (+ym.slice(5, 7) - 1) + d; return Math.floor(t / 12) + '-' + String(t % 12 + 1).padStart(2, '0'); };
  const key = x => x.sumber + ':' + x.ref_id;
  const WAIT = [-0.95, 114.89]; // titik awal bila belum ada data (Muara Teweh)

  const jarakM = (a, b, c, d) => { const R = 6371000, t = x => x * Math.PI / 180, h = Math.sin(t(c - a) / 2) ** 2 + Math.cos(t(a)) * Math.cos(t(c)) * Math.sin(t(d - b) / 2) ** 2; return 2 * R * Math.asin(Math.sqrt(h)); };
  const arah = (a, b, c, d) => { const t = x => x * Math.PI / 180, y = Math.sin(t(d - b)) * Math.cos(t(c)), x = Math.cos(t(a)) * Math.sin(t(c)) - Math.sin(t(a)) * Math.cos(t(c)) * Math.cos(t(d - b)); return ['Utara', 'Timur Laut', 'Timur', 'Tenggara', 'Selatan', 'Barat Daya', 'Barat', 'Barat Laut'][Math.round(((Math.atan2(y, x) * 180 / Math.PI + 360) % 360) / 45) % 8]; };
  const fmtJarak = m => m < 1000 ? Math.round(m) + ' m' : (m / 1000).toFixed(m < 10000 ? 1 : 0) + ' km';
  const navUrl = x => 'https://www.google.com/maps/dir/?api=1&destination=' + x.lat + ',' + x.lon + '&travelmode=driving';

  let leaf = null;
  const muatLeaflet = () => window.L ? Promise.resolve() : (leaf ||= new Promise((ok, no) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.css'; document.head.appendChild(css);
    const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/leaflet@1.9.4/dist/leaflet.js'; s.onload = ok;
    s.onerror = () => { leaf = null; s.remove(); css.remove(); no(new Error('Peta gagal dimuat. Cek sinyal internet lalu coba lagi.')); }; document.head.appendChild(s);
  }));

  async function semua(buat) {
    let out = [];
    for (let i = 0; ; i += 1000) { const r = await A().q(buat().range(i, i + 999)); out = out.concat(r); if (r.length < 1000) return out; }
  }

  let bersih = null; // hentikan GPS & hapus peta saat pindah halaman
  async function view(v, parts, params) {
    if (bersih) { bersih(); bersih = null; }
    let bulan = /^\d{4}-\d{2}$/.test(params.get('bulan') || '') ? params.get('bulan') : '', fokus = params.get('fokus') || '';
    if (!bulan && fokus.includes(':')) { // dibuka dari detail temuan → langsung ke bulan temuan itu
      const [sm, id] = fokus.split(':');
      const r = await A().q(A().sb.from('v_peta').select('bulan').eq('sumber', sm).eq('ref_id', id).limit(1)).catch(() => []);
      if (r[0]) bulan = r[0].bulan.slice(0, 7);
    }
    bulan = bulan || bulanIni();
    v.innerHTML = '<div class="page-head"><h1>Peta temuan</h1></div><div class="peta-bar">' +
      '<button class="btn sm" id="pbKiri" aria-label="Bulan sebelumnya">‹</button><input type="month" id="pbln" value="' + bulan + '" max="' + bulanIni() + '"><button class="btn sm" id="pbKanan" aria-label="Bulan berikutnya"' + (bulan >= bulanIni() ? ' disabled' : '') + '>›</button>' +
      '<button class="btn sm primary" id="pgps">📍 Lokasi saya</button></div>' +
      '<div class="peta-chips" id="pchips">' + Object.entries(SUMBER).map(([k, s]) => '<label class="pc"><input type="checkbox" data-s="' + k + '" checked><span><i class="pin-mini">' + s.h + '</i> ' + s.nama + ' <b data-n="' + k + '">0</b></span></label>').join('') +
      '<select id="pstat"><option value="">Semua status</option><option value="buka">Belum closing</option><option value="tutup">Closed</option></select></div>' +
      '<div id="petamap" class="petamap"><div class="loading">Memuat peta…</div></div><div id="pinfo" class="small muted"></div>' +
      '<div class="peta-ket"><span class="pin-mini merah"></span> Belum closing &nbsp; <span class="pin-mini hijau"></span> Closed &nbsp; <span class="muted">· ' + namaBulan(bulan) + '</span> <b id="pjml"></b></div>' +
      '<label class="cek peta-lama" id="plamaW" hidden><input type="checkbox" id="plama"> Tampilkan juga <b id="plamaN">0</b> temuan belum closing dari bulan sebelumnya</label>' +
      '<h3 class="peta-h">Belum closing <small class="muted" id="pural"></small></h3><div id="plist"></div>';
    const ke = ym => { location.hash = '#/peta?bulan=' + ym; };
    $('#pbKiri').onclick = () => ke(geser(bulan, -1)); $('#pbKanan').onclick = () => ke(geser(bulan, 1));
    $('#pbln').onchange = e => e.target.value && ke(e.target.value);

    try { await muatLeaflet(); } catch (e) { $('#petamap').innerHTML = '<div class="note err">' + esc(A().errMsg(e)) + '</div>'; return; }
    const L = window.L, el = $('#petamap'); el.innerHTML = '';
    const map = L.map(el, { zoomControl: true, preferCanvas: true }).setView(WAIT, 11);
    const citra = L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 19, attribution: 'Tiles © Esri' });
    const jalan = L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' });
    citra.addTo(map); L.control.layers({ 'Citra satelit': citra, 'Peta jalan': jalan }, null, { position: 'topright' }).addTo(map);
    const lapis = L.layerGroup().addTo(map), markers = new Map();
    let me = null, watch = null, meLayer = null, garis = null, data = [], lama = [], dipilih = null;

    const ikon = x => L.divIcon({ className: 'pin-wrap', html: '<span class="pin ' + (x.selesai ? 'hijau' : 'merah') + '"><b>' + SUMBER[x.sumber].h + '</b></span>', iconSize: [30, 30], iconAnchor: [15, 15], popupAnchor: [0, -14] });
    const jarakKe = x => me ? jarakM(me.lat, me.lon, x.lat, x.lon) : null;
    const infoJarak = x => { const j = jarakKe(x); return j == null ? '<span class="muted">Aktifkan 📍 Lokasi saya untuk melihat jarak</span>' : '📏 <b>' + fmtJarak(j) + '</b> ke arah ' + arah(me.lat, me.lon, x.lat, x.lon); };
    const popup = x => '<div class="pp"><div class="pp-h"><span class="badge ' + (x.selesai ? 'ok">Closed' : 'st-dicabut">Belum closing') + '</span> <span class="badge">' + SUMBER[x.sumber].nama + '</span></div>' +
      '<b>' + esc(x.judul) + '</b><div class="pp-img" data-foto="' + esc(x.foto_path || '') + '" data-b="' + esc(x.foto_bucket || '') + '"></div>' +
      '<div class="clamp3 small">' + esc(x.deskripsi || '') + '</div><div class="small muted">' + esc(x.area || '') + ' · ' + esc(x.nomor || '') + '<br>' + A().tgl(x.tgl) + (x.akurasi ? ' · GPS ±' + Math.round(x.akurasi) + ' m' : '') + '</div>' +
      '<div class="pp-j small" data-j>' + infoJarak(x) + '</div><div class="pp-a"><a class="btn sm primary" href="#' + esc(x.href) + '">Buka detail</a> <a class="btn sm" target="_blank" rel="noopener" href="' + navUrl(x) + '">🧭 Navigasi</a></div></div>';

    function gambarGaris(x) {
      if (garis) { map.removeLayer(garis); garis = null; }
      if (me && x) garis = L.polyline([[me.lat, me.lon], [x.lat, x.lon]], { color: '#fff', weight: 3, dashArray: '6 8', opacity: .9 }).addTo(map);
    }
    function pasang(daftar) {
      lapis.clearLayers(); markers.clear();
      daftar.forEach(x => {
        const m = L.marker([x.lat, x.lon], { icon: ikon(x), title: x.judul }).addTo(lapis).bindPopup(() => popup(x), { maxWidth: 270, minWidth: 230 });
        m.on('popupopen', async e => {
          dipilih = x; gambarGaris(x);
          const box = $('.pp-img', e.popup.getElement()); const p = box?.dataset.foto;
          if (p) { try { const u = (await A().fotoUrls([p], box.dataset.b))[p]; if (u && box.isConnected) box.innerHTML = '<img src="' + esc(u) + '" alt="" loading="lazy">'; } catch (er) { } }
        });
        m.on('popupclose', () => { if (dipilih === x) { dipilih = null; gambarGaris(null); } });
        markers.set(key(x), m);
      });
    }
    const tampilan = () => {
      const aktif = new Set($$('#pchips [data-s]:checked').map(c => c.dataset.s)), st = $('#pstat').value;
      return [...data, ...($('#plama') && $('#plama').checked ? lama : [])].filter(x => aktif.has(x.sumber) && (!st || (st === 'buka') === !x.selesai));
    };
    function gambar() {
      const list = tampilan(); pasang(list);
      Object.keys(SUMBER).forEach(k => { const n = $('[data-n="' + k + '"]'); if (n) n.textContent = [...data, ...lama].filter(x => x.sumber === k).length; });
      const buka = list.filter(x => !x.selesai).length;
      $('#pjml').textContent = '· ' + list.length + ' titik (' + buka + ' merah, ' + (list.length - buka) + ' hijau)';
      daftar(list);
    }
    function daftar(list) {
      const buka = list.filter(x => !x.selesai).map(x => ({ x, j: jarakKe(x) })).sort((a, b) => me ? a.j - b.j : new Date(b.x.tgl) - new Date(a.x.tgl)).slice(0, 40);
      $('#pural').textContent = me ? '· diurutkan dari yang terdekat' : '· terbaru dulu';
      $('#plist').innerHTML = buka.length ? '<div class="mp-list">' + buka.map(({ x, j }) => '<div class="mp-row peta-row" data-k="' + esc(key(x)) + '"><span class="pin-mini merah">' + SUMBER[x.sumber].h + '</span><span class="mp-main"><b class="clamp2">' + esc(x.judul) + '</b><small class="muted">' + esc(x.area || '') + ' · ' + SUMBER[x.sumber].nama + ' · ' + A().tgl(x.tgl) + '</small></span>' +
        '<span class="mp-side">' + (j != null ? '<b>' + fmtJarak(j) + '</b>' : '') + '<a class="btn sm" target="_blank" rel="noopener" href="' + navUrl(x) + '" aria-label="Navigasi">🧭</a></span></div>').join('') + '</div>' : '<div class="empty">Tidak ada temuan yang belum closing pada tampilan ini.</div>';
      $$('.peta-row', $('#plist')).forEach(r => r.onclick = e => { if (e.target.closest('a')) return; const m = markers.get(r.dataset.k); if (m) { window.scrollTo({ top: el.offsetTop - 70, behavior: 'smooth' }); map.flyTo(m.getLatLng(), Math.max(map.getZoom(), 17), { duration: .6 }); setTimeout(() => m.openPopup(), 650); } });
    }
    const pas = () => { const p = tampilan().map(x => [x.lat, x.lon]); if (p.length) map.fitBounds(L.latLngBounds(p).pad(.25), { maxZoom: 17 }); };

    // GPS
    const gpsBtn = $('#pgps');
    function gpsMati() { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; if (meLayer) { map.removeLayer(meLayer); meLayer = null; } me = null; gambarGaris(null); gpsBtn.classList.add('primary'); gpsBtn.textContent = '📍 Lokasi saya'; $('#pinfo').textContent = ''; daftar(tampilan()); }
    gpsBtn.onclick = () => {
      if (watch != null) return gpsMati();
      if (!navigator.geolocation) return A().toast('HP / browser tidak mendukung GPS', 'err');
      gpsBtn.textContent = 'Mencari GPS… (ketuk untuk berhenti)'; let pertama = true;
      watch = navigator.geolocation.watchPosition(p => {
        me = { lat: p.coords.latitude, lon: p.coords.longitude, akurasi: Math.round(p.coords.accuracy) };
        if (meLayer) map.removeLayer(meLayer);
        meLayer = L.layerGroup([L.circle([me.lat, me.lon], { radius: Math.max(me.akurasi, 5), color: '#1a73e8', weight: 1, fillOpacity: .12 }), L.circleMarker([me.lat, me.lon], { radius: 8, color: '#fff', weight: 3, fillColor: '#1a73e8', fillOpacity: 1 })]).addTo(map);
        gpsBtn.classList.remove('primary'); gpsBtn.textContent = '📍 GPS aktif ±' + me.akurasi + ' m (ketuk untuk berhenti)';
        if (pertama) { pertama = false; const t = tampilan().filter(x => !x.selesai).sort((a, b) => jarakKe(a) - jarakKe(b))[0]; map.fitBounds(L.latLngBounds([[me.lat, me.lon]].concat(t ? [[t.lat, t.lon]] : [])).pad(.4), { maxZoom: 17 }); }
        $('#pinfo').textContent = 'Posisi Anda ' + me.lat.toFixed(5) + ', ' + me.lon.toFixed(5) + ' ±' + me.akurasi + ' m';
        if (dipilih) { gambarGaris(dipilih); const j = $('[data-j]'); if (j) j.innerHTML = infoJarak(dipilih); }
        daftar(tampilan());
      }, e => { gpsMati(); A().toast(e.code === 1 ? 'Izin lokasi ditolak — izinkan Lokasi untuk aplikasi ini di pengaturan browser/HP' : 'GPS belum dapat sinyal. Pindah ke tempat terbuka', 'err'); }, { enableHighAccuracy: true, maximumAge: 2000, timeout: 30000 });
    };
    const limpa = () => { if (watch != null) navigator.geolocation.clearWatch(watch); watch = null; try { map.remove(); } catch (e) { } };
    bersih = limpa; // tiap tampilan hanya membersihkan petanya sendiri
    addEventListener('hashchange', () => { limpa(); if (bersih === limpa) bersih = null; }, { once: true });

    // data bulan ini (+ opsi yang belum closing dari bulan sebelumnya)
    const awal = bulan + '-01';
    try {
      data = await semua(() => A().sb.from('v_peta').select('*').eq('bulan', awal).order('tgl', { ascending: false }).order('ref_id'));
      const { count } = await A().sb.from('v_peta').select('ref_id', { count: 'exact', head: true }).lt('bulan', awal).eq('selesai', false);
      if (count) { $('#plamaW').hidden = false; $('#plamaN').textContent = count; }
    } catch (e) { $('#pinfo').innerHTML = '<span class="err">' + esc(A().errMsg(e)) + '</span>'; return; }
    $('#plama').onchange = async e => {
      if (e.target.checked && !lama.length) { try { lama = await semua(() => A().sb.from('v_peta').select('*').lt('bulan', awal).eq('selesai', false).order('tgl', { ascending: false }).order('ref_id')); } catch (er) { A().toast(A().errMsg(er), 'err'); e.target.checked = false; return; } }
      gambar(); pas();
    };
    $$('#pchips input, #pstat').forEach(c => c.onchange = () => { gambar(); });
    gambar(); setTimeout(() => map.invalidateSize(), 50);
    const m = fokus && markers.get(fokus);
    if (m) { map.setView(m.getLatLng(), 18); setTimeout(() => m.openPopup(), 300); }
    else if (data.length) pas();
    else $('#pinfo').textContent = 'Belum ada temuan ber-GPS pada ' + namaBulan(bulan) + '.';
  }

  window.Peta = { view };
})();

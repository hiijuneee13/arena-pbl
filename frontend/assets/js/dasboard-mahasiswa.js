/* =====================================================================
   dasboard-mahasiswa.js - Wizard 5 Langkah & Riwayat Pengajuan
   Fitur Lengkap:
- Multi-Tempat (Gedung Utuh vs Ruangan)
- Multi-Hari (Tanggal Mulai s/d Tanggal Selesai)
- Penanggung Jawab Acara (Nama, NIM & No HP/WA)
- Versioning Proposal & Alur Lanjut dari Tahap Peminta Revisi
- QR Code Resmi saat Disetujui
- Pemilihan Gedung Interaktif via Peta PostGIS (Leaflet)
   ===================================================================== */
(function () {
  'use strict';

  const user = Auth.requireRole(['Mahasiswa']);
  if (!user) return;
  const shell = Shell.mount({ title: 'Ajukan Peminjaman' });
  const esc = UI.esc;
  const $ = (id) => document.getElementById(id);
  const val = (id) => ($(id) ? $(id).value.trim() : '');

  /* ---- Template surat peminjaman tempat ---- */
  const org = user.organisasi || { nama_organisasi: 'Organisasi belum terdaftar', tipe: '' };
  $('tpl-title').textContent = `Surat Peminjaman Tempat - ${org.nama_organisasi.split(' - ')[0]}`;
  $('f-org').value = org.nama_organisasi + (org.tipe ? ` (${org.tipe})` : '');
  $('f-pemohon').value = `${user.nama} (${user.email})`;

  const todayYmd = API.ymd(new Date());
  $('f-mulai').value = '08:00';
  $('f-selesai').value = '17:00';

  /* ---- Helper Sinkronisasi Peta PostGIS ---- */
  function muatPetaGedung() {
    if (typeof PetaReservasi === 'undefined') return;
    const tglM = val('f-tgl-mulai') || todayYmd;
    const tglS = val('f-tgl-selesai') || tglM;
    const jM   = val('f-mulai') || '08:00';
    const jS   = val('f-selesai') || '17:00';
    PetaReservasi.muatData(`${tglM} ${jM}:00`, `${tglS} ${jS}:00`);
  }

  /* ---- State wizard ---- */
  const STEPS = ['Unduh Surat Peminjaman', 'Data Kegiatan', 'Gedung & Jadwal', 'Upload Proposal', 'Konfirmasi'];
  const form = { gedung: null, lantai: null, ruangan: [], fasilitas: [], file: null };
<<<<<<< HEAD
=======
  // lantai: null = belum dipilih | UTUH = "Seluruh Lantai" (gedung utuh) | 'Lantai N'; ruangan kosong + lantai UTUH = Gedung Utuh
>>>>>>> be0f5d99977c50010095fae886ab69b39d5067ab
  let step = 1, gedungList = [], sending = false;
  let activeRevisiId = null;

  /* Stepper 1-5: tersembunyi di Langkah 1, tampil di Langkah 2-5; status active/done/garis ikut langkah aktif */
  function updateStepper(n) {
    const bar = $('stepper');
    if (!bar) return;
    if (n === 1) { bar.hidden = true; return; }
    bar.hidden = false;
    bar.querySelectorAll('.step').forEach((el) => {
      const i = +el.dataset.goto;
      el.classList.toggle('active', i === n);
      el.classList.toggle('done', i < n);
      if (i === n) el.setAttribute('aria-current', 'step'); else el.removeAttribute('aria-current');
    });
    bar.querySelectorAll('.step-line').forEach((el, idx) => el.classList.toggle('filled', idx + 1 < n));
  }

  function go(n) {
    step = n;
    document.querySelectorAll('.step-panel').forEach((p) => p.classList.toggle('active', +p.dataset.step === n));
    updateStepper(n);
    $('btn-back').style.visibility = n === 1 ? 'hidden' : 'visible';
    $('btn-next').textContent = n === 5 ? 'Kirim Pengajuan >' : 'Lanjut >';

    if (n === 3 && typeof PetaReservasi !== 'undefined') {
      PetaReservasi.refreshUkuran();
      muatPetaGedung();
    }
    if (n === 5) renderConfirm();
  }

  /* ---- Kalender (Flatpickr) ---- */
  let tglPenuh = new Set(), tglSebagian = new Set();
  let fpMulai = null, fpSelesai = null;

  const geserHari = (ymd, n) => { const d = new Date(ymd + 'T00:00:00'); d.setDate(d.getDate() + n); return API.ymd(d); };

  if (typeof flatpickr === 'function') {
    if (flatpickr.l10ns && flatpickr.l10ns.id) flatpickr.localize(flatpickr.l10ns.id);
    const dasar = () => ({
      dateFormat: 'Y-m-d', altInput: true, altFormat: 'j F Y', allowInput: false, disableMobile: true, minDate: 'today',
      disable: [(d) => tglPenuh.has(API.ymd(d))],
      onDayCreate: (_d, _s, fp, el) => {
        const y = API.ymd(el.dateObj);
        if (tglPenuh.has(y)) { el.classList.add('hari-penuh'); el.title = 'Sudah penuh / terpesan'; }
        else if (tglSebagian.has(y)) { el.classList.add('hari-sebagian'); el.title = 'Sebagian jam sudah terisi'; }
      }
    });
    fpMulai = flatpickr('#f-tgl-mulai', Object.assign(dasar(), { defaultDate: todayYmd }));
    fpSelesai = flatpickr('#f-tgl-selesai', Object.assign(dasar(), { defaultDate: todayYmd }));
  } else {
    ['f-tgl-mulai', 'f-tgl-selesai'].forEach((id) => { $(id).type = 'date'; $(id).min = todayYmd; $(id).value = todayYmd; });
  }

  function setTgl(which, ymd) {
    const fp = which === 'mulai' ? fpMulai : fpSelesai;
    if (fp) fp.setDate(ymd, false); else $(which === 'mulai' ? 'f-tgl-mulai' : 'f-tgl-selesai').value = ymd;
  }

  function aturBatasSelesai() {
    const m = val('f-tgl-mulai');
    const berikut = m ? [...tglPenuh].filter((d) => d > m).sort()[0] : null;
    const maks = berikut ? geserHari(berikut, -1) : '';
    if (fpSelesai) { fpSelesai.set('minDate', m || 'today'); fpSelesai.set('maxDate', maks || null); }
    else if (m) { $('f-tgl-selesai').min = m; if (maks) $('f-tgl-selesai').max = maks; else $('f-tgl-selesai').removeAttribute('max'); }
    return maks;
  }

  function rapikanTanggal() {
    const maks = aturBatasSelesai();
    const m = val('f-tgl-mulai'), sel = val('f-tgl-selesai');
    if (!sel || sel < m || (maks && sel > maks)) setTgl('selesai', m);
  }

  function terapkanTanggal() {
    if (fpMulai) { fpMulai.redraw(); fpSelesai.redraw(); }
    const m = val('f-tgl-mulai');
    if (m && tglPenuh.has(m)) {
      let n = m, i = 0;
      do { n = geserHari(n, 1); } while (tglPenuh.has(n) && ++i < 400);
      setTgl('mulai', n);
      UI.toast(`Tanggal ${UI.fmtTgl(m)} sudah penuh untuk pilihan ini. Tanggal dialihkan ke ${UI.fmtTgl(n)}.`, '');
    }
    rapikanTanggal();
    refreshHint();
  }

  let kunciTanggal = '', seqTanggal = 0;
  async function muatTanggal(paksa) {
    if (!tempatSiap()) {
      if (tglPenuh.size || tglSebagian.size) {
        tglPenuh = new Set(); tglSebagian = new Set(); kunciTanggal = '';
        if (fpMulai) { fpMulai.redraw(); fpSelesai.redraw(); }
      }
      return;
    }
    const ids = form.ruangan.map((r) => r.id_ruangan);
    const kunci = form.gedung.id_gedung + '|' + ids.join(',');
    if (!paksa && kunci === kunciTanggal) return;
    kunciTanggal = kunci;
    const seq = ++seqTanggal;
    const res = await API.tanggalTerpesan(form.gedung.id_gedung, ids);
    if (seq !== seqTanggal) return;
    if (res.status !== 'success') { kunciTanggal = ''; return; }
    tglPenuh = new Set(res.data.tanggal_penuh || []);
    tglSebagian = new Set(res.data.tanggal_sebagian || []);
    terapkanTanggal();
  }

  /* ---- Pilihan Bertingkat: Gedung -> Lantai -> Ruangan & Fasilitas ---- */
  const UTUH = 'Seluruh Lantai (Gedung Utuh)';
  const LAPANGAN = '__lapangan__';
  const POLA_LAPANGAN = /^\s*lapangan\b|\b(futsal|voli|volley|mini\s*soccer|upacara)\b/i;
  const adalahLapangan = (g) => {
    const tipe = normal([g.tipe, g.tipe_gedung, g.jenis, g.jenis_gedung, g.kategori].filter(Boolean).join(' '));
    if (tipe) return tipe.includes('lapangan');
    const adaLantai = (g.ruangan || []).some((r) => r.lantai && r.lantai !== '-');
    return POLA_LAPANGAN.test(g.nama_gedung || '') && !adaLantai;
  };
  const ruanganGedung = () => (form.gedung && form.gedung.ruangan) || [];
  const tanpaRuangan = () => form.lantai === UTUH || (form.lantai === LAPANGAN && !ruanganGedung().length);
  const labelGedung = (g) => g.nama_gedung;
  const fasilitasCache = new Map();
  const nomorLantai = (l) => (l === '-' ? '-' : String(parseInt(String(l).replace(/\D/g, ''), 10)));
  async function muatFasilitas(g) {
    if (!fasilitasCache.has(g.id_gedung)) {
      const res = await API.fasilitasGedung(g.id_gedung);
      fasilitasCache.set(g.id_gedung, res.status === 'success' ? res.data : { per_lantai: {}, umum: [] });
    }
    return fasilitasCache.get(g.id_gedung);
  }
  const fasilitasLantai = (data, lantai) => [...((data.per_lantai || {})[nomorLantai(lantai)] || []), ...(data.umum || [])];
  let ruanganUI = null;
  let ddGedung = null;

  const normal = (t) => String(t == null ? '' : t).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();

  function dropdownCari({ id, placeholder, items, onSelect }) {
    const el = document.createElement('div');
    el.className = 'sdd';
    el.innerHTML = '<input class="input sdd-input" type="text" role="combobox" aria-autocomplete="list" aria-expanded="false" autocomplete="off" spellcheck="false">'
      + '<svg class="sdd-caret" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>'
      + '<ul class="sdd-menu" role="listbox"></ul>';
    const input = el.querySelector('input');
    const menu = el.querySelector('ul');
    const listId = id + '-list';
    input.id = id;
    input.placeholder = placeholder;
    input.setAttribute('aria-controls', listId);
    menu.id = listId;

    const data = items.map((it) => ({ ...it, kunci: it.cari.map(normal).filter(Boolean) }));
    let terpilih = null, tampil = [], aktif = -1;

    const skor = (it, q) => {
      const [nama, kode] = [normal(it.label), normal(it.kode)];
      if (kode === q) return 0;
      if (kode.startsWith(q)) return 1;
      if (nama.startsWith(q)) return 2;
      if (nama.split(/[\s\-_/&,.()]+/).some((w) => w.startsWith(q))) return 3;
      if (nama.includes(q) || kode.includes(q)) return 4;
      if (it.kunci.some((k) => k.includes(q))) return 5;
      return -1;
    };

    function render() {
      const q = normal(input.value);
      const cari = q && !(terpilih && input.value === terpilih.label);
      tampil = cari
        ? data.map((it) => ({ it, sk: skor(it, q) })).filter((x) => x.sk >= 0).sort((a, b) => a.sk - b.sk).map((x) => x.it)
        : data;
      aktif = -1;
      menu.innerHTML = tampil.length
        ? tampil.map((it, i) => `<li role="option" id="${listId}-${i}" data-i="${i}" class="${terpilih && terpilih.value === it.value ? 'sel' : ''}">`
          + `<span class="sdd-nama">${esc(it.label)}</span>${it.kode ? `<span class="sdd-kode">${esc(it.kode)}</span>` : ''}</li>`).join('')
        : '<li class="sdd-kosong" role="presentation">Gedung tidak ditemukan</li>';
      input.removeAttribute('aria-activedescendant');
      const sel = menu.querySelector('li.sel');
      if (sel && !cari) menu.scrollTop = sel.offsetTop - menu.clientHeight / 2 + sel.offsetHeight / 2;
      else menu.scrollTop = 0;
    }

    function buka() {
      if (el.classList.contains('open')) return;
      document.querySelectorAll('.sdd.open').forEach((d) => d !== el && d.dispatchEvent(new Event('sdd-tutup')));
      render();
      const r = el.getBoundingClientRect();
      const bawah = window.innerHeight - r.bottom, atas = r.top;
      el.classList.toggle('up', bawah < 260 && atas > bawah);
      el.classList.add('open');
      input.setAttribute('aria-expanded', 'true');
    }

    function tutup() {
      el.classList.remove('open');
      input.setAttribute('aria-expanded', 'false');
      input.value = terpilih ? terpilih.label : '';
    }

    function setAktif(i) {
      const li = menu.querySelectorAll('li[role="option"]');
      if (!li.length) return;
      aktif = (i + li.length) % li.length;
      li.forEach((x, n) => x.classList.toggle('hover', n === aktif));
      li[aktif].scrollIntoView({ block: 'nearest' });
      input.setAttribute('aria-activedescendant', li[aktif].id);
    }

    function pilih(it, diam) {
      terpilih = it;
      input.value = it ? it.label : '';
      el.classList.remove('open');
      input.setAttribute('aria-expanded', 'false');
      if (!diam && it) onSelect(it.value);
    }

    input.addEventListener('focus', () => { input.select(); buka(); });
    input.addEventListener('click', buka);
    input.addEventListener('input', () => { if (!el.classList.contains('open')) buka(); render(); });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') { e.preventDefault(); buka(); setAktif(aktif + 1); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); buka(); setAktif(aktif - 1); }
      else if (e.key === 'Enter' && el.classList.contains('open')) {
        e.preventDefault();
        const dicari = normal(input.value) && !(terpilih && input.value === terpilih.label);
        const idx = aktif >= 0 ? aktif : (dicari ? 0 : -1);
        if (tampil[idx]) pilih(tampil[idx]);
      }
      else if (e.key === 'Escape' || e.key === 'Tab') { tutup(); }
    });
    menu.addEventListener('mousedown', (e) => e.preventDefault());
    menu.addEventListener('click', (e) => {
      const li = e.target.closest('li[data-i]');
      if (li) { pilih(tampil[+li.dataset.i]); input.blur(); }
    });
    el.querySelector('.sdd-caret').addEventListener('mousedown', (e) => {
      e.preventDefault();
      if (el.classList.contains('open')) { tutup(); input.blur(); } else input.focus();
    });
    el.addEventListener('sdd-tutup', tutup);
    document.addEventListener('mousedown', (e) => { if (!el.contains(e.target) && el.classList.contains('open')) tutup(); });
    document.addEventListener('touchstart', (e) => { if (!el.contains(e.target) && el.classList.contains('open')) tutup(); }, { passive: true });

    return {
      el,
      set(value) { pilih(data.find((it) => it.value === value) || null, true); },
      reset() { pilih(null, true); }
    };
  }

  const tempatSiap = () => !!(form.gedung && form.lantai && (tanpaRuangan() || form.ruangan.length));

  function dropdownMati(teks) {
    const el = document.createElement('div');
    el.className = 'dropdown dd-mati';
    el.innerHTML = `<button type="button" class="dropdown-btn" disabled>${esc(teks)}</button>`;
    return el;
  }

  async function initGedung() {
    const res = await API.listGedungAktif();
    gedungList = res.data || [];
    const boxGedung = $('dd-tempat'); boxGedung.innerHTML = '';

    if (!gedungList.length) {
      boxGedung.innerHTML = '<span class="hint bad">Belum ada gedung yang aktif.</span>';
      $('dd-lantai').innerHTML = ''; $('dd-ruangan').innerHTML = '';
      return;
    }

<<<<<<< HEAD
    ddGedung = dropdownCari({
      id: 'dd-tempat-input',
      placeholder: 'Cari nama atau kode gedung...',
      items: gedungList.map((g) => ({ value: g.id_gedung, label: labelGedung(g), kode: g.kode_gedung || '', cari: [g.nama_gedung, g.kode_gedung, g.lokasi] })),
      onSelect: (id) => pilihGedung(gedungList.find((g) => g.id_gedung === id) || null)
    });
    boxGedung.appendChild(ddGedung.el);
=======
    boxGedung.appendChild(UI.dropdown({
      label: 'Pilih gedung',
      items: gedungList.map(labelGedung),
      onSelect: (v) => pilihGedung(gedungList.find((g) => labelGedung(g) === v) || null)
    }));
>>>>>>> be0f5d99977c50010095fae886ab69b39d5067ab
    pilihGedung(null);
  }

  // Dipanggil dari PetaReservasi saat user klik "Pilih Lokasi Ini" di popup peta
  window.pilihGedungDariPeta = (gedungId) => {
    const g = gedungList.find((x) => Number(x.id_gedung) === Number(gedungId)) || null;
    if (!g) {
      UI.toast('Gedung tidak ditemukan dalam daftar gedung aktif.', 'bad');
      return;
    }
    if (ddGedung) ddGedung.set(g.id_gedung);

    pilihGedung(g);
    UI.toast(`Lokasi dipilih: ${g.nama_gedung}`, 'ok');
  };

  function pilihGedung(g) {
    form.gedung = g; form.lantai = null; form.ruangan = []; form.fasilitas = [];
    ruanganUI = null;
    $('chip-terpilih').innerHTML = '';
    if (typeof PetaReservasi !== 'undefined') {
      PetaReservasi.sorotGedung(g ? Number(g.id_gedung) : null);
    }
    const lapangan = !!g && adalahLapangan(g);
    if (g && !lapangan) muatFasilitas(g);
    $('info-gedung').textContent = g
      ? `${g.lokasi} • Jam Operasional: ${g.jam_operasional} ${g.wajib_proposal ? '• Proposal Wajib' : '• Proposal Opsional'}`
      : '';
    const boxLantai = $('dd-lantai');
    boxLantai.innerHTML = '';
    if (lapangan) {
      boxLantai.appendChild(dropdownMati('Tidak berlaku untuk lapangan'));
      $('info-lantai').textContent = 'Lapangan tidak memiliki lantai; area lapangan dipilih otomatis.';
      pilihLantai(g, LAPANGAN, []);
      return;
    }
    if (!g) {
      boxLantai.appendChild(dropdownMati('Pilih gedung terlebih dahulu'));
      $('info-lantai').textContent = '';
      renderPanelKosong('Pilih gedung dan lantai terlebih dahulu.');
      refreshHint();
      return;
    }

    const lantaiList = [...new Set((g.ruangan || []).map((r) => r.lantai || '-'))]
      .sort((x, y) => (parseInt(x.replace(/\D/g, ''), 10) || 0) - (parseInt(y.replace(/\D/g, ''), 10) || 0));
    const labelLantai = (l) => (l === '-' ? 'Area Umum (Tanpa Lantai)' : l);
    const kembali = (v) => (v === UTUH ? UTUH : lantaiList.find((l) => labelLantai(l) === v));

    boxLantai.appendChild(UI.dropdown({
      label: 'Pilih lantai',
      items: [UTUH, ...lantaiList.map(labelLantai)],
      onSelect: (v) => pilihLantai(g, kembali(v), lantaiList)
    }));
    $('info-lantai').textContent = lantaiList.length ? `${lantaiList.length} lantai tersedia` : 'Gedung ini belum punya ruangan terdaftar; gunakan Seluruh Lantai (Gedung Utuh).';
    renderPanelKosong('Pilih lantai terlebih dahulu.');
    refreshHint();
  }

  function renderPanelKosong(teks) {
    $('dd-ruangan').innerHTML = `<div class="pilih-panel pilih-mati">${esc(teks)}</div>`;
    $('info-ruangan').textContent = '';
    ruanganUI = null;
  }

  async function pilihLantai(g, lantai, lantaiList) {
    form.lantai = lantai; form.ruangan = []; form.fasilitas = []; ruanganUI = null;
    $('chip-terpilih').innerHTML = '';
    const box = $('dd-ruangan');

    const lapangan = lantai === LAPANGAN;
    if (lapangan && !(g.ruangan || []).length) {
      box.innerHTML = '<div class="pilih-panel pilih-utuh"><b>Area Lapangan</b><span>Seluruh area lapangan ini otomatis dipinjam.</span></div>';
      $('info-ruangan').textContent = 'Area lapangan terpilih otomatis.';
      refreshHint();
      return;
    }

    if (lantai === UTUH) {
      box.innerHTML = '<div class="pilih-panel pilih-utuh"><b>Gedung Utuh</b><span>Seluruh lantai, ruangan, dan fasilitas gedung ini (termasuk toilet) ikut dipinjam.</span></div>';
      $('info-ruangan').textContent = 'Menyewa keseluruhan gedung untuk acara besar.';
      refreshHint();
      return;
    }

<<<<<<< HEAD
    const rList = lapangan ? (g.ruangan || []) : (g.ruangan || []).filter((r) => (r.lantai || '-') === lantai);
    const dataFas = lapangan ? { per_lantai: {}, umum: [] } : await muatFasilitas(g);
    if (form.gedung !== g || form.lantai !== lantai) return;
    const fList = lapangan ? [] : fasilitasLantai(dataFas, lantai);
    const rTerpilih = new Set(lapangan ? rList.map((r) => String(r.id_ruangan)) : []), fTerpilih = new Set();
=======
    const rList = (g.ruangan || []).filter((r) => (r.lantai || '-') === lantai);
    const dataFas = await muatFasilitas(g);
    if (form.gedung !== g || form.lantai !== lantai) return;     // pilihan berubah selagi menunggu data
    const fList = fasilitasLantai(dataFas, lantai);
    const rTerpilih = new Set(), fTerpilih = new Set();
>>>>>>> be0f5d99977c50010095fae886ab69b39d5067ab

    const opsi = (atribut, judul, meta, sub) => `<li class="pilih-row"><label class="dd-opt"><input type="checkbox" ${atribut}>`
      + `<span class="dd-txt"><b>${esc(judul)}</b>${sub ? `<small>${esc(sub)}</small>` : ''}</span>`
      + `<span class="dd-meta">${meta ? esc(meta) : ''}</span>`
      + `<span class="dd-status"><em class="dd-tag dd-tag-terisi" hidden>Terisi</em><em class="dd-tag dd-tag-ok" hidden>Tersedia</em></span></label></li>`;
    const subRuangan = (r) => (Number(r.kapasitas) > 0 ? `Kapasitas ${r.kapasitas}` : '');

    const el = document.createElement('div');
    el.className = 'pilih-panel dd-multi';
    el.innerHTML = '<ul class="pilih-list">'
      + (lapangan ? '' : opsi('data-all', 'Seluruh Ruangan & Fasilitas di Lantai Ini', '', 'Pilih semua ruangan dan fasilitas (termasuk toilet) sekaligus'))
      + `<li class="pilih-grup">${lapangan ? 'Area Lapangan' : 'Ruangan'}</li>`
      + (rList.length ? rList.map((r) => opsi(`data-room value="${esc(r.id_ruangan)}"`, r.kode_ruangan, subRuangan(r))).join('') : '<li class="pilih-kosong">Belum ada ruangan terdaftar di lantai ini.</li>')
      + (lapangan ? '' : '<li class="pilih-grup">Fasilitas Tambahan</li>'
      + (fList.length ? fList.map((f) => opsi(`data-fas value="${esc(f.id)}"${f.terikat_lokasi ? ' data-terikat="1"' : ''}`, f.nama, f.jenis === 'toilet' ? 'Toilet lantai ini' : '')).join('') : '<li class="pilih-kosong">Belum ada fasilitas terdaftar.</li>'))
      + '</ul>';
    const menu = el.querySelector('.pilih-list');
    const cbAll = menu.querySelector('input[data-all]');
    const cbRuang = [...menu.querySelectorAll('input[data-room]')];
    const cbFas = [...menu.querySelectorAll('input[data-fas]')];

    function sync(tanpaHint) {
      form.ruangan = rList.filter((r) => rTerpilih.has(String(r.id_ruangan)));
      form.fasilitas = fList.filter((f) => fTerpilih.has(String(f.id)));
      cbRuang.forEach((c) => { c.checked = rTerpilih.has(c.value); c.closest('li').classList.toggle('sel', c.checked); });
      cbFas.forEach((c) => { c.checked = fTerpilih.has(c.value); c.closest('li').classList.toggle('sel', c.checked); });
      const semua = rList.length > 0 && rTerpilih.size === rList.length && fTerpilih.size === fList.length;
      if (cbAll) {
        cbAll.checked = semua;
        cbAll.closest('li').classList.toggle('sel', semua);
      }
      $('chip-terpilih').innerHTML = [...form.ruangan.map((r) => r.kode_ruangan), ...form.fasilitas.map((f) => f.nama)]
        .map((n) => `<span class="chip">${esc(n)}</span>`).join('');
      const kapasitas = form.ruangan.reduce((n, r) => n + (Number(r.kapasitas) || 0), 0);
      $('info-ruangan').textContent = lapangan
        ? (form.ruangan.length ? `${form.ruangan.length} area lapangan dipilih otomatis${kapasitas ? ` • Total kapasitas ${kapasitas}` : ''}` : 'Pilih minimal satu area lapangan.')
        : (form.ruangan.length || form.fasilitas.length)
          ? `${form.ruangan.length} ruangan, ${form.fasilitas.length} fasilitas dipilih${kapasitas ? ` • Total kapasitas ${kapasitas}` : ''}`
          : 'Pilih minimal satu ruangan.';
      if (!tanpaHint) refreshHint();
    }

    menu.addEventListener('change', (e) => {
      const c = e.target;
      if (c === cbAll) {
        rTerpilih.clear(); fTerpilih.clear();
        if (c.checked) { rList.forEach((r) => rTerpilih.add(String(r.id_ruangan))); fList.forEach((f) => fTerpilih.add(String(f.id))); }
      } else {
        const set = c.hasAttribute('data-fas') ? fTerpilih : rTerpilih;
        if (c.checked) set.add(c.value); else set.delete(c.value);
      }
      sync();
    });

    ruanganUI = {
      setTersedia(daftar, bentrokFasilitas) {
        const peta = new Map((daftar || []).map((x) => [String(x.id_ruangan), x.tersedia]));
        const tandai = (c, status) => {
          const lb = c.closest('label');
          lb.querySelector('.dd-tag-terisi').hidden = status !== 'terisi';
          lb.querySelector('.dd-tag-ok').hidden = status !== 'ok';
        };
        cbRuang.forEach((c) => { const t = peta.get(c.value); tandai(c, t === false ? 'terisi' : t === true ? 'ok' : null); });
        const terisi = new Set((bentrokFasilitas || []).flatMap((b) => (b.fasilitas || []).map((f) => String(f.id))));
        cbFas.forEach((c) => tandai(c, terisi.has(c.value) ? 'terisi' : c.hasAttribute('data-terikat') ? 'ok' : null));
      }
    };

    box.innerHTML = '';
    box.appendChild(el);
    sync(true);
    refreshHint();
  }

  /* ---- Tampilan lokasi terstruktur ---- */
  const labelLantai = (l) => (!l ? '-' : l === LAPANGAN ? 'Tidak berlaku (lapangan)' : l === '-' ? 'Area Umum' : l);
  const tagLokasi = (t, kelas) => `<span class="tag${kelas ? ' ' + kelas : ''}">${esc(t)}</span>`;
  const isiRuanganFasilitas = (l) => (l.utuh
    ? tagLokasi('Seluruh ruangan & fasilitas gedung (termasuk toilet)', 'tag-utuh')
    : ([...l.ruangan.map((r) => tagLokasi(r)), ...l.fasilitas.map((f) => tagLokasi(f, 'tag-fas'))].join('') || '<span class="muted">-</span>'));

  function susunLokasi(item, fasilitas) {
    const grup = new Map();
    item.forEach((t) => {
      const utuh = t.ruangan === null || t.ruangan === undefined;
      const kunci = utuh ? t.gedung + '|*' : t.gedung + '|' + (t.lantai || '-');
      if (!grup.has(kunci)) grup.set(kunci, { gedung: t.gedung, lantai: utuh ? null : (t.lantai || '-'), utuh, ruangan: [], fasilitas: [] });
      if (!utuh) grup.get(kunci).ruangan.push(t.ruangan);
    });
    const daftar = [...grup.values()].filter((g) => g.utuh || g.ruangan.length);
    (fasilitas || []).forEach((f) => {
      const sasaran = daftar.find((g) => !g.utuh && g.lantai && g.lantai !== '-' && f.includes(g.lantai)) || daftar.find((g) => !g.utuh);
      if (sasaran) sasaran.fasilitas.push(f);
    });
    return daftar;
  }

  const lokasiHtml = (daftar) => (daftar.length
    ? daftar.map((l) => `<dl class="lokasi"><div><dt>Gedung</dt><dd>${esc(l.gedung)}</dd></div>`
      + `<div><dt>Lantai</dt><dd>${esc(l.utuh ? 'Seluruh Lantai' : labelLantai(l.lantai))}</dd></div>`
      + `<div><dt>Ruangan &amp; Fasilitas</dt><dd class="tags">${isiRuanganFasilitas(l)}</dd></div></dl>`).join('')
    : '<span class="muted">-</span>');

  function kelompokJadwal(rows) {
    const peta = new Map();
    rows.forEach((j) => {
      const k = j.id_reservasi + '|' + j.id_gedung;
      if (!peta.has(k)) peta.set(k, Object.assign({}, j, { _item: [] }));
      peta.get(k)._item.push({ gedung: j.nama_gedung, lantai: j.lantai, ruangan: j.id_ruangan ? j.nama_ruangan : null });
    });
    return [...peta.values()].map((j) => { j.lokasi = susunLokasi(j._item, j.fasilitas); delete j._item; return j; });
  }

  /* Pengecekan Ketersediaan & Bentrok */
  const tempatPilihan = () => (form.lantai === LAPANGAN ? form.gedung.nama_gedung : `${form.gedung.nama_gedung}, ${form.lantai === UTUH ? 'Seluruh Lantai' : labelLantai(form.lantai)}`);
  const rincianBentrok = (daftar) => daftar.map((b) => {
    const waktu = `${UI.fmtTgl(b.tgl_acara)}, ${UI.fmtRentang(b.jam_mulai, b.jam_selesai)}`;
    if (form.ruangan.length) return `${tempatPilihan()}: ${(b.ruangan_bentrok || []).join(', ')} sudah terisi oleh "${b.nama_acara}" (${waktu})`;
    return `${form.gedung.nama_gedung} (Gedung Utuh) sudah terisi oleh "${b.nama_acara}"${b.tempat_terpakai ? ` di ${b.tempat_terpakai}` : ''} (${waktu})`;
  }).join('; ');

  const rincianBentrokFasilitas = (daftar) => (daftar || []).map((b) => {
    const dipilih = form.fasilitas.map((f) => String(f.id));
    const sama = (b.fasilitas || []).filter((f) => dipilih.includes(String(f.id))).map((f) => f.nama);
    if (!sama.length) return '';
    return `${form.gedung.nama_gedung}, ${labelLantai(form.lantai)}: ${sama.join(', ')} sudah dipakai oleh "${b.nama_acara}" (${UI.fmtTgl(b.tgl_acara)}, ${UI.fmtRentang(b.jam_mulai, b.jam_selesai)})`;
  }).filter(Boolean).join('; ');

  const pesanBentrok = (d) => [rincianBentrok(d.bentrok || []), rincianBentrokFasilitas(d.bentrok_fasilitas)].filter(Boolean).join('; ');

  const fasilitasCek = () => {
    if (!form.gedung || !form.lantai || form.lantai === UTUH || form.lantai === LAPANGAN) return [];
    const data = fasilitasCache.get(form.gedung.id_gedung);
    const toilet = data ? fasilitasLantai(data, form.lantai).filter((f) => f.terikat_lokasi).map((f) => f.id) : [];
    return [...new Set([...toilet, ...form.fasilitas.map((f) => f.id)])];
  };

  let hintSeq = 0;
  async function refreshHint() {
    const seq = ++hintSeq;
    const hint = $('jadwal-hint');
    muatTanggal();
    muatPetaGedung();

    if (!tempatSiap()) {
      hint.textContent = !form.gedung ? 'Pilih gedung, lantai, dan ruangan untuk melihat ketersediaan & jam operasional.'
        : !form.lantai ? 'Pilih lantai untuk melanjutkan.' : 'Pilih minimal satu ruangan pada lantai ini.';
      hint.className = 'hint';
      return;
    }
    if (!val('f-tgl-mulai')) {
      hint.textContent = 'Pilih tanggal untuk melihat ketersediaan & jam operasional.';
      hint.className = 'hint';
      return;
    }

    const tglMulai = val('f-tgl-mulai');
    const tglSelesai = val('f-tgl-selesai') || tglMulai;
    const jMulai = val('f-mulai');
    const jSelesai = val('f-selesai');

    const res = await API.cekKetersediaan(form.gedung.id_gedung, tglMulai, tglSelesai, jMulai, jSelesai,
      form.ruangan.map((r) => r.id_ruangan), fasilitasCek());
    if (seq !== hintSeq) return;
    if (res.status !== 'success') {
      hint.className = 'hint bad';
      hint.textContent = res.message || 'Gagal memeriksa ketersediaan.';
      return;
    }
    const d = res.data;
    if (ruanganUI) ruanganUI.setTersedia(d.ruangan, d.bentrok_fasilitas);

    if (d.di_luar_jam_operasional) {
      hint.className = 'hint bad';
      hint.textContent = `Peringatan: Jam pengajuan (${jMulai} - ${jSelesai}) di luar jam operasional gedung (${d.jam_operasional}).`;
      return;
    }

    const bentrok = pesanBentrok(d);
    if (bentrok) {
      hint.className = 'hint bad';
      hint.textContent = 'Jadwal Bentrok! ' + bentrok;
      return;
    }

    hint.className = 'hint ok';
    hint.textContent = `Fasilitas tersedia! Jam operasional gedung: ${d.jam_operasional}. Tidak ada jadwal bentrok pada rentang waktu ini.`;
  }

  $('f-tgl-mulai').addEventListener('change', () => {
    rapikanTanggal();
    refreshHint();
  });
  $('f-tgl-selesai').addEventListener('change', refreshHint);
  $('f-mulai').addEventListener('change', refreshHint);
  $('f-selesai').addEventListener('change', refreshHint);

  /* ---- Validasi Tiap Langkah ---- */
  async function validate(n) {
    if (n === 2) {
      if (!val('f-nama')) return 'Nama kegiatan wajib diisi.';
      if (!val('f-pj-nama')) return 'Nama Penanggung Jawab wajib diisi.';
      if (!val('f-pj-nim')) return 'NIM Penanggung Jawab wajib diisi.';
      if (!val('f-pj-kontak')) return 'Kontak WhatsApp / HP Penanggung Jawab wajib diisi.';
    }
    if (n === 3) {
      if (!form.gedung) return 'Pilih gedung terlebih dahulu.';
      if (!form.lantai) return 'Pilih lantai terlebih dahulu.';
      if (form.lantai === LAPANGAN && !tanpaRuangan() && !form.ruangan.length) return 'Pilih minimal satu area lapangan.';
      if (form.lantai !== UTUH && form.lantai !== LAPANGAN && !form.ruangan.length) return 'Pilih minimal satu ruangan pada lantai ini (fasilitas tidak bisa dipinjam tanpa ruangan).';
      if (!val('f-tgl-mulai') || !val('f-tgl-selesai')) return 'Tentukan tanggal mulai dan selesai kegiatan.';
      if (val('f-tgl-selesai') < val('f-tgl-mulai')) return 'Tanggal selesai tidak boleh lebih awal dari tanggal mulai.';
      if (!val('f-mulai') || !val('f-selesai')) return 'Lengkapi jam mulai dan jam selesai.';
      if ((val('f-tgl-selesai') + ' ' + val('f-selesai')) <= (val('f-tgl-mulai') + ' ' + val('f-mulai'))) return 'Waktu selesai harus lebih besar dari waktu mulai!';

      const res = await API.cekKetersediaan(form.gedung.id_gedung, val('f-tgl-mulai'), val('f-tgl-selesai'), val('f-mulai'), val('f-selesai'),
        form.ruangan.map((r) => r.id_ruangan), fasilitasCek());
      if (res.status !== 'success') return res.message || 'Gagal memeriksa ketersediaan.';
      if (res.data.di_luar_jam_operasional) {
        return `Kegiatan berada di luar jam operasional gedung (${res.data.jam_operasional}).`;
      }
      const bentrok = pesanBentrok(res.data);
      if (bentrok) return 'Jadwal bentrok! ' + bentrok;
    }
    if (n === 4) {
      if (form.gedung && form.gedung.wajib_proposal && !form.file) {
        return `Gedung "${form.gedung.nama_gedung}" mewajibkan pengunggahan berkas proposal PDF resmi.`;
      }
    }
    return '';
  }

  /* Navigasi Stepper */
  let berpindah = false;

  async function keLangkah(target) {
    if (berpindah || sending || target === step) return;
    if (target < step) { go(target); return; }
    berpindah = true;
    try {
      for (let s = step; s < target; s++) {
        const err = await validate(s);
        if (err) {
          if (s !== step) go(s);
          UI.toast(err, 'bad');
          shake();
          return;
        }
      }
      go(target);
    } finally {
      berpindah = false;
    }
  }

  $('btn-next').onclick = async () => {
    if (sending || berpindah) return;
    if (step === 5) {
      const err = await validate(step);
      if (err) { UI.toast(err, 'bad'); shake(); return; }
      return submit();
    }
    keLangkah(step + 1);
  };
  $('btn-back').onclick = () => { if (!berpindah) go(step - 1); };
  /* Klik / Enter / Spasi pada angka stepper -> pindah langkah (validasi tetap berjalan lewat keLangkah) */
  document.querySelectorAll('#stepper .step').forEach((el) => {
    el.addEventListener('click', () => keLangkah(+el.dataset.goto));
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); keLangkah(+el.dataset.goto); }
    });
  });
  function shake() { const c = $('wizard'); c.classList.remove('shake'); void c.offsetWidth; c.classList.add('shake'); }

  /* Langkah 1: Unduh Surat Peminjaman */
  $('btn-unduh').onclick = async () => {
    const btn = $('btn-unduh');
    if (btn.disabled) return;
    btn.disabled = true;
    const namaFile = `Surat Peminjaman Tempat - ${org.nama_organisasi.split(' - ')[0]}`.replace(/[\\/:*?"<>|]+/g, '-') + '.docx';
    UI.toast(`Mengunduh ${namaFile} ...`);
    const res = await API.unduhTemplate();
    btn.disabled = false;
    if (res.status !== 'success') return UI.toast(res.message, 'bad');
    const url = URL.createObjectURL(res.blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = namaFile;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 10000);
    UI.toast('Surat berhasil diunduh.', 'ok');
  };

  /* Langkah 4: Dropzone PDF */
  const dz = $('dropzone'), fileEl = $('f-file'), dzText = $('dz-text');
  function setFile(f) {
    if (!f) return;
    if (!/\.pdf$/i.test(f.name) || (f.type && f.type !== 'application/pdf')) return UI.toast('Format file wajib PDF.', 'bad');
    if (f.size > 5 * 1024 * 1024) return UI.toast('Ukuran file maksimal 5MB.', 'bad');
    form.file = f;
    dzText.innerHTML = `<span class="file-chip">${esc(f.name)} <small>(${(f.size / 1024 / 1024).toFixed(2)} MB)</small></span>`;
  }
  fileEl.onchange = () => setFile(fileEl.files[0]);
  ['dragenter', 'dragover'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.add('over'); }));
  ['dragleave', 'drop'].forEach((ev) => dz.addEventListener(ev, (e) => { e.preventDefault(); dz.classList.remove('over'); }));
  dz.addEventListener('drop', (e) => setFile(e.dataTransfer.files[0]));

  const lokasiForm = () => susunLokasi(
    form.lantai === UTUH || !form.ruangan.length
      ? [{ gedung: form.gedung.nama_gedung, lantai: null, ruangan: null }]
      : form.ruangan.map((r) => ({ gedung: form.gedung.nama_gedung, lantai: form.lantai, ruangan: r.kode_ruangan })),
    form.fasilitas.map((f) => f.nama));

  const lokasiLapanganHtml = () => `<dl class="lokasi"><div><dt>Gedung</dt><dd>${esc(form.gedung.nama_gedung)}</dd></div>`
    + `<div><dt>Lantai</dt><dd>${esc(labelLantai(LAPANGAN))}</dd></div>`
    + `<div><dt>Area Lapangan</dt><dd class="tags">${form.ruangan.length ? form.ruangan.map((r) => tagLokasi(r.nama_ruangan || r.kode_ruangan)).join('') : tagLokasi('Seluruh area lapangan', 'tag-utuh')}</dd></div></dl>`;

  /* Langkah 5: Ringkasan */
  function renderConfirm() {
    const tglText = val('f-tgl-mulai') === val('f-tgl-selesai')
      ? UI.fmtTgl(val('f-tgl-mulai'))
      : `${UI.fmtTgl(val('f-tgl-mulai'))} s/d ${UI.fmtTgl(val('f-tgl-selesai'))}`;

    $('confirm-box').innerHTML = `
      <p style="margin-top:0; color:#334155;">Periksa kembali kebenaran data pengajuan Anda sebelum mengirimkan permohonan ke sistem.</p>
      <dl class="cf-list">
        <div class="cf-row"><dt>Nama Kegiatan</dt><dd>${esc(val('f-nama'))}</dd></div>
        <div class="cf-row"><dt>Penanggung Jawab</dt><dd>${esc(val('f-pj-nama'))} (NIM ${esc(val('f-pj-nim'))}) &bull; ${esc(val('f-pj-kontak'))}</dd></div>
        <div class="cf-row"><dt>Organisasi</dt><dd>${esc(val('f-org'))}</dd></div>
        <div class="cf-row"><dt>Lokasi Dipinjam</dt><dd class="cf-lokasi">${form.lantai === LAPANGAN ? lokasiLapanganHtml() : lokasiHtml(lokasiForm())}</dd></div>
        <div class="cf-row"><dt>Waktu Pelaksanaan</dt><dd>${esc(tglText)}, Pukul ${esc(val('f-mulai'))} - ${esc(val('f-selesai'))} WIB</dd></div>
        <div class="cf-row"><dt>Berkas Proposal</dt><dd>${form.file ? esc(form.file.name) : '<i style="color:#64748B;">Tidak ada berkas (Opsional)</i>'}</dd></div>
      </dl>
    `;
  }

  /* Submit Pengajuan */
  async function submit() {
    sending = true; $('btn-next').disabled = true;

    const tempatArr = form.ruangan.length
      ? form.ruangan.map((r) => ({ id_gedung: form.gedung.id_gedung, id_ruangan: r.id_ruangan }))
      : [{ id_gedung: form.gedung.id_gedung, id_ruangan: null }];

    const res = await API.buatReservasi({
      nama_acara: val('f-nama'),
      deskripsi: val('f-deskripsi'),
      fasilitas_id: form.lantai === UTUH || form.lantai === LAPANGAN ? [] : form.fasilitas.map((f) => f.id),
      penanggung_jawab_nama: val('f-pj-nama'),
      penanggung_jawab_nim: val('f-pj-nim'),
      penanggung_jawab_kontak: val('f-pj-kontak'),
      tgl_mulai: val('f-tgl-mulai'),
      tgl_selesai: val('f-tgl-selesai'),
      jam_mulai: val('f-mulai'),
      jam_selesai: val('f-selesai'),
      tempat: tempatArr,
      file: form.file
    });

    sending = false; $('btn-next').disabled = false;

    if (res.status !== 'success') {
      UI.toast(res.message, 'bad');
      shake();
      return;
    }

    UI.toast(res.message, 'ok');
    resetWizard();
    shell.show('riwayat');
  }

  function resetWizard() {
    ['f-nama', 'f-deskripsi', 'f-pj-nama', 'f-pj-nim', 'f-pj-kontak'].forEach((id) => { $(id).value = ''; });
    form.file = null; fileEl.value = '';
    if (form.gedung) pilihGedung(form.gedung);
    dzText.textContent = 'Seret file proposal, atau klik untuk memilih file';
    go(1);
    muatTanggal(true);
    refreshHint();
  }

  /* ---- Riwayat Pengajuan & Tracker ---- */
  let riw = [];
  async function renderRiwayat() {
    const res = await API.riwayatReservasi();
    if (res.status !== 'success') {
      $('list-riwayat').innerHTML = `<div class="card empty">${esc(res.message)}</div>`;
      return;
    }

    const d = res.data;
    riw = d;
    const hitung = (s) => d.filter((r) => r.status_akhir === s).length;

    $('stat-riwayat').innerHTML = [
      ['Total Pengajuan', d.length],
      ['Sedang Diproses', hitung('In-Progress') + hitung('Pending')],
      ['Perlu Revisi', hitung('Need-Revision')],
      ['Disetujui', hitung('Approved')]
    ].map(([l, v]) => `<div class="card stat reveal"><div class="label">${l}</div><div class="value">${v}</div></div>`).join('');

    if (!riwayatBar) {
      riwayatBar = ListTools.bar({
        host: $('filter-riwayat'), pagerHost: $('pager-riwayat'), perPage: 5, dates: true,
        placeholder: 'Cari nama kegiatan, nomor pengajuan, atau tempat...',
        statuses: [
          { value: 'In-Progress', label: 'Sedang Diproses' }, { value: 'Need-Revision', label: 'Perlu Revisi' },
          { value: 'Approved', label: 'Disetujui' }, { value: 'Rejected', label: 'Ditolak' }, { value: 'Dibatalkan', label: 'Dibatalkan Sistem' }
        ],
        onChange: gambarRiwayat
      });
    }
    gambarRiwayat();
  }

  let riwayatBar = null;

  function gambarRiwayat() {
    const hasil = ListTools.paginate(riw, riwayatBar.state, {
      teks: (r) => [r.nama_acara, r.nomor_pengajuan, r.nama_gedung, r.penanggung_jawab_nama, ...(r.tempat || []).map((t) => `${t.lantai || ''} ${t.nama_ruangan}`), ...(r.fasilitas || [])].join(' '),
      status: (r) => r.status_akhir,
      tanggal: (r) => [r.tgl_mulai || r.tgl_acara, r.tgl_selesai || r.tgl_mulai || r.tgl_acara]
    });
    riwayatBar.setTotal(hasil.total, hasil.totalHalaman, hasil.halaman);
    const menyaring = riwayatBar.state.q || riwayatBar.state.status || riwayatBar.state.dari || riwayatBar.state.sampai;
    $('list-riwayat').innerHTML = hasil.items.map(kartuRiwayat).join('') ||
      (menyaring ? '<div class="card empty">Tidak ada pengajuan yang cocok dengan pencarian/filter Anda.</div>'
                 : '<div class="card empty">Belum ada pengajuan peminjaman. Mulai dari menu "Ajukan Peminjaman".</div>');
  }

  function lokasiRiwayat(r) {
    const item = (r.tempat || []).map((t) => ({ gedung: t.nama_gedung, lantai: t.lantai, ruangan: t.tipe_sewa === 'Gedung Utuh' || !t.id_ruangan ? null : t.nama_ruangan }));
    return susunLokasi(item.length ? item : [{ gedung: r.nama_gedung || '-', lantai: null, ruangan: null }], r.fasilitas);
  }

  function kartuRiwayat(r, i) {
    const isMultiHari = r.tgl_mulai && r.tgl_selesai && r.tgl_mulai !== r.tgl_selesai;
    const tglStr = isMultiHari ? `${UI.fmtTgl(r.tgl_mulai)} s/d ${UI.fmtTgl(r.tgl_selesai)}` : UI.fmtTgl(r.tgl_mulai || r.tgl_acara);
    const isNeedRev = r.status_akhir === 'Need-Revision';
    const isApproved = r.status_akhir === 'Approved';
    const revLog = r.logs ? r.logs.filter((l) => l.status === 'Revision').pop() : null;

    return `
      <div class="card req reveal" style="--i:${i}">
        <h3>${esc(r.nama_acara)}</h3>${UI.badge(r.status_akhir)}
        <div class="meta"><span>${esc(tglStr)}</span><span>${esc(UI.fmtRentang(r.jam_mulai, r.jam_selesai))}</span></div>
        ${lokasiHtml(lokasiRiwayat(r))}
        ${UI.tracker(r)}
        <div class="meta"><span>${posisiText(r)}</span></div>
        ${isNeedRev ? `
          <div class="revisi-box">
            <div class="revisi-title">Catatan Revisi dari ${esc(r.posisi_approval)}:</div>
            <div class="revisi-note">${esc(revLog ? revLog.catatan : 'Mohon perbaiki berkas proposal sesuai arahan.')}</div>
            <button class="btn btn-sm btn-revisi" data-id="${esc(r.id_reservasi)}" data-catatan="${esc(revLog ? revLog.catatan : '')}">Kirim Revisi Proposal &gt;</button>
          </div>` : ''}
        ${(r.logs || []).some((l) => l.catatan) ? `<button class="btn btn-ghost btn-sm" data-lihat-catatan="${esc(r.id_reservasi)}">Lihat Catatan</button> ` : ''}
        <button class="btn btn-ghost btn-sm" data-timeline="${esc(r.id_reservasi)}">Riwayat Lengkap</button> 
        ${isApproved ? `<a class="btn btn-ghost btn-sm" href="${esc(API.verifyUrl(r.id_reservasi))}" target="_blank" rel="noopener">Lihat Verifikasi Surat</a> ` : ''}
        ${bolehBatal(r) ? `<button class="btn btn-sm btn-outline-danger btn-batal" data-id="${esc(r.id_reservasi)}" data-acara="${esc(r.nama_acara)}">Batalkan Peminjaman</button>` : ''}
        ${isApproved ? `<button class="btn btn-sm btn-lihat-qr" data-id="${esc(r.id_reservasi)}" data-nomor="${esc(r.nomor_pengajuan)}" data-acara="${esc(r.nama_acara)}" data-gedung="${esc(r.nama_gedung)}" data-waktu="${esc(tglStr)}">Lihat QR Code Resmi</button>` : ''}
      </div>`;
  }

  function bolehBatal(r) {
    if (['Pending', 'In-Progress', 'Need-Revision'].includes(r.status_akhir)) return true;
    if (r.status_akhir !== 'Approved') return false;
    const mulai = new Date(`${r.tgl_mulai || r.tgl_acara}T${String(r.jam_mulai).slice(0, 5)}:00`);
    return new Date() < mulai;
  }

  function posisiText(r) {
    const nama = r.posisi_approval;
    if (r.status_akhir === 'Dibatalkan') return 'Pengajuan ini telah dibatalkan.';
    if (r.status_akhir === 'Approved') return 'Seluruh tahap persetujuan selesai.';
    if (r.status_akhir === 'Rejected') return `Pengajuan ditolak pada tahap <b>${esc(nama)}</b>.`;
    if (r.status_akhir === 'Need-Revision') return `Perlu revisi dari <b>${esc(nama)}</b>.`;
    return `Sedang menunggu keputusan <b>${esc(nama || 'Tahap 1')}</b>.`;
  }

  const NAMA_KEPUTUSAN = { Approve: 'Disetujui', Revise: 'Revisi', Revision: 'Revisi', Reject: 'Ditolak' };
  const NAMA_APPROVER = { 'Presiden BEM': 'BEM', DosPem: 'Dosen Pembina', 'Dosen Pembina': 'Dosen Pembina', Kajur: 'Ketua Jurusan', 'Ketua Jurusan TI': 'Ketua Jurusan', Wadir: 'Wakil Direktur', 'Wakil Direktur III': 'Wakil Direktur' };

  document.addEventListener('click', (e) => {
    const btnCat = e.target.closest('[data-lihat-catatan]');
    if (btnCat) {
      const r = riw.find((x) => x.id_reservasi === btnCat.dataset.lihatCatatan);
      if (r) {
        const daftar = (r.logs || []).filter((l) => l.catatan);
        $('cat-title').textContent = r.nama_acara;
        $('cat-list').innerHTML = daftar.map((k) => {
          const dari = NAMA_APPROVER[k.tahap_approval] || k.tahap_approval;
          const revisi = k.status === 'Revise' || k.status === 'Revision';
          return `<div class="cat-item">
            <h3 class="cat-heading">Catatan dari ${esc(dari)}</h3>
            <div class="cat-status"><span class="badge ${k.status === 'Approve' ? 'ok' : (revisi ? 'warn' : 'bad')}">${esc(NAMA_KEPUTUSAN[k.status] || k.status)}</span></div>
            <div class="cat-note">${esc(k.catatan)}</div>
          </div>`;
        }).join('');
        UI.modal.open('m-catatan');
      }
    }

    const btnRev = e.target.closest('.btn-revisi');
    if (btnRev) {
      activeRevisiId = btnRev.dataset.id;
      $('revisi-catatan-approver').textContent = btnRev.dataset.catatan || 'Perbaiki proposal sesuai catatan approver.';
      $('rev-file').value = '';
      $('rev-note').value = '';
      UI.modal.open('m-revisi');
    }

    const btnBatal = e.target.closest('.btn-batal');
    if (btnBatal) {
      activeBatalId = btnBatal.dataset.id;
      $('batal-acara').textContent = btnBatal.dataset.acara;
      $('batal-alasan').value = '';
      UI.modal.open('m-batal');
    }

    const btnQr = e.target.closest('.btn-lihat-qr');
    if (btnQr) {
      const id = btnQr.dataset.id;
      const nomor = btnQr.dataset.nomor;
      const acara = btnQr.dataset.acara;
      const gedung = btnQr.dataset.gedung;
      const waktu = btnQr.dataset.waktu;

      $('qr-box').innerHTML = `<img src="${API.qrUrl(id)}" alt="QR Code" style="width:200px; height:200px; border-radius:12px; border:1px solid #CBD5E1;">`;
      $('qr-detail').innerHTML = `
        <div><b>Nomor:</b> ${esc(nomor)}</div>
        <div><b>Acara:</b> ${esc(acara)}</div>
        <div><b>Fasilitas:</b> ${esc(gedung)}</div>
        <div><b>Waktu:</b> ${esc(waktu)}</div>
        <div style="color:#059669; font-weight:700; margin-top:6px;">Status: SURAT IZIN RESMI VALID</div>
      `;
      $('btn-verif-link').href = API.verifyUrl(id);
      UI.modal.open('m-qr-surat');
    }
  });

  let activeBatalId = null;
  $('btn-konfirmasi-batal').onclick = async () => {
    if (!activeBatalId) return;
    $('btn-konfirmasi-batal').disabled = true;
    const res = await API.batalkanReservasi({ id_reservasi: activeBatalId, alasan: $('batal-alasan').value.trim() });
    $('btn-konfirmasi-batal').disabled = false;
    if (res.status !== 'success') { UI.toast(res.message, 'bad'); return; }
    UI.toast(res.message || 'Pengajuan berhasil dibatalkan.', 'ok');
    UI.modal.close('m-batal');
    activeBatalId = null;
    renderRiwayat();
  };

  $('btn-submit-revisi').onclick = async () => {
    const fileEl = $('rev-file');
    if (!fileEl.files || !fileEl.files[0]) {
      UI.toast('Pilih file proposal revisi PDF terlebih dahulu!', 'bad');
      return;
    }
    const note = $('rev-note').value.trim();

    $('btn-submit-revisi').disabled = true;
    const res = await API.kirimRevisi({
      id_reservasi: activeRevisiId,
      file: fileEl.files[0],
      catatan_revisi: note
    });
    $('btn-submit-revisi').disabled = false;

    if (res.status !== 'success') {
      UI.toast(res.message, 'bad');
      return;
    }

    UI.toast(res.message, 'ok');
    UI.modal.close('m-revisi');
    renderRiwayat();
  };

  /* ---- Tab Jadwal Acara ---- */
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const SEMUA = 'Semua Gedung';
  const hariIni = () => API.ymd(new Date());
  const jd = { data: [], tgl: null, gedung: SEMUA, y: new Date().getFullYear(), m: new Date().getMonth(), aktif: false, dd: false };
  const namaPeminjam = (n) => { const p = String(n || '-').split(' - '); return p.length > 1 ? p.slice(1).join(' - ') : p[0]; };
  const tglMulai = (j) => j.tgl_mulai || j.tgl_acara;
  const tglSelesai = (j) => j.tgl_selesai || j.tgl_mulai || j.tgl_acara;
  const jatuhPada = (j, tgl) => tgl >= tglMulai(j) && tgl <= tglSelesai(j);
  const labelTgl = (j) => (tglMulai(j) === tglSelesai(j) ? UI.fmtTgl(tglMulai(j)) : `${UI.fmtTgl(tglMulai(j))} s/d ${UI.fmtTgl(tglSelesai(j))}`);
  const statusJadwal = (j) => {
    if (j.status_akhir !== 'Approved') return j.status_akhir;
    const kini = new Date();
    const mulai = new Date(`${tglMulai(j)}T${String(j.jam_mulai).slice(0, 5)}:00`);
    const selesai = new Date(`${tglSelesai(j)}T${String(j.jam_selesai).slice(0, 5)}:00`);
    return kini < mulai ? 'Akan Datang' : kini <= selesai ? 'Sedang Berlangsung' : 'Selesai';
  };
  const HARI = ['Minggu', 'Senin', 'Selasa', 'Rabu', 'Kamis', 'Jumat', 'Sabtu'];
  const tglAktif = () => jd.tgl || hariIni();
  const namaHari = (tgl) => HARI[new Date(`${tgl}T00:00:00`).getDay()];
  const jadwalDipilih = () => jd.data.filter((j) => jd.gedung === SEMUA || j.nama_gedung === jd.gedung);

  async function loadJadwal() {
    const [res, ged] = await Promise.all([API.jadwalAcara(), API.listGedungAktif()]);
    if (res.status !== 'success') {
      $('tbl-hari-ini').innerHTML = `<tbody><tr><td class="muted">${esc(res.message)}</td></tr></tbody>`;
      $('cal').innerHTML = '';
      return;
    }
    jd.data = kelompokJadwal(res.data || []);
    if (!jd.dd) {
      jd.dd = true;
      $('filter-gedung').appendChild(UI.dropdown({ label: SEMUA, value: SEMUA, items: [SEMUA, ...(ged.data || []).map((g) => g.nama_gedung)],
        onSelect: (v) => { jd.gedung = v; renderJadwal(); } }));
    }
    renderJadwal();
  }

  function renderJadwal() {
    const today = hariIni();
    const baris = (j) => `<tr><td class="col-waktu">${esc(UI.fmtJam(j.jam_mulai))} - ${esc(UI.fmtJam(j.jam_selesai))}</td><td class="col-lokasi">${lokasiHtml(j.lokasi)}</td><td class="col-peminjam">${esc(namaPeminjam(j.nama_organisasi))}</td>`
      + `<td class="col-tanggal">${esc(labelTgl(j))}</td><td class="col-acara">${esc(j.nama_acara)}</td><td class="col-status">${UI.badge(statusJadwal(j))}</td></tr>`;
    const tgl = tglAktif(), hariIniAktif = tgl === today;
    const rows = jadwalDipilih().filter((j) => jatuhPada(j, tgl));
    $('judul-jadwal').textContent = hariIniAktif ? 'Jadwal Aktif Hari Ini' : 'Jadwal Acara Tanggal Terpilih';
    $('sub-jadwal').textContent = `${namaHari(tgl)}, ${UI.fmtTgl(tgl)}${jd.gedung === SEMUA ? '' : ' - ' + jd.gedung} • ${rows.length ? rows.length + ' jadwal' : 'belum ada jadwal'}`;
    $('btn-ke-hari-ini').hidden = hariIniAktif;
    $('tbl-hari-ini').innerHTML = '<thead><tr><th class="col-waktu">Waktu</th><th class="col-lokasi">Gedung / Lantai / Ruangan &amp; Fasilitas</th><th class="col-peminjam">Peminjam</th><th class="col-tanggal">Tanggal</th><th class="col-acara">Acara</th><th class="col-status">Status</th></tr></thead><tbody>'
      + (rows.map(baris).join('') || `<tr><td colspan="6" class="muted">Belum ada yang meminjam ${hariIniAktif ? 'hari ini' : 'pada tanggal ini'}.</td></tr>`) + '</tbody>';
    renderKalender(today);
  }

  function renderKalender(today) {
    $('cal-title').textContent = `${BULAN[jd.m]} ${jd.y}`;
    const el = $('cal'), list = jadwalDipilih();
    el.innerHTML = ['MINGGU', 'SENIN', 'SELASA', 'RABU', 'KAMIS', 'JUMAT', 'SABTU'].map((d) => `<div class="dow">${d}</div>`).join('');
    const offset = new Date(jd.y, jd.m, 1).getDay();
    const hari = new Date(jd.y, jd.m + 1, 0).getDate();
    const prefix = `${jd.y}-${String(jd.m + 1).padStart(2, '0')}-`;
    for (let i = 0; i < offset; i++) el.insertAdjacentHTML('beforeend', '<div class="cell blank"></div>');
    for (let d = 1; d <= hari; d++) {
      const tgl = prefix + String(d).padStart(2, '0');
      const ev = list.filter((j) => jatuhPada(j, tgl));
      const chips = ev.length
        ? ev.map((j) => `<span class="badge warn klik ${j.status_akhir === 'Approved' ? '' : 'wait'}" role="button" tabindex="0" data-jadwal="${jd.data.indexOf(j)}" title="${esc(j.nama_acara)} - ${esc(j.nama_gedung)} (${esc(UI.fmtRentang(j.jam_mulai, j.jam_selesai))}) - ${esc(UI.STATUS_LABEL[j.status_akhir] || j.status_akhir)}">${esc(j.nama_acara)}</span>`).join('')
        : (tgl >= today ? '<span class="badge ok">Kosong</span>' : '');
      const kelas = [tgl === today ? 'today' : '', tgl === tglAktif() ? 'sel' : ''].filter(Boolean).join(' ');
      el.insertAdjacentHTML('beforeend', `<div class="cell pilih-tgl ${kelas}" data-tgl="${tgl}" role="button" tabindex="0" aria-label="Lihat jadwal ${d} ${BULAN[jd.m]} ${jd.y}"><small>${d}</small>${chips}</div>`);
    }
  }

  function detailJadwal(j) {
    if (!j) return null;
    const lokasi = (j.lokasi || []).flatMap((l) => [
      ['Gedung', esc(l.gedung)],
      ['Lantai', esc(l.utuh ? 'Seluruh Lantai' : labelLantai(l.lantai))],
      ['Ruangan & Fasilitas', `<span class="tags">${isiRuanganFasilitas(l)}</span>`]
    ]);
    const pj = j.penanggung_jawab_nama
      ? `${esc(j.penanggung_jawab_nama)}${j.penanggung_jawab_kontak ? `<small>${esc(j.penanggung_jawab_kontak)}</small>` : ''}`
      : '-';
    const status = statusJadwal(j);
    return { judul: j.nama_acara, rows: [
      ['Peminjam', esc(namaPeminjam(j.nama_organisasi))],
      ['Penanggung Jawab', pj],
      ...(lokasi.length ? lokasi : [['Gedung', esc(j.nama_gedung || '-')]]),
      ['Tanggal', esc(labelTgl(j))],
      ['Jam', esc(UI.fmtRentang(j.jam_mulai, j.jam_selesai))],
      ['Status Pengajuan', UI.badge(j.status_akhir)],
      ...(status !== j.status_akhir ? [['Status Acara', UI.badge(status)]] : []),
    ] };
  }
  UI.pasangKlikJadwal($('cal'), (i) => detailJadwal(jd.data[i]));

  function pilihTanggal(tgl) { jd.tgl = tgl === hariIni() ? null : tgl; renderJadwal(); }
  $('cal').addEventListener('click', (e) => {
    if (e.target.closest('.klik')) return;
    const sel = e.target.closest('.cell[data-tgl]');
    if (sel) pilihTanggal(sel.dataset.tgl);
  });
  $('cal').addEventListener('keydown', (e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || e.target.closest('.klik')) return;
    const sel = e.target.closest('.cell[data-tgl]');
    if (sel) { e.preventDefault(); pilihTanggal(sel.dataset.tgl); }
  });
  $('btn-ke-hari-ini').onclick = () => { jd.tgl = null; jd.y = new Date().getFullYear(); jd.m = new Date().getMonth(); renderJadwal(); };

  $('cal-prev').onclick = () => { jd.m--; if (jd.m < 0) { jd.m = 11; jd.y--; } renderJadwal(); };
  $('cal-next').onclick = () => { jd.m++; if (jd.m > 11) { jd.m = 0; jd.y++; } renderJadwal(); };

  document.addEventListener('arena:view', (e) => {
    if (e.detail === 'riwayat') renderRiwayat();
    jd.aktif = e.detail === 'jadwal';
    if (jd.aktif) { jd.tgl = null; jd.y = new Date().getFullYear(); jd.m = new Date().getMonth(); loadJadwal(); }
  });
  setInterval(() => { if (jd.aktif) loadJadwal(); }, 30000);

  initGedung();
  go(1);
})();

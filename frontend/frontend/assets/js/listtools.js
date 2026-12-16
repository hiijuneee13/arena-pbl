/* =====================================================================
   ARENA - listtools.js
   Bilah pencarian + filter + paginasi yang dipakai bersama oleh halaman mahasiswa, approver, dan admin.

   const bar = ListTools.bar({
     host,                    // elemen tempat bilah filter dipasang
     pagerHost,               // elemen tempat navigasi halaman dipasang
     placeholder,             // teks kolom cari
     statuses,                // [{ value, label }]  (opsional) -> dropdown status
     statusLabel,             // label opsi "semua" (default "Semua Status")
     gedung,                  // [{ value, label }]  (opsional) -> dropdown gedung
     dates,                   // true -> rentang tanggal Dari / Sampai
     perPage,                 // baris per halaman (default 10)
     uniformSearch,           // true -> pakai kolom cari seragam AdminSearch (ikon kaca pembesar + tombol x), halaman admin
     searchDebounce,          // jeda ketik kolom cari seragam (ms, default 150)
     onChange(state)          // dipanggil setiap filter/halaman berubah. state = { q, status, gedung, dari, sampai, page, perPage }
   });
   bar.setTotal(total, totalHalaman?, halaman?)   // menggambar navigasi halaman
   bar.state                                      // state saat ini
   bar.refresh()                                  // memanggil onChange dengan state saat ini

   Mode klien (data sudah di tangan):  ListTools.paginate(daftar, state, { teks, status, gedung, tanggal })
   ===================================================================== */
(function (global) {
  'use strict';

  const E = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  // CSS bilah filter dan paginasi; dipasang sekali ke <head>.
  const CSS = `
  .lt-bar { display:flex; flex-wrap:wrap; align-items:flex-end; gap:8px; margin:12px 0; }
  .lt-field { display:flex; flex-direction:column; gap:3px; flex:0 0 140px; min-width:0; }
  .lt-field.lt-grow { flex:1.4 1 180px; min-width:180px; }
  .lt-field.lt-date { flex-basis:132px; }
  .lt-field label { font-size:10px; font-weight:600; letter-spacing:.04em; text-transform:uppercase; color:#64748B; line-height:1.2; }
  .lt-field .input, .lt-field .select { height:38px; box-sizing:border-box; padding:0 10px; font-size:12.5px; border-radius:8px; }
  .lt-field input[type="date"] { padding:0 8px; }
  .lt-field .as-wrap { flex:0 0 auto; width:100%; max-width:none; }
  .lt-field .as-input { height:38px; border-radius:8px; font-size:12.5px; }
  .lt-reset { height:38px; flex:0 0 auto; padding:0 12px; border:0 !important; background:transparent; color:#475569; font-weight:600; font-size:12.5px; border-radius:8px; white-space:nowrap; }
  .lt-reset:hover { background:#F1F5F9; color:#0F172A; }
  @media (min-width: 1200px) { .lt-bar { flex-wrap:nowrap; } }
  @media (max-width: 1199px) {
    .lt-bar { display:grid; grid-template-columns:repeat(4, minmax(0, 1fr)); gap:8px; }
    .lt-field, .lt-field.lt-grow { flex:initial; min-width:0; grid-column:span 2; }
    .lt-field.lt-grow { grid-column:span 3; order:-2; }
    .lt-reset { order:-1; grid-column:span 1; width:100%; padding:0 8px; }
  }
  @media (max-width: 480px) { .lt-field .input, .lt-field .select, .lt-field .as-input { font-size:16px; } }
  .lt-pager { display:flex; flex-wrap:wrap; gap:10px; align-items:center; justify-content:space-between; margin:14px 0 4px; font-size:13px; color:#64748B; }
  .lt-pages { display:flex; gap:6px; flex-wrap:wrap; }
  .lt-pages button { min-width:36px; height:36px; border-radius:10px; border:1px solid #CBD5E1; background:#fff; color:#0F172A; font-weight:600; cursor:pointer; }
  .lt-pages button:hover:not([disabled]) { border-color:#2563EB; color:#2563EB; }
  .lt-pages button.on { background:#2563EB; border-color:#2563EB; color:#fff; }
  .lt-pages button[disabled] { opacity:.4; cursor:not-allowed; }
  .lt-empty { text-align:center; color:#94A3B8; padding:18px 0; }`;

  function pasangCss() {
    if (document.getElementById('listtools-css')) { return; }
    const st = document.createElement('style');
    st.id = 'listtools-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  // Buat bilah pencarian + filter (status, gedung, rentang tanggal) + tombol Reset. Mengembalikan {state, el, setTotal, search, refresh}.
  function bar(cfg) {
    pasangCss();
    // State filter saat ini: kata kunci, status, gedung, tanggal dari/sampai, halaman aktif, dan jumlah baris per halaman.
    const state = { q: '', status: '', gedung: '', dari: '', sampai: '', page: 1, perPage: cfg.perPage || 10 };
    const wadah = document.createElement('div');
    wadah.className = 'lt-bar';
    // true bila memakai kolom cari seragam milik AdminSearch (halaman admin).
    const seragam = !!(cfg.uniformSearch && global.AdminSearch);
    // Pembuat <option> dropdown; opsi pertama adalah "semua".
    const opsi = (daftar, semua) => `<option value="">${E(semua)}</option>` + daftar.map((o) => `<option value="${E(o.value)}">${E(o.label)}</option>`).join('');
    wadah.innerHTML = `
      <div class="lt-field lt-grow"${seragam ? ' data-as-slot' : ''}><label>Cari</label>${seragam ? '' : `<input type="search" class="input" data-f="q" placeholder="${E(cfg.placeholder || 'Cari...')}" maxlength="100" autocomplete="off">`}</div>
      ${cfg.statuses ? `<div class="lt-field"><label>Status</label><select class="select" data-f="status">${opsi(cfg.statuses, cfg.statusLabel || 'Semua Status')}</select></div>` : ''}
      ${cfg.gedung ? `<div class="lt-field"><label>Gedung</label><select class="select" data-f="gedung">${opsi(cfg.gedung, 'Semua Gedung')}</select></div>` : ''}
      ${cfg.dates ? `<div class="lt-field lt-date"><label>Dari</label><input type="date" class="input" data-f="dari"></div>
                     <div class="lt-field lt-date"><label>Sampai</label><input type="date" class="input" data-f="sampai"></div>` : ''}
      <button type="button" class="btn btn-ghost btn-sm lt-reset" data-f="reset" title="Atur ulang pencarian dan filter">&#8634; Reset</button>`;
    cfg.host.innerHTML = '';
    cfg.host.appendChild(wadah);

    let timer = null;
    // Setiap filter berubah: halaman direset ke 1 (bila resetHalaman) lalu onChange dipanggil.
    const ubah = (resetHalaman) => {
      if (resetHalaman) { state.page = 1; }
      if (cfg.onChange) { cfg.onChange(state); }
    };

    // Kolom cari seragam (hanya bila uniformSearch).
    let cari = null;     // kolom cari seragam (hanya bila cfg.uniformSearch)
    if (seragam) {
      cari = global.AdminSearch.field({
        placeholder: cfg.placeholder, debounce: cfg.searchDebounce == null ? 150 : cfg.searchDebounce,
        onChange: (q) => { state.q = q; ubah(true); }
      });
            wadah.querySelector('[data-as-slot]').appendChild(cari.el);
    }

    const pager = document.createElement('div');
    if (cfg.pagerHost) { cfg.pagerHost.innerHTML = ''; cfg.pagerHost.appendChild(pager); }

    // Event ketik di kolom cari biasa: tunggu 300 ms setelah berhenti mengetik, lalu terapkan.
    wadah.addEventListener('input', (e) => {
      const f = e.target.dataset.f;
      if (f !== 'q') { return; }
      state.q = e.target.value.trim();
      clearTimeout(timer);
      timer = setTimeout(() => ubah(true), 300);
    });
    // Event ubah dropdown status/gedung dan input tanggal.
    wadah.addEventListener('change', (e) => {
      const f = e.target.dataset.f;
      if (!f || f === 'q') { return; }
      state[f] = e.target.value;
      // Validasi rentang tanggal: bila "Dari" lebih besar dari "Sampai", sisi lain disamakan agar hasil tidak kosong membingungkan.
      if (state.dari && state.sampai && state.dari > state.sampai) {
        // rentang terbalik: samakan sisi lain agar hasil tidak kosong membingungkan
        if (f === 'dari') { state.sampai = state.dari; wadah.querySelector('[data-f="sampai"]').value = state.sampai; }
        else { state.dari = state.sampai; wadah.querySelector('[data-f="dari"]').value = state.dari; }
      }
      ubah(true);
    });
    // Tombol Reset: kosongkan semua filter dan pencarian.
    wadah.addEventListener('click', (e) => {
      if (e.target.dataset.f !== 'reset') { return; }
      state.q = state.status = state.gedung = state.dari = state.sampai = '';
      wadah.querySelectorAll('input, select').forEach((el) => { el.value = ''; });
      if (cari) { cari.clear(true); }
      ubah(true);
    });

    // Klik tombol nomor halaman / sebelumnya / berikutnya.
    pager.addEventListener('click', (e) => {
      const b = e.target.closest('button[data-page]');
      if (!b || b.disabled) { return; }
      state.page = Number(b.dataset.page);
      ubah(false);
    });

    // Gambar navigasi halaman (maksimal 5 nomor sekaligus) dan keterangan "Menampilkan X-Y dari Z data".
    function setTotal(total, totalHalaman, halaman) {
      const per = state.perPage;
      const tp = totalHalaman || Math.max(1, Math.ceil(total / per));
      const hal = Math.min(halaman || state.page, tp);
      state.page = hal;
      if (total === 0) { pager.innerHTML = ''; return; }
      const awal = (hal - 1) * per + 1;
      const akhir = Math.min(total, hal * per);
      const nomor = [];
      const dari = Math.max(1, Math.min(hal - 2, tp - 4));
      for (let i = dari; i <= Math.min(tp, dari + 4); i++) { nomor.push(i); }
      pager.className = 'lt-pager';
      pager.innerHTML = `
        <span>Menampilkan ${awal}-${akhir} dari ${total} data</span>
        <div class="lt-pages">
          <button type="button" data-page="${hal - 1}"${hal <= 1 ? ' disabled' : ''} aria-label="Halaman sebelumnya">&lsaquo;</button>
          ${nomor.map((n) => `<button type="button" data-page="${n}" class="${n === hal ? 'on' : ''}">${n}</button>`).join('')}
          <button type="button" data-page="${hal + 1}"${hal >= tp ? ' disabled' : ''} aria-label="Halaman berikutnya">&rsaquo;</button>
        </div>`;
    }

    return { state, el: wadah, setTotal, search: cari, refresh: () => ubah(false) };
  }

  // Mode klien: saring daftar lalu potong per halaman.
  // getter: { teks(r) -> string, status(r) -> string, gedung(r) -> string, tanggal(r) -> [mulai, selesai] ("YYYY-MM-DD") }
  // Paginasi sisi klien: saring daftar menurut kata kunci, status, gedung, dan rentang tanggal, lalu potong sesuai halaman.
  function paginate(daftar, state, getter) {
    const q = (state.q || '').toLowerCase();
    const hasil = daftar.filter((r) => {
      // Filter kata kunci: teks gabungan harus memuat kata kunci (tanpa membedakan huruf besar/kecil).
      if (q && !String(getter.teks(r) || '').toLowerCase().includes(q)) { return false; }
      // Filter status: harus sama persis.
      if (state.status && getter.status && getter.status(r) !== state.status) { return false; }
      // Filter gedung: nama gedung harus memuat teks yang dipilih.
      if (state.gedung && getter.gedung && String(getter.gedung(r) || '').indexOf(state.gedung) === -1) { return false; }
      // Filter tanggal: acara tampil bila rentangnya beririsan dengan rentang Dari-Sampai (mendukung acara multi-hari).
      if ((state.dari || state.sampai) && getter.tanggal) {
        const t = getter.tanggal(r) || [];
        const mulai = String(t[0] || '').slice(0, 10);
        const selesai = String(t[1] || t[0] || '').slice(0, 10);
        if (state.dari && selesai && selesai < state.dari) { return false; }
        if (state.sampai && mulai && mulai > state.sampai) { return false; }
      }
      return true;
    });
    // Hitung total halaman dan batasi nomor halaman agar tidak melebihi jumlah halaman.
    const totalHalaman = Math.max(1, Math.ceil(hasil.length / state.perPage));
    const halaman = Math.min(Math.max(1, state.page), totalHalaman);
    const awal = (halaman - 1) * state.perPage;
    return { items: hasil.slice(awal, awal + state.perPage), total: hasil.length, totalHalaman, halaman };
  }

  global.ListTools = { bar, paginate };
})(window);

/* =====================================================================
   ARENA - admin-search.js
   Komponen pencarian seragam untuk seluruh menu Dashboard Administrator.

   const f = AdminSearch.field({
     host,                // (opsional) elemen tempat kolom cari dipasang
     placeholder,         // placeholder spesifik per halaman
     value,               // nilai awal (opsional)
     debounce,            // jeda ketik dalam ms (default 180)
     onChange(q, field)   // dipanggil saat kata kunci berubah (sudah di-debounce)
   });
   f.el            -> elemen pembungkus (kolom cari + keterangan jumlah hasil)
   f.value         -> kata kunci saat ini (sudah di-trim)
   f.setValue(q, silent)  -> isi kata kunci dari kode (silent = tanpa memanggil onChange)
   f.clear(silent)        -> kosongkan kata kunci
   f.setCount(tampil, total) -> tampilkan "N dari M data ditemukan" saat sedang mencari
   f.focus()

   Pencocokan (AdminSearch.match(bagian, q)):
     - tidak membedakan huruf besar/kecil dan aksen
     - beberapa kata = semua kata harus ada (AND), urutan bebas
     - kata pendek (<= 2 huruf, mis. "AB", "AC") dicocokkan di awal kata agar tidak muncul di tengah kata lain
     - singkatan umum (DosPem, Kajur, Wadir, ...) dikenali lewat tabel ALIAS

   Pesan kosong seragam: AdminSearch.emptyRow(kolom, f, pesanBawaan) / AdminSearch.emptyBlock(f, pesanBawaan)
   Bantuan tanggal: AdminSearch.tgl('2026-11-10') -> beberapa format yang bisa diketik pengguna
   ===================================================================== */
(function (global) {
  'use strict';

  const PESAN_KOSONG = 'Data tidak ditemukan untuk kata kunci tersebut';

  // Escape karakter HTML agar teks (mis. kata kunci pencarian) aman ditaruh di innerHTML.
  const E = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* ---------- Normalisasi & pencocokan ---------- */
  // Normalisasi teks untuk pencarian: hilangkan aksen, huruf kecil, rapikan spasi.
  const norm = (s) => String(s == null ? '' : s)
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/\s+/g, ' ').trim();

  // Singkatan -> kata lengkap (dicocokkan sebagai alternatif, bukan pengganti)
  const ALIAS = {
    dospem: 'dosen pembimbing', dosbing: 'dosen pembimbing', pembimbing: 'dosen pembimbing',
    kajur: 'ketua jurusan', kaprodi: 'ketua program studi',
    wadir: 'wakil direktur', wd: 'wakil direktur',
    presiden: 'ketua', bem: 'bem',
    oki: 'organisasi', ormawa: 'organisasi', ukm: 'ukm', hima: 'himpunan',
    tu: 'tata usaha', mahasiswa: 'pengaju',
    '2': 'ii', '3': 'iii', '4': 'iv', ii: '2', iii: '3', iv: '4'
  };

  // Cek apakah kata "t" muncul di awal sebuah kata pada teks "hay".
  const kataAwal = (hay, t) => (' ' + hay).indexOf(' ' + t) !== -1;

  // Cocokkan satu kata kunci (beserta alias-nya). Kata pendek (<= 2 huruf) harus cocok di awal kata; kata lebih panjang boleh cocok di mana saja.
  function cocokToken(hay, t) {
    const opsi = [t];
    if (ALIAS[t]) { opsi.push(ALIAS[t]); }
    return opsi.some((x) => (x.length <= 2 ? kataAwal(hay, x) : hay.indexOf(x) !== -1));
  }

  // Pencocokan utama: semua kata di kolom pencarian harus ditemukan (AND, urutan bebas). Kata kunci kosong = selalu cocok.
  function match(bagian, q) {
    const kunci = norm(q);
    if (!kunci) { return true; }
    const hay = norm(Array.isArray(bagian) ? bagian.filter((x) => x != null && x !== '').join(' ') : bagian);
    return kunci.split(' ').every((t) => cocokToken(hay, t));
  }

  const BULAN = ['januari', 'februari', 'maret', 'april', 'mei', 'juni', 'juli', 'agustus', 'september', 'oktober', 'november', 'desember'];
  // '2026-11-10 08:00:00' -> "2026-11-10 10/11/2026 10-11-2026 10 november 2026 november 2026"
  function tgl(v) {
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(String(v || ''));
    if (!m) { return ''; }
    const bln = BULAN[Number(m[2]) - 1] || '';
    return [`${m[1]}-${m[2]}-${m[3]}`, `${m[3]}/${m[2]}/${m[1]}`, `${m[3]}-${m[2]}-${m[1]}`, `${Number(m[3])} ${bln} ${m[1]}`, `${bln} ${m[1]}`, `${m[3]} ${bln.slice(0, 3)} ${m[1]}`].join(' ');
  }

  /* ---------- CSS ---------- */
  // CSS komponen pencarian; dipasang sekali ke <head> lewat pasangCss.
  const CSS = `
  .as-wrap { display:flex; flex-direction:column; min-width:0; flex:1 1 280px; max-width:440px; }
  .as-field { position:relative; display:flex; align-items:center; width:100%; }
  .as-ico { position:absolute; left:13px; top:50%; transform:translateY(-50%); color:#64748B; pointer-events:none; display:flex; }
  .as-input { width:100%; height:38px; padding:0 40px 0 38px; font:500 13px var(--font-body, inherit); color:var(--text-pure, #020617); background:#FFFFFF; border:1px solid #CBD5E1; border-radius:8px; outline:none; transition:border-color .15s, box-shadow .15s; -webkit-appearance:none; appearance:none; }
  .as-input::placeholder { color:var(--placeholder, #94A3B8); font-weight:400; }
  .as-input:focus { border-color:var(--accent-soft, #3B82F6); box-shadow:0 0 0 3px rgba(37, 99, 235, .15); }
  .as-input::-webkit-search-cancel-button, .as-input::-webkit-search-decoration { -webkit-appearance:none; display:none; }
  .as-field:focus-within .as-ico { color:#2563EB; }
  .as-clear { position:absolute; right:7px; top:50%; transform:translateY(-50%); width:26px; height:26px; display:flex; align-items:center; justify-content:center; border:0; border-radius:50%; background:#E2E8F0; color:#475569; font-size:17px; line-height:1; cursor:pointer; padding:0; transition:background .15s, color .15s; }
  .as-clear:hover { background:#CBD5E1; color:#0F172A; }
  .as-clear:focus-visible { outline:2px solid var(--accent, #2563EB); outline-offset:1px; }
  .as-clear[hidden] { display:none; }
  .as-count { position:absolute; right:40px; top:50%; transform:translateY(-50%); font-size:11.5px; font-weight:600; color:#64748B; pointer-events:none; white-space:nowrap; }
  .as-count:empty { display:none; }
  .as-field.has-count .as-input { padding-right:112px; }
  .as-meta { font-size:11.5px; color:#64748B; }
  .as-empty { text-align:center; color:#94A3B8; padding:22px 12px; font-size:13px; line-height:1.6; }
  .as-empty b { display:block; color:#64748B; font-weight:600; }
  .as-empty small { display:block; }
  .as-empty-btn { margin-top:8px; border:1px solid #CBD5E1; background:transparent; color:#2563EB; border-radius:999px; padding:4px 14px; font-weight:600; font-size:12px; cursor:pointer; }
  .as-empty-btn:hover { background:rgba(37, 99, 235, .08); }
  .as-hit { display:block; margin-top:3px; color:#1D4ED8; font-size:11.5px; font-weight:600; }
  .as-bar { display:flex; flex-wrap:wrap; gap:10px; align-items:center; margin:0 0 12px; }
  @media (max-width: 600px) {
    .as-wrap { flex:1 1 100%; max-width:none; }
    .as-input { font-size:16px; }
  }
  .gf-bar { align-items:center; gap:12px; }
  .as-bar { gap:12px; }`;

  function pasangCss() {
    if (document.getElementById('admin-search-css')) { return; }
    const st = document.createElement('style');
    st.id = 'admin-search-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  const IKON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>';

  // Registri semua kolom cari berdasarkan id (untuk tombol "Hapus pencarian" di pesan kosong).
  const daftar = {};      // id -> field (untuk tombol "Hapus pencarian" di pesan kosong)
  let urut = 0;

  // Buat kolom pencarian seragam (ikon, input, tombol hapus, keterangan jumlah hasil). Mengembalikan objek api: value, setValue, clear, setCount, focus.
  function field(cfg) {
    pasangCss();
    cfg = cfg || {};
    const id = 'as' + (++urut);
    const wrap = document.createElement('div');
    wrap.className = 'as-wrap';
    wrap.innerHTML = `
      <div class="as-field">
        <span class="as-ico">${IKON}</span>
        <input type="search" class="as-input" placeholder="${E(cfg.placeholder || 'Cari...')}" aria-label="${E(cfg.placeholder || 'Cari')}" maxlength="100" autocomplete="off" spellcheck="false" enterkeyhint="search">
        <span class="as-count" aria-live="polite"></span>
        <button type="button" class="as-clear" aria-label="Hapus pencarian" title="Hapus pencarian" hidden>&times;</button>
      </div>`;
    const input = wrap.querySelector('.as-input');
    const btn = wrap.querySelector('.as-clear');
    const fld = wrap.querySelector('.as-field');
    const meta = wrap.querySelector('.as-count');
    // Tampilkan keterangan jumlah hasil (mis. "3 dari 20") di dalam kolom cari.
    const setMeta = (t, judul) => { meta.textContent = t || ''; meta.title = judul || ''; fld.classList.toggle('has-count', !!t); };

    // timer = penunda debounce; sedangKomposisi = true saat mengetik dengan IME (agar tidak mencari di tengah komposisi); terakhir = kata kunci terakhir yang diberitahukan.
    let timer = null;
    let sedangKomposisi = false;
    let terakhir = '';

    const nilai = () => input.value.trim();
    const sinkron = () => { btn.hidden = input.value === ''; };
    // Panggil onChange hanya bila kata kunci benar-benar berubah.
    const kabari = () => {
      const q = nilai();
      if (q === terakhir) { return; }
      terakhir = q;
      if (!q) { setMeta(''); }
      if (cfg.onChange) { cfg.onChange(q, api); }
    };

    // Saat mengetik: tampilkan/sembunyikan tombol hapus lalu jalankan pencarian setelah jeda (debounce 180 ms; langsung bila kolom dikosongkan).
    input.addEventListener('input', () => {
      sinkron();
      if (sedangKomposisi) { return; }
      clearTimeout(timer);
      timer = setTimeout(kabari, input.value === '' ? 0 : (cfg.debounce == null ? 180 : cfg.debounce));
    });
    input.addEventListener('compositionstart', () => { sedangKomposisi = true; });
    input.addEventListener('compositionend', () => { sedangKomposisi = false; input.dispatchEvent(new Event('input')); });
    // Tombol Escape mengosongkan kolom cari (bila ada isinya).
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && input.value !== '') { e.preventDefault(); e.stopPropagation(); api.clear(); }
    });
    btn.addEventListener('click', () => { api.clear(); input.focus(); });

    // Objek yang dikembalikan untuk mengendalikan kolom cari dari luar.
    const api = {
      id, el: wrap, input,
      get value() { return nilai(); },
      // Isi kata kunci dari kode; "silent" = tanpa memanggil onChange.
      setValue(q, silent) {
        input.value = q || '';
        sinkron();
        clearTimeout(timer);
        if (silent) { terakhir = nilai(); if (!terakhir) { setMeta(''); } return; }
        kabari();
      },
      clear(silent) { api.setValue('', silent); },
      focus() { input.focus(); },
      // Tampilkan "N dari M" hanya saat sedang mencari.
      setCount(tampil, total) {
        setMeta(nilai() ? `${tampil} dari ${total}` : '', `${tampil} dari ${total} data cocok`);
      }
    };
    daftar[id] = api;

    if (cfg.value) { input.value = cfg.value; terakhir = nilai(); sinkron(); }
    if (cfg.host) { cfg.host.innerHTML = ''; cfg.host.appendChild(wrap); }
    return api;
  }

  /* Pasang kolom cari sekali di host; panggilan berikutnya memakai ulang kolom yang sama (nilai tetap terjaga). */
  // Pasang kolom cari sekali di host; panggilan berikutnya memakai kembali kolom yang sama.
  function pastikan(hostSel, cfg) {
    const host = typeof hostSel === 'string' ? document.querySelector(hostSel) : hostSel;
    if (!host) { return null; }
    if (host._asField && host.contains(host._asField.el)) { return host._asField; }
    host.classList.add('as-bar');
    host._asField = field(Object.assign({}, cfg, { host }));
    return host._asField;
  }

  /* ---------- Pesan kosong seragam ---------- */
  // HTML pesan kosong: pesan bawaan bila tidak sedang mencari; bila sedang mencari tampil "Data tidak ditemukan" + kata kunci + tombol Hapus pencarian.
  function emptyHtml(f, bawaan, catatan) {
    const q = f && f.value;
    if (!q) { return `<div class="as-empty">${E(bawaan || 'Belum ada data.')}</div>`; }
    return `<div class="as-empty"><b>${PESAN_KOSONG}</b><small>Kata kunci: &ldquo;${E(q)}&rdquo;</small>${catatan ? `<small>${E(catatan)}</small>` : ''}<button type="button" class="as-empty-btn" data-as-clear="${f.id}">Hapus pencarian</button></div>`;
  }
  const emptyBlock = (f, bawaan, catatan) => emptyHtml(f, bawaan, catatan);
  // Baris tabel: bila ada kata kunci -> pesan seragam; bila tidak -> pesan bawaan halaman
  // Baris tabel untuk pesan kosong (colspan sesuai jumlah kolom).
  function emptyRow(kolom, f, bawaan, catatan) {
    if (f && f.value) { return `<tr><td colspan="${kolom}" style="padding:0">${emptyHtml(f, '', catatan)}</td></tr>`; }
    return `<tr><td colspan="${kolom}" style="text-align:center;color:#94A3B8">${E(bawaan || 'Belum ada data.')}</td></tr>`;
  }

  // Klik tombol "Hapus pencarian" di pesan kosong (delegasi).
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-as-clear]');
    if (!b) { return; }
    const f = daftar[b.dataset.asClear];
    if (f) { f.clear(); f.focus(); }
  });

  global.AdminSearch = { field, pastikan, match, norm, tgl, emptyRow, emptyBlock, PESAN_KOSONG, ALIAS };
})(window);

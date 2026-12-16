/* ARENA - responsive.js
   1) Topbar mobile + drawer sidebar (hamburger, overlay, Esc, resize, kunci scroll).
   2) Tabel: dibungkus .table-wrap, diberi data-label, dan tabel <=6 kolom jadi kartu di HP.
      Isi tiap sel kartu dibungkus .td-v (agar konten multi-elemen tidak terpecah ke samping);
      sel berisi tombol diberi kelas .td-actions (tombol disusun wrap dengan jarak yang cukup).
   3) Kalender: toolbar diberi kelas .cal-toolbar dan, di HP, dibuat "agenda hari terpilih" di bawah kalender
      (label acara terbaca penuh & area sentuh besar; titik di sel hanya penanda).
   Hanya aktif di layar <=1024px (desktop tidak disentuh). */
(function () {
  'use strict';
  // Media query: drawer sidebar aktif di layar <= 767px; penyesuaian tabel aktif di layar <= 1024px.
  var mqDrawer = window.matchMedia('(max-width: 767px)');
  var mqTable = window.matchMedia('(max-width: 1024px)');
  // Tabel menjadi kartu (CSS .rcards) pada layar <= 600px.
  var mqCard = window.matchMedia('(max-width: 600px)');

  /* ---------- Drawer ---------- */
  // Referensi elemen drawer: sidebar, tombol hamburger, overlay, topbar mobile, tombol avatar, dan elemen yang terakhir difokuskan.
  var sb, burger, overlay, topbar, avatarBtn, lastFocus;

  // Cek apakah drawer sedang terbuka.
  function isOpen() { return sb && sb.classList.contains('nav-open'); }
  // Buka/tutup drawer: atur class, kunci scroll halaman, atribut aksesibilitas, dan kelola fokus keyboard.
  function setOpen(open) {
    if (!sb) return;
    sb.classList.toggle('nav-open', open);
    overlay.classList.toggle('show', open);
    document.body.classList.toggle('nav-lock', open);
    burger.setAttribute('aria-expanded', open ? 'true' : 'false');
    burger.setAttribute('aria-label', open ? 'Tutup menu' : 'Buka menu');
    if (open) {
      lastFocus = document.activeElement;
      var first = sb.querySelector('.menu-item'); if (first) first.focus({ preventScroll: true });
    } else if (lastFocus && lastFocus.focus) { burger.focus({ preventScroll: true }); }
  }
  // Salin avatar dari topbar desktop ke tombol avatar mobile.
  function syncAvatar() {
    var src = document.querySelector('.tb-profile .avatar');
    if (src && avatarBtn) avatarBtn.innerHTML = src.innerHTML;
  }
  // Bangun topbar mobile (hamburger, logo, avatar) dan overlay; mengembalikan false bila sidebar belum ada.
  function buildDrawer() {
    sb = document.querySelector('.sidebar');
    var app = document.querySelector('.app');
    if (!sb || !app) return false;
    if (app.querySelector('.m-topbar')) return true;
    if (!sb.id) sb.id = 'app-sidebar';

    topbar = document.createElement('header');
    topbar.className = 'm-topbar';
    topbar.innerHTML =
      '<button type="button" class="m-burger" aria-controls="' + sb.id + '" aria-expanded="false" aria-label="Buka menu">' +
      '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="12" x2="20" y2="12"/><line x1="4" y1="17" x2="20" y2="17"/></svg></button>' +
      '<div class="m-brand"><div class="brand-logo">A</div>ARENA</div>' +
      '<button type="button" class="m-avatar" aria-label="Profil &amp; Akun"></button>';
    overlay = document.createElement('div');
    overlay.className = 'drawer-overlay';
    app.insertBefore(overlay, app.firstChild);
    app.insertBefore(topbar, app.firstChild);
    burger = topbar.querySelector('.m-burger');
    avatarBtn = topbar.querySelector('.m-avatar');

    // Event drawer: hamburger membuka/menutup, klik overlay atau menu menutup, Escape menutup, dan drawer tertutup otomatis saat layar melebar.
    burger.addEventListener('click', function () { setOpen(!isOpen()); });
    overlay.addEventListener('click', function () { setOpen(false); });
    sb.addEventListener('click', function (e) { if (e.target.closest('.menu-item, .help, .logout')) setOpen(false); });
    avatarBtn.addEventListener('click', function () {
      document.dispatchEvent(new CustomEvent('arena:open-profile'));
    });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && isOpen()) setOpen(false); });
    var onMq = function () { if (!mqDrawer.matches && isOpen()) setOpen(false); };
    if (mqDrawer.addEventListener) mqDrawer.addEventListener('change', onMq); else mqDrawer.addListener(onMq);
    window.addEventListener('resize', onMq);

    syncAvatar();
    var src = document.querySelector('.tb-profile .avatar');
    if (src) new MutationObserver(syncAvatar).observe(src, { childList: true, subtree: true, attributes: true });
    return true;
  }

  /* ---------- Tabel ---------- */
  // Penanda agar pemrosesan tabel tidak dijalankan berulang dalam satu frame.
  var pending = false;
  // Di layar kecil: bungkus tabel dengan .table-wrap (bisa digeser), beri atribut data-label tiap sel, dan ubah tabel <= 6 kolom menjadi tampilan kartu.
  function processTables() {
    pending = false;
    ensureCalendars();
    if (!mqTable.matches) return;
    document.querySelectorAll('.main table').forEach(function (t) {
      if (!t.parentElement.classList.contains('table-wrap')) {
        var w = document.createElement('div');
        w.className = 'table-wrap';
        t.parentNode.insertBefore(w, t);
        w.appendChild(t);
      }
      var heads = [].map.call(t.querySelectorAll('thead th'), function (th) { return th.textContent.trim(); });
      if (heads.length) {
        t.querySelectorAll('tbody tr').forEach(function (tr) {
          [].forEach.call(tr.children, function (td, i) {
            if (td.tagName === 'TD' && !td.hasAttribute('colspan') && heads[i] && td.getAttribute('data-label') !== heads[i]) td.setAttribute('data-label', heads[i]);
          });
        });
        t.classList.toggle('rcards', heads.length <= 6);   // tabel lebar (>=7 kolom) cukup digeser
      }
      // Mode kartu (<=600px): bungkus isi sel dengan .td-v dan tandai sel yang berisi tombol aksi.
      if (mqCard.matches && t.classList.contains('rcards')) {
        t.querySelectorAll('tbody td').forEach(function (td) {
          if (td.hasAttribute('colspan') || !td.firstChild) return;
          var f = td.firstElementChild;
          if (!(f && f.classList.contains('td-v') && td.children.length === 1)) {
            var v = document.createElement('div');
            v.className = 'td-v';
            while (td.firstChild) v.appendChild(td.firstChild);
            td.appendChild(v);
          }
          td.classList.toggle('td-actions', !!td.querySelector('button, a.btn, .btn'));
        });
      }
    });
  }

  /* ---------- Kalender ---------- */
  // Elemen yang sudah diberi agenda (mencegah pemasangan ganda).
  var calDone = [];
  // Pasang agenda hari terpilih di bawah satu elemen .cal; isinya disalin dari chip acara (.badge[data-jadwal]) pada sel yang dipilih.
  function buildAgenda(cal) {
    var box = document.createElement('div');
    box.className = 'cal-agenda';
    box.setAttribute('aria-live', 'polite');
    cal.parentNode.insertBefore(box, cal.nextSibling);
    var st = { day: null, title: '' }, queued = false;

    function cells() { return [].slice.call(cal.querySelectorAll('.cell:not(.blank)')); }
    function dayOf(c) { var n = c.querySelector('small'); return n ? parseInt(n.textContent, 10) : null; }
    function chipsOf(c) { return c ? [].slice.call(c.querySelectorAll('.badge[data-jadwal]')) : []; }

    function refresh() {
      queued = false;
      var tEl = document.getElementById('cal-title');
      var title = tEl ? tEl.textContent.trim() : '';
      var cs = cells();
      if (st.title !== title) { st.title = title; st.day = null; }          // ganti bulan -> pilih ulang
      if (st.day == null) {
        var first = cs.filter(function (c) { return c.classList.contains('today'); })[0]
          || cs.filter(function (c) { return chipsOf(c).length; })[0];
        st.day = first ? dayOf(first) : null;
      }
      var sel = cs.filter(function (c) { return dayOf(c) === st.day; })[0] || null;
      cs.forEach(function (c) { c.classList.toggle('agenda-sel', c === sel); });

      box.textContent = '';
      var h = document.createElement('div');
      h.className = 'cal-agenda-h';
      h.textContent = sel ? (st.day + ' ' + title) : 'Ketuk tanggal untuk melihat jadwal';
      box.appendChild(h);
      if (!sel) return;
      var chips = chipsOf(sel);
      if (!chips.length) {
        var e = document.createElement('div');
        e.className = 'cal-agenda-empty';
        e.textContent = 'Tidak ada kegiatan pada tanggal ini.';
        box.appendChild(e);
        return;
      }
      chips.forEach(function (chip) {
        var name = chip.textContent.trim();
        var sub = (chip.getAttribute('title') || '').replace(name, '').replace(/^[\s-]+/, '').replace(/[\s-]+$/, '').trim();
        var b = document.createElement('button');
        b.type = 'button';
        b.className = 'cal-agenda-item' + (chip.classList.contains('wait') ? ' wait' : (chip.classList.contains('warn') ? ' warn' : ' ok'));
        var t = document.createElement('span'); t.className = 'cai-t'; t.textContent = name; b.appendChild(t);
        if (sub) { var s2 = document.createElement('span'); s2.className = 'cai-s'; s2.textContent = sub; b.appendChild(s2); }
        b.addEventListener('click', function () { chip.click(); });           // buka modal detail yang sudah ada
        box.appendChild(b);
      });
    }
    function queue() { if (!queued) { queued = true; requestAnimationFrame(refresh); } }

    function pick(e) {
      if (!mqDrawer.matches) return;
      var c = e.target.closest && e.target.closest('.cell');
      if (!c || c.classList.contains('blank')) return;
      st.day = dayOf(c); queue();
    }
    cal.addEventListener('click', pick, true);                               // capture: jalan sebelum render ulang kalender
    cal.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') pick(e); }, true);
    new MutationObserver(queue).observe(cal, { childList: true });
    refresh();
  }
  // Siapkan semua kalender di halaman (sekali) dan beri kelas pada baris tombol Sebelumnya/Berikutnya.
  function ensureCalendars() {
    document.querySelectorAll('.cal').forEach(function (cal) {
      if (calDone.indexOf(cal) !== -1 || !cal.parentNode) return;
      calDone.push(cal);
      buildAgenda(cal);
    });
    var pv = document.getElementById('cal-prev');
    if (pv && pv.parentElement) pv.parentElement.classList.add('cal-toolbar');
  }
  // Jadwalkan pemrosesan tabel sekali per frame (requestAnimationFrame).
  function schedule() { if (!pending) { pending = true; requestAnimationFrame(processTables); } }

  // Inisialisasi: bangun drawer (menunggu bila sidebar belum dibuat Shell) dan pantau perubahan DOM untuk memproses tabel baru.
  function init() {
    if (!buildDrawer()) {
      var mo = new MutationObserver(function () { if (buildDrawer()) { mo.disconnect(); schedule(); } });
      mo.observe(document.body, { childList: true, subtree: true });
    }
    new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true });
    if (mqTable.addEventListener) mqTable.addEventListener('change', schedule); else mqTable.addListener(schedule);
    if (mqCard.addEventListener) mqCard.addEventListener('change', schedule); else mqCard.addListener(schedule);
    schedule();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* =====================================================================
   ARENA - theme.js
   Mengelola tema terang / gelap. Dimuat di <head> (tanpa defer) supaya
   tema tersimpan langsung diterapkan sebelum halaman digambar
   (tidak ada kilatan putih saat refresh atau pindah halaman/role).

   Preferensi disimpan di localStorage:  arena-theme = 'dark' | 'light'
   ===================================================================== */
(function (global) {
  'use strict';

  // Kunci localStorage untuk menyimpan pilihan tema; root = elemen <html> tempat atribut data-theme dipasang.
  var KEY = 'arena-theme';
  var root = document.documentElement;

  // Baca tema tersimpan: "dark" atau "light" (cadangan "light" bila storage tidak tersedia).
  function read() {
    try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; }
    catch (e) { return 'light'; }
  }

  // Terapkan tema ke halaman lewat atribut data-theme dan color-scheme.
  function paint(theme) {
    if (theme === 'dark') root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');
    root.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
  }

  // Ubah dan simpan tema, lalu kirim event "arena:theme" agar komponen lain ikut menyesuaikan.
  function set(theme) {
    theme = theme === 'dark' ? 'dark' : 'light';
    try { localStorage.setItem(KEY, theme); } catch (e) { /* mode privat: tetap berlaku di sesi ini */ }
    paint(theme);
    document.dispatchEvent(new CustomEvent('arena:theme', { detail: theme }));
    return theme;
  }

  // Tema aktif saat ini.
  function get() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
  // Balik tema terang <-> gelap.
  function toggle() { return set(get() === 'dark' ? 'light' : 'dark'); }

  // Terapkan secepat mungkin
  paint(read());

  // Sinkron antar-tab: ubah tema di satu tab -> tab lain ikut berubah
  window.addEventListener('storage', function (e) {
    if (e.key === KEY) {
      paint(read());
      document.dispatchEvent(new CustomEvent('arena:theme', { detail: get() }));
    }
  });

  global.ArenaTheme = { get: get, set: set, toggle: toggle, KEY: KEY };
})(window);

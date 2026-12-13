/* =====================================================================
   ARENA - theme.js
   Mengelola tema terang / gelap. Dimuat di <head> (tanpa defer) supaya
   tema tersimpan langsung diterapkan sebelum halaman digambar
   (tidak ada kilatan putih saat refresh atau pindah halaman/role).

   Preferensi disimpan di localStorage:  arena-theme = 'dark' | 'light'
   ===================================================================== */
(function (global) {
  'use strict';

  var KEY = 'arena-theme';
  var root = document.documentElement;

  function read() {
    try { return localStorage.getItem(KEY) === 'dark' ? 'dark' : 'light'; }
    catch (e) { return 'light'; }
  }

  function paint(theme) {
    if (theme === 'dark') root.setAttribute('data-theme', 'dark');
    else root.removeAttribute('data-theme');
    root.style.colorScheme = theme === 'dark' ? 'dark' : 'light';
  }

  function set(theme) {
    theme = theme === 'dark' ? 'dark' : 'light';
    try { localStorage.setItem(KEY, theme); } catch (e) { /* mode privat: tetap berlaku di sesi ini */ }
    paint(theme);
    document.dispatchEvent(new CustomEvent('arena:theme', { detail: theme }));
    return theme;
  }

  function get() { return root.getAttribute('data-theme') === 'dark' ? 'dark' : 'light'; }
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

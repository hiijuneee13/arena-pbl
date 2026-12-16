/* =====================================================================
   ARENA - shell.js (LIGHT THEME & NATURAL INTERACTION)
   Membangun sidebar + header otomatis sesuai role yang login,
   mengatur pergantian menu (view), dan menyediakan Dashboard Pengaturan
   Profil & Akun (Ganti Foto, Ganti Password, Data Identitas Resmi).
   ===================================================================== */
(function (global) {
  'use strict';

  /* ---------- Dashboard Pengaturan Profil & Akun per Akun ----------
     - User TIDAK BISA ganti nama (terkunci resmi dari PDDIKTI/Kampus)
     - User BISA ganti foto profil (unggah foto baru / hapus foto)
     - User BISA ganti password (validasi sandi lama, sandi baru, konfirmasi)
     - User BISA update nomor kontak/WhatsApp
  ------------------------------------------------------------------- */
  // Modal Profil & Pengaturan Akun (foto, nomor kontak, ganti kata sandi). "opener" = tombol pemicu yang diberi fokus kembali saat modal ditutup.
  function profileEditor(userOverride, opener) {
    const esc = UI.esc;
    // Pakai pengguna yang diberikan, atau pengguna yang sedang login; bila tidak ada, kembalikan editor kosong.
    const user = userOverride || (global.Auth ? global.Auth.current() : null);
    if (!user) return { open: () => {} };

    const email = user.email || '';
    const org = user.organisasi && user.organisasi.nama_organisasi;
    // Foto dan nomor HP saat ini (foto dari server, nomor HP dari sessionStorage).
    const currentPhoto = global.Auth ? Auth.getPhoto(email) : null;
    const currentPhone = global.Auth ? Auth.getPhone(email) : '';

    const overlay = document.createElement('div');
    overlay.className = 'overlay profile-overlay';

    // HTML avatar: foto bila ada, jika tidak ikon siluet bawaan.
    function renderAvatarHtml(photoUrl) {
      if (photoUrl) {
        return `<img src="${photoUrl}" alt="Foto Profil" class="pf-avatar-img-tag">`;
      }
      return `<svg viewBox="0 0 100 100" width="100%" height="100%"><circle cx="50" cy="38" r="20" fill="none" stroke="#2563EB" stroke-width="6"/><path d="M15 90c4-22 18-32 35-32s31 10 35 32" fill="none" stroke="#2563EB" stroke-width="6" stroke-linecap="round"/></svg>`;
    }

    // Template HTML modal profil: kartu pengguna, tab Data Identitas (nama terkunci/readonly, kontak bisa diubah), dan tab Keamanan (form ganti sandi).
    overlay.innerHTML = `
      <div class="profile-card profile-settings-dashboard" role="dialog" aria-modal="true" aria-labelledby="pf-title">
        <div class="pf-header">
          <div>
            <h2 id="pf-title">Profil &amp; Pengaturan Akun</h2>
            <p class="pf-subtitle">Identitas resmi terverifikasi &amp; pengelolaan keamanan akun kampus</p>
          </div>
          <button type="button" class="pf-close" id="pf-close-btn" aria-label="Tutup">&times;</button>
        </div>

        <!-- Kartu Ringkasan Pengguna -->
        <div class="pf-user-card">
          <div class="pf-avatar-wrap">
            <div class="pf-avatar-box" id="pf-avatar-preview">
              ${renderAvatarHtml(currentPhoto)}
            </div>
            <label class="pf-avatar-camera" title="Ganti foto profil">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z"/><circle cx="12" cy="13" r="4"/></svg>
              <input type="file" id="pf-file-input" accept="image/png, image/jpeg, image/webp" hidden>
            </label>
          </div>
          <div class="pf-user-info">
            <div class="pf-name-row">
              <h3 class="pf-user-name">${esc(user.nama)}</h3>
              <span class="pf-badge-role">${esc(user.role)}</span>
            </div>
            <div class="pf-user-meta">
              <span>✉️ ${esc(user.email)}</span>
              <span>&bull;</span>
              <span>🏛️ ${esc(org || 'Sivitas Akademika Polinema')}</span>
            </div>
            <div class="pf-photo-actions">
              <button type="button" class="btn-link-action" id="btn-trigger-upload">Unggah Foto Baru</button>
              <span class="divider">&bull;</span>
              <button type="button" class="btn-link-action text-danger" id="btn-remove-photo">Gunakan Avatar Bawaan</button>
            </div>
          </div>
        </div>

        <!-- Tab Navigasi -->
        <div class="pf-tabs">
          <button type="button" class="pf-tab-btn active" data-tab="biodata">Data Identitas</button>
          <button type="button" class="pf-tab-btn" data-tab="security">Keamanan &amp; Kata Sandi</button>
        </div>

        <!-- Tab 1: Biodata -->
        <div class="pf-tab-pane active" id="pane-biodata">
          <div class="pf-form-grid">
            <div class="pf-form-group">
              <label class="pf-label-lock">
                <span>Nama Lengkap Mahasiswa / Pejabat</span>
                <span class="pf-lock-tag"><svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor"><path d="M19 11h-1V7A6 6 0 0 0 6 7v4H5a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2zm-8 6.7V19H9v-2.3a2 2 0 1 1 2 0zM8 11V7a4 4 0 1 1 8 0v4H8z"/></svg> Terkunci (PDDIKTI)</span>
              </label>
              <input type="text" class="input pf-readonly" readonly value="${esc(user.nama)}">
              <p class="pf-form-hint">Nama terdaftar secara resmi di pangkalan data akademik dan tidak dapat diubah mandiri untuk menjaga keabsahan surat izin kegiatan.</p>
            </div>

            <div class="pf-form-row">
              <div class="pf-form-group">
                <label>Alamat Email Kampus</label>
                <input type="text" class="input pf-readonly" readonly value="${esc(user.email)}">
              </div>
              <div class="pf-form-group">
                <label>Peran dalam Sistem</label>
                <input type="text" class="input pf-readonly" readonly value="${esc(user.role)}">
              </div>
            </div>

            <div class="pf-form-row">
              <div class="pf-form-group">
                <label>Organisasi / Unit Penugasan</label>
                <input type="text" class="input pf-readonly" readonly value="${esc(org || 'Administrasi Kampus')}">
              </div>
              <div class="pf-form-group">
                <label for="pf-input-phone">No. WhatsApp / Kontak (Bisa Diubah)</label>
                <input type="text" id="pf-input-phone" class="input" placeholder="0812-xxxx-xxxx" value="${esc(currentPhone)}">
              </div>
            </div>
          </div>

          <div class="pf-footer-action">
            <button type="button" class="btn" id="btn-save-phone">Simpan Kontak</button>
          </div>
        </div>

        <!-- Tab 2: Keamanan & Ganti Sandi -->
        <div class="pf-tab-pane" id="pane-security">
          <form id="pf-pwd-form" novalidate>
            <div class="pf-form-grid">
              <div class="pf-form-group">
                <label for="pf-old-pwd">Kata Sandi Saat Ini</label>
                <input type="password" id="pf-old-pwd" class="input" placeholder="Masukkan kata sandi lama" required>
              </div>

              <div class="pf-form-row">
                <div class="pf-form-group">
                  <label for="pf-new-pwd">Kata Sandi Baru</label>
                  <input type="password" id="pf-new-pwd" class="input" placeholder="Min. 8 karakter, huruf besar/kecil, angka, simbol" required>
                </div>
                <div class="pf-form-group">
                  <label for="pf-conf-pwd">Konfirmasi Kata Sandi Baru</label>
                  <input type="password" id="pf-conf-pwd" class="input" placeholder="Ketik ulang kata sandi baru" required>
                </div>
              </div>
              <p class="pf-form-hint">Kata sandi baru akan langsung berlaku untuk login berikutnya di komputer atau ponsel Anda.</p>
              <div id="pf-pwd-alert" class="pf-alert-box" style="display:none;"></div>
            </div>

            <div class="pf-footer-action">
              <button type="submit" class="btn" id="btn-save-pwd">Simpan Kata Sandi Baru</button>
            </div>
          </form>
        </div>
      </div>`;

    document.body.appendChild(overlay);

    // Pintasan pencarian elemen di dalam overlay profil.
    const $ = (sel) => overlay.querySelector(sel);
    // Tutup modal profil, lepas listener Escape, dan kembalikan fokus ke tombol pemicu.
    const close = () => {
      overlay.classList.remove('open');
      document.removeEventListener('keydown', onKey);
      opener && opener.focus();
    };
    const onKey = (e) => { if (e.key === 'Escape') close(); };

    // Fitur geser (drag) modal lewat area judul; dinonaktifkan di layar kecil/sentuh dan saat menekan tombol tutup.
    // Geser modal lewat area judul
    const card = overlay.querySelector('.profile-card');
    let dx = 0, dy = 0;
    const applyPos = () => { card.style.transform = `translate(${dx}px, ${dy}px)`; };
    overlay.querySelector('.pf-header').addEventListener('pointerdown', (e) => {
      if (e.target.closest('.pf-close') || window.innerWidth <= 900 || (window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) return;
      const sx = e.clientX - dx, sy = e.clientY - dy;
      card.classList.add('dragging'); card.style.animation = 'none';
      const move = (ev) => {
        const r = card.getBoundingClientRect();
        const nx = ev.clientX - sx, ny = ev.clientY - sy;
        // Posisi dibatasi agar judul modal tetap terlihat di dalam layar.
        // jaga agar judul tetap terlihat di dalam layar
        const curX = r.left - dx, curY = r.top - dy;
        dx = Math.min(Math.max(nx, 40 - r.width - curX + 0), window.innerWidth - 40 - curX);
        dy = Math.min(Math.max(ny, -curY), window.innerHeight - 60 - curY);
        applyPos();
      };
      const up = () => { card.classList.remove('dragging'); document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); };
      document.addEventListener('pointermove', move);
      document.addEventListener('pointerup', up);
    });

    // Buka modal; parameter tab (mis. "security") langsung membuka tab tersebut. Posisi digeser dikembalikan ke tengah.
    function open(tab) {
      if (tab) { const tb = overlay.querySelector(`.pf-tab-btn[data-tab="${tab}"]`); if (tb) tb.click(); }
      dx = 0; dy = 0; card.style.animation = ''; card.style.transform = ''; card.style.width = ''; card.style.height = '';
      overlay.classList.add('open');
      document.addEventListener('keydown', onKey);
    }

    // Event Tutup
    // Event tutup: tombol X atau klik di luar kartu.
    $('#pf-close-btn').onclick = close;
    overlay.addEventListener('mousedown', (e) => { if (e.target === overlay) close(); });

    // Event Tab
    // Event tab: pindah antara tab Data Identitas dan Keamanan.
    overlay.querySelectorAll('.pf-tab-btn').forEach((btn) => {
      btn.onclick = () => {
        overlay.querySelectorAll('.pf-tab-btn').forEach((b) => b.classList.remove('active'));
        overlay.querySelectorAll('.pf-tab-pane').forEach((p) => p.classList.remove('active'));
        btn.classList.add('active');
        const tabKey = btn.dataset.tab;
        const targetPane = $(`#pane-${tabKey}`);
        if (targetPane) targetPane.classList.add('active');
      };
    });

    // Event Unggah Foto
    const fileInput = $('#pf-file-input');
    const avatarBox = $('#pf-avatar-preview');

    // Perbarui tampilan avatar di modal sekaligus di semua avatar halaman (header/topbar).
    function syncAvatarEverywhere(photoUrl) {
      avatarBox.innerHTML = renderAvatarHtml(photoUrl);
      document.querySelectorAll('.avatar, #header-avatar').forEach((el) => {
        if (photoUrl) {
          el.innerHTML = `<img src="${photoUrl}" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">`;
        } else {
          el.innerHTML = `<svg viewBox="0 0 40 40" width="36" height="36"><circle cx="20" cy="15" r="6" fill="none" stroke="#2563EB" stroke-width="2.5"/><path d="M8 33c1.5-6.5 6.5-10 12-10s10.5 3.5 12 10" fill="none" stroke="#2563EB" stroke-width="2.5" stroke-linecap="round"/></svg>`;
        }
      });
    }

    $('#btn-trigger-upload').onclick = () => fileInput.click();
    // Event pilih foto baru, dengan validasi sebelum diunggah.
    fileInput.onchange = (e) => {
      const file = e.target.files[0];
      if (!file) return;
      // Validasi tipe: berkas harus gambar. Pesan: "Berkas harus berupa gambar (JPG, PNG, atau WEBP)!"
      if (!file.type.startsWith('image/')) {
        UI.toast('Berkas harus berupa gambar (JPG, PNG, atau WEBP)!', 'bad');
        return;
      }
      // Validasi ukuran: maksimal 2 MB. Pesan: "Ukuran foto maksimal 2MB!"
      if (file.size > 2 * 1024 * 1024) {
        UI.toast('Ukuran foto maksimal 2MB!', 'bad');
        return;
      }
      UI.toast('Mengunggah foto...', 'ok');
      // Unggah ke server; bila berhasil, avatar diperbarui di semua tempat.
      Auth.uploadPhoto(file).then((res) => {
        fileInput.value = '';
        if (!res.ok) {
          UI.toast(res.message || 'Gagal mengunggah foto profil.', 'bad');
          return;
        }
        syncAvatarEverywhere(Auth.getPhoto(email));
        UI.toast('Foto profil berhasil diperbarui!', 'ok');
      });
    };

    // Event Hapus Foto
    // Event hapus foto: kembali ke avatar bawaan setelah server berhasil menghapus.
    $('#btn-remove-photo').onclick = () => {
      Auth.removePhoto().then((res) => {
        if (!res.ok) {
          UI.toast(res.message || 'Gagal menghapus foto profil.', 'bad');
          return;
        }
        syncAvatarEverywhere(null);
        UI.toast('Foto profil dikembalikan ke avatar bawaan.', 'ok');
      });
    };

    // Event Simpan Nomor HP
    // Event simpan nomor kontak (tersimpan di browser saja, tidak memakai validasi format).
    $('#btn-save-phone').onclick = () => {
      const phone = $('#pf-input-phone').value.trim();
      Auth.setPhone(email, phone);
      UI.toast('Nomor kontak berhasil disimpan!', 'ok');
    };

    // Event Simpan Password
    const pwdForm = $('#pf-pwd-form');
    const pwdAlert = $('#pf-pwd-alert');

    // Submit form ganti kata sandi.
    pwdForm.onsubmit = (e) => {
      e.preventDefault();
      pwdAlert.style.display = 'none';

      const oldPwd = $('#pf-old-pwd').value;
      const newPwd = $('#pf-new-pwd').value;
      const confPwd = $('#pf-conf-pwd').value;

      // Validasi 1: sandi baru dan konfirmasi harus sama. Pesan: "Konfirmasi kata sandi baru tidak cocok!"
      if (newPwd !== confPwd) {
        pwdAlert.textContent = 'Konfirmasi kata sandi baru tidak cocok!';
        pwdAlert.className = 'pf-alert-box pf-alert-bad';
        pwdAlert.style.display = 'block';
        return;
      }

      // Validasi 2 dan seterusnya dilakukan di Auth.changePassword: aturan kekuatan sandi dan sandi baru tidak boleh sama dengan yang lama; hasil akhir dari server.
      Auth.changePassword(email, oldPwd, newPwd).then((res) => {
        if (!res.ok) {
          pwdAlert.textContent = res.message;
          pwdAlert.className = 'pf-alert-box pf-alert-bad';
          pwdAlert.style.display = 'block';
          return;
        }
        // Berhasil: kosongkan semua kolom sandi dan tampilkan pesan sukses.
        $('#pf-old-pwd').value = '';
        $('#pf-new-pwd').value = '';
        $('#pf-conf-pwd').value = '';
        pwdAlert.textContent = 'Kata sandi berhasil diubah! Gunakan sandi baru Anda saat login.';
        pwdAlert.className = 'pf-alert-box pf-alert-ok';
        pwdAlert.style.display = 'block';
        UI.toast('Kata sandi baru berhasil disimpan!', 'ok');
      });
    };

    return { open };
  }


  /* ---------- Kontak bantuan: Gmail (app/web) & WhatsApp dengan template ---------- */
  // Kontak bantuan (email dan WhatsApp admin). Ubah di sini bila kontak resmi berganti.
  // UBAH DI SINI saat alamat/nomor resmi sudah ada.
  const HELP_CONTACT = { email: 'sarprass.polinema@gmail.com', wa: '6285714410705' };   // wa: format internasional (62...), tanpa 0 / + / spasi
  // Daftar jenis kendala pada menu Bantuan; dipakai untuk mengisi template pesan otomatis.
  const HELP_CATEGORIES = [
    { label: 'Tidak bisa masuk / lupa kata sandi', short: 'Kendala Login' },
    { label: 'Status pengajuan tidak berubah', short: 'Status Pengajuan' },
    { label: 'Proposal / revisi / unggah berkas', short: 'Proposal & Berkas' },
    { label: 'Surat izin / QR tidak valid', short: 'Surat Izin & QR' },
    { label: 'Jadwal bentrok / tempat tidak tersedia', short: 'Jadwal & Tempat' },
    { label: 'Kendala lainnya', short: 'Lainnya' },
  ];

  // Susun identitas pengguna (nama, email, peran) untuk dimasukkan ke template pesan bantuan.
  function helpIdentity(user) {
    const meta = user.roleMeta || {};
    const org = user.organisasi && (user.organisasi.nama_organisasi || user.organisasi.nama);
    let peran = meta.label || user.role || '-';
    // urutan tahap approval ditentukan per gedung di database (alur_persetujuan), jadi hanya jabatan yang ditampilkan
    if (meta.tahap) peran = 'Approver (' + meta.label + ')';
    else if (user.role === 'Mahasiswa') peran = 'Mahasiswa' + (org ? ' - ' + org : '');
    else if (user.role === 'Satpam') peran = 'Satpam' + (user.pos ? ' - ' + user.pos : '');
    return { nama: user.nama_profil || user.nama || '-', email: user.email || '-', peran, role: meta.label || user.role || 'Pengguna' };
  }

  // Template pesan bantuan untuk email (subjek + isi) dan WhatsApp, sudah terisi identitas dan jenis kendala.
  function helpTemplates(user, cat) {
    const id = helpIdentity(user);
    const subject = '[ARENA] ' + cat.short + ' - ' + id.role + ' - ' + id.nama;
    const email = [
      'Yth. Admin ARENA,', '',
      'Saya mengalami kendala pada sistem ARENA.', '',
      'Nama        : ' + id.nama,
      'Email akun  : ' + id.email,
      'Peran       : ' + id.peran,
      'Jenis kendala: ' + cat.label, '',
      'Uraian kendala:',
      '(Tuliskan kendala Anda di sini: apa yang dilakukan, apa yang terjadi, dan kapan terjadi. Sertakan nomor/judul pengajuan bila ada.)', '',
      'Terima kasih.', id.nama,
    ].join('\n');
    const wa = [
      'Halo Admin/TU ARENA, saya ' + id.nama + ' (' + id.peran + ').',
      'Email akun: ' + id.email,
      'Saya ingin bertanya/melaporkan kendala: ' + cat.label + '.',
      'Kendala yang saya alami: (tuliskan di sini)',
      'Mohon bantuannya. Terima kasih.',
    ].join('\n');
    return { subject, email, wa };
  }

  // Buat URL pembuka Gmail: versi web, aplikasi Android (intent), dan aplikasi iOS.
  function gmailUrls(to, su, body) {
    const q = 'to=' + encodeURIComponent(to) + '&su=' + encodeURIComponent(su) + '&body=' + encodeURIComponent(body);
    const mq = 'subject=' + encodeURIComponent(su) + '&body=' + encodeURIComponent(body);
    const web = 'https://mail.google.com/mail/?view=cm&fs=1&tf=1&' + q;
    return {
      web,
      // Android: buka aplikasi Gmail langsung ke layar tulis; jika tidak terpasang -> Gmail web
      android: 'intent:' + to + '?' + mq + '#Intent;scheme=mailto;package=com.google.android.gm;S.browser_fallback_url=' + encodeURIComponent(web) + ';end',
      // iOS: skema Gmail; jika tidak terpasang -> Gmail web (lihat openHelpEmail)
      ios: 'googlegmail:///co?to=' + encodeURIComponent(to) + '&subject=' + encodeURIComponent(su) + '&body=' + encodeURIComponent(body),
    };
  }

  // Buka email bantuan sesuai perangkat: Android -> aplikasi Gmail, iOS -> aplikasi Gmail (cadangan web bila tidak terpasang), desktop -> Gmail web.
  function openHelpEmail(user, cat) {
    const t = helpTemplates(user, cat), u = gmailUrls(HELP_CONTACT.email, t.subject, t.email);
    const ua = navigator.userAgent || '';
    const isAndroid = /Android/i.test(ua);
    const isIOS = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    if (isAndroid) { window.location.href = u.android; return u.android; }
    if (isIOS) {
      let left = false;
      const onHide = () => { if (document.hidden) left = true; };
      document.addEventListener('visibilitychange', onHide);
      window.location.href = u.ios;
      setTimeout(() => { document.removeEventListener('visibilitychange', onHide); if (!left) window.location.href = u.web; }, 1500);
      return u.ios;
    }
    window.open(u.web, '_blank', 'noopener');          // desktop: Gmail web (langsung ke layar tulis bila sudah login)
    return u.web;
  }

  // Buat link WhatsApp (wa.me) dengan teks pesan bantuan yang sudah terisi.
  function helpWaUrl(user, cat) {
    return 'https://wa.me/' + HELP_CONTACT.wa + '?text=' + encodeURIComponent(helpTemplates(user, cat).wa);
  }

  /* Ikon Keluar: SATU sumber untuk sidebar kiri & dropdown profil (kotak + panah keluar ke kanan) */
  // Ikon-ikon SVG yang dipakai ulang (keluar, mode gelap, avatar bawaan).
  const LOGOUT_ICON = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><polyline points="16 17 21 12 16 7"/><line x1="21" y1="12" x2="9" y2="12"/></svg>';
  const MOON_ICON = '<svg class="tb-theme-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>';

  const AVATAR_DEFAULT = '<svg viewBox="0 0 40 40" width="32" height="32"><circle cx="20" cy="15" r="6" fill="none" stroke="#2563EB" stroke-width="2.5"/><path d="M8 33c1.5-6.5 6.5-10 12-10s10.5 3.5 12 10" fill="none" stroke="#2563EB" stroke-width="2.5" stroke-linecap="round"/></svg>';

  /* Topbar ala SIAKAD: breadcrumb di kiri, menu akun (profil, ganti password, keluar) di kanan */
  // Pasang topbar: breadcrumb di kiri, menu akun (profil, ganti password, mode gelap, keluar) di kanan.
  function mountTopbar(user, { roleLabel } = {}) {
    const host = document.querySelector('.main');
    // Cegah topbar dipasang dua kali.
    if (!host || host.querySelector('.app-topbar')) return;
    const esc = UI.esc;
    const org = user.organisasi && user.organisasi.nama_organisasi;
    const isMhs = user.role === 'Mahasiswa' && org;
    // Mahasiswa menampilkan nama organisasi sebagai judul dan nama pengguna sebagai sub; role lain menampilkan nama dan perannya.
    const nama = isMhs ? org.split(' - ')[0] : (user.nama_profil || user.nama);
    const sub = isMhs ? user.nama : (roleLabel || user.role || '');
    const photo = global.Auth && Auth.getPhoto ? Auth.getPhoto(user.email || '') : null;
    const avatar = photo ? `<img src="${photo}" alt="" style="width:100%; height:100%; border-radius:50%; object-fit:cover;">` : AVATAR_DEFAULT;
    const pageTitle = document.getElementById('page-title');

    // Cek apakah tema gelap sedang aktif (untuk status toggle Mode Gelap).
    const isDark = !!(global.ArenaTheme && ArenaTheme.get() === 'dark');

    const bar = document.createElement('header');
    bar.className = 'app-topbar';
    bar.innerHTML = `
      <nav class="tb-crumb" aria-label="Breadcrumb"><span class="tb-crumb-root">ARENA</span><span class="tb-sep">/</span><span class="tb-crumb-page" id="crumb-page">${esc(pageTitle ? pageTitle.textContent : '')}</span></nav>
      <div class="tb-account">
        <button type="button" class="tb-profile" id="tb-profile" aria-haspopup="menu" aria-expanded="false" title="Menu akun">
          <span class="avatar" aria-hidden="true">${avatar}</span>
          <span class="tb-id"><span class="tb-name">${esc(nama)}</span><span class="tb-sub">${esc(sub)}</span></span>
          <svg class="tb-caret" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
        </button>
        <div class="tb-menu" role="menu" aria-labelledby="tb-profile">
          <button type="button" class="tb-item" role="menuitem" data-tb="profil"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/><circle cx="12" cy="7" r="4"/></svg>Lihat &amp; Edit Profil</button>
          <button type="button" class="tb-item" role="menuitem" data-tb="sandi"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>Ganti Password</button>
          <button type="button" class="tb-item tb-theme" role="menuitemcheckbox" data-tb="tema" aria-checked="${isDark ? 'true' : 'false'}">${MOON_ICON}<span class="tb-theme-label">Mode Gelap</span><span class="tb-switch" aria-hidden="true"></span></button>
          <div class="tb-divider" role="separator"></div>
          <button type="button" class="tb-item tb-logout" role="menuitem" data-tb="keluar">${LOGOUT_ICON}Keluar</button>
        </div>
      </div>`;
    host.insertBefore(bar, host.firstChild);

    const btn = bar.querySelector('#tb-profile');
    const acc = bar.querySelector('.tb-account');
    const editor = profileEditor(user, btn);
    // Buka/tutup menu akun sekaligus memperbarui atribut aksesibilitas aria-expanded.
    const setOpen = (v) => { acc.classList.toggle('open', v); btn.setAttribute('aria-expanded', v ? 'true' : 'false'); };

    // Event menu akun: klik profil membuka/menutup; klik di luar atau tekan Escape menutup.
    btn.addEventListener('click', (e) => { e.stopPropagation(); setOpen(!acc.classList.contains('open')); });
    document.addEventListener('click', (e) => { if (!acc.contains(e.target)) setOpen(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && acc.classList.contains('open')) { setOpen(false); btn.focus(); } });
    // Event klik item menu akun: tema, profil, ganti password (membuka tab Keamanan), atau keluar.
    bar.querySelector('.tb-menu').addEventListener('click', (e) => {
      const it = e.target.closest('.tb-item');
      if (!it) return;
      // Mode Gelap: dropdown TIDAK ditutup agar perubahan toggle terlihat
      if (it.dataset.tb === 'tema') {
        if (global.ArenaTheme) ArenaTheme.toggle();
        return;
      }
      setOpen(false);
      if (it.dataset.tb === 'profil') editor.open();
      else if (it.dataset.tb === 'sandi') editor.open('security');
      else konfirmasiKeluar();
    });
    // Event kustom untuk membuka modal profil dari bagian lain halaman.
    document.addEventListener('arena:open-profile', () => editor.open());

    // Sinkronkan status toggle Mode Gelap dengan tema aktif saat tema berubah.
    // Jaga status toggle Mode Gelap tetap sesuai tema aktif
    const themeItem = bar.querySelector('.tb-theme');
    const syncTheme = () => {
      if (!themeItem || !global.ArenaTheme) return;
      themeItem.setAttribute('aria-checked', ArenaTheme.get() === 'dark' ? 'true' : 'false');
    };
    document.addEventListener('arena:theme', syncTheme);
    syncTheme();

    // Judul breadcrumb mengikuti perubahan judul halaman secara otomatis (MutationObserver).
    if (pageTitle) {
      const crumb = bar.querySelector('#crumb-page');
      new MutationObserver(() => { crumb.textContent = pageTitle.textContent; }).observe(pageTitle, { childList: true, characterData: true, subtree: true });
    }
  }

  // Fungsi utama: bangun sidebar, header, dan area konten sesuai role pengguna, lalu mengembalikan {user, show}.
  function mount({ title, profile = true }) {
    const user = Auth.current();
    // Penjaga halaman: belum login -> arahkan ke halaman login.
    if (!user) {
      window.location.replace('../login.html');
      return;
    }

    // Tentukan metadata role (label, menu sidebar, halaman utama); bila tidak ditemukan, pilih cadangan berdasarkan nama role.
    let meta = (user.role === 'Approver' && user.roleMeta) || (global.Auth && Auth.ROLES && Auth.ROLES[user.role]) || user.roleMeta;
    if (!meta) {
      if (user.role === 'Approver' || ['Presiden BEM', 'DosPem', 'Kajur', 'Wadir'].includes(user.role)) {
        meta = {
          label: user.nama_jabatan || 'Approver',
          sub: 'Approver',
          tahap: 1,
          home: 'pages/dashboard-approver.html',
          menu: [
            { key: 'dashboard', label: 'Dashboard',            title: 'Dashboard' },
            { key: 'antrean',   label: 'Antrean Persetujuan',  title: 'Daftar Pengajuan Menunggu Tinjauan' },
            { key: 'arsip',     label: 'Arsip Kegiatan',       title: 'Daftar Pengajuan Menunggu Tinjauan' },
          ]
        };
      } else if (user.role === 'Satpam') {
        meta = {
          label: 'Satpam',
          sub: 'Satpam',
          home: 'pages/dasboard-satpam.html',
          menu: [
            { key: 'dashboard', label: 'Dashboard',    title: 'Jadwal Acara' },
            { key: 'jadwal',    label: 'Jadwal Acara', title: 'Semua Jadwal Acara' }
          ]
        };
      } else if (user.role === 'Admin' || user.role === 'AdminTU') {
        meta = {
          label: 'Admin TU',
          sub: 'Staff TU/Admin',
          home: 'pages/dashboard-admin.html',
          menu: [
            { key: 'dashboard', label: 'Dashboard', title: 'Kelola Gedung & Laporan' },
            { key: 'pengajuan', label: 'Pengajuan', title: 'Kelola Gedung & Laporan' }
          ]
        };
      } else {
        meta = {
          label: 'Mahasiswa',
          sub: 'Mahasiswa',
          home: 'pages/dashboard-mahasiswa.html',
          menu: [
            { key: 'ajukan', label: 'Ajukan Peminjaman', title: 'Ajukan Peminjaman' },
            { key: 'riwayat', label: 'Riwayat Pengajuan', title: 'Riwayat Pengajuan' },
            { key: 'jadwal',  label: 'Jadwal Acara',      title: 'Jadwal Acara Real-Time' }
          ]
        };
      }
    }
    const esc = UI.esc;

    const org = user.organisasi && user.organisasi.nama_organisasi;
    const display = (user.role === 'Mahasiswa' && org) ? org.split(' - ')[0] : user.nama;
    const email = user.email || '';

    // Teks sub-judul halaman: approver menampilkan jabatan, lainnya menampilkan "Masuk sebagai <peran>".
    const sub = (meta.tahap
      ? `Masuk Sebagai Approver - <span class="tahap">Tahap</span> : <b>${esc(meta.label)}</b>`
      : `Masuk sebagai ${esc(meta.sub)}`) + (profile && display === user.nama ? '' : ` &middot; ${esc(user.nama)}`);

    // Tombol menu sidebar; item pertama aktif secara default.
    const menu = meta.menu.map((m, i) =>
      `<button class="menu-item ${i === 0 ? 'active' : ''}" data-menu="${m.key}">${esc(m.label)}</button>`).join('');

    // Tombol Bantuan hanya untuk non-admin (admin tidak memiliki halaman Bantuan).
    const isAdmin = user.role === 'Admin' || user.role === 'AdminTU';
    const help = !isAdmin
      ? '<button type="button" class="help" id="btn-bantuan" title="Pusat Bantuan & Tanya Jawab"><svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="12" cy="12" r="10"/><path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg><span>Bantuan</span></button>'
      : '';



    // HTML halaman Pusat Bantuan (hanya non-admin): panduan per peran, FAQ akordeon, dan kotak kontak helpdesk.
    // Isi FAQ menjelaskan: bentrok jadwal, lama proses, revisi proposal, verifikasi satpam, format berkas, multi-tempat, dan ganti sandi/foto.
    const bantuanSectionHtml = !isAdmin ? `
      <section class="view" data-view="bantuan" style="display:none;">
        <button type="button" class="bantuan-btn-back" id="btn-back-from-bantuan">
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><line x1="19" y1="12" x2="5" y2="12"/><polyline points="12 19 5 12 12 5"/></svg>
          Kembali ke Menu Utama
        </button>

        <div class="bantuan-hero">
          <div class="bantuan-hero-text">
            <h2>Pusat Bantuan &amp; Tanya Jawab (Q&amp;A)</h2>
            <p>Panduan lengkap sistem reservasi tempat ARENA, regulasi peminjaman, deteksi bentrok, dan alur persetujuan estafet digital.</p>
          </div>
          <div class="bantuan-search-box">
            <svg class="bantuan-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
            <input type="text" id="qa-search-input" placeholder="Cari pertanyaan atau kata kunci bantuan...">
          </div>
        </div>

        <h3 style="font-size:18px; font-weight:800; margin-bottom:14px;">Panduan Berdasarkan Peran Anda</h3>
        <div class="bantuan-grid-roles">
          <div class="bantuan-role-card">
            <span class="bantuan-role-badge">Pengaju / Ormawa</span>
            <h4>Organisasi Mahasiswa</h4>
            <ul>
              <li>Peminjaman dapat mencakup <b>gedung utuh</b> atau <b>beberapa ruangan</b> sekaligus.</li>
              <li>Wajib mengisi nama &amp; kontak <b>Penanggung Jawab</b> acara (nama, NIM, dan kontak WhatsApp/HP).</li>
              <li>Unggah proposal PDF atau Word/DOCX (maks. 5MB). Format surat dapat diunduh di formulir peminjaman.</li>
              <li>Jika status <b>Need-Revision</b>, unggah versi revisi melalui tombol perbaikan di riwayat.</li>
            </ul>
          </div>

          <div class="bantuan-role-card">
            <span class="bantuan-role-badge">Approver</span>
            <h4>Pejabat &amp; Pembina</h4>
            <ul>
              <li>Kotak masuk hanya menampilkan pengajuan yang <b>sudah giliran Anda</b>.</li>
              <li>Periksa detail acara, penanggung jawab, dan proposal versi terbaru.</li>
              <li>Tersedia 3 opsi keputusan: <b>Disetujui</b>, <b>Minta Revisi</b>, atau <b>Ditolak</b>.</li>
              <li>Catatan wajib diisi saat memilih opsi Minta Revisi atau Tolak.</li>
            </ul>
          </div>

          <div class="bantuan-role-card">
            <span class="bantuan-role-badge">Petugas Keamanan</span>
            <h4>Satpam Penjaga</h4>
            <ul>
              <li>Hanya menampilkan kegiatan di gedung-gedung yang menjadi wilayah tugas Anda.</li>
              <li>Tersedia pemindai QR untuk memeriksa keabsahan surat izin peminjaman di lokasi.</li>
              <li>Status waktu otomatis terdeteksi: <i>Belum Mulai</i>, <i>Sedang Berlangsung</i>, atau <i>Sudah Berakhir</i>.</li>
              <li>Dilengkapi tombol panggilan darurat langsung ke Penanggung Jawab kegiatan.</li>
            </ul>
          </div>
        </div>

        <h3 style="font-size:18px; font-weight:800; margin-bottom:14px;">Pertanyaan yang Sering Diajukan (FAQ)</h3>
        <div class="bantuan-qa-list" id="qa-list-container">
          <div class="bantuan-qa-item active">
            <button type="button" class="bantuan-qa-question">
              <span>Bagaimana jika tanggal atau jam yang saya pilih bentrok?</span>
              <span class="bantuan-qa-icon">&#9660;</span>
            </button>
            <div class="bantuan-qa-answer">
              Sistem ARENA dilengkapi dengan validasi bentrok otomatis secara real-time. Jika gedung atau ruangan yang Anda pilih sudah disetujui (Approved) untuk kegiatan organisasi lain pada rentang waktu yang sama, sistem akan menolak formulir dan memberi tahu jadwal yang sudah terisi.
            </div>
          </div>

          <div class="bantuan-qa-item">
            <button type="button" class="bantuan-qa-question">
              <span>Berapa lama rata-rata proses persetujuan peminjaman ruangan?</span>
              <span class="bantuan-qa-icon">&#9660;</span>
            </button>
            <div class="bantuan-qa-answer">
              Karena berkas didistribusikan secara estafet digital, approver langsung menerima berkas saat giliran tiba. Proses normal biasanya memakan waktu 1–3 hari kerja. 
            </div>
          </div>

          <div class="bantuan-qa-item">
            <button type="button" class="bantuan-qa-question">
              <span>Bagaimana jika ada approver yang meminta revisi proposal?</span>
              <span class="bantuan-qa-icon">&#9660;</span>
            </button>
            <div class="bantuan-qa-answer">
              Status pengajuan Anda akan berubah menjadi <b>Need-Revision</b> disertai catatan arahan dari approver bersangkutan. Cukup buka menu Riwayat Pengajuan, klik tombol "Kirim Revisi Proposal", lalu unggah berkas proposal baru (v2, v3, dst.). Alur persetujuan akan langsung dilanjutkan dari approver yang meminta revisi tanpa harus mengulang dari awal.
            </div>
          </div>

          <div class="bantuan-qa-item">
            <button type="button" class="bantuan-qa-question">
              <span>Bagaimana Satpam memverifikasi kegiatan saya di lokasi?</span>
              <span class="bantuan-qa-icon">&#9660;</span>
            </button>
            <div class="bantuan-qa-answer">
              Setiap pengajuan yang telah disetujui penuh (Approved) akan otomatis memiliki sertifikat peminjaman resmi ber-QR Code. Tunjukkan QR Code tersebut kepada petugas satpam saat memasuki gedung. Satpam akan memindai QR Code untuk memeriksa keabsahan surat dan kesesuaian waktu peminjaman.
            </div>
          </div>

          <div class="bantuan-qa-item">
            <button type="button" class="bantuan-qa-question">
              <span>Format dan ukuran berkas apa yang diterima saat mengunggah proposal?</span>
              <span class="bantuan-qa-icon">&#9660;</span>
            </button>
            <div class="bantuan-qa-answer">
              Sistem ARENA menerima berkas dokumen berformat PDF, DOC, atau DOCX dengan batas ukuran maksimal 5MB. Pastikan berkas dapat dibuka dengan jelas dan memuat rincian kegiatan secara lengkap.
            </div>
          </div>

          <div class="bantuan-qa-item">
            <button type="button" class="bantuan-qa-question">
              <span>Apakah satu pengajuan bisa meminjam beberapa ruangan atau gedung utuh?</span>
              <span class="bantuan-qa-icon">&#9660;</span>
            </button>
            <div class="bantuan-qa-answer">
              Ya, sistem mendukung peminjaman multi-tempat. Anda dapat memilih tipe sewa "Gedung Utuh" atau memilih beberapa ruangan sekaligus (misalnya 2 laboratorium komputer berbeda) serta menentukan rentang waktu satu hari atau beberapa hari (multi-hari).
            </div>
          </div>

          <div class="bantuan-qa-item">
            <button type="button" class="bantuan-qa-question">
              <span>Bagaimana cara mengganti kata sandi atau foto profil akun saya?</span>
              <span class="bantuan-qa-icon">&#9660;</span>
            </button>
            <div class="bantuan-qa-answer">
              Klik nama atau foto profil Anda di pojok kanan atas dashboard, lalu pilih Lihat &amp; Edit Profil atau Ganti Password. Dari sana Anda dapat memperbarui foto profil dan mengubah kata sandi baru.
            </div>
          </div>
        </div>

        <div class="bantuan-contact-box" id="bantuan-contact">
          <div class="bantuan-contact-info">
            <h4>Masih Membutuhkan Bantuan Teknis?</h4>
            <p>Pilih jenis kendala, lalu kirim lewat email atau WhatsApp. Isi pesan sudah disiapkan otomatis dan dapat Anda ubah sebelum dikirim.</p>
            <label class="bantuan-kendala"><span>Jenis kendala</span>
              <select id="bantuan-kategori">${HELP_CATEGORIES.map((c, i) => `<option value="${i}">${esc(c.label)}</option>`).join('')}</select>
            </label>
          </div>
          <div class="bantuan-contact-actions">
            <button type="button" class="btn btn-pill btn-ghost" id="btn-email-helpdesk">Email Helpdesk</button>
            <button type="button" class="btn btn-pill btn-primary" id="btn-wa-tu">WhatsApp TU Kampus</button>
          </div>
        </div>
      </section>
    ` : '';

    // Ganti isi halaman: konten asli dibungkus ke dalam kerangka aplikasi (sidebar + header + konten).
    const shell = document.getElementById('app');
    const content = shell.innerHTML;
    shell.className = 'app';
    shell.innerHTML = `
      <aside class="sidebar">
        <div class="brand"><div class="brand-logo">A</div>ARENA</div>
        ${menu}
        <div class="sidebar-foot">${help}<button class="logout" id="btn-logout">${LOGOUT_ICON}Keluar</button></div>
      </aside>
      <main class="main">
        <div class="page-head">
          <div class="page-head-text">
            <h1 class="page-title" id="page-title">${esc(title)}</h1>
            <div class="page-sub" id="page-sub">${sub}</div>
          </div>
        </div>
        ${content}
        ${bantuanSectionHtml}
      </main>`;

    // Ganti tampilan (view) saat menu diklik.
    // Ganti section saat menu diklik
    const views = shell.querySelectorAll('.view');
    const btnBantuan = document.getElementById('btn-bantuan');
    const btnBackBantuan = document.getElementById('btn-back-from-bantuan');
    const elPageTitle = document.getElementById('page-title');
    const elPageSub = document.getElementById('page-sub');

    // Tampilkan satu view berdasarkan kunci menu; view lain disembunyikan, judul halaman diperbarui, dan event "arena:view" dikirim agar halaman memuat datanya.
    function show(key) {
      // Kasus khusus view "bantuan" (bukan bagian menu role).
      if (key === 'bantuan') {
        shell.querySelectorAll('.menu-item').forEach((b) => b.classList.remove('active'));
        if (btnBantuan) btnBantuan.classList.add('active');
        views.forEach((v) => {
          const isTarget = v.dataset.view === 'bantuan';
          v.classList.toggle('active', isTarget);
          v.style.display = isTarget ? 'block' : 'none';
        });
        if (elPageTitle) elPageTitle.textContent = 'Pusat Bantuan & Tanya Jawab (Q&A)';
        if (elPageSub) elPageSub.textContent = 'Panduan dan tanya jawab seputar sistem peminjaman tempat ARENA';
        document.dispatchEvent(new CustomEvent('arena:view', { detail: 'bantuan' }));
        return;
      }

      if (btnBantuan) btnBantuan.classList.remove('active');
      const item = meta.menu.find((m) => m.key === key);
      shell.querySelectorAll('.menu-item').forEach((b) => b.classList.toggle('active', b.dataset.menu === key));
      views.forEach((v) => {
        const isTarget = v.dataset.view === key;
        v.classList.toggle('active', isTarget);
        v.style.display = isTarget ? 'block' : 'none';
      });
      if (elPageTitle) elPageTitle.textContent = (item && item.title) || title;
      if (elPageSub) elPageSub.innerHTML = sub;
      document.dispatchEvent(new CustomEvent('arena:view', { detail: key }));
    }

    // Event klik menu sidebar dan tombol Bantuan/Kembali.
    shell.querySelectorAll('.menu-item').forEach((b) => { b.onclick = () => show(b.dataset.menu); });
    if (btnBantuan) btnBantuan.onclick = () => show('bantuan');
    if (btnBackBantuan) btnBackBantuan.onclick = () => show(meta.menu[0].key);

    // Tombol kontak Bantuan: email (Gmail) dan WhatsApp, memakai jenis kendala yang dipilih di dropdown.
    // Tombol kontak Bantuan (Gmail / WhatsApp)
    const selKat = document.getElementById('bantuan-kategori');
    const curCat = () => HELP_CATEGORIES[Number(selKat && selKat.value) || 0];
    const btnMail = document.getElementById('btn-email-helpdesk');
    const btnWa = document.getElementById('btn-wa-tu');
    if (btnMail) btnMail.onclick = () => { global.__lastHelpUrl = openHelpEmail(user, curCat()); };
    if (btnWa) btnWa.onclick = () => { global.__lastHelpUrl = helpWaUrl(user, curCat()); window.open(global.__lastHelpUrl, '_blank', 'noopener'); };

    // FAQ akordeon: klik pertanyaan membuka jawabannya dan menutup yang lain.
    // Interaktivitas Q&A di dalam Bantuan
    const qaItems = shell.querySelectorAll('.bantuan-qa-item');
    qaItems.forEach((item) => {
      const qBtn = item.querySelector('.bantuan-qa-question');
      if (qBtn) {
        qBtn.onclick = () => {
          const isActive = item.classList.contains('active');
          qaItems.forEach((i) => i.classList.remove('active'));
          if (!isActive) item.classList.add('active');
        };
      }
    });

    // Pencarian FAQ: sembunyikan item yang teksnya tidak memuat kata kunci.
    const searchInput = document.getElementById('qa-search-input');
    if (searchInput) {
      searchInput.oninput = () => {
        const q = searchInput.value.toLowerCase().trim();
        qaItems.forEach((item) => {
          const text = item.textContent.toLowerCase();
          item.style.display = text.includes(q) ? 'block' : 'none';
        });
      };
    }

    // Tampilkan menu pertama saat halaman dimuat, lalu pasang topbar (bila profile = true).
    show(meta.menu[0].key);

    if (profile) mountTopbar(user, { roleLabel: meta.label });

    // Tombol Keluar: minta konfirmasi dulu.
    document.getElementById('btn-logout').onclick = konfirmasiKeluar;
    return { user, show };
  }

  /* ---------- Konfirmasi Keluar: dipakai tombol Keluar di sidebar & dropdown profil, semua role ---------- */
  function pasangGayaKeluar() {
    if (document.getElementById('lo-style')) return;
    const st = document.createElement('style');
    st.id = 'lo-style';
    st.textContent = `
      .lo-overlay { position: fixed; inset: 0; z-index: 10000; display: flex; align-items: center; justify-content: center;
        background: rgba(0,0,0,.5); -webkit-backdrop-filter: blur(4px); backdrop-filter: blur(4px); }
      .lo-box { box-sizing: border-box; width: calc(100% - 32px); max-width: 300px; max-height: calc(100% - 32px); overflow-y: auto;
        padding: 20px; border-radius: 16px; background: #FFFFFF; color: #0F172A; text-align: center; box-shadow: 0 20px 50px rgba(0,0,0,.25); }
      .lo-icon { width: 40px; height: 40px; margin: 0 auto 8px; border-radius: 50%; display: flex; align-items: center; justify-content: center; background: #FEF2F2; color: #DC2626; }
      .lo-icon svg { width: 20px; height: 20px; }
      .lo-box h2 { margin: 0 0 4px; font-size: 16px; font-weight: 600; line-height: 1.5; color: inherit; }
      .lo-box p { margin: 0; font-size: 12px; line-height: 1.5; color: #64748B; }
      .lo-actions { display: flex; gap: 8px; margin-top: 16px; }
      .lo-actions button { flex: 1; padding: 6px 12px; border: 0; border-radius: 8px; font: inherit; font-size: 13px; line-height: 20px; font-weight: 600; cursor: pointer; }
      .lo-actions button:focus-visible { outline: 2px solid #2563EB; outline-offset: 2px; }
      @media (pointer: coarse) { .lo-actions button { min-height: 40px; } }
      .lo-batal { background: #F1F5F9; color: #334155; }
      .lo-batal:hover { background: #E2E8F0; }
      .lo-ya { background: #DC2626; color: #FFFFFF; }
      .lo-ya:hover { background: #B91C1C; }
      html[data-theme="dark"] .lo-box { background: #1E293B; color: #F8FAFC; }
      html[data-theme="dark"] .lo-box p { color: #94A3B8; }
      html[data-theme="dark"] .lo-icon { background: rgba(239,68,68,.15); color: #F87171; }
      html[data-theme="dark"] .lo-batal { background: #334155; color: #E2E8F0; }
      html[data-theme="dark"] .lo-batal:hover { background: #475569; }`;
    document.head.appendChild(st);
  }

  function konfirmasiKeluar() {
    if (document.querySelector('.lo-overlay')) return;
    pasangGayaKeluar();
    const asal = document.activeElement;
    const ov = document.createElement('div');
    ov.className = 'lo-overlay';
    ov.innerHTML = `<div class="lo-box" role="alertdialog" aria-modal="true" aria-labelledby="lo-judul" aria-describedby="lo-pesan">
      <div class="lo-icon" aria-hidden="true">${LOGOUT_ICON}</div>
      <h2 id="lo-judul">Konfirmasi Keluar</h2>
      <p id="lo-pesan">Apakah Anda yakin ingin keluar?</p>
      <div class="lo-actions">
        <button type="button" class="lo-batal">Batal</button>
        <button type="button" class="lo-ya">Ya, Keluar</button>
      </div></div>`;
    const batal = ov.querySelector('.lo-batal'), ya = ov.querySelector('.lo-ya');
    const tutup = () => {
      document.removeEventListener('keydown', tombol, true);
      ov.remove();
      if (asal && asal.focus) asal.focus();
    };
    // Esc menutup modal; Tab hanya berpindah di antara dua tombol.
    const tombol = (e) => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); tutup(); }
      else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === batal ? ya : batal).focus(); }
    };
    batal.onclick = tutup;
    ov.addEventListener('click', (e) => { if (e.target === ov) tutup(); });   // klik area gelap = batal
    ya.onclick = () => { ya.disabled = true; Auth.logout(); window.location.href = '../login.html'; };
    document.addEventListener('keydown', tombol, true);
    document.body.appendChild(ov);
    batal.focus();
  }

  // Fungsi yang dibuka ke halaman lain lewat objek global Shell.
  global.Shell = { mount, mountTopbar, profileEditor, konfirmasiKeluar, LOGOUT_ICON };
})(window);
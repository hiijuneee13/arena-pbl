(function (global) {
  'use strict';

  // Kunci-kunci sessionStorage: sesi login, nomor HP, penghitung kunci login, dan nama profil.
  const SESSION_KEY = 'arena_session';
  const PHONE_KEY = 'arena_phones';
  const LOCK_KEY = 'arena_loginlock';
  const PROFILE_KEY = 'arena_profile_names';
  // Batas login: setelah 5 kali gagal berturut-turut, akun dikunci 5 menit (dalam milidetik).
  const LOGIN_MAX_FAIL = 5, LOCK_MS = 5 * 60 * 1000;
  // Daftar kata sandi yang terlalu umum dan ditolak oleh aturan kata sandi.
  const COMMON = ['arena123', 'password', 'password1', 'password123', 'qwerty123', '12345678', '123456789', 'admin123', 'polinema123', 'kata sandi'];
  // Alamat dasar API backend, dihitung relatif terhadap lokasi file script ini.
  const BASE = new URL('../../../backend/api/', (document.currentScript && document.currentScript.src) || global.location.href).href;

  // Baca JSON dari sessionStorage; bila storage tidak tersedia, pakai cadangan di objek window.
  function jget(k, d) { try { return JSON.parse(sessionStorage.getItem(k)) || d; } catch (e) { return global['__' + k] || d; } }
  // Simpan JSON ke sessionStorage; bila gagal, simpan di objek window sebagai cadangan.
  function jset(k, v) { try { sessionStorage.setItem(k, JSON.stringify(v)); } catch (e) { global['__' + k] = v; } }

  /* Aturan kata sandi. Mengembalikan daftar pelanggaran (kosong = valid). */
  // Validasi kata sandi: setiap aturan punya "ok" (lolos/tidak) dan "text" (pesan yang ditampilkan).
  function passwordRules(pwd, email) {
    pwd = String(pwd || '');
    // Ambil bagian depan email (sebelum @) untuk dicek agar tidak dipakai di dalam kata sandi.
    const local = String(email || '').split('@')[0].toLowerCase();
    return [
      // Aturan 1: panjang kata sandi minimal 8 karakter.
      { ok: pwd.length >= 8, text: 'Minimal 8 karakter' },
      // Aturan 2: harus ada huruf kecil DAN huruf besar.
      { ok: /[a-z]/.test(pwd) && /[A-Z]/.test(pwd), text: 'Mengandung huruf besar dan huruf kecil' },
      // Aturan 3: harus ada minimal satu angka.
      { ok: /\d/.test(pwd), text: 'Mengandung angka' },
      // Aturan 4: harus ada minimal satu simbol (karakter selain huruf dan angka).
      { ok: /[^A-Za-z0-9]/.test(pwd), text: 'Mengandung simbol (mis. ! @ # $)' },
      // Aturan 5: tidak boleh memuat nama email (bila nama email minimal 3 huruf) dan tidak boleh termasuk daftar kata sandi umum (COMMON).
      { ok: !(local.length >= 3 && pwd.toLowerCase().includes(local)) && !COMMON.includes(pwd.toLowerCase()), text: 'Tidak umum dan tidak memuat nama email' },
    ];
  }
  // Mengembalikan hanya teks aturan yang TIDAK terpenuhi; array kosong berarti kata sandi valid.
  function passwordIssues(pwd, email) { return passwordRules(pwd, email).filter((r) => !r.ok).map((r) => r.text); }

  /* ---- Pembatas percobaan login ---- */
  // Cek status kunci login untuk satu email; mengembalikan data kunci bila masih berlaku, selain itu null.
  function lockState(key) { const l = jget(LOCK_KEY, {})[key]; return l && l.until > Date.now() ? l : null; }
  // Catat satu kegagalan login untuk email tersebut.
  function noteLoginFail(key) {
    const all = jget(LOCK_KEY, {}), l = all[key] || { fails: 0, until: 0 };
    // Bila masa kunci sebelumnya sudah lewat, reset hitungan gagal dan masa kunci.
    if (l.until && l.until <= Date.now()) { l.fails = 0; l.until = 0; }
    // Tambah hitungan gagal.
    l.fails += 1;
    // Jika sudah mencapai batas (5x), aktifkan kunci selama LOCK_MS lalu reset hitungan gagal.
    if (l.fails >= LOGIN_MAX_FAIL) { l.until = Date.now() + LOCK_MS; l.fails = 0; }
    all[key] = l; jset(LOCK_KEY, all);
  }
  // Hapus catatan gagal login (dipanggil saat login berhasil atau sandi berhasil direset).
  function clearLoginFail(key) { const all = jget(LOCK_KEY, {}); delete all[key]; jset(LOCK_KEY, all); }

  /* ---- Foto profil: disimpan di server (backend/api/auth/foto.php). Browser hanya menyimpan penanda versi agar cache tidak basi. ---- */
  // Penanda versi foto di browser; dipakai untuk membuat URL foto berbeda agar cache tidak basi.
  const FOTO_V_KEY = 'arena_foto_v';
  function fotoVersi() { try { return sessionStorage.getItem(FOTO_V_KEY) || ''; } catch (e) { return global.__fotoV || ''; } }
  function setFotoVersi(v) {
    try { if (v) sessionStorage.setItem(FOTO_V_KEY, String(v)); else sessionStorage.removeItem(FOTO_V_KEY); }
    catch (e) { global.__fotoV = v ? String(v) : ''; }
  }
  // URL foto bila akun ini punya foto, selain itu null (dipakai persis seperti sebelumnya)
  // Mengembalikan URL foto profil bila akun punya foto; jika tidak, null.
  function getPhoto() { const v = fotoVersi(); return v ? BASE + 'auth/foto.php?v=' + encodeURIComponent(v) : null; }
  // Dipanggil saat login: tanya server apakah akun ini sudah punya foto
  // Tanya server apakah akun ini punya foto, lalu simpan penanda versinya.
  async function refreshPhoto() {
    const r = await request('auth/foto.php?aksi=info');
    setFotoVersi(r.status === 'success' && r.ada ? (r.v || 1) : '');
  }
  // Unggah foto profil ke server memakai FormData; hasilnya {ok, message} untuk ditampilkan ke pengguna.
  async function uploadPhoto(file) {
    const fd = new FormData(); fd.append('foto', file);
    const r = await request('auth/foto.php', { method: 'POST', body: fd });
    if (r.status === 'success') setFotoVersi(r.v || Date.now());
    return { ok: r.status === 'success', message: r.message };
  }
  // Hapus foto profil di server; bila berhasil, penanda versi di browser dikosongkan.
  async function removePhoto() {
    const r = await request('auth/foto.php?aksi=hapus', { method: 'POST' });
    if (r.status === 'success') setFotoVersi('');
    return { ok: r.status === 'success', message: r.message };
  }

  // Nomor HP disimpan per email di sessionStorage (hanya di browser, tidak di database).
  function loadPhones() { try { return JSON.parse(sessionStorage.getItem(PHONE_KEY)) || {}; } catch(e) { return {}; } }
  function getPhone(email) { return loadPhones()[String(email).toLowerCase()] || ''; }
  function setPhone(email, num) {
    const p = loadPhones();
    p[String(email).toLowerCase()] = num;
    try { sessionStorage.setItem(PHONE_KEY, JSON.stringify(p)); } catch(e) {}
  }

  // Nomor HP juga disimpan permanen di database (backend/api/auth/kontak.php, kolom users.no_hp).
  // sessionStorage di atas tetap dipakai sebagai salinan agar getPhone() tetap sinkron; sumber utamanya database.
  // Ambil nomor dari server dan perbarui salinan di browser; bila gagal, pakai salinan terakhir.
  async function loadPhone(email) {
    const r = await request('auth/kontak.php');
    if (r.status === 'success') { setPhone(email, r.no_hp || ''); return r.no_hp || ''; }
    return getPhone(email);
  }
  // Simpan nomor ke database; hasilnya {ok, message} untuk ditampilkan ke pengguna. String kosong = hapus nomor.
  async function savePhone(email, num) {
    const r = await request('auth/kontak.php', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ no_hp: num })
    });
    if (r.status === 'success') setPhone(email, r.no_hp || '');
    return { ok: r.status === 'success', message: r.message };
  }

  /* ---- Metadata tiap role: label, halaman tujuan, menu sidebar ---- */
  // key menu = id section [data-view="..."] di halaman tujuan
  // 'home' relatif dari login.html
  // Menu sidebar untuk semua jenis approver (Dashboard, Antrean, Arsip).
  const APPROVER_MENU = [
    { key: 'dashboard', label: 'Dashboard',            title: 'Dashboard' },
    { key: 'antrean',   label: 'Antrean Persetujuan',  title: 'Daftar Pengajuan Menunggu Tinjauan' },
    { key: 'arsip',     label: 'Arsip Kegiatan',       title: 'Daftar Pengajuan Menunggu Tinjauan' },
  ];
  // Pembuat metadata role approver; "tahap" menandai urutan tahap persetujuan bawaan jabatan.
  const approver = (label, tahap) => ({ label, sub: 'Approver', home: 'pages/dashboard-approver.html', menu: APPROVER_MENU, tahap });

  // Peta role -> label, halaman tujuan setelah login, dan menu sidebar. Kunci role harus sama dengan nilai "role" dari backend.
  const ROLES = {
    Mahasiswa:      { label: 'Mahasiswa', sub: 'Mahasiswa', home: 'pages/dashboard-mahasiswa.html',
                      menu: [{ key: 'ajukan', label: 'Ajukan Peminjaman', title: 'Ajukan Peminjaman' },
                             { key: 'riwayat', label: 'Riwayat Pengajuan', title: 'Riwayat Pengajuan' },
                             { key: 'jadwal',  label: 'Jadwal Acara',      title: 'Jadwal Acara Real-Time' }] },
    Approver:       approver('Approver', 1),
    'Presiden BEM': approver('Presiden BEM', 1),
    DosPem:         approver('Dosen Pembina', 2),
    Kajur:          approver('Ketua Jurusan', 3),
    Wadir:          approver('Wakil Direktur', 4),
    Admin:          { label: 'Admin TU', sub: 'Staff TU/Admin', home: 'pages/dashboard-admin.html',
                      menu: [{ key: 'dashboard', label: 'Dashboard', title: 'Kelola Gedung & Laporan' },
                             { key: 'pengajuan', label: 'Pengajuan', title: 'Kelola Gedung & Laporan' }] },
    AdminTU:        { label: 'Admin TU', sub: 'Staff TU/Admin', home: 'pages/dashboard-admin.html',
                      menu: [{ key: 'dashboard', label: 'Dashboard', title: 'Kelola Gedung & Laporan' },
                             { key: 'pengajuan', label: 'Pengajuan', title: 'Kelola Gedung & Laporan' }] },
    Satpam:         { label: 'Satpam', sub: 'Satpam', home: 'pages/dasboard-satpam.html',
                      menu: [{ key: 'dashboard', label: 'Dashboard',    title: 'Jadwal Acara' },
                             { key: 'jadwal',    label: 'Jadwal Acara', title: 'Semua Jadwal Acara' }] },
  };

  // Ambil daftar nama profil yang pernah diubah pengguna (disimpan per email).
  function loadNames() { return jget(PROFILE_KEY, {}); }

  // Simpan data sesi pengguna ke sessionStorage (dengan cadangan di window).
  function save(user) { try { sessionStorage.setItem(SESSION_KEY, JSON.stringify(user)); } catch (e) { global.__arenaUser = user; } }
  // Ambil pengguna yang sedang login; null bila belum login.
  function current() {
    try { return JSON.parse(sessionStorage.getItem(SESSION_KEY)) || null; } catch (e) { return global.__arenaUser || null; }
  }

  // Pembungkus fetch ke backend. Selalu mengembalikan objek JSON; bila gagal, mengembalikan {status:"error", message}.
  async function request(path, opts) {
    try {
      // credentials: "include" agar cookie sesi PHP ikut terkirim.
      const res = await fetch(BASE + path, Object.assign({ credentials: 'include' }, opts || {}));
      const text = await res.text();
      // Validasi respons: jika bukan JSON yang valid, tampilkan pesan "Respon server tidak valid."
      try { return JSON.parse(text); } catch (e) { return { status: 'error', message: 'Respon server tidak valid.' }; }
    } catch (e) {
      // Validasi koneksi: jika server tidak dapat dijangkau, tampilkan pesan error koneksi.
      return { status: 'error', message: 'Tidak dapat terhubung ke server backend.' };
    }
  }

  // Proses login: validasi input, cek kunci, kirim ke server, lalu simpan sesi.
  async function login(email, password) {
    // Rapikan email: hapus spasi dan ubah ke huruf kecil.
    const em = String(email || '').trim().toLowerCase();
    // Validasi input: email dan password wajib diisi. Pesan: "Email dan password wajib diisi!"
    if (!em || !password) throw new Error('Email dan password wajib diisi!');
    // Cek apakah email ini sedang terkunci akibat terlalu banyak percobaan gagal.
    const lk = lockState(em);
    // Bila terkunci, tolak login dan tampilkan sisa waktu kunci dalam menit.
    if (lk) throw new Error('Terlalu banyak percobaan gagal. Akun dikunci sementara, coba lagi dalam ' + Math.ceil((lk.until - Date.now()) / 60000) + ' menit.');

    const res = await request('auth/login.php', {
      method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ email: em, password })
    });
    // Jika server menolak login (sandi salah, dll), catat kegagalan lalu lempar pesan error dari server.
    if (res.status !== 'success') {
      noteLoginFail(em);
      throw new Error(res.message || 'Login gagal.');
    }
    // Login berhasil: hapus catatan gagal login.
    clearLoginFail(em);

    const b = res.user || {};
    const role = b.role;
    // Jabatan approver yang belum dikenal frontend tetap diperlakukan sebagai Approver.
    // jabatan approver baru di tabel jabatan yang belum dikenal frontend tetap diperlakukan sebagai Approver
    const meta = ROLES[role] || (b.role_db === 'approver' ? ROLES.Approver : ROLES.Approver);
    // Susun objek pengguna yang disimpan sebagai sesi.
    const user = {
      id_user: b.id_user,
      nama: b.nama,
      email: b.email || em,
      username: b.username,
      role,
      role_db: b.role_db,
      nama_jabatan: meta.label,
      organisasi: role === 'Mahasiswa' ? { nama_organisasi: b.nama_organisasi || b.nama } : null,
      roleMeta: meta,
      cabang: null,
      pos: null,
      nama_profil: loadNames()[b.email || em] || null
    };
    save(user);
    await refreshPhoto();   // cek ke server apakah akun ini punya foto profil
    return user;
  }

  // Simpan nama profil (nama tampilan) untuk pengguna yang sedang login.
  function setProfileName(name) {
    const u = current();
    if (!u) return null;
    const all = loadNames(); all[u.email] = name;
    jset(PROFILE_KEY, all);
    u.nama_profil = name; save(u);
    return u;
  }

  // Mengakhiri sesi di server (auth/logout.php) dan menghapus data sesi di browser
  function logout() {
    try { sessionStorage.removeItem(SESSION_KEY); } catch (e) {}
    try { sessionStorage.removeItem(FOTO_V_KEY); } catch (e) {}
    global.__arenaUser = null;
    try {
      fetch(BASE + 'auth/logout.php', { method: 'POST', credentials: 'include', keepalive: true }).catch(() => {});
    } catch (e) {}
  }

  // Penjaga halaman: pastikan pengguna login dan role-nya diizinkan; bila tidak, arahkan kembali ke halaman login.
  function requireRole(allowed, loginPath) {
    const u = current();
    // 'Approver' mewakili semua pengguna dengan role database approver (apa pun nama jabatannya)
    // Aturan akses: lolos bila "allowed" kosong, role cocok, atau role database = approver dan halaman mengizinkan "Approver".
    const boleh = !allowed || allowed.includes(u && u.role) || (u && u.role_db === 'approver' && allowed.includes('Approver'));
    // Jika belum login atau tidak berhak, pindah ke halaman login tanpa menyimpan riwayat halaman.
    if (!u || !boleh) { global.location.replace(loginPath || '../login.html'); return null; }
    return u;
  }

  /* ---- Lupa kata sandi (backend/api/auth/lupa_password.php) ---- */
  // Kotak surat demo: hanya terisi bila server berjalan dalam mode demo (kode OTP dikembalikan di respons).
  const demoMail = [];                                // hanya terisi saat server memakai mode demo
  // Helper kirim permintaan ke endpoint lupa password (menerima body JSON).
  const resetCall = (body) => request('auth/lupa_password.php', {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body)
  });

  // Langkah 1 lupa sandi: minta kode verifikasi (OTP) dikirim ke email.
  async function requestReset(email) {
    const res = await resetCall({ action: 'minta', email });
    if (res.status !== 'success') return { ok: false, message: res.message };
    if (res.demo_kode) {
      demoMail.unshift({ to: email, subject: 'Kode Verifikasi ARENA', body: 'Kode verifikasi Anda: ' + res.demo_kode + '. Berlaku 10 menit.' });
    }
    return { ok: true, message: res.message, cooldown: res.cooldown, demo: !!res.demo };
  }
  // Langkah 2 lupa sandi: verifikasi kode OTP; bila benar server memberi token untuk langkah berikutnya.
  async function verifyResetOtp(email, kode) {
    const res = await resetCall({ action: 'verifikasi', email, kode });
    return { ok: res.status === 'success', message: res.message, token: res.token, locked: !!res.locked };
  }
  // Langkah 3 lupa sandi: ganti sandi memakai token dari langkah 2.
  async function completeReset(email, token, newPwd) {
    // Validasi sandi baru terhadap aturan kata sandi sebelum dikirim ke server.
    const issues = passwordIssues(newPwd, email);
    // Jika ada aturan yang tidak terpenuhi, kembalikan pesan gabungan dan hentikan proses.
    if (issues.length) return { ok: false, message: 'Kata sandi baru belum memenuhi syarat: ' + issues.join('; ') + '.' };
    const res = await resetCall({ action: 'ganti', email, token, password_baru: newPwd });
    // Bila berhasil, buka kunci percobaan login untuk email ini.
    if (res.status === 'success') clearLoginFail(String(email).toLowerCase());    // buka kunci percobaan login
    return { ok: res.status === 'success', message: res.message, expired: !!res.expired };
  }
  function demoInbox() { return demoMail.slice(); }

  // Ganti sandi dari halaman profil (pengguna sudah login).
  async function changePassword(email, oldPwd, newPwd) {
    // Validasi 1: sandi baru harus memenuhi semua aturan kata sandi.
    const issues = passwordIssues(newPwd, email);
    if (issues.length) return { ok: false, message: 'Kata sandi baru belum memenuhi syarat: ' + issues.join('; ') + '.' };
    // Validasi 2: sandi baru tidak boleh sama dengan sandi lama. Pesan: "Kata sandi baru tidak boleh sama dengan yang lama."
    if (oldPwd === newPwd) return { ok: false, message: 'Kata sandi baru tidak boleh sama dengan yang lama.' };
    const res = await request('auth/profile.php?action=password', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      // Konfirmasi dikirim sama dengan sandi baru karena pencocokan sudah dilakukan di form.
      body: JSON.stringify({ password_lama: oldPwd, password_baru: newPwd, konfirmasi_password_baru: newPwd })
    });
    return { ok: res.status === 'success', message: res.message };
  }

  // Fungsi yang dibuka ke halaman lain lewat objek global Auth.
  global.Auth = {
    ROLES,
    login, logout, current,
    setProfileName, requireRole,
    requestReset, verifyResetOtp, completeReset, changePassword, passwordRules, passwordIssues, demoInbox,
    getPhoto, uploadPhoto, removePhoto, refreshPhoto, getPhone, setPhone, loadPhone, savePhone
  };
})(window);
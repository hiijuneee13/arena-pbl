/* =====================================================================
   ARENA - ui.js
   Helper interaksi global (animasi mikro): ripple tombol, toast,
   transisi pindah halaman, dropdown, modal, serta pemformat
   tanggal/jam, label status, dan penelusur tahap approval.
   ===================================================================== */
(function (global) {
  'use strict';

  /* Ripple: efek gelombang di titik klik pada semua .btn (event delegation) */
  // Efek ripple: dibuat elemen lingkaran di titik klik tombol .btn lalu dihapus setelah 0,6 detik.
  document.addEventListener('click', (e) => {
    const btn = e.target.closest('.btn');
    if (!btn) return;
    const r = btn.getBoundingClientRect(), size = Math.max(r.width, r.height);
    const dot = document.createElement('span');
    dot.className = 'ripple';
    dot.style.cssText = `width:${size}px;height:${size}px;left:${e.clientX - r.left - size / 2}px;top:${e.clientY - r.top - size / 2}px`;
    btn.appendChild(dot);
    setTimeout(() => dot.remove(), 600);
  });

  /* Toast: notifikasi kecil pojok kanan bawah. type: '' | 'ok' | 'bad' */
  // Munculkan toast; hilang otomatis setelah ±3 detik. Teks dipasang lewat textContent (aman dari HTML).
  function toast(msg, type = '') {
    let wrap = document.querySelector('.toast-wrap');
    if (!wrap) { wrap = document.createElement('div'); wrap.className = 'toast-wrap'; document.body.appendChild(wrap); }
    const t = document.createElement('div');
    t.className = 'toast ' + type; t.textContent = msg;
    wrap.appendChild(t);
    setTimeout(() => { t.style.opacity = 0; t.style.transition = 'opacity .3s'; setTimeout(() => t.remove(), 300); }, 3200);
  }

  /* Pindah halaman dengan fade-out (lebih halus dari location.href langsung) */
  // Pindah halaman dengan efek fade-out singkat.
  function go(url) {
    document.body.classList.add('leaving');
    setTimeout(() => { global.location.href = url; }, 250);
  }

  /* Escape teks sebelum disisipkan ke innerHTML (nama acara dll. berasal dari input pengguna) */
  // Escape karakter HTML (& < > " ') agar teks aman disisipkan ke innerHTML (mencegah XSS).
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

  /* Dropdown custom. items: ['A','B'], onSelect(value). Mengembalikan elemen .dropdown */
  // Buat dropdown kustom: tombol + daftar item; klik item memperbarui teks tombol dan memanggil onSelect.
  function dropdown({ label, items, onSelect, value }) {
    const el = document.createElement('div');
    el.className = 'dropdown';
    el.innerHTML = `<button type="button" class="dropdown-btn">${esc(value || label)}</button><ul class="dropdown-menu"></ul>`;
    const btn = el.querySelector('button'), ul = el.querySelector('ul');
    items.forEach((it) => {
      const li = document.createElement('li'); li.textContent = it;
      if (it === value) li.classList.add('sel');
      li.onclick = () => {
        ul.querySelectorAll('li').forEach((x) => x.classList.remove('sel')); li.classList.add('sel');
        btn.textContent = it; el.classList.remove('open'); onSelect && onSelect(it);
      };
      ul.appendChild(li);
    });
    // Klik tombol membuka/menutup menu dan menutup dropdown lain yang terbuka.
    btn.onclick = (e) => { e.stopPropagation(); document.querySelectorAll('.dropdown.open').forEach((d) => d !== el && d.classList.remove('open')); el.classList.toggle('open'); };
    return el;
  }
  document.addEventListener('click', () => document.querySelectorAll('.dropdown.open').forEach((d) => d.classList.remove('open'))); // klik luar = tutup

  /* Modal: buka/tutup overlay berdasarkan id */
  // Buka/tutup modal dengan menambah/menghapus class "open".
  const modal = {
    open(id) { document.getElementById(id).classList.add('open'); },
    close(id) { document.getElementById(id).classList.remove('open'); },
  };

  /* ---------- Modal Detail Jadwal (dipakai kalender Mahasiswa & Satpam) ----------
     Markup modal dibuat otomatis saat pertama dipakai, jadi halaman tidak perlu menyalin HTML-nya.
     detail = { judul: 'Nama Acara', rows: [['Label', '<html aman>'], ...] } */
  // Tampilkan modal detail jadwal; elemen modal dibuat sekali lalu dipakai ulang. Tutup lewat tombol, klik di luar, atau tombol Esc.
  function bukaDetailJadwal(detail) {
    let ov = document.getElementById('m-jadwal');
    if (!ov) {
      ov = document.createElement('div');
      ov.className = 'overlay';
      ov.id = 'm-jadwal';
      ov.innerHTML = `<div class="modal jadwal-modal" role="dialog" aria-modal="true" aria-labelledby="jd-judul">
        <div class="jd-head"><span class="jd-kicker">Detail Jadwal Acara</span><h2 id="jd-judul"></h2></div>
        <dl class="jd-list" id="jd-isi"></dl>
        <div class="actions"><button type="button" class="btn" id="jd-tutup">Tutup</button></div>
      </div>`;
      document.body.appendChild(ov);
      ov.querySelector('#jd-tutup').onclick = () => modal.close('m-jadwal');
      ov.addEventListener('mousedown', (e) => { if (e.target === ov) modal.close('m-jadwal'); });      // klik di luar kartu = tutup
      document.addEventListener('keydown', (e) => { if (e.key === 'Escape') modal.close('m-jadwal'); }); // Esc = tutup
    }
    ov.querySelector('#jd-judul').textContent = detail.judul || '-';
    ov.querySelector('#jd-isi').innerHTML = detail.rows.map(([l, v]) => `<div class="jd-row"><dt>${l}</dt><dd>${v}</dd></div>`).join('');
    modal.open('m-jadwal');
  }

  /* Delegasi klik/Enter pada badge jadwal (.badge[data-jadwal="<index>"]) di dalam elemen kalender.
     ambil(index) mengembalikan detail untuk bukaDetailJadwal; tetap jalan walau kalender dirender ulang. */
  // Pasang event klik/keyboard (Enter/Spasi) untuk chip jadwal di kalender; "ambil" mengembalikan detail berdasarkan indeks.
  function pasangKlikJadwal(el, ambil) {
    const buka = (e) => {
      const chip = e.target.closest('.badge[data-jadwal]');
      if (!chip) return;
      e.stopPropagation();
      const d = ambil(+chip.dataset.jadwal);
      if (d) bukaDetailJadwal(d);
    };
    el.addEventListener('click', buka);
    el.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); buka(e); } });
  }

  /* ---------- Pemformat ---------- */
  // Nama bulan dalam Bahasa Indonesia untuk pemformat tanggal.
  const BULAN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  const fmtTgl = (ymd) => { if (!ymd) return '-'; const [y, m, d] = String(ymd).slice(0, 10).split('-'); return `${d} ${BULAN[+m - 1]} ${y}`; };   // 2026-11-10 -> 10 November 2026
  const fmtJam = (t) => (t ? String(t).slice(0, 5).replace(':', '.') : '-');                                                              // 08:00:00 -> 08.00
  const fmtRentang = (a, b) => `${fmtJam(a)} - ${fmtJam(b)}`;
  const fmtWaktu = (ts) => (ts ? `${fmtTgl(ts.slice(0, 10))}, ${fmtJam(ts.slice(11, 16))}` : '-');

  /* ---------- Status ----------
     Nilai status_akhir dari database: Pending | In-Progress | Approved | Rejected
     Dipetakan ke label Indonesia + warna badge. */
  const STATUS_LABEL = { 'In-Progress': 'Dalam Proses', Pending: 'Menunggu', Approved: 'Disetujui', Rejected: 'Ditolak', 'Need-Revision': 'Perlu Revisi', Dibatalkan: 'Dibatalkan', Approve: 'Disetujui', Reject: 'Ditolak', Revision: 'Revisi', Revise: 'Revisi' };
  const BADGE = {
    'In-Progress': 'warn', Pending: 'warn', Approved: 'ok', Rejected: 'bad', 'Need-Revision': 'warn', Dibatalkan: 'bad',
    Approve: 'ok', Reject: 'bad', Revision: 'warn', Revise: 'warn',
    Aktif: 'ok', Nonaktif: 'bad',
    'Akan Datang': 'warn', 'Akan Datang Hari Ini': 'warn', 'Sedang Berlangsung': 'ok', Selesai: 'bad', 'Selesai Hari Ini': 'bad',
  };
  const badge = (s) => `<span class="badge ${BADGE[s] || 'warn'}">${esc(STATUS_LABEL[s] || s)}</span>`;

  /* Status acara terhadap waktu sekarang (untuk dashboard Satpam) */
  // Hitung status acara dari waktu sekarang: Akan Datang, Sedang Berlangsung, atau Selesai (mendukung acara multi-hari).
  function statusAcara(j) {
    const now = new Date();
    const start = new Date(`${j.tgl_mulai || j.tgl_acara}T${String(j.jam_mulai).slice(0, 5)}:00`);
    const end = new Date(`${j.tgl_selesai || j.tgl_mulai || j.tgl_acara}T${String(j.jam_selesai).slice(0, 5)}:00`);
    return now > end ? 'Selesai' : now >= start ? 'Sedang Berlangsung' : 'Akan Datang';
  }

  /* Penelusur tahap approval dari tahap_ke/total_tahap + status_akhir.
     done = sudah lewat, now = sedang di tahap ini, rej = ditolak di tahap ini */
  // Buat indikator tahap persetujuan: tiap tahap diberi class done (sudah lewat), now (sedang berjalan), atau rej (ditolak di tahap ini).
  function tracker(r, labels) {
    // Jumlah & posisi tahap berasal dari backend (total_tahap, tahap_ke, nama_tahap / posisi_approval).
    // daftar_tahap = SEMUA tahap approval berurutan ([{ tahap_ke, nama_tahap }]), jadi tiap titik selalu bernama jabatan
    // (sebelum diproses, sedang diproses, maupun setelah Disetujui). "Tahap N" hanya cadangan terakhir bila daftar tidak dikirim.
    const daftar = Array.isArray(r.daftar_tahap) ? r.daftar_tahap : [];
    // Jumlah tahap diambil dari daftar_tahap, atau total_tahap; minimal 1.
    const total = daftar.length || Number(r.total_tahap) || 1;
    // idx = indeks tahap yang sedang berjalan (mulai dari 0).
    const idx = Math.max(0, (Number(r.tahap_ke) || 1) - 1);
    const sekarang = r.nama_tahap || r.nama_tahap_sekarang || r.posisi_approval;           // nama tahap yang sedang berjalan
    const nama = (i) => (labels && labels[i]) || (daftar[i] && daftar[i].nama_tahap)
      || (i === idx && sekarang && sekarang !== 'Selesai' ? sekarang : `Tahap ${i + 1}`);
    return '<div class="mini-steps">' + Array.from({ length: total }, (_, i) => {
      let cls = '';
      // Disetujui: semua tahap selesai. Ditolak: tahap sebelum idx selesai, tahap idx ditandai ditolak. Selain itu: tahap sebelum idx selesai, tahap idx sedang berjalan.
      if (r.status_akhir === 'Approved') cls = 'done';
      else if (r.status_akhir === 'Rejected') cls = i < idx ? 'done' : i === idx ? 'rej' : '';
      else cls = i < idx ? 'done' : i === idx ? 'now' : '';
      return `<div class="ms ${cls}"><span class="dot">${i + 1}</span>${esc(nama(i))}</div>`;
    }).join('') + '</div>';
  }

  // Fungsi yang dibuka ke halaman lain lewat objek global UI.
  global.UI = { toast, go, dropdown, modal, bukaDetailJadwal, pasangKlikJadwal, badge, esc, fmtTgl, fmtJam, fmtRentang, fmtWaktu, statusAcara, tracker, STATUS_LABEL };
})(window);

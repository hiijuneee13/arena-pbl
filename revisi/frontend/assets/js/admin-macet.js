/* =====================================================================
   ARENA - admin-macet.js
   Fitur "Antrian Macet" pada Dashboard Administrator:
   daftar pengajuan yang belum di-approve dan sudah >= 48 jam (2 hari) sejak tanggal pengajuan dibuat, lengkap dengan
   kontak approver (salin nomor / WhatsApp) dan tombol "Kirim Pengingat".

     AntrianMacet.segarkan(paksa) -> Promise<jumlah | null>   (memperbarui badge sidebar; dipakai kartu statistik dashboard)
     renderMacet()                -> menggambar halaman Antrian Macet (dipanggil show('macet') di dashboard-admin.html)

   Sumber data:
     1) GET admin/antrian_macet.php (API.antrianMacet)  -> sumber utama (lihat kontrak di CATATAN_BACKEND.md)
     2) Cadangan bila endpoint belum ada: dihitung dari admin/cari_reservasi.php (status In-Progress) selama
        baris memuat waktu pengajuan (tgl_pengajuan / created_at). Kontak approver hanya
        muncul bila backend mengirimnya (kontak_approver).

   Kanal pengingat:
     - Notifikasi aplikasi : POST admin/kirim_pengingat.php (kanal 'app')
     - Email               : membuka aplikasi email (mailto:) memakai data admin/siapkan_reminder.php
     - WhatsApp            : membuka https://wa.me/<nomor>?text=...
   Riwayat "pengingat terakhir" memakai data server bila ada, ditambah catatan di browser admin ini.
   ===================================================================== */
(function (global) {
  'use strict';

  const E = UI.esc;
  const $ = (s, r = document) => r.querySelector(s);

  const BATAS_JAM = 48;                         // aturan macet: >= 48 jam (2 hari) sejak tanggal pengajuan dibuat
  const KUNCI_LOKAL = 'arena_pengingat_macet';  // catatan pengingat di browser (localStorage)
  const BATAS_KRITIS = 7;                       // >= 7 hari sejak pengajuan ditandai merah tua
  const KANAL = { app: 'Notifikasi aplikasi', email: 'Email', whatsapp: 'WhatsApp' };

  // State modul: daftar item macet, batas hari, sumber data, dan status muat.
  const state = { items: [], sumber: 'server', tanpaWaktu: 0, dimuat: false, galat: null, bar: null };
  let sedangMuat = null;                        // promise muat yang sedang berjalan (mencegah panggilan ganda)

  /* ---------- Util waktu ---------- */
  // 'YYYY-MM-DD HH:MM:SS' / ISO -> Date lokal; null bila tidak valid.
  function parseWaktu(v) {
    if (!v) { return null; }
    const d = new Date(String(v).replace(' ', 'T'));
    return isNaN(d.getTime()) ? null : d;
  }
  const dua = (n) => String(n).padStart(2, '0');
  // Date -> 'YYYY-MM-DD HH:MM:SS' (waktu lokal) agar bisa dipakai UI.fmtWaktu.
  const keTeks = (d) => `${d.getFullYear()}-${dua(d.getMonth() + 1)}-${dua(d.getDate())} ${dua(d.getHours())}:${dua(d.getMinutes())}:${dua(d.getSeconds())}`;
  const fmtWaktu = (d) => (d ? UI.fmtWaktu(keTeks(d)) : '-');
  // Selisih dari sekarang dalam teks singkat: "hari ini", "kemarin", "5 hari lalu", "3 jam lalu".
  function relatif(d) {
    const ms = Date.now() - d.getTime();
    const jam = Math.floor(ms / 3600000), hari = Math.floor(ms / 86400000);
    if (jam < 1) { return 'baru saja'; }
    if (hari < 1) { return `${jam} jam lalu`; }
    if (hari === 1) { return 'kemarin'; }
    return `${hari} hari lalu`;
  }

  /* ---------- Catatan pengingat di browser ---------- */
  const kunciItem = (it) => `${it.id}|${it.posisi}`;           // tahap baru = catatan baru
  function bacaLokal() {
    try { return JSON.parse(localStorage.getItem(KUNCI_LOKAL)) || {}; } catch (e) { return {}; }
  }
  function tulisLokal(obj) {
    try { localStorage.setItem(KUNCI_LOKAL, JSON.stringify(obj)); } catch (e) { /* storage tidak tersedia: abaikan */ }
  }
  // Catat pengingat terkirim: simpan di browser dan perbarui item yang sedang tampil.
  function catat(it, kanal) {
    const all = bacaLokal(), k = kunciItem(it);
    const lama = all[k] || { jumlah: 0 };
    const sekarang = new Date();
    all[k] = { waktu: keTeks(sekarang), kanal, jumlah: Math.max(lama.jumlah, it.jumlah_pengingat || 0) + 1 };
    tulisLokal(all);
    it.pengingat = { waktu: sekarang, kanal };
    it.jumlah_pengingat = all[k].jumlah;
  }

  /* ---------- Normalisasi data ---------- */
  // Satu baris server -> item tampilan. since = waktu pengajuan dibuat; lama tertahan dihitung dari sini.
  function normalisasi(r, since) {
    const posisi = r.posisi_approval || r.nama_tahap_sekarang || '';
    const it = {
      id: r.id_reservasi,
      nomor: r.nomor_pengajuan || '-',
      acara: r.nama_acara || '-',
      organisasi: r.nama_organisasi || '-',
      pj: r.penanggung_jawab_nama || '',
      gedung: r.nama_gedung || '-',
      tglPengajuan: parseWaktu(r.tgl_pengajuan || r.created_at),
      tahapKe: r.tahap_ke, totalTahap: r.total_tahap,
      posisi,
      approver: r.nama_approver || '',
      telp: String(r.kontak_approver || r.no_hp_approver || '').trim(),
      email: r.email_approver || '',
      since,
      jamTotal: Math.max(0, Math.floor((Date.now() - since.getTime()) / 3600000)),
      hari: Math.max(0, Math.floor((Date.now() - since.getTime()) / 86400000)),
      jam: Math.max(0, Math.floor(((Date.now() - since.getTime()) % 86400000) / 3600000)),
      pengingat: null,
      jumlah_pengingat: Number(r.jumlah_pengingat) || 0
    };
    // Pengingat terakhir: ambil yang terbaru antara data server dan catatan browser.
    const srv = r.pengingat_terakhir && parseWaktu(r.pengingat_terakhir.waktu);
    if (srv) { it.pengingat = { waktu: srv, kanal: r.pengingat_terakhir.kanal }; }
    const lok = bacaLokal()[kunciItem(it)];
    const lokW = lok && parseWaktu(lok.waktu);
    if (lokW && (!it.pengingat || lokW > it.pengingat.waktu)) { it.pengingat = { waktu: lokW, kanal: lok.kanal }; }
    if (lok) { it.jumlah_pengingat = Math.max(it.jumlah_pengingat, lok.jumlah || 0); }
    return it;
  }

  // Ambil data: endpoint utama, lalu cadangan dari cari_reservasi.
  async function ambil() {
    if (typeof API.antrianMacet !== 'function') { return { galat: 'api.js di server masih versi lama (fungsi antrianMacet tidak ada). Unggah ulang assets/js/api.js lalu muat ulang dengan Ctrl+F5.' }; }
    const res = await API.antrianMacet();
    if (res && res.status === 'success') {
      // Aturan macet diterapkan lagi di sini: >= 48 jam sejak tanggal pengajuan, apa pun isi respons server.
      let tanpaWaktu = 0;
      const items = [];
      (res.data || []).forEach((r) => {
        const since = parseWaktu(r.tgl_pengajuan || r.created_at);
        if (!since) { tanpaWaktu++; return; }
        const it = normalisasi(r, since);
        if (it.jamTotal >= BATAS_JAM) { items.push(it); }
      });
      return { items, sumber: 'server', tanpaWaktu };
    }
    // Cadangan: kumpulkan pengajuan In-Progress (maks. 5 halaman x 100), hitung lama tertahan dari penanda waktu yang ada.
    let rows = [];
    for (let page = 1; page <= 5; page++) {
      const h = await API.cariReservasi({ status: 'In-Progress', page, per_page: 100 });
      if (!h || h.status !== 'success') { if (page === 1) {
          const a = res && res.message ? `antrian_macet.php: ${res.message}` : 'antrian_macet.php: tidak ada respons valid';
          const b = h && h.message ? `cari_reservasi.php: ${h.message}` : 'cari_reservasi.php: tidak ada respons valid';
          return { galat: `${a}. ${b}.` };
        } break; }
      rows = rows.concat(h.data || []);
      if (!(h.data || []).length || rows.length >= (Number(h.total) || 0)) { break; }
    }
    let tanpaWaktu = 0;
    const items = [];
    rows.forEach((r) => {
      const since = parseWaktu(r.tgl_pengajuan || r.created_at);
      if (!since) { tanpaWaktu++; return; }
      const it = normalisasi(r, since);
      if (it.jamTotal >= BATAS_JAM) { items.push(it); }
    });
    return { items, sumber: 'turunan', tanpaWaktu };
  }

  // Muat (dengan cache 30 detik kecuali paksa). Mengisi state dan badge sidebar.
  function muat(paksa) {
    if (sedangMuat) { return sedangMuat; }
    if (!paksa && state.dimuat && Date.now() - state.waktuMuat < 30000) { return Promise.resolve(state); }
    sedangMuat = ambil().then((h) => {
      if (h.galat) { state.galat = h.galat; state.items = []; }
      else { state.galat = null; state.items = h.items.sort((a, b) => b.jamTotal - a.jamTotal); state.sumber = h.sumber; state.tanpaWaktu = h.tanpaWaktu; }
      state.dimuat = !h.galat; state.waktuMuat = Date.now();
      segarkanBadge();
      return state;
    }).catch((err) => { console.error('Antrian Macet:', err); state.galat = `Terjadi kesalahan: ${err && err.message ? err.message : err}`; state.dimuat = false; segarkanBadge(); return state; })
      .finally(() => { sedangMuat = null; });
    return sedangMuat;
  }

  // Perbarui badge angka di menu sidebar (disembunyikan bila 0 / gagal dimuat).
  function segarkanBadge() {
    const b = $('#badge-macet');
    if (!b) { return; }
    const n = state.galat ? 0 : state.items.length;
    b.textContent = n > 99 ? '99+' : String(n);
    b.hidden = n === 0;
    b.setAttribute('aria-label', `${n} antrian macet`);
  }

  // Jumlah antrian macet untuk kartu statistik; null bila gagal dimuat.
  async function segarkan(paksa) {
    const s = await muat(paksa);
    return s.galat ? null : s.items.length;
  }

  /* ---------- Kontak ---------- */
  // Nomor untuk wa.me: hanya angka; awalan 0 -> 62; awalan 8 -> 628...; null bila terlalu pendek.
  function nomorWA(telp) {
    let n = String(telp || '').replace(/[^\d+]/g, '').replace(/^\+/, '');
    if (n.startsWith('00')) { n = n.slice(2); }
    if (n.startsWith('0')) { n = '62' + n.slice(1); }
    else if (n.startsWith('8')) { n = '62' + n; }
    return n.length >= 9 ? n : null;
  }
  // Salin teks ke clipboard (cadangan execCommand untuk konteks non-HTTPS).
  async function salin(teks) {
    try { await navigator.clipboard.writeText(teks); return true; } catch (e) { /* lanjut ke cadangan */ }
    try {
      const t = document.createElement('textarea');
      t.value = teks; t.setAttribute('readonly', ''); t.style.cssText = 'position:fixed;opacity:0;top:0;left:0';
      document.body.appendChild(t); t.select();
      const ok = document.execCommand('copy');
      t.remove();
      return ok;
    } catch (e) { return false; }
  }

  /* ---------- Tampilan ---------- */
  const IKON_TELP = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/></svg>';
  const IKON_SALIN = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2"/><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"/></svg>';
  const IKON_WA = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"/></svg>';
  const IKON_BEL = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>';
  const IKON_JAM = '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><polyline points="12 6 12 12 16 14"/></svg>';

  // "Tertahan 2 hari" atau "Tertahan 2 hari 5 jam" (jam disembunyikan bila 0).
  const durasi = (it) => `${it.hari} hari${it.jam ? ` ${it.jam} jam` : ''}`;

  const teksCari = (it) => [it.acara, it.nomor, it.organisasi, it.pj, it.gedung, it.posisi, it.approver, it.telp,
    AdminSearch.tgl(it.tglPengajuan && keTeks(it.tglPengajuan)), `tertahan ${durasi(it)}`];

  // HTML satu kartu antrian macet.
  function kartu(it) {
    const nama = it.approver || it.posisi || 'Approver belum tercatat';
    const wa = nomorWA(it.telp);
    const tingkat = it.hari >= BATAS_KRITIS ? 'kritis' : 'macet';
    const pengingat = it.pengingat
      ? `<div class="mc-last sudah"><b>Pengingat terakhir:</b> ${E(fmtWaktu(it.pengingat.waktu))} WIB <span class="mc-dot">&bull;</span> ${E(KANAL[it.pengingat.kanal] || it.pengingat.kanal || '-')} <span class="mc-dot">&bull;</span> ${E(relatif(it.pengingat.waktu))}${it.jumlah_pengingat > 1 ? ` <span class="mc-dot">&bull;</span> ${it.jumlah_pengingat}x dikirim` : ''}</div>`
      : '<div class="mc-last belum"><b>Belum pernah diingatkan</b></div>';
    return `
    <article class="mc-item ${tingkat}" data-macet="${E(it.id)}">
      <div class="mc-main">
        <div class="mc-top">
          <div class="mc-title-wrap">
            <h3 class="mc-title">${E(it.acara)}</h3>
            <div class="mc-no">${E(it.nomor)}</div>
          </div>
          <span class="mc-late ${tingkat}" title="Pengajuan dibuat ${E(fmtWaktu(it.since))} WIB">${IKON_JAM} Tertahan ${E(durasi(it))}</span>
        </div>
        <dl class="mc-meta">
          <div><dt>Pemohon</dt><dd>${E(it.organisasi)}${it.pj ? `<small>PJ: ${E(it.pj)}</small>` : ''}</dd></div>
          <div><dt>Gedung / Fasilitas</dt><dd>${E(it.gedung)}</dd></div>
          <div><dt>Tanggal Pengajuan</dt><dd>${E(fmtWaktu(it.since))} WIB</dd></div>
          <div><dt>Posisi Saat Ini</dt><dd>${E(it.posisi || '-')}${it.tahapKe && it.totalTahap ? `<small>Tahap ${E(it.tahapKe)} dari ${E(it.totalTahap)}</small>` : ''}</dd></div>
        </dl>
      </div>
      <div class="mc-side">
        <div class="mc-approver">
          <div class="mc-lbl">Approver / Biro</div>
          <div class="mc-name">${E(nama)}</div>
          ${it.approver && it.posisi ? `<div class="mc-role">${E(it.posisi)}</div>` : ''}
          ${it.telp ? `
          <div class="mc-phone">
            <span class="mc-num">${IKON_TELP} ${E(it.telp)}</span>
            <span class="mc-phone-btns">
              <button type="button" class="mc-mini" data-mc-salin="${E(it.id)}" title="Salin nomor">${IKON_SALIN} Salin</button>
              ${wa ? `<a class="mc-mini wa" href="https://wa.me/${wa}" target="_blank" rel="noopener" title="Hubungi lewat WhatsApp">${IKON_WA} WhatsApp</a>` : ''}
            </span>
          </div>` : '<div class="mc-phone kosong">Nomor telepon / WhatsApp belum tersedia</div>'}
        </div>
        <div class="mc-remind">
          ${pengingat}
          <div class="mc-actions">
            <button type="button" class="btn btn-ghost btn-sm" data-timeline="${E(it.id)}">Riwayat</button>
            <button type="button" class="btn btn-sm mc-send" data-mc-kirim="${E(it.id)}">${IKON_BEL} Kirim Pengingat</button>
          </div>
        </div>
      </div>
    </article>`;
  }

  // Gambar daftar sesuai pencarian + halaman.
  function gambar() {
    const box = $('#list-macet');
    if (!box) { return; }
    const st = state.bar ? state.bar.state : { q: '', page: 1, perPage: 5 };
    const semua = state.items.filter((it) => AdminSearch.match(teksCari(it), st.q));
    const hal = ListTools.paginate(semua, Object.assign({}, st, { q: '' }), { teks: () => '' });
    if (state.bar) {
      state.bar.setTotal(hal.total, hal.totalHalaman, hal.halaman);
      if (state.bar.search) { state.bar.search.setCount(semua.length, state.items.length); }
    }
    if (state.galat) {
      box.innerHTML = `<div class="mc-empty galat"><b>Antrian macet tidak dapat dimuat.</b>${E(state.galat)}</div>`;
    } else if (!hal.items.length) {
      box.innerHTML = st.q
        ? `<div class="mc-empty">${AdminSearch.emptyBlock(state.bar && state.bar.search)}</div>`
        : `<div class="mc-empty ok"><b>Tidak ada antrian macet.</b>Semua pengajuan yang sedang diproses belum ada yang melewati 48 jam (2 hari) sejak tanggal pengajuan.</div>`;
    } else {
      box.innerHTML = hal.items.map(kartu).join('');
    }
    const note = $('#macet-note');
    if (note) {
      note.innerHTML = state.sumber === 'turunan' && !state.galat
        ? `<div class="mc-note">Endpoint <code>admin/antrian_macet.php</code> belum tersedia, daftar dihitung dari data reservasi${state.tanpaWaktu ? ` (${state.tanpaWaktu} pengajuan dilewati karena tidak memuat waktu tahap)` : ''}. Kontak approver tampil bila backend mengirim <code>kontak_approver</code>.</div>` : '';
    }
  }

  // Buka halaman: muat data (paksa) lalu gambar.
  async function renderMacet() {
    if (!state.bar) {
      state.bar = ListTools.bar({
        host: $('#filter-macet'), pagerHost: $('#pager-macet'), perPage: 5, uniformSearch: true,
        placeholder: 'Cari acara, pemohon, approver, atau gedung...', onChange: gambar
      });
    }
    $('#list-macet').innerHTML = '<div class="mc-empty">Memuat antrian macet...</div>';
    await muat(true);
    gambar();
  }

  /* ---------- Kirim Pengingat ---------- */
  // Teks pengingat bawaan (bisa diubah admin sebelum dikirim).
  function pesanBawaan(it) {
    const sapa = it.approver ? `${it.approver} (${it.posisi})` : (it.posisi || 'Bapak/Ibu Approver');
    return `Yth. ${sapa},\n\n`
      + `Pengajuan reservasi "${it.acara}" (${it.nomor}) atas nama ${it.organisasi} untuk ${it.gedung} `
      + `sudah menunggu persetujuan Bapak/Ibu selama ${durasi(it)} (diajukan ${fmtWaktu(it.since)} WIB).\n\n`
      + 'Mohon berkenan menindaklanjuti pengajuan tersebut melalui aplikasi ARENA.\n\nTerima kasih.\nAdmin Tata Usaha';
  }
  // Buka tautan eksternal (mailto:) tanpa menimpa halaman dashboard.
  function bukaTautan(url) {
    const a = document.createElement('a');
    a.href = url; a.rel = 'noopener';
    document.body.appendChild(a); a.click(); a.remove();
  }

  function kirimPengingat(id) {
    const it = state.items.find((x) => String(x.id) === String(id));
    if (!it) { return; }
    AdminKelola.formModal({
      title: 'Kirim Pengingat',
      subtitle: `${it.acara} · tertahan ${durasi(it)} di ${it.posisi || 'approver'}`,
      submitLabel: 'Kirim Pengingat',
      fields: [
        { name: 'kanal', label: 'Kirim melalui', type: 'select', required: true, options: [
          { value: 'app', label: 'Notifikasi aplikasi (in-app)' },
          { value: 'email', label: 'Email' },
          { value: 'whatsapp', label: it.telp ? `WhatsApp (${it.telp})` : 'WhatsApp (nomor belum tersedia)' }
        ], hint: 'Email dan WhatsApp membuka aplikasinya dengan pesan terisi; pengiriman diselesaikan di aplikasi tersebut.' },
        { name: 'pesan', label: 'Isi pengingat', type: 'textarea', rows: 9, required: true, maxlength: 1000 }
      ],
      values: { kanal: 'app', pesan: pesanBawaan(it) },
      validate: (v) => (v.kanal === 'whatsapp' && !nomorWA(it.telp) ? 'Nomor WhatsApp approver belum tersedia. Pilih kanal lain.' : null),
      onSubmit: async (v) => {
        const catatServer = () => { API.kirimPengingat({ id_reservasi: it.id, kanal: v.kanal, pesan: v.pesan }); };   // riwayat di server (tanpa menunggu)
        if (v.kanal === 'whatsapp') {
          window.open(`https://wa.me/${nomorWA(it.telp)}?text=${encodeURIComponent(v.pesan)}`, '_blank', 'noopener');
          catat(it, 'whatsapp'); catatServer();
          return { status: 'success', message: 'WhatsApp dibuka dengan pesan terisi. Tekan kirim di WhatsApp untuk menyelesaikan.' };
        }
        if (v.kanal === 'email') {
          const r = await API.siapkanReminder(it.id);
          if (!r || r.status !== 'success') { return r || { status: 'error', message: 'Email pengingat tidak dapat disiapkan.' }; }
          const tujuan = (r.data && r.data.to) || it.email;
          if (!tujuan) { return { status: 'error', message: 'Alamat email approver belum tersedia.' }; }
          bukaTautan(`mailto:${tujuan}?subject=${encodeURIComponent((r.data && r.data.subject) || `Pengingat persetujuan: ${it.acara}`)}&body=${encodeURIComponent(v.pesan)}`);
          catat(it, 'email'); catatServer();
          return { status: 'success', message: 'Aplikasi email dibuka dengan pesan terisi. Kirim email untuk menyelesaikan.' };
        }
        const res = await API.kirimPengingat({ id_reservasi: it.id, kanal: 'app', pesan: v.pesan });
        if (res && res.status === 'success') {
          catat(it, 'app');
          return Object.assign({ message: `Notifikasi pengingat dikirim ke ${it.approver || it.posisi}` }, res);
        }
        return res || { status: 'error', message: 'Notifikasi tidak dapat dikirim.' };
      },
      onDone: gambar
    });
  }

  /* ---------- Event ---------- */
  document.addEventListener('click', async (e) => {
    const salinBtn = e.target.closest('[data-mc-salin]');
    if (salinBtn) {
      const it = state.items.find((x) => String(x.id) === salinBtn.dataset.mcSalin);
      if (it) {
        const ok = await salin(it.telp);
        UI.toast(ok ? `Nomor ${it.telp} disalin.` : 'Nomor tidak dapat disalin otomatis.', ok ? 'ok' : 'bad');
      }
      return;
    }
    const kirimBtn = e.target.closest('[data-mc-kirim]');
    if (kirimBtn) { kirimPengingat(kirimBtn.dataset.mcKirim); return; }
    if (e.target.closest('#macet-refresh')) { renderMacet(); }
  });
  // Kartu statistik yang bisa diklik juga bisa dibuka dengan Enter / Spasi.
  document.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') { return; }
    const k = e.target.closest && e.target.closest('.stat-link[data-goto]');
    if (k) { e.preventDefault(); k.click(); }
  });

  global.AntrianMacet = { segarkan, muat, state };
  global.renderMacet = renderMacet;
})(window);

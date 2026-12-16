# Catatan Frontend ↔ Backend ↔ Database (ARENA)

Frontend tidak memiliki data mock atau data hardcode. Semua data (gedung, ruangan, alur approval, jadwal, riwayat)
diambil dari backend lewat `assets/js/api.js`, yang meneruskan respons endpoint apa adanya.

## Cara menjalankan
1. PostgreSQL: buat `arena_db`, jalankan `database/01` sampai `04` (semua wajib).
2. Salin `backend/config/koneksi.example.php` menjadi `koneksi.php` dan isi kredensial.
3. Taruh folder project di `htdocs`, atau jalankan `php -S localhost:8000` di folder project.
4. Buka `http://localhost/arena-pbl/frontend/login.html` (atau `http://localhost:8000/frontend/login.html`).

Akun demo (password semua `password123`): `admin@arena.ac.id`, `hima_sipil@arena.ac.id`, `ukm_musik@arena.ac.id`,
`dospem_budi@arena.ac.id`, `dospem_sari@arena.ac.id`, `ketua_bem@arena.ac.id`, `kajur_sipil@arena.ac.id`,
`kajur_mesin@arena.ac.id`, `wadir@arena.ac.id`, `satpam_andi@arena.ac.id`, `satpam_joko@arena.ac.id`, `satpam_rina@arena.ac.id`.

## Peta halaman → endpoint
| Halaman | Endpoint |
|---|---|
| Login / Keluar | `auth/login.php`, `auth/logout.php` |
| Mahasiswa › Ajukan | `mahasiswa/list_gedung_aktif.php`, `mahasiswa/cek_ketersediaan.php`, `mahasiswa/buat_reservasi.php` |
| Mahasiswa › Riwayat | `mahasiswa/riwayat_reservasi.php`, `mahasiswa/kirim_revisi.php`, `mahasiswa/batalkan_reservasi.php` |
| Mahasiswa › Jadwal | `mahasiswa/jadwal_acara.php`, `mahasiswa/list_gedung_aktif.php` |
| Approver | `approver/get_pending.php`, `approver/proses_approval.php`, `approver/riwayat_approval.php` |
| Satpam | `satpam/dashboard_satpam.php`, `satpam/scan_qr.php` |
| Admin | `admin/dashboard_admin.php`, `get_gedung.php`, `update_status_gedung.php`, `log_aktivitas.php`, `get_alur_gedung.php`, `get_satpam_gedung.php`, `get_users.php`, `toggle_user.php`, `get_referensi_akun.php`, `tambah_user.php` |
| Profil › ganti sandi | `auth/profile.php?action=password` |
| Verifikasi publik (QR) | `public/get_verifikasi.php?id=<UUID>` (data JSON, tanpa login); QR berisi `frontend/pages/verifikasi.html?id=<UUID>`; `public/verifikasi.php?id=<UUID>` hanya mengalihkan ke halaman itu |

## Keputusan desain
- Jadwal = satu rentang kontinu `waktu_mulai`–`waktu_selesai` (mengikuti database); multi-hari didukung.
- Lampiran gambar pada permintaan revisi dihapus (tidak ada kolom di database).
- Foto profil dan nomor HP hanya tersimpan di browser (`sessionStorage`); database tidak punya kolomnya.
- Panel admin Alur Persetujuan dan Penugasan Satpam hanya membaca data; tambah/ubah alur dan penugasan belum ada endpoint-nya.
  Kelola Akun bisa mengaktif/nonaktifkan dan menambah akun.
- Tambah akun mengikuti skema: role `mahasiswa` di form = `pengaju` di database; `users.username` diturunkan dari bagian depan
  email (bila tidak diisi); dosen pembimbing untuk mahasiswa bersifat opsional (`organisasi.dosen_pembimbing_id` boleh NULL; jalankan `ALTER TABLE organisasi ALTER COLUMN dosen_pembimbing_id DROP NOT NULL;` bila kolom masih NOT NULL); approver memilih jabatan
  dari tabel `jabatan`, dan jurusan wajib bila cakupan jabatannya `jurusan` (mis. Ketua Jurusan). Pilihan diambil dari `admin/get_referensi_akun.php`.
- Pembatalan oleh pengaju memakai satu-satunya status batal yang ada di database, `dibatalkan_sistem`, beserta baris
  `reservasi_riwayat` (aksi `dibatalkan_sistem`) dan `reservasi.alasan_batal`. Pengajuan `disetujui` hanya bisa dibatalkan sebelum acara mulai.
- Urutan tahap approval ditentukan per gedung (`alur_persetujuan`); frontend tidak lagi menampilkan nomor tahap tetap per jabatan.
- Penanggung jawab di kalender jadwal berasal dari `reservasi.pj_nama` / `reservasi.pj_kontak`.
- `assets/js/data.js` adalah sisa lapisan data mock versi lama (ID UUID, skema lama). Tidak dimuat oleh halaman mana pun; aman dihapus.
- `database/01_schema_table_&_relation.sql` adalah salinan lama yang terpotong (tabel `dokumen_reservasi` tidak lengkap dan tanpa `log_aktivitas`). Pakai `01_schema_table_relation.sql`.
- Form pengajuan memilih satu gedung/ruangan; backend sudah menerima banyak tempat (`tempat[]`).
- Verifikasi publik hanya menerima kode UUID (`reservasi.kode_verifikasi`).

## Halaman admin: pengelolaan data (Tahap A)

Kode ada di `assets/js/admin-kelola.js` (dimuat oleh `pages/dashboard-admin.html`).

| Menu | Fitur | Endpoint |
|---|---|---|
| Fasilitas & Ruangan | Tambah/ubah gedung, aktif/nonaktif gedung, kelola lantai dan ruangan | `get_kelola_gedung`, `simpan_gedung`, `simpan_lantai`, `simpan_ruangan`, `update_status_gedung` |
| Data Master | Tambah/ubah jurusan dan jabatan | `get_master`, `simpan_jurusan`, `simpan_jabatan` |
| Kelola Akun | Buat/ubah akun, reset password, aktif/nonaktif | `get_users`, `simpan_user`, `reset_password`, `toggle_user` |
| Alur Persetujuan | Atur urutan tahap (jabatan) tiap gedung lewat form "Tahap 1..n" | `get_alur_gedung`, `simpan_alur` |
| Penugasan Satpam | Centang gedung tugas tiap satpam | `get_satpam_gedung`, `simpan_satpam_gedung` |

Form dan dialog konfirmasi memakai satu pembuat modal (`AdminKelola.formModal`) dengan gaya `.overlay`/`.modal` yang sama dengan halaman lain.

## Timeline, pencarian/filter/paginasi, dan reminder (Tahap C)

Kode: `assets/js/timeline.js`, `assets/js/listtools.js`, plus `admin-kelola.js` (reminder).

| Halaman | Fitur | Endpoint |
|---|---|---|
| Mahasiswa > Riwayat | Cari/filter status/paginasi (sisi klien, 5 per halaman) + tombol "Riwayat Lengkap" | `timeline_reservasi` |
| Approver > Antrean & Arsip | Tombol Riwayat Pengajuan, filter arsip | `timeline_reservasi` |
| Admin > Pengajuan | Cari, status, gedung, rentang tanggal, paginasi server | `cari_reservasi`, `timeline_reservasi` |
| Admin > Log Aktivitas | Cari, jenis aksi, rentang tanggal, paginasi server | `log_aktivitas` |
| Admin > Antrian Macet | Daftar pengajuan macet, kontak approver, "Kirim Pengingat" (lihat bagian Antrian Macet di bawah) | `antrian_macet`, `kirim_pengingat`, `siapkan_reminder` |

## Kalender form pengajuan (Flatpickr) & tanggal terpesan
- `GET backend/api/mahasiswa/tanggal_terpesan.php?id_gedung=1&id_ruangan=1,3` (ruangan kosong = Gedung Utuh)
  -> `data.tanggal_penuh[]` (seluruh jam operasional terisi, termasuk dua reservasi berurutan; tanggal ini dinonaktifkan di kalender)
  dan `data.tanggal_sebagian[]` (terisi sebagian jam; tetap bisa dipilih, diberi titik). Cakupan: hari ini s/d ~1 tahun.
  Aturan bentrok sama dengan `fn_cek_bentrok`; bila beberapa ruangan dipilih, tanggal tidak bisa dipakai jika salah satu ruangan sudah penuh.
- `API.tanggalTerpesan(id_gedung, id_ruangan)` dipanggil ulang tiap gedung/ruangan berubah.
- `buat_reservasi.php`: tanggal mulai/selesai di masa lalu ditolak; setiap tempat dicek bentrok lebih dulu dan pesan error menyebut ruangan + acara
  yang bentrok (trigger `item_validasi` tetap menjadi pengaman terakhir).
- Flatpickr 4.6.13 dimuat dari cdnjs di `dashboard-mahasiswa.html`; bila CDN gagal, input kembali ke `type="date"` dengan `min` hari ini.

## Pencarian seragam di halaman admin

Kode: `assets/js/admin-search.js` (komponen), dipakai oleh `listtools.js` (opsi `uniformSearch`), `admin-kelola.js`, dan skrip inline `pages/dashboard-admin.html`.

- Satu komponen untuk semua menu: ikon kaca pembesar, tombol `×` (atau tombol Esc) untuk menghapus, jumlah hasil ("N dari M data cocok"), dan pesan kosong seragam "Data tidak ditemukan untuk kata kunci tersebut".
- Case-insensitive, tidak peka aksen; beberapa kata = semua kata harus ada; kata pendek (<= 2 huruf, mis. `AB`) dicocokkan di awal kata. Singkatan `DosPem`, `Kajur`, `Wadir`, dll. ada di `AdminSearch.ALIAS`.
- Monitoring Reservasi dan Log Aktivitas: filter status/gedung/jenis/tanggal tetap dikirim ke server, seluruh halaman hasilnya dimuat sekali (maks. 2000 baris), lalu kata kunci disaring di klien tanpa panggilan ke server. Bila data server lebih banyak dari yang termuat, muncul catatan di bawah tabel.
- Tidak ada perubahan endpoint backend.

## Responsif & toolbar filter

- Breakpoint: Desktop >= 1024 (sidebar & topbar melayang), Tablet 768-1023 (sidebar ramping 216px; toolbar: kolom cari satu baris penuh + filter grid 3 kolom), Mobile <= 767 (sidebar jadi drawer dengan hamburger + overlay; kontrol vertikal selebar penuh, tinggi 44px).
- Semua input/select/tombol filter/kolom cari/pill status tingginya 40px di desktop & tablet (aturan di akhir `main.css` dan CSS di `listtools.js`).
- Titik drawer dipindah dari 900px ke 767px (`main.css` dan `responsive.js`), berlaku untuk semua dashboard.

## Toolbar filter minimalis (listtools.js)

- Desktop >= 1200px: satu baris, tidak membungkus (`nowrap`): Cari (`flex 1.4`, min 180px), Status/Gedung 140px, Dari/Sampai 132px, `↺ Reset` di ujung kanan. Tinggi 38px, font 12.5px, radius 8px, label 10px.
- < 1200px: grid 4 kolom -> Cari (3 kolom) + Reset sebaris, lalu Status | Gedung, Dari | Sampai (2-2).

## Antrian Macet (Dashboard Administrator)

Kode: `assets/js/admin-macet.js`, `assets/css/pages/antrian-macet.css`, serta menu/kartu/view di `pages/dashboard-admin.html`.

**Aturan:** pengajuan masuk Antrian Macet bila statusnya masih `In-Progress` (belum di-approve) dan **sudah >= 48 jam (2 hari) sejak tanggal pengajuan dibuat**
(`reservasi.created_at` / `tgl_pengajuan`, bukan waktu masuk tahap). Lama tertahan = sekarang - tanggal pengajuan, ditampilkan sebagai "Tertahan N hari [M jam]".
Frontend menerapkan ulang aturan 48 jam pada data yang diterima, jadi baris < 48 jam tidak ikut tampil walau dikirim server.

Endpoint baru yang dibutuhkan frontend (belum ada di backend; folder `backend/` tidak ikut di zip frontend):

**`GET admin/antrian_macet.php`** -> hanya role admin; kirim pengajuan `In-Progress` (disarankan sudah disaring >= 48 jam)
```json
{ "status": "success", "data": [{
  "id_reservasi": 11, "nomor_pengajuan": "ARENA-202612-0011", "nama_acara": "...", "nama_organisasi": "...",
  "penanggung_jawab_nama": "...", "nama_gedung": "...", "tgl_pengajuan": "2026-12-07 08:00:00",
  "tahap_ke": 2, "total_tahap": 3, "posisi_approval": "Ketua Jurusan TI",
  "nama_approver": "Dr. Budi Santoso", "kontak_approver": "0812-3456-7890", "email_approver": "budi@polinema.ac.id",
  "pengingat_terakhir": { "waktu": "2026-12-15 10:54:00", "kanal": "whatsapp" },
  "jumlah_pengingat": 2 }] }
```
- `tgl_pengajuan` wajib ada (format `YYYY-MM-DD HH:MM:SS`, waktu lokal); baris tanpa tanggal dilewati. `pengingat_terakhir` boleh `null`.
- `kontak_approver` membutuhkan sumber nomor HP/WhatsApp di database: tabel `users` saat ini tidak punya kolomnya (nomor HP hanya di `sessionStorage`). Perlu kolom baru (mis. `users.no_hp`) dan jalur untuk mengisinya.
- Riwayat pengingat perlu tabel baru (mis. `reservasi_pengingat`: id_reservasi, id_approval/tahap, kanal, pesan, dikirim_oleh, dikirim_pada).

**`POST admin/kirim_pengingat.php`** JSON `{ id_reservasi, kanal: "app"|"email"|"whatsapp", pesan }`
- `app`: buat notifikasi in-app untuk approver tahap saat ini (halaman approver belum punya panel notifikasi; perlu ditambahkan).
- `email` / `whatsapp`: hanya mencatat riwayat. Pengiriman sebenarnya lewat aplikasi email (`mailto:` memakai `siapkan_reminder.php`) atau `https://wa.me/<nomor>?text=...` di komputer admin.
- Respons: `{ "status": "success", "message": "..." }`

Cadangan bila `antrian_macet.php` belum ada: frontend menghitung dari `cari_reservasi.php` (status In-Progress) selama baris memuat `tgl_pengajuan` atau `created_at`; baris tanpa tanggal dilewati dan halaman menampilkan catatan.
Tanpa `kirim_pengingat.php`, kanal "Notifikasi aplikasi" menampilkan pesan gagal; kanal Email dan WhatsApp tetap berjalan, dan catatan "pengingat terakhir" disimpan di browser admin (localStorage).

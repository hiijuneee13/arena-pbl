-- =====================================================================
-- 05_query.sql - Kumpulan query bantu untuk pengecekan manual (opsional).
-- Tidak dipakai oleh aplikasi; boleh diisi sendiri.
-- =====================================================================

-- Contoh: ringkasan jumlah pengajuan per status
-- SELECT * FROM v_rekap_admin;


BEGIN;

TRUNCATE TABLE
  reservasi_riwayat,
  reservasi_approval,
  dokumen_reservasi,
  reservasi_item,
  reservasi,
  alur_persetujuan,
  satpam_gedung,
  ruangan,
  lantai,
  gedung,
  organisasi,
  satpam,
  approver,
  users,
  jabatan,
  jurusan,
  log_aktivitas,
  reset_password
RESTART IDENTITY CASCADE;

COMMIT;

-- 1. Tabel Master & Users
SELECT setval(pg_get_serial_sequence('jurusan', 'id'),            COALESCE((SELECT MAX(id) FROM jurusan), 1));
SELECT setval(pg_get_serial_sequence('jabatan', 'id'),            COALESCE((SELECT MAX(id) FROM jabatan), 1));
SELECT setval(pg_get_serial_sequence('users', 'id'),              COALESCE((SELECT MAX(id) FROM users), 1));

-- 2. Tabel Fasilitas
SELECT setval(pg_get_serial_sequence('gedung', 'id'),             COALESCE((SELECT MAX(id) FROM gedung), 1));
SELECT setval(pg_get_serial_sequence('lantai', 'id'),             COALESCE((SELECT MAX(id) FROM lantai), 1));
SELECT setval(pg_get_serial_sequence('ruangan', 'id'),            COALESCE((SELECT MAX(id) FROM ruangan), 1));

-- 3. Tabel Transaksi Reservasi & Log
SELECT setval(pg_get_serial_sequence('reservasi', 'id'),          COALESCE((SELECT MAX(id) FROM reservasi), 1));
SELECT setval(pg_get_serial_sequence('reservasi_item', 'id'),     COALESCE((SELECT MAX(id) FROM reservasi_item), 1));
SELECT setval(pg_get_serial_sequence('reservasi_approval', 'id'), COALESCE((SELECT MAX(id) FROM reservasi_approval), 1));
SELECT setval(pg_get_serial_sequence('reservasi_riwayat', 'id'),  COALESCE((SELECT MAX(id) FROM reservasi_riwayat), 1));
SELECT setval(pg_get_serial_sequence('dokumen_reservasi', 'id'),  COALESCE((SELECT MAX(id) FROM dokumen_reservasi), 1));
SELECT setval(pg_get_serial_sequence('log_aktivitas', 'id'),      COALESCE((SELECT MAX(id) FROM log_aktivitas), 1));
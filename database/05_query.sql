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
BEGIN;

-- Aktifkan ekstensi PostGIS untuk tipe data GEOMETRY (Polygon & Point)
CREATE EXTENSION IF NOT EXISTS postgis;

-- ============================================================================
-- 1. TABEL MASTER REFERENSI (JURUSAN & JABATAN)
-- ============================================================================
CREATE TABLE IF NOT EXISTS jurusan (
  id   SERIAL PRIMARY KEY,
  nama VARCHAR(100) NOT NULL UNIQUE
);

CREATE TABLE IF NOT EXISTS jabatan (
  id      SERIAL PRIMARY KEY,
  nama    VARCHAR(100) NOT NULL UNIQUE,
  cakupan VARCHAR(20)  NOT NULL CHECK (cakupan IN ('organisasi', 'jurusan', 'global'))
);

-- ============================================================================
-- 2. TABEL PENGGUNA & PROFIL PERAN (USERS, APPROVER, SATPAM, ORGANISASI)
--    Catatan: Foto profil disimpan di Neon Object Storage (profil/<id_user>)
-- ============================================================================
CREATE TABLE IF NOT EXISTS users (
  id            SERIAL PRIMARY KEY,
  username      VARCHAR(50)  NOT NULL UNIQUE,
  email         VARCHAR(100) NOT NULL UNIQUE,
  password_hash VARCHAR(255) NOT NULL,
  nama          VARCHAR(150) NOT NULL,
  role          VARCHAR(20)  NOT NULL CHECK (role IN ('admin', 'pengaju', 'approver', 'satpam')),
  is_active     BOOLEAN      NOT NULL DEFAULT TRUE,
  created_at    TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS approver (
  user_id    INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  jabatan_id INT NOT NULL REFERENCES jabatan(id) ON DELETE RESTRICT,
  jurusan_id INT NULL REFERENCES jurusan(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS satpam (
  user_id INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE
);

CREATE TABLE IF NOT EXISTS organisasi (
  user_id             INT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  nama                VARCHAR(150) NOT NULL,
  dosen_pembimbing_id INT NULL REFERENCES approver(user_id) ON DELETE SET NULL
);

-- ============================================================================
-- 3. TABEL FASILITAS KAMPUS & DATA SPASIAL POSTGIS
-- ============================================================================
CREATE TABLE IF NOT EXISTS gedung (
  id             SERIAL PRIMARY KEY,
  nama           VARCHAR(150) NOT NULL,
  jurusan_id     INT NULL REFERENCES jurusan(id) ON DELETE SET NULL,
  jam_buka       TIME    NOT NULL DEFAULT '07:00',
  jam_tutup      TIME    NOT NULL DEFAULT '21:00',
  wajib_proposal BOOLEAN NOT NULL DEFAULT TRUE,
  is_active      BOOLEAN NOT NULL DEFAULT TRUE,
  area_poligon   GEOMETRY(Polygon, 4326) NULL,
  titik_pusat    GEOMETRY(Point, 4326)   NULL
);

CREATE INDEX IF NOT EXISTS idx_gedung_area_poligon ON gedung USING GIST (area_poligon);
CREATE INDEX IF NOT EXISTS idx_gedung_titik_pusat  ON gedung USING GIST (titik_pusat);

CREATE TABLE IF NOT EXISTS lantai (
  id        SERIAL PRIMARY KEY,
  gedung_id INT NOT NULL REFERENCES gedung(id) ON DELETE CASCADE,
  nomor     INT NOT NULL,
  UNIQUE (gedung_id, nomor)
);

CREATE TABLE IF NOT EXISTS ruangan (
  id        SERIAL PRIMARY KEY,
  gedung_id INT NOT NULL REFERENCES gedung(id) ON DELETE CASCADE,
  lantai_id INT NOT NULL REFERENCES lantai(id) ON DELETE CASCADE,
  nama      VARCHAR(150) NOT NULL,
  kapasitas INT          NOT NULL DEFAULT 0,
  is_active BOOLEAN      NOT NULL DEFAULT TRUE
);

-- ============================================================================
-- 4. TABEL PENUGASAN POS SATPAM & ALUR PERSETUJUAN ESTAFET PER GEDUNG
-- ============================================================================
CREATE TABLE IF NOT EXISTS satpam_gedung (
  satpam_id INT NOT NULL REFERENCES satpam(user_id) ON DELETE CASCADE,
  gedung_id INT NOT NULL REFERENCES gedung(id) ON DELETE CASCADE,
  PRIMARY KEY (satpam_id, gedung_id)
);

CREATE TABLE IF NOT EXISTS alur_persetujuan (
  id         SERIAL PRIMARY KEY,
  gedung_id  INT NOT NULL REFERENCES gedung(id) ON DELETE CASCADE,
  urutan     INT NOT NULL,
  jabatan_id INT NOT NULL REFERENCES jabatan(id) ON DELETE RESTRICT,
  UNIQUE (gedung_id, urutan)
);

-- ============================================================================
-- 5. TABEL TRANSAKSI RESERVASI, ITEM TEMPAT, APPROVAL, RIWAYAT & DOKUMEN
-- ============================================================================
CREATE TABLE IF NOT EXISTS reservasi (
  id             SERIAL PRIMARY KEY,
  kode_reservasi VARCHAR(50)  NOT NULL UNIQUE,
  user_id        INT          NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  judul_acara    VARCHAR(200) NOT NULL,
  deskripsi      TEXT         NULL,
  nama_pj        VARCHAR(150) NOT NULL,
  nim_pj         VARCHAR(30)  NULL,
  kontak_pj      VARCHAR(30)  NOT NULL,
  waktu_mulai    TIMESTAMP    NOT NULL,
  waktu_selesai  TIMESTAMP    NOT NULL,
  status         VARCHAR(20)  NOT NULL DEFAULT 'diproses'
                 CHECK (status IN ('diproses', 'revisi', 'disetujui', 'ditolak', 'dibatalkan')),
  qr_token       VARCHAR(100) NULL UNIQUE,
  created_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at     TIMESTAMP    NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CHECK (waktu_selesai > waktu_mulai)
);

CREATE INDEX IF NOT EXISTS idx_reservasi_waktu  ON reservasi (waktu_mulai, waktu_selesai);
CREATE INDEX IF NOT EXISTS idx_reservasi_status ON reservasi (status);

CREATE TABLE IF NOT EXISTS reservasi_item (
  id           SERIAL PRIMARY KEY,
  reservasi_id INT NOT NULL REFERENCES reservasi(id) ON DELETE CASCADE,
  gedung_id    INT NOT NULL REFERENCES gedung(id) ON DELETE RESTRICT,
  ruangan_id   INT NULL REFERENCES ruangan(id) ON DELETE RESTRICT
);

CREATE INDEX IF NOT EXISTS idx_reservasi_item_gedung  ON reservasi_item (gedung_id);
CREATE INDEX IF NOT EXISTS idx_reservasi_item_ruangan ON reservasi_item (ruangan_id);

CREATE TABLE IF NOT EXISTS reservasi_approval (
  id              SERIAL PRIMARY KEY,
  reservasi_id    INT NOT NULL REFERENCES reservasi(id) ON DELETE CASCADE,
  urutan          INT NOT NULL,
  jabatan_id      INT NOT NULL REFERENCES jabatan(id) ON DELETE RESTRICT,
  approver_id     INT NULL REFERENCES approver(user_id) ON DELETE SET NULL,
  status          VARCHAR(20) NOT NULL DEFAULT 'menunggu'
                  CHECK (status IN ('menunggu', 'disetujui', 'revisi', 'ditolak')),
  catatan         TEXT NULL,
  diputuskan_pada TIMESTAMP NULL
);

CREATE TABLE IF NOT EXISTS reservasi_riwayat (
  id           SERIAL PRIMARY KEY,
  reservasi_id INT NOT NULL REFERENCES reservasi(id) ON DELETE CASCADE,
  user_id      INT NULL REFERENCES users(id) ON DELETE SET NULL,
  aksi         VARCHAR(50) NOT NULL,
  keterangan   TEXT NULL,
  created_at   TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS dokumen_reservasi (
  id           SERIAL PRIMARY KEY,
  reservasi_id INT NOT NULL REFERENCES reservasi(id) ON DELETE CASCADE,
  versi        INT NOT NULL DEFAULT 1,
  nama_file    VARCHAR(255) NOT NULL,
  path_file    TEXT NOT NULL,
  ukuran_file  BIGINT NULL,
  uploaded_at  TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

-- ============================================================================
-- 6. TABEL LOG AKTIVITAS & RESET PASSWORD
-- ============================================================================
CREATE TABLE IF NOT EXISTS log_aktivitas (
  id         SERIAL PRIMARY KEY,
  user_id    INT NULL REFERENCES users(id) ON DELETE SET NULL,
  aksi       VARCHAR(100) NOT NULL,
  detail     TEXT NULL,
  ip_address VARCHAR(45) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);

CREATE TABLE IF NOT EXISTS reset_password (
  id         SERIAL PRIMARY KEY,
  user_id    INT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  token      VARCHAR(128) NOT NULL UNIQUE,
  expired_at TIMESTAMP NOT NULL,
  digunakan  BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP
);
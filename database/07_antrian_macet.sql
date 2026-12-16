-- =====================================================================
-- 07_antrian_macet.sql - pendukung fitur "Antrian Macet" (Dashboard Admin)
-- Aman dijalankan berulang (IF NOT EXISTS).
-- =====================================================================

-- 1) Nomor HP / WhatsApp approver (sama dengan 06_tambah_no_hp_users.sql; dilewati bila sudah ada).
ALTER TABLE users ADD COLUMN IF NOT EXISTS no_hp varchar(20);

-- 2) Riwayat pengingat yang dikirim Admin TU kepada approver.
CREATE TABLE IF NOT EXISTS reservasi_pengingat (
    id           bigserial PRIMARY KEY,
    reservasi_id integer     NOT NULL REFERENCES reservasi(id) ON DELETE CASCADE,
    approver_id  integer     NOT NULL REFERENCES users(id),
    kanal        varchar(10) NOT NULL CHECK (kanal IN ('app', 'email', 'whatsapp')),
    pesan        text        NOT NULL,
    dikirim_oleh integer     NOT NULL REFERENCES users(id),
    dikirim_pada timestamptz NOT NULL DEFAULT now(),
    dibaca_pada  timestamptz
);
CREATE INDEX IF NOT EXISTS idx_pengingat_reservasi ON reservasi_pengingat (reservasi_id, approver_id, dikirim_pada DESC);
CREATE INDEX IF NOT EXISTS idx_pengingat_approver  ON reservasi_pengingat (approver_id, kanal, dibaca_pada);

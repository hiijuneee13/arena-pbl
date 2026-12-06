-- QUERY TRUNCATED
-- ============================================================================
-- SEED DATA REALISTIS POLITEKNIK NEGERI MALANG (POLINEMA)
-- Password seluruh akun: password123
-- ============================================================================

-- 1. Jurusan (7 Jurusan Resmi di Polinema)
INSERT INTO jurusan (id, nama) VALUES
  (1, 'Teknologi Informasi'),
  (2, 'Teknik Elektro'),
  (3, 'Teknik Mesin'),
  (4, 'Teknik Sipil'),
  (5, 'Teknik Kimia'),
  (6, 'Akuntansi'),
  (7, 'Administrasi Niaga');

-- 2. Jabatan
INSERT INTO jabatan (id, nama, cakupan) VALUES
  (1, 'Dosen Pembimbing',      'organisasi'),
  (2, 'Ketua BEM',             'global'),
  (3, 'Ketua Jurusan',         'jurusan'),
  (4, 'Wakil Direktur III',    'global');

-- 3. Users
INSERT INTO users (id, username, email, password_hash, nama, role) VALUES
  -- Admin
  (1,  'admin_sarpras',  'sarpras@polinema.ac.id',        '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Admin Sarpras Polinema',       'admin'),

  -- Pengaju (OKI: Himpunan Mahasiswa Jurusan & UKM Polinema)
  (2,  'hmti_polinema',  'hmti@student.polinema.ac.id',   '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'HMTI Polinema',                'pengaju'),
  (3,  'hme_polinema',   'hme@student.polinema.ac.id',    '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'HME Polinema',                 'pengaju'),
  (4,  'hmm_polinema',   'hmm@student.polinema.ac.id',    '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'HMM Polinema',                 'pengaju'),
  (5,  'hms_polinema',   'hms@student.polinema.ac.id',    '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'HMS Polinema',                 'pengaju'),
  (6,  'ukm_rispol',     'rispol@student.polinema.ac.id', '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'UKM Riset Polinema (RISPOL)',  'pengaju'),
  (7,  'ukm_wri',        'wri@student.polinema.ac.id',    '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Workshop Riset Informatika',   'pengaju'),
  (8,  'ukm_opa',        'ganendra@student.polinema.ac.id','$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'UKM OPA Ganendra Giri',        'pengaju'),

  -- Approver: Dosen Pembimbing (dospem1 .. dospem7)
  (9,  'dospem1',        'dospem1@polinema.ac.id',        '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Dosen Pembimbing 1 (HMTI)',    'approver'),
  (10, 'dospem2',        'dospem2@polinema.ac.id',        '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Dosen Pembimbing 2 (HME)',     'approver'),
  (11, 'dospem3',        'dospem3@polinema.ac.id',        '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Dosen Pembimbing 3 (HMM)',     'approver'),
  (12, 'dospem4',        'dospem4@polinema.ac.id',        '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Dosen Pembimbing 4 (HMS)',     'approver'),
  (13, 'dospem5',        'dospem5@polinema.ac.id',        '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Dosen Pembimbing 5 (RISPOL)',  'approver'),
  (14, 'dospem6',        'dospem6@polinema.ac.id',        '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Dosen Pembimbing 6 (WRI)',     'approver'),
  (15, 'dospem7',        'dospem7@polinema.ac.id',        '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Dosen Pembimbing 7 (OPA)',     'approver'),

  -- Approver: Pejabat Struktural & BEM
  (16, 'ketua_bem',      'bem@student.polinema.ac.id',    '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Presiden BEM Polinema',        'approver'),
  (17, 'kajur_jti',      'kajur.jti@polinema.ac.id',      '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Ketua Jurusan JTI',            'approver'),
  (18, 'kajur_elektro',  'kajur.elektro@polinema.ac.id',  '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Ketua Jurusan Teknik Elektro', 'approver'),
  (19, 'kajur_mesin',    'kajur.mesin@polinema.ac.id',    '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Ketua Jurusan Teknik Mesin',   'approver'),
  (20, 'kajur_sipil',    'kajur.sipil@polinema.ac.id',    '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Ketua Jurusan Teknik Sipil',   'approver'),
  (21, 'wadir3',         'wadir3@polinema.ac.id',         '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Wakil Direktur III',           'approver'),

  -- Satpam (Berbasis Akun Pos Jaga per Area/Gedung)
  (22, 'pos_satpam_sipil',   'pos.sipil@polinema.ac.id',   '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Pos Satpam Gedung Sipil & JTI', 'satpam'),
  (23, 'pos_satpam_graha',   'pos.graha@polinema.ac.id',   '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Pos Satpam Graha & Aula',       'satpam'),
  (24, 'pos_satpam_bengkel', 'pos.bengkel@polinema.ac.id', '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Pos Satpam Area Mesin & Elektro','satpam'),
  (25, 'pos_satpam_utama',   'pos.utama@polinema.ac.id',   '$2y$10$01bSKD0QhyRIA6gj1d7v1ePaohxEAPQQjfN1bZjNQHHtrmGggpQIO', 'Pos Satpam Gerbang Utama & AS', 'satpam');

-- 4. Approver
INSERT INTO approver (user_id, jabatan_id, jurusan_id) VALUES
  -- Dospem (cakupan organisasi -> jurusan_id NULL)
  (9,  1, NULL),
  (10, 1, NULL),
  (11, 1, NULL),
  (12, 1, NULL),
  (13, 1, NULL),
  (14, 1, NULL),
  (15, 1, NULL),
  -- Ketua BEM (global)
  (16, 2, NULL),
  -- Kajur (cakupan jurusan -> terikat jurusan_id)
  (17, 3, 1),
  (18, 3, 2),
  (19, 3, 3),
  (20, 3, 4),
  -- Wadir III (global)
  (21, 4, NULL);

-- 5. Satpam
INSERT INTO satpam (user_id) VALUES
  (22),
  (23),
  (24),
  (25);

-- 6. Organisasi
INSERT INTO organisasi (user_id, nama, dosen_pembimbing_id) VALUES
  (2, 'Himpunan Mahasiswa Teknologi Informasi (HMTI)', 9),
  (3, 'Himpunan Mahasiswa Elektro (HME)',              10),
  (4, 'Himpunan Mahasiswa Mesin (HMM)',                11),
  (5, 'Himpunan Mahasiswa Sipil (HMS)',                12),
  (6, 'UKM Riset Polinema (RISPOL)',                   13),
  (7, 'Workshop Riset Informatika (WRI)',              14),
  (8, 'UKM OPA Ganendra Giri',                         15);

-- 7. Gedung (Nama Gedung Asli Polinema)
INSERT INTO gedung (id, nama, jurusan_id, jam_buka, jam_tutup, wajib_proposal) VALUES
  (1, 'Gedung Teknik Sipil (Lantai 5-8 JTI)', 1,    '07:00', '21:00', TRUE),
  (2, 'Gedung Teknik Sipil (Lantai 1-4)',     4,    '07:00', '21:00', TRUE),
  (3, 'Gedung Teknik Elektro (AG/AH)',        2,    '07:00', '21:00', TRUE),
  (4, 'Gedung Teknik Mesin (AI/AJ)',          3,    '07:00', '21:00', TRUE),
  (5, 'Graha Polinema',                       NULL, '07:00', '22:00', TRUE),
  (6, 'Gedung AA (Auditorium & Ruang Rapat)', NULL, '07:00', '21:00', TRUE),
  (7, 'Gedung AS (Pusat Kegiatan Mahasiswa)', NULL, '07:00', '22:00', FALSE);

-- 8. Lantai
INSERT INTO lantai (id, gedung_id, nomor) VALUES
  -- Gedung Sipil JTI (gedung_id = 1)
  (1,  1, 5),
  (2,  1, 6),
  (3,  1, 7),
  (4,  1, 8),
  -- Gedung Sipil (gedung_id = 2)
  (5,  2, 1),
  (6,  2, 2),
  (7,  2, 3),
  -- Gedung Elektro (gedung_id = 3)
  (8,  3, 1),
  (9,  3, 2),
  -- Gedung Mesin (gedung_id = 4)
  (10, 4, 1),
  (11, 4, 2),
  -- Graha Polinema (gedung_id = 5)
  (12, 5, 1),
  (13, 5, 2),
  -- Gedung AA (gedung_id = 6)
  (14, 6, 1),
  (15, 6, 2),
  -- Gedung AS (gedung_id = 7)
  (16, 7, 1),
  (17, 7, 2);

-- 9. Ruangan (Penamaan Kelas, Lab, dan Aula Khas Polinema)
INSERT INTO ruangan (id, gedung_id, lantai_id, nama, kapasitas) VALUES
  -- Gedung Sipil JTI (gedung_id = 1)
  (1,  1, 1,  'RT.01 (Ruang Teori 5.1)',        40),
  (2,  1, 1,  'LPR.01 (Lab Pemrograman 1)',     36),
  (3,  1, 2,  'RT.05 (Ruang Teori 6.1)',        40),
  (4,  1, 2,  'LSI.01 (Lab Sistem Informasi)',   36),
  (5,  1, 3,  'LJK.01 (Lab Jaringan Komputer)',  36),
  (6,  1, 3,  'Ruang Rapat JTI Lt. 7',          30),
  (7,  1, 4,  'Auditorium JTI Lt. 8',           120),

  -- Gedung Sipil (gedung_id = 2)
  (8,  2, 5,  'RS.101 (Ruang Kelas Sipil)',     40),
  (9,  2, 6,  'Lab Uji Bahan & Beton',          30),
  (10, 2, 7,  'Aula Teknik Sipil Lt. 3',        100),

  -- Gedung Elektro (gedung_id = 3)
  (11, 3, 8,  'AG.101 (Ruang Teori Elektro)',   40),
  (12, 3, 9,  'AH.202 (Lab Sistem Kontrol)',    30),

  -- Gedung Mesin (gedung_id = 4)
  (13, 4, 10, 'AI.101 (Ruang Teori Mesin)',     40),
  (14, 4, 11, 'AJ.201 (Lab CAD/CAM)',           30),

  -- Graha Polinema (gedung_id = 5)
  (15, 5, 12, 'Main Hall Graha Polinema',       1500),
  (16, 5, 12, 'Selasar Barat Graha',            200),
  (17, 5, 13, 'Ruang VIP Graha Lt. 2',          50),

  -- Gedung AA (gedung_id = 6)
  (18, 6, 14, 'Lobby Utama Gedung AA',          100),
  (19, 6, 15, 'Auditorium Gedung AA Lt. 2',     250),

  -- Gedung AS / Kesekretariatan OKI (gedung_id = 7)
  (20, 7, 16, 'Aula Gedung AS Lt. 1',           150),
  (21, 7, 17, 'Ruang Sidang BEM / DPM Lt. 2',   60);

<?php
// SEMENTARA (debug) - hanya admin. Menampilkan database mana yang dipakai aplikasi ini dan hak aksesnya.
// Buka lewat browser saat login sebagai admin. HAPUS file ini setelah masalah selesai.
session_start();
header('Content-Type: application/json');
require_once '../../config/koneksi.php';
require_once '../../config/helpers.php';

wajib_login(['admin']);

$hasil = [];
function jalan($pdo, &$hasil, $kunci, $sql, $semua = false) {
    try {
        $st = $pdo->query($sql);
        $hasil[$kunci] = $semua ? $st->fetchAll(PDO::FETCH_ASSOC) : $st->fetch(PDO::FETCH_ASSOC);
    } catch (Throwable $e) {
        $hasil[$kunci] = 'ERROR: ' . $e->getMessage();
    }
}

$host = getenv('ARENA_DB_HOST') ?: '(env tidak terbaca)';
$hasil['host_env'] = preg_replace('/^([^.]{0,12})[^.]*/', '$1***', $host) . (strpos($host, '-pooler') !== false ? '  [POOLER]' : '  [direct]');
$hasil['php'] = PHP_VERSION . ' | pdo_pgsql=' . (extension_loaded('pdo_pgsql') ? 'ya' : 'tidak') . ' | curl=' . (extension_loaded('curl') ? 'ya' : 'tidak') . ' | mbstring=' . (extension_loaded('mbstring') ? 'ya' : 'tidak');

jalan($pdo, $hasil, 'koneksi', "SELECT current_database() AS db, current_user AS usr, current_setting('server_version') AS versi,
                                  current_setting('TimeZone') AS tz, current_setting('neon.endpoint_id', true) AS neon_endpoint");
jalan($pdo, $hasil, 'jumlah', "SELECT (SELECT count(*) FROM users) AS users, (SELECT max(id) FROM users) AS max_user_id,
                                  (SELECT count(*) FROM satpam) AS satpam, (SELECT count(*) FROM organisasi) AS organisasi,
                                  (SELECT count(*) FROM reservasi) AS reservasi");
jalan($pdo, $hasil, 'user_terbaru', "SELECT id, username, role, to_char(created_at AT TIME ZONE 'Asia/Jakarta','YYYY-MM-DD HH24:MI:SS') AS dibuat
                                     FROM users ORDER BY id DESC LIMIT 5", true);
jalan($pdo, $hasil, 'hak_akses', "SELECT t AS tabel,
        has_table_privilege(current_user, t, 'INSERT') AS i,
        has_table_privilege(current_user, t, 'UPDATE') AS u,
        has_table_privilege(current_user, t, 'DELETE') AS d
    FROM unnest(ARRAY['users','satpam','organisasi','approver','satpam_gedung','alur_persetujuan','log_aktivitas']) AS t", true);
jalan($pdo, $hasil, 'rls_dan_trigger', "SELECT c.relname AS tabel, c.relrowsecurity AS rls,
        (SELECT count(*) FROM pg_trigger g WHERE g.tgrelid = c.oid AND NOT g.tgisinternal) AS trigger_user
    FROM pg_class c JOIN pg_namespace n ON n.oid = c.relnamespace
    WHERE n.nspname = 'public' AND c.relname IN ('users','satpam','organisasi','satpam_gedung','alur_persetujuan')", true);
jalan($pdo, $hasil, 'kolom_satpam_gedung', "SELECT column_name, data_type FROM information_schema.columns
    WHERE table_name IN ('satpam_gedung','alur_persetujuan') ORDER BY table_name, ordinal_position", true);

// Uji tulis tanpa meninggalkan jejak (dibatalkan)
try {
    $pdo->beginTransaction();
    $pdo->exec("INSERT INTO log_aktivitas (user_id, aksi, target) VALUES (NULL, 'diag', 'uji')");
    $hasil['uji_tulis'] = 'INSERT ok';
    $pdo->rollBack();
} catch (Throwable $e) {
    if ($pdo->inTransaction()) { $pdo->rollBack(); }
    $hasil['uji_tulis'] = 'ERROR: ' . $e->getMessage();
}

echo json_encode($hasil, JSON_PRETTY_PRINT | JSON_UNESCAPED_UNICODE);
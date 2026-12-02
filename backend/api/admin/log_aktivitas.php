<?php
// GET admin/log_aktivitas.php?q=&jenis=&dari=&sampai=&page=&per_page=
// Jejak audit aktivitas admin: pencarian, filter jenis & tanggal, paginasi di sisi server.
session_start();
header('Content-Type: application/json');
require_once '../../config/koneksi.php';
require_once '../../config/helpers.php';
require_once '../../config/surat.php';

wajib_login(['admin']);

try {
    $q      = trim((string)($_GET['q'] ?? ''));
    $jenis  = trim((string)($_GET['jenis'] ?? ''));
    $dari   = trim((string)($_GET['dari'] ?? ''));
    $sampai = trim((string)($_GET['sampai'] ?? ''));
    $page     = max(1, (int)($_GET['page'] ?? 1));
    $per_page = (int)($_GET['per_page'] ?? 20);
    if ($per_page < 1)   { $per_page = 20; }
    if ($per_page > 100) { $per_page = 100; }

    $where = [];
    $param = [];
    if ($q !== '') {
        $where[] = "(jenis_aktivitas ILIKE :q1 OR target_entitas ILIKE :q2 OR nama_admin ILIKE :q3 OR detail ILIKE :q4)";
        $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $q) . '%';
        $param[':q1'] = $param[':q2'] = $param[':q3'] = $param[':q4'] = $like;
    }
    if ($jenis !== '') {
        $where[] = "jenis_aktivitas = :jenis";
        $param[':jenis'] = $jenis;
    }
    $tgl_ok = function ($t) { return preg_match('/^\d{4}-\d{2}-\d{2}$/', $t) && strtotime($t) !== false; };
    if ($dari !== '' && $tgl_ok($dari)) {
        $where[] = "(waktu_asli AT TIME ZONE 'Asia/Jakarta')::date >= CAST(:dari AS date)";
        $param[':dari'] = $dari;
    }
    if ($sampai !== '' && $tgl_ok($sampai)) {
        $where[] = "(waktu_asli AT TIME ZONE 'Asia/Jakarta')::date <= CAST(:sampai AS date)";
        $param[':sampai'] = $sampai;
    }
    $sql_where = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $stmt = $pdo->prepare("SELECT count(*) FROM v_log_aktivitas $sql_where");
    $stmt->execute($param);
    $total = (int)$stmt->fetchColumn();
    $total_halaman = max(1, (int)ceil($total / $per_page));
    if ($page > $total_halaman) { $page = $total_halaman; }
    $offset = ($page - 1) * $per_page;

    $stmt = $pdo->prepare("SELECT id_log, id_admin, nama_admin, jenis_aktivitas, target_entitas, detail, created_at
                           FROM v_log_aktivitas $sql_where
                           ORDER BY id_log DESC
                           LIMIT " . (int)$per_page . " OFFSET " . (int)$offset);
    $stmt->execute($param);
    $logs = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $l) {
        $logs[] = [
            "id_log"          => (string)$l['id_log'],
            "id_admin"        => $l['id_admin'] === null ? null : (string)$l['id_admin'],
            "nama_admin"      => $l['nama_admin'] ?? 'Admin TU',
            "jenis_aktivitas" => $l['jenis_aktivitas'],
            "target_entitas"  => $l['target_entitas'],
            "detail"          => $l['detail'],
            "created_at"      => $l['created_at']
        ];
    }

    $daftar_jenis = $pdo->query("SELECT DISTINCT jenis_aktivitas FROM v_log_aktivitas ORDER BY 1")->fetchAll(PDO::FETCH_COLUMN);

    echo json_encode([
        "status"        => "success",
        "data"          => $logs,
        "total"         => $total,
        "page"          => $page,
        "per_page"      => $per_page,
        "total_halaman" => $total_halaman,
        "daftar_jenis"  => $daftar_jenis
    ]);
} catch (PDOException $e) {
    error_log("log_aktivitas.php: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Gagal mengambil log aktivitas."]);
}
?>
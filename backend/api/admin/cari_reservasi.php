<?php
// GET admin/cari_reservasi.php?q=&status=&gedung_id=&dari=&sampai=&page=&per_page=
// Pencarian + filter + paginasi seluruh pengajuan (Monitoring Admin TU).
session_start();
header('Content-Type: application/json');
require_once '../../config/koneksi.php';
require_once '../../config/helpers.php';

wajib_login(['admin']);

try {
    $q      = trim((string)($_GET['q'] ?? ''));
    $status = trim((string)($_GET['status'] ?? ''));
    $gedung = trim((string)($_GET['gedung_id'] ?? ''));
    $dari   = trim((string)($_GET['dari'] ?? ''));
    $sampai = trim((string)($_GET['sampai'] ?? ''));
    $page     = max(1, (int)($_GET['page'] ?? 1));
    $per_page = (int)($_GET['per_page'] ?? 10);
    if ($per_page < 1)   { $per_page = 10; }
    if ($per_page > 100) { $per_page = 100; }

    $where  = [];
    $param  = [];

    if ($q !== '') {
        $where[] = "(v.nomor_pengajuan ILIKE :q1 OR v.nama_acara ILIKE :q2 OR v.nama_organisasi ILIKE :q3
                     OR v.penanggung_jawab_nama ILIKE :q4)";
        $like = '%' . str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $q) . '%';
        $param[':q1'] = $param[':q2'] = $param[':q3'] = $param[':q4'] = $like;
    }

    // label frontend -> nilai di database
    $peta_status = [
        'In-Progress'   => 'diproses',
        'Need-Revision' => 'revisi',
        'Approved'      => 'disetujui',
        'Rejected'      => 'ditolak',
        'Dibatalkan'    => 'dibatalkan_sistem',
    ];
    if ($status !== '') {
        if (!isset($peta_status[$status])) {
            echo json_encode(["status" => "error", "message" => "Filter status tidak dikenal."]);
            exit;
        }
        $where[] = "v.status_db = :status";
        $param[':status'] = $peta_status[$status];
    }

    if ($gedung !== '') {
        if (!ctype_digit($gedung)) {
            echo json_encode(["status" => "error", "message" => "Filter gedung tidak valid."]);
            exit;
        }
        $where[] = "EXISTS (SELECT 1 FROM reservasi_item i WHERE i.reservasi_id = v.id_reservasi AND i.gedung_id = :gedung)";
        $param[':gedung'] = (int)$gedung;
    }

    $tgl_ok = function ($t) { return preg_match('/^\d{4}-\d{2}-\d{2}$/', $t) && strtotime($t) !== false; };
    if ($dari !== '') {
        if (!$tgl_ok($dari)) { echo json_encode(["status" => "error", "message" => "Format tanggal 'dari' tidak valid."]); exit; }
        $where[] = "v.tgl_selesai >= CAST(:dari AS date)";
        $param[':dari'] = $dari;
    }
    if ($sampai !== '') {
        if (!$tgl_ok($sampai)) { echo json_encode(["status" => "error", "message" => "Format tanggal 'sampai' tidak valid."]); exit; }
        $where[] = "v.tgl_mulai <= CAST(:sampai AS date)";
        $param[':sampai'] = $sampai;
    }

    $sql_where = $where ? ('WHERE ' . implode(' AND ', $where)) : '';

    $stmt = $pdo->prepare("SELECT count(*) FROM v_reservasi v $sql_where");
    $stmt->execute($param);
    $total = (int)$stmt->fetchColumn();
    $total_halaman = max(1, (int)ceil($total / $per_page));
    if ($page > $total_halaman) { $page = $total_halaman; }
    $offset = ($page - 1) * $per_page;

    // LIMIT/OFFSET dari angka yang sudah divalidasi (bukan input mentah)
    $stmt = $pdo->prepare("SELECT v.id_reservasi, v.nama_acara, v.nomor_pengajuan, v.nama_organisasi,
                                  v.penanggung_jawab_nama, v.penanggung_jawab_kontak, v.nama_gedung,
                                  v.tgl_mulai, v.tgl_selesai, v.jam_mulai, v.jam_selesai,
                                  v.posisi_approval, v.status_db
                           FROM v_reservasi v
                           $sql_where
                           ORDER BY v.sudah_selesai ASC, v.created_at DESC, v.id_reservasi DESC
                           LIMIT " . (int)$per_page . " OFFSET " . (int)$offset);
    $stmt->execute($param);
    $baris = petakan_reservasi($stmt->fetchAll(PDO::FETCH_ASSOC));
    foreach ($baris as &$b) { $b['id_reservasi'] = (string)$b['id_reservasi']; }
    unset($b);

    echo json_encode([
        "status"        => "success",
        "data"          => $baris,
        "total"         => $total,
        "page"          => $page,
        "per_page"      => $per_page,
        "total_halaman" => $total_halaman
    ]);
} catch (PDOException $e) {
    error_log("cari_reservasi.php: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Gagal mengambil data reservasi."]);
}
?>
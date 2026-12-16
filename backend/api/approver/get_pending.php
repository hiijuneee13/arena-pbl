<?php
session_start();
header('Content-Type: application/json');
require_once '../../config/koneksi.php';
require_once '../../config/helpers.php';

wajib_login(['approver']);

try {
    // Membaca antrean dari View v_inbox_approver
    $sql = "SELECT i.*, 
                   (SELECT v.total_tahap FROM v_reservasi v WHERE v.id_reservasi = i.id_reservasi) AS total_tahap
            FROM v_inbox_approver i
            WHERE i.id_approver = :id_approver
            ORDER BY i.waktu_mulai ASC";
    
    $stmt = $pdo->prepare($sql);
    $stmt->execute([':id_approver' => $_SESSION['id_user']]); 
    $data_pending = petakan_reservasi($stmt->fetchAll(PDO::FETCH_ASSOC));

    // Pengingat dari Admin TU (kanal 'app') untuk pengajuan yang sedang menunggu saya; abaikan bila tabelnya belum dimigrasi.
    $pengingat = [];
    try {
        if ($pdo->query("SELECT to_regclass('reservasi_pengingat') IS NOT NULL")->fetchColumn()) {
            $stmt_p = $pdo->prepare("SELECT DISTINCT ON (reservasi_id) reservasi_id, pesan,
                                            to_char(dikirim_pada, 'YYYY-MM-DD HH24:MI:SS') AS waktu
                                     FROM reservasi_pengingat
                                     WHERE approver_id = :a AND kanal = 'app'
                                     ORDER BY reservasi_id, dikirim_pada DESC");
            $stmt_p->execute([':a' => $_SESSION['id_user']]);
            foreach ($stmt_p->fetchAll(PDO::FETCH_ASSOC) as $p) { $pengingat[(string)$p['reservasi_id']] = $p; }
        }
    } catch (PDOException $e) {
        error_log("get_pending.php (pengingat): " . $e->getMessage());
    }

    foreach ($data_pending as &$item) {
        // file_proposal = nama file proposal versi terbaru; url_pdf = alamat untuk membukanya
        $item['url_pdf'] = !empty($item['file_proposal']) ? url_berkas($item['file_proposal']) : null;
        $item['id_reservasi']   = (string)$item['id_reservasi'];
        $item['nama_instansi']  = $item['nama_pemohon'];
        $item['tgl_mulai']      = $item['tgl_acara'];
        $item['nama_tahap']     = label_jabatan($item['sebagai_jabatan'] ?? '');
        $item['jumlah_revisi']  = (int)($item['versi_proposal'] ?? 1);
        $item['total_tahap']    = (int)($item['total_tahap'] ?? 1);
        $item['pengingat_admin'] = $pengingat[$item['id_reservasi']] ?? null;
    }
    unset($item);

    echo json_encode([
        "status"         => "success",
        "jumlah_antrean" => count($data_pending),
        "data"           => $data_pending
    ]);

} catch (PDOException $e) {
    error_log("get_pending.php: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Terjadi kesalahan database saat mengambil antrean persetujuan."]);
}
?>
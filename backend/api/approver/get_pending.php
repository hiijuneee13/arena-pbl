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

    // Pengingat Admin TU (kanal 'app') dibaca dari log_aktivitas (aksi 'Kirim Pengingat', target '<nomor> ke <nama saya> (app)').
    $pengingat = [];
    try {
        $stmt_n = $pdo->prepare("SELECT nama FROM users WHERE id = :id");
        $stmt_n->execute([':id' => $_SESSION['id_user']]);
        $nama_saya = (string)$stmt_n->fetchColumn();
        $stmt_p = $pdo->query("SELECT target, to_char(waktu AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS') AS waktu
                               FROM log_aktivitas WHERE aksi = 'Kirim Pengingat' AND target LIKE '%(app)'
                               ORDER BY waktu DESC LIMIT 500");
        $log_p = $stmt_p->fetchAll(PDO::FETCH_ASSOC);
    } catch (PDOException $e) {
        error_log("get_pending.php (pengingat): " . $e->getMessage());
        $nama_saya = ''; $log_p = [];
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
        $item['pengingat_admin'] = null;   // pengingat terbaru (log diurutkan terbaru dulu) untuk pengajuan ini + saya
        $awal = ($item['nomor_pengajuan'] ?? '') . ' ke ' . $nama_saya . ' (';
        foreach ($log_p as $lp) {
            if ($nama_saya !== '' && strpos($lp['target'], $awal) === 0) { $item['pengingat_admin'] = ["waktu" => $lp['waktu']]; break; }
        }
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
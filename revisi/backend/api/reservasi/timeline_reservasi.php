<?php
// GET reservasi/timeline_reservasi.php?id=<id_reservasi>
// Riwayat lengkap satu pengajuan: ringkasan, tahapan persetujuan, dan kejadian berurutan.
// Akses: admin (semua), pengaju (hanya milik organisasinya), approver (hanya yang ada di alur persetujuannya).
session_start();
header('Content-Type: application/json');
require_once '../../config/koneksi.php';
require_once '../../config/helpers.php';

wajib_login(['admin', 'pengaju', 'approver']);

try {
    $id = $_GET['id'] ?? '';
    if (!ctype_digit((string)$id) || strlen((string)$id) > 9 || (int)$id < 1) {
        echo json_encode(["status" => "error", "message" => "ID reservasi tidak valid."]);
        exit;
    }
    $id = (int)$id;
    $uid  = (int)$_SESSION['id_user'];
    $role = $_SESSION['role_db'] ?? '';

    $stmt = $pdo->prepare("SELECT id_reservasi, id_user, nomor_pengajuan, nama_acara, nama_organisasi, nama_gedung,
                                  tgl_mulai, tgl_selesai, jam_mulai, jam_selesai, status_db, alasan_batal,
                                  posisi_approval, tahap_ke, total_tahap
                           FROM v_reservasi WHERE id_reservasi = :id");
    $stmt->execute([':id' => $id]);
    $r = $stmt->fetch(PDO::FETCH_ASSOC);

    $boleh = false;
    if ($r) {
        if ($role === 'admin') {
            $boleh = true;
        } elseif ($role === 'pengaju') {
            $boleh = ((int)$r['id_user'] === $uid);
        } elseif ($role === 'approver') {
            $c = $pdo->prepare("SELECT 1 FROM reservasi_approval WHERE reservasi_id = :id AND approver_id = :u");
            $c->execute([':id' => $id, ':u' => $uid]);
            $boleh = (bool)$c->fetchColumn();
        }
    }
    if (!$r || !$boleh) {   // pesan sama agar tidak membocorkan keberadaan data
        http_response_code(404);
        echo json_encode(["status" => "error", "message" => "Pengajuan tidak ditemukan atau Anda tidak berhak melihatnya."]);
        exit;
    }

    // Tahapan persetujuan
    $stmt = $pdo->prepare("SELECT ra.urutan, j.nama AS jabatan, u.nama AS approver, ra.status, ra.catatan,
                                  to_char(ra.acted_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS') AS waktu
                           FROM reservasi_approval ra
                           JOIN jabatan j ON j.id = ra.jabatan_id
                           JOIN users u   ON u.id = ra.approver_id
                           WHERE ra.reservasi_id = :id ORDER BY ra.urutan");
    $stmt->execute([':id' => $id]);
    $tahapan = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $t) {
        $tahapan[] = [
            "urutan"     => (int)$t['urutan'],
            "nama_tahap" => label_jabatan($t['jabatan']),
            "approver"   => $t['approver'],
            "status"     => $t['status'],
            "catatan"    => $t['catatan'],
            "waktu"      => $t['waktu']
        ];
    }

    // Kejadian berurutan
    $label = [
        'diajukan'          => ['Pengajuan dikirim', ''],
        'setuju'            => ['Disetujui', 'ok'],
        'disetujui_penuh'   => ['Disetujui penuh (semua tahap selesai)', 'ok'],
        'minta_revisi'      => ['Diminta revisi', 'warn'],
        'revisi_dikirim'    => ['Revisi dikirim ulang', ''],
        'tolak'             => ['Ditolak', 'bad'],
        'dibatalkan_sistem' => ['Dibatalkan sistem', 'bad'],
    ];
    $stmt = $pdo->prepare("SELECT h.aksi, h.catatan, u.nama AS aktor, u.role AS role_db, ja.nama AS jabatan,
                                  to_char(h.waktu AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS') AS waktu
                           FROM reservasi_riwayat h
                           LEFT JOIN users u ON u.id = h.aktor_id
                           LEFT JOIN reservasi_approval ra ON ra.reservasi_id = h.reservasi_id AND ra.approver_id = h.aktor_id
                           LEFT JOIN jabatan ja ON ja.id = ra.jabatan_id
                           WHERE h.reservasi_id = :id
                           ORDER BY h.waktu, h.id");
    $stmt->execute([':id' => $id]);
    $timeline = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $k) {
        $l = $label[$k['aksi']] ?? [$k['aksi'], ''];
        $timeline[] = [
            "label"   => $l[0],
            "tipe"    => $l[1],
            "aktor"   => $k['aktor'] ?? 'Sistem',
            "peran"   => $k['aktor'] === null ? 'Sistem' : label_peran($k['role_db'], $k['jabatan']),
            "waktu"   => $k['waktu'],
            "catatan" => $k['catatan']
        ];
    }

    $data = petakan_reservasi_satu($r);
    unset($data['id_user']);
    $data['id_reservasi'] = (string)$data['id_reservasi'];
    $data['tahapan']  = $tahapan;
    $data['timeline'] = $timeline;

    echo json_encode(["status" => "success", "data" => $data]);
} catch (PDOException $e) {
    error_log("timeline_reservasi.php: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Gagal memuat riwayat pengajuan."]);
}
?>
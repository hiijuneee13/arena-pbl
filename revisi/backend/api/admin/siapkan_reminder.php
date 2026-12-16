<?php
// POST admin/siapkan_reminder.php  {id_reservasi}
// Menyiapkan isi email pengingat + tautan mailto untuk approver yang sedang memegang pengajuan.
session_start();
header('Content-Type: application/json');
require_once '../../config/koneksi.php';
require_once '../../config/helpers.php';
require_once '../../config/admin_util.php';
require_once '../../config/surat.php';

wajib_login(['admin']);
wajib_post();

try {
    $input = baca_input();
    $id = int_atau_null($input, 'id_reservasi');
    if (!$id) { tolak('ID reservasi tidak valid.'); }

    $stmt = $pdo->prepare("SELECT v.id_reservasi, v.nomor_pengajuan, v.nama_acara, v.nama_organisasi,
                                  v.tgl_mulai, v.status_db,
                                  (SELECT max(h.waktu) FROM reservasi_riwayat h WHERE h.reservasi_id = v.id_reservasi) AS aktivitas_terakhir,
                                  v.created_at
                           FROM v_reservasi v WHERE v.id_reservasi = :id");
    $stmt->execute([':id' => $id]);
    $r = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$r) { tolak('Pengajuan tidak ditemukan.'); }
    if ($r['status_db'] !== 'diproses') { tolak('Pengajuan ini tidak sedang menunggu persetujuan, pengingat tidak diperlukan.'); }

    $stmt = $pdo->prepare("SELECT u.nama, u.email, j.nama AS jabatan, ra.urutan
                           FROM reservasi_approval ra
                           JOIN users u   ON u.id = ra.approver_id
                           JOIN jabatan j ON j.id = ra.jabatan_id
                           WHERE ra.reservasi_id = :id AND ra.status = 'menunggu'
                           ORDER BY ra.urutan LIMIT 1");
    $stmt->execute([':id' => $id]);
    $a = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$a) { tolak('Tidak ada approver yang sedang menunggu pada pengajuan ini.'); }

    $terakhir = $r['aktivitas_terakhir'] ?: $r['created_at'];
    $hari = max(0, (int)floor((time() - strtotime($terakhir)) / 86400));
    $jabatan = label_jabatan($a['jabatan']);

    $subject = 'Pengingat Persetujuan ARENA: ' . $r['nomor_pengajuan'] . ' - ' . $r['nama_acara'];
    $body = "Yth. " . $a['nama'] . " (" . $jabatan . "),\n\n"
          . "Pengajuan peminjaman berikut sudah " . $hari . " hari menunggu persetujuan Bapak/Ibu di sistem ARENA:\n\n"
          . "Nomor     : " . $r['nomor_pengajuan'] . "\n"
          . "Kegiatan  : " . $r['nama_acara'] . "\n"
          . "Organisasi: " . $r['nama_organisasi'] . "\n"
          . "Tanggal   : " . $r['tgl_mulai'] . "\n\n"
          . "Mohon berkenan meninjau dan memberi keputusan melalui akun ARENA Bapak/Ibu.\n\n"
          . "Terima kasih.\nAdmin TU - ARENA Polinema";

    $mailto = 'mailto:' . rawurlencode($a['email'])
            . '?subject=' . rawurlencode($subject)
            . '&body=' . rawurlencode($body);

    catat_aktivitas($pdo, (int)$_SESSION['id_user'], 'Kirim Reminder', $r['nomor_pengajuan'] . ' ke ' . $a['nama']);

    echo json_encode([
        "status" => "success",
        "data" => [
            "to"            => $a['email'],
            "nama_approver" => $a['nama'],
            "subject"       => $subject,
            "body"          => $body,
            "mailto"        => $mailto
        ]
    ]);
} catch (PDOException $e) {
    error_log("siapkan_reminder.php: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Gagal menyiapkan email pengingat."]);
}
?>
<?php
// POST admin/kirim_pengingat.php  {id_reservasi, kanal: "app"|"email"|"whatsapp", pesan}
// Mencatat pengingat Admin TU kepada approver yang sedang memegang pengajuan macet.
//  - kanal "app"      : pengingat tampil di dashboard approver (get_pending.php -> pengingat_admin) sampai ia memutuskan.
//  - kanal "email"/"whatsapp": hanya riwayat; pesan dikirim dari komputer admin (mailto: / wa.me).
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

    $kanal = (string)($input['kanal'] ?? '');
    if (!in_array($kanal, ['app', 'email', 'whatsapp'], true)) { tolak('Kanal pengingat tidak dikenal.'); }

    $pesan = str_atau_null($input, 'pesan');
    if ($pesan === null) { tolak('Isi pengingat wajib diisi.'); }
    if (panjang_str($pesan) > 1000) { tolak('Isi pengingat maksimal 1000 karakter.'); }

    $stmt = $pdo->prepare("SELECT v.nomor_pengajuan, v.status_db FROM v_reservasi v WHERE v.id_reservasi = :id");
    $stmt->execute([':id' => $id]);
    $r = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$r) { tolak('Pengajuan tidak ditemukan.'); }
    if ($r['status_db'] !== 'diproses') { tolak('Pengajuan ini tidak sedang menunggu persetujuan, pengingat tidak diperlukan.'); }

    $stmt = $pdo->prepare("SELECT ra.approver_id, u.nama
                           FROM reservasi_approval ra JOIN users u ON u.id = ra.approver_id
                           WHERE ra.reservasi_id = :id AND ra.status = 'menunggu'
                           ORDER BY ra.urutan LIMIT 1");
    $stmt->execute([':id' => $id]);
    $a = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$a) { tolak('Tidak ada approver yang sedang menunggu pada pengajuan ini.'); }

    $stmt = $pdo->prepare("INSERT INTO reservasi_pengingat (reservasi_id, approver_id, kanal, pesan, dikirim_oleh)
                           VALUES (:r, :a, :k, :p, :u)");
    $stmt->execute([':r' => $id, ':a' => $a['approver_id'], ':k' => $kanal, ':p' => $pesan, ':u' => (int)$_SESSION['id_user']]);

    catat_aktivitas($pdo, (int)$_SESSION['id_user'], 'Kirim Pengingat', $r['nomor_pengajuan'] . ' ke ' . $a['nama'] . ' (' . $kanal . ')');

    echo json_encode(["status" => "success", "message" => "Pengingat untuk " . $a['nama'] . " tercatat."]);
} catch (PDOException $e) {
    error_log("kirim_pengingat.php: " . $e->getMessage());
    http_response_code(500);
    // 42P01 = tabel reservasi_pengingat belum ada (database/07_antrian_macet.sql belum dijalankan)
    $pesan_err = $e->getCode() === '42P01'
        ? "Fitur pengingat belum aktif di database (jalankan database/07_antrian_macet.sql)."
        : "Gagal menyimpan pengingat.";
    echo json_encode(["status" => "error", "message" => $pesan_err]);
}
?>

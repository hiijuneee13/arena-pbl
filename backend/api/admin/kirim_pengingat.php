<?php
// POST admin/kirim_pengingat.php  {id_reservasi, kanal: "app"|"email"|"whatsapp", pesan}
// Mencatat pengingat Admin TU kepada approver yang memegang pengajuan di v_antrean_macet. Tanpa tabel tambahan:
// riwayat disimpan di log_aktivitas (aksi 'Kirim Pengingat', target '<nomor> ke <approver> (<kanal>)'), lalu dibaca
// lagi oleh antrian_macet.php. Teks pesan tidak disimpan; email/WhatsApp dikirim dari komputer admin (mailto: / wa.me).
// Kanal 'app' tampil di dashboard approver (get_pending.php -> pengingat_admin).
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

    // Hanya pengajuan yang ada di v_antrean_macet; approver = tahap 'menunggu' dengan urutan terkecil.
    $stmt = $pdo->prepare("SELECT m.nomor_pengajuan, u.nama AS nama_approver
                           FROM v_antrean_macet m
                           JOIN reservasi_approval ra ON ra.reservasi_id = m.id_reservasi AND ra.status = 'menunggu'
                           JOIN users u ON u.id = ra.approver_id
                           WHERE m.id_reservasi = :id
                           ORDER BY ra.urutan LIMIT 1");
    $stmt->execute([':id' => $id]);
    $m = $stmt->fetch(PDO::FETCH_ASSOC);
    if (!$m) { tolak('Pengajuan ini tidak ada di antrian macet atau tidak punya approver yang sedang menunggu.'); }

    // Format target dibaca antrian_macet.php dan get_pending.php; jangan diubah tanpa mengubah keduanya.
    catat_aktivitas($pdo, (int)$_SESSION['id_user'], 'Kirim Pengingat', $m['nomor_pengajuan'] . ' ke ' . $m['nama_approver'] . ' (' . $kanal . ')');

    echo json_encode(["status" => "success", "message" => "Pengingat untuk " . $m['nama_approver'] . " tercatat."]);
} catch (PDOException $e) {
    error_log("kirim_pengingat.php: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Gagal menyimpan pengingat."]);
}
?>

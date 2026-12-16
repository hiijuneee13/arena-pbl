<?php
// GET admin/antrian_macet.php
// Antrian Macet = isi view v_antrean_macet (03_view.sql bagian 11, dipakai apa adanya): pengajuan 'diproses' yang tidak
// ada aktivitas apa pun >= 3 hari. View itu hanya punya kolom ringkas, jadi data tambahan (gedung, PJ, approver yang
// sedang memegang pengajuan + kontaknya, pengingat terakhir) diambil lewat join di sini.
// Kontrak respons: lihat frontend/CATATAN_BACKEND.md (bagian Antrian Macet).
session_start();
header('Content-Type: application/json');
require_once '../../config/koneksi.php';
require_once '../../config/helpers.php';

wajib_login(['admin']);

try {
    // Kolom users.no_hp bisa saja belum ada (06_tambah_no_hp_users.sql): daftar tetap dikirim tanpa nomor telepon.
    $ada_no_hp = (bool)$pdo->query("SELECT 1 FROM information_schema.columns
                                    WHERE table_name = 'users' AND column_name = 'no_hp' LIMIT 1")->fetchColumn();
    $kolom_telp = $ada_no_hp ? "u.no_hp" : "NULL::text";

    // Pengingat Admin TU dicatat di log_aktivitas: aksi 'Kirim Pengingat', target '<nomor> ke <approver> (<kanal>)'.
    $awal_target = "m.nomor_pengajuan || ' ke ' || u.nama || ' ('";
    $sql = "SELECT m.id_reservasi, m.nomor_pengajuan, m.nama_acara, m.nama_organisasi, m.nama_tahap, m.hari_macet,
                   FLOOR(EXTRACT(EPOCH FROM (now() - m.aktivitas_terakhir)) / 3600)::int AS jam_macet,
                   to_char(m.aktivitas_terakhir AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS') AS aktivitas_terakhir,
                   to_char(v.created_at AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS') AS tgl_pengajuan,
                   v.penanggung_jawab_nama, v.nama_gedung, v.tahap_ke, v.total_tahap,
                   u.nama AS nama_approver, u.email AS email_approver, $kolom_telp AS kontak_approver,
                   to_char(p.waktu AT TIME ZONE 'Asia/Jakarta', 'YYYY-MM-DD HH24:MI:SS') AS ping_waktu,
                   substring(p.target FROM '\\((app|email|whatsapp)\\)\\s*\$') AS ping_kanal,
                   (SELECT count(*) FROM log_aktivitas l
                     WHERE l.aksi = 'Kirim Pengingat' AND starts_with(l.target, $awal_target)) AS ping_jumlah
            FROM v_antrean_macet m
            JOIN v_reservasi v ON v.id_reservasi = m.id_reservasi
            LEFT JOIN LATERAL (
                SELECT ra.approver_id FROM reservasi_approval ra
                WHERE ra.reservasi_id = m.id_reservasi AND ra.status = 'menunggu'
                ORDER BY ra.urutan LIMIT 1
            ) a ON true
            LEFT JOIN users u ON u.id = a.approver_id
            LEFT JOIN LATERAL (
                SELECT l.waktu, l.target FROM log_aktivitas l
                WHERE l.aksi = 'Kirim Pengingat' AND starts_with(l.target, $awal_target)
                ORDER BY l.waktu DESC LIMIT 1
            ) p ON true
            ORDER BY m.aktivitas_terakhir ASC, m.id_reservasi ASC";

    $data = [];
    foreach ($pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC) as $b) {
        $data[] = [
            "id_reservasi"          => (string)$b['id_reservasi'],
            "nomor_pengajuan"       => $b['nomor_pengajuan'],
            "nama_acara"            => $b['nama_acara'],
            "nama_organisasi"       => $b['nama_organisasi'],
            "penanggung_jawab_nama" => $b['penanggung_jawab_nama'],
            "nama_gedung"           => $b['nama_gedung'],
            "tgl_pengajuan"         => $b['tgl_pengajuan'],
            "aktivitas_terakhir"    => $b['aktivitas_terakhir'],
            "hari_macet"            => (int)$b['hari_macet'],
            "jam_macet"             => (int)$b['jam_macet'],
            "tahap_ke"              => (int)$b['tahap_ke'],
            "total_tahap"           => (int)$b['total_tahap'],
            "posisi_approval"       => label_jabatan($b['nama_tahap']),
            "nama_approver"         => (string)$b['nama_approver'],
            "kontak_approver"       => $b['kontak_approver'] !== null ? (string)$b['kontak_approver'] : "",
            "email_approver"        => (string)$b['email_approver'],
            "pengingat_terakhir"    => $b['ping_waktu'] ? ["waktu" => $b['ping_waktu'], "kanal" => $b['ping_kanal']] : null,
            "jumlah_pengingat"      => (int)$b['ping_jumlah']
        ];
    }

    echo json_encode(["status" => "success", "batas_hari" => 3, "total" => count($data), "data" => $data]);
} catch (PDOException $e) {
    error_log("antrian_macet.php: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Terjadi kesalahan database saat mengambil antrian macet."]);
}
?>

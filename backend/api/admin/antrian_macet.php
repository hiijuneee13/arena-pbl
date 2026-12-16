<?php
// GET admin/antrian_macet.php
// Antrian Macet: pengajuan berstatus "diproses" (belum di-approve) yang sudah >= 48 jam (2 hari) sejak tanggal
// pengajuan dibuat (reservasi.created_at). Tiap baris memuat approver yang sedang memegang pengajuan beserta kontaknya
// dan riwayat pengingat terakhir. Kontrak respons: lihat frontend/CATATAN_BACKEND.md (bagian Antrian Macet).
session_start();
header('Content-Type: application/json');
require_once '../../config/koneksi.php';
require_once '../../config/helpers.php';

wajib_login(['admin']);

const BATAS_JAM_MACET = 48;

try {
    // Kolom / tabel pendukung bisa saja belum dimigrasi (database/07_antrian_macet.sql): daftar tetap dikirim tanpa itu.
    $ada_no_hp = (bool)$pdo->query("SELECT 1 FROM information_schema.columns
                                    WHERE table_name = 'users' AND column_name = 'no_hp' LIMIT 1")->fetchColumn();
    $ada_pengingat = (bool)$pdo->query("SELECT to_regclass('reservasi_pengingat') IS NOT NULL")->fetchColumn();

    $kolom_telp = $ada_no_hp ? "u.no_hp" : "NULL::text";
    $kolom_ping = $ada_pengingat
        ? "(SELECT to_char(p.dikirim_pada, 'YYYY-MM-DD HH24:MI:SS') FROM reservasi_pengingat p
              WHERE p.reservasi_id = v.id_reservasi AND p.approver_id = a.approver_id ORDER BY p.dikirim_pada DESC LIMIT 1) AS ping_waktu,
           (SELECT p.kanal FROM reservasi_pengingat p
              WHERE p.reservasi_id = v.id_reservasi AND p.approver_id = a.approver_id ORDER BY p.dikirim_pada DESC LIMIT 1) AS ping_kanal,
           (SELECT count(*) FROM reservasi_pengingat p
              WHERE p.reservasi_id = v.id_reservasi AND p.approver_id = a.approver_id) AS ping_jumlah"
        : "NULL::text AS ping_waktu, NULL::text AS ping_kanal, 0 AS ping_jumlah";

    // a = tahap approval yang sedang menunggu (urutan terkecil dengan status 'menunggu').
    $sql = "SELECT v.id_reservasi, v.nomor_pengajuan, v.nama_acara, v.nama_organisasi,
                   v.penanggung_jawab_nama, v.nama_gedung,
                   to_char(v.created_at, 'YYYY-MM-DD HH24:MI:SS') AS tgl_pengajuan,
                   a.jabatan AS posisi_approval,
                   (SELECT count(*) FROM reservasi_approval x WHERE x.reservasi_id = v.id_reservasi AND x.urutan <= a.urutan) AS tahap_ke,
                   (SELECT count(*) FROM reservasi_approval x WHERE x.reservasi_id = v.id_reservasi) AS total_tahap,
                   u.nama AS nama_approver, u.email AS email_approver, $kolom_telp AS kontak_approver,
                   $kolom_ping
            FROM v_reservasi v
            JOIN LATERAL (
                SELECT ra.urutan, ra.approver_id, j.nama AS jabatan
                FROM reservasi_approval ra
                JOIN jabatan j ON j.id = ra.jabatan_id
                WHERE ra.reservasi_id = v.id_reservasi AND ra.status = 'menunggu'
                ORDER BY ra.urutan LIMIT 1
            ) a ON true
            JOIN users u ON u.id = a.approver_id
            WHERE v.status_db = 'diproses'
              AND v.created_at <= now() - make_interval(hours => " . (int)BATAS_JAM_MACET . ")
            ORDER BY v.created_at ASC, v.id_reservasi ASC";
    $baris = $pdo->query($sql)->fetchAll(PDO::FETCH_ASSOC);

    $data = [];
    foreach ($baris as $b) {
        $item = [
            "id_reservasi"          => (string)$b['id_reservasi'],
            "nomor_pengajuan"       => $b['nomor_pengajuan'],
            "nama_acara"            => $b['nama_acara'],
            "nama_organisasi"       => $b['nama_organisasi'],
            "penanggung_jawab_nama" => $b['penanggung_jawab_nama'],
            "nama_gedung"           => $b['nama_gedung'],
            "tgl_pengajuan"         => $b['tgl_pengajuan'],
            "tahap_ke"              => (int)$b['tahap_ke'],
            "total_tahap"           => (int)$b['total_tahap'],
            "posisi_approval"       => label_jabatan($b['posisi_approval']),
            "nama_approver"         => $b['nama_approver'],
            "kontak_approver"       => $b['kontak_approver'] !== null ? (string)$b['kontak_approver'] : "",
            "email_approver"        => $b['email_approver'],
            "pengingat_terakhir"    => $b['ping_waktu'] ? ["waktu" => $b['ping_waktu'], "kanal" => $b['ping_kanal']] : null,
            "jumlah_pengingat"      => (int)$b['ping_jumlah']
        ];
        $data[] = $item;
    }

    echo json_encode([
        "status"     => "success",
        "batas_hari" => BATAS_JAM_MACET / 24,
        "total"      => count($data),
        "data"       => $data
    ]);
} catch (PDOException $e) {
    error_log("antrian_macet.php: " . $e->getMessage());
    http_response_code(500);
    echo json_encode(["status" => "error", "message" => "Terjadi kesalahan database saat mengambil antrian macet."]);
}
?>

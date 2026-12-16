<?php
// Nomor HP / WhatsApp akun yang sedang login, disimpan di kolom users.no_hp
// (kolom dibuat oleh database/06_tambah_no_hp_users.sql).
//   GET  kontak.php                           -> { status, no_hp }   (no_hp = "" bila belum diisi)
//   POST kontak.php  { "no_hp": "0812-3456-7890" } -> simpan nomor; string kosong = hapus nomor
// Semua peran boleh. Yang bisa dibaca dan diubah hanya nomor milik akun sendiri (id diambil dari sesi, bukan dari input).
session_start();
header('Content-Type: application/json');
require_once '../../config/koneksi.php';
require_once '../../config/helpers.php';

wajib_login();

// Validasi nomor: boleh diawali '+' atau '(', hanya angka / spasi / tanda hubung / kurung, 8 sampai 15 digit, maksimal 20 karakter.
// Mengembalikan [nilai_bersih, pesan_error]. nilai_bersih bernilai null bila nomor dikosongkan (dihapus) atau tidak valid.
function bersihkan_no_hp($mentah) {
    $nilai = trim(preg_replace('/\s+/', ' ', (string)$mentah));
    if ($nilai === '') {
        return [null, null];
    }
    if (strlen($nilai) > 20 || !preg_match('/^[+(]?[0-9][0-9 ()\-]*$/', $nilai)) {
        return [null, "Nomor kontak hanya boleh berisi angka, spasi, tanda hubung, kurung, atau awalan +."];
    }
    $jumlah_digit = strlen(preg_replace('/\D/', '', $nilai));
    if ($jumlah_digit < 8 || $jumlah_digit > 15) {
        return [null, "Nomor kontak harus terdiri dari 8 sampai 15 digit."];
    }
    return [$nilai, null];
}

$metode  = $_SERVER['REQUEST_METHOD'] ?? 'GET';
$id_user = (int)$_SESSION['id_user'];

try {
    // BACA nomor milik akun ini
    if ($metode === 'GET') {
        $stmt = $pdo->prepare("SELECT no_hp FROM users WHERE id = :id");
        $stmt->execute([':id' => $id_user]);
        $baris = $stmt->fetch();
        if (!$baris) {
            http_response_code(404);
            echo json_encode(["status" => "error", "message" => "Data akun tidak ditemukan."]);
            exit;
        }
        echo json_encode(["status" => "success", "no_hp" => (string)($baris['no_hp'] ?? '')]);
        exit;
    }

    // SIMPAN nomor milik akun ini
    if ($metode === 'POST') {
        $input = json_decode(file_get_contents('php://input'), true);
        if (is_array($input) && array_key_exists('no_hp', $input)) {
            $mentah = $input['no_hp'];
        } elseif (isset($_POST['no_hp'])) {
            $mentah = $_POST['no_hp'];
        } else {
            http_response_code(400);
            echo json_encode(["status" => "error", "message" => "Data nomor kontak tidak dikirim."]);
            exit;
        }

        list($no_hp, $pesan_error) = bersihkan_no_hp($mentah);
        if ($pesan_error !== null) {
            http_response_code(400);
            echo json_encode(["status" => "error", "message" => $pesan_error]);
            exit;
        }

        $stmt = $pdo->prepare("UPDATE users SET no_hp = :no_hp WHERE id = :id");
        $stmt->execute([':no_hp' => $no_hp, ':id' => $id_user]);

        echo json_encode([
            "status"  => "success",
            "message" => $no_hp === null ? "Nomor kontak dihapus." : "Nomor kontak berhasil disimpan.",
            "no_hp"   => $no_hp ?? ''
        ]);
        exit;
    }

    http_response_code(405);
    echo json_encode(["status" => "error", "message" => "Method tidak diizinkan. Gunakan GET atau POST."]);
} catch (PDOException $e) {
    error_log("kontak.php: " . $e->getMessage());
    http_response_code(500);
    // 42703 = kolom no_hp belum ada (skrip database/06_tambah_no_hp_users.sql belum dijalankan di database ini)
    if ($e->getCode() === '42703') {
        echo json_encode(["status" => "error", "message" => "Fitur nomor kontak belum aktif di database (migrasi belum dijalankan)."]);
    } else {
        echo json_encode(["status" => "error", "message" => "Gagal memproses nomor kontak."]);
    }
}
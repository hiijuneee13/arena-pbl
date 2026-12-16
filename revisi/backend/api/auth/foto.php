<?php
// Foto profil akun yang sedang login. Disimpan di Neon Object Storage dengan kunci tetap profil/<id_user>
// (tidak perlu kolom baru di database; ganti foto = menimpa file yang sama).
//   GET  foto.php               -> gambar foto milik akun ini (404 bila belum punya)
//   GET  foto.php?aksi=info     -> { status, ada, v }   v = penanda versi agar cache browser tidak basi
//   POST foto.php (multipart, field "foto") -> unggah / ganti foto (JPG, PNG, WEBP, maks. 2 MB)
//   POST foto.php?aksi=hapus    -> hapus foto
session_start();
header('Content-Type: application/json');
require_once '../../config/helpers.php';

wajib_login();   // semua role boleh; hanya foto milik sendiri yang bisa diakses

if (!storage_neon_aktif() || !function_exists('curl_init')) {
    http_response_code(503);
    echo json_encode(["status" => "error", "message" => "Penyimpanan foto belum dikonfigurasi di server."]);
    exit;
}

$kunci  = 'profil/' . (int)$_SESSION['id_user'];
$aksi   = $_GET['aksi'] ?? '';
$metode = $_SERVER['REQUEST_METHOD'] ?? 'GET';

// Permintaan S3 bertanda tangan (SigV4) tanpa isi: GET / HEAD / DELETE.
function s3_minta(string $metode, string $kunci): array {
    $host     = parse_url(S3_ENDPOINT, PHP_URL_HOST);
    $amz_date = gmdate('Ymd\THis\Z');
    $tgl      = gmdate('Ymd');
    $hash     = hash('sha256', '');
    $uri      = '/' . S3_BUCKET . '/' . ltrim($kunci, '/');
    $signed   = 'host;x-amz-content-sha256;x-amz-date';
    $kanon    = "{$metode}\n{$uri}\n\nhost:{$host}\nx-amz-content-sha256:{$hash}\nx-amz-date:{$amz_date}\n\n{$signed}\n{$hash}";
    $scope    = "{$tgl}/" . S3_REGION . "/s3/aws4_request";
    $sts      = "AWS4-HMAC-SHA256\n{$amz_date}\n{$scope}\n" . hash('sha256', $kanon);

    $k = hash_hmac('sha256', $tgl, 'AWS4' . S3_SECRET_KEY, true);
    $k = hash_hmac('sha256', S3_REGION, $k, true);
    $k = hash_hmac('sha256', 's3', $k, true);
    $k = hash_hmac('sha256', 'aws4_request', $k, true);
    $tanda_tangan = hash_hmac('sha256', $sts, $k);

    $respons_header = [];
    $ch = curl_init(rtrim(S3_ENDPOINT, '/') . $uri);
    curl_setopt_array($ch, [
        CURLOPT_CUSTOMREQUEST  => $metode,
        CURLOPT_NOBODY         => ($metode === 'HEAD'),
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT        => 15,
        CURLOPT_HTTPHEADER     => [
            "x-amz-content-sha256: {$hash}",
            "x-amz-date: {$amz_date}",
            "Authorization: AWS4-HMAC-SHA256 Credential=" . S3_ACCESS_KEY . "/{$scope}, SignedHeaders={$signed}, Signature={$tanda_tangan}",
        ],
        CURLOPT_HEADERFUNCTION => function ($c, $baris) use (&$respons_header) {
            $p = explode(':', $baris, 2);
            if (count($p) === 2) { $respons_header[strtolower(trim($p[0]))] = trim($p[1]); }
            return strlen($baris);
        },
    ]);
    $isi  = curl_exec($ch);
    $kode = (int)curl_getinfo($ch, CURLINFO_HTTP_CODE);
    $err  = curl_error($ch);
    curl_close($ch);
    if ($err) { throw new RuntimeException($err); }
    return ['kode' => $kode, 'header' => $respons_header, 'isi' => is_string($isi) ? $isi : ''];
}

function galat($kode_http, $pesan) {
    http_response_code($kode_http);
    header('Content-Type: application/json');
    echo json_encode(["status" => "error", "message" => $pesan]);
    exit;
}

try {
    // ---------- HAPUS ----------
    if ($metode === 'POST' && $aksi === 'hapus') {
        $r = s3_minta('DELETE', $kunci);
        if ($r['kode'] >= 300 && $r['kode'] !== 404) { throw new RuntimeException("DELETE HTTP {$r['kode']}"); }
        echo json_encode(["status" => "success", "message" => "Foto profil dihapus."]);
        exit;
    }

    // ---------- UNGGAH / GANTI ----------
    if ($metode === 'POST') {
        $f = $_FILES['foto'] ?? null;
        if (!$f || $f['error'] !== UPLOAD_ERR_OK) { galat(400, "Foto gagal diunggah. Pilih berkas gambar lalu coba lagi."); }
        if ($f['size'] > 2 * 1024 * 1024)        { galat(400, "Ukuran foto maksimal 2 MB."); }
        if (!is_uploaded_file($f['tmp_name']))   { galat(400, "Berkas unggahan tidak valid."); }

        $info      = @getimagesize($f['tmp_name']);   // membaca isi berkas, bukan hanya ekstensi
        $diizinkan = [IMAGETYPE_JPEG => 'image/jpeg', IMAGETYPE_PNG => 'image/png', IMAGETYPE_WEBP => 'image/webp'];
        if (!$info || !isset($diizinkan[$info[2]])) { galat(400, "Foto harus berformat JPG, PNG, atau WEBP."); }

        upload_ke_s3($f['tmp_name'], $kunci, $diizinkan[$info[2]]);
        echo json_encode(["status" => "success", "message" => "Foto profil berhasil diperbarui.", "v" => time()]);
        exit;
    }

    // ---------- INFO ----------
    if ($aksi === 'info') {
        $r   = s3_minta('HEAD', $kunci);
        $ada = ($r['kode'] === 200);
        if (!$ada && $r['kode'] !== 404) { throw new RuntimeException("HEAD HTTP {$r['kode']}"); }
        $v = $ada ? (strtotime($r['header']['last-modified'] ?? '') ?: 1) : null;
        echo json_encode(["status" => "success", "ada" => $ada, "v" => $v]);
        exit;
    }

    // ---------- KIRIM GAMBAR ----------
    $r = s3_minta('GET', $kunci);
    if ($r['kode'] === 404) { galat(404, "Belum ada foto profil."); }
    if ($r['kode'] !== 200) { throw new RuntimeException("GET HTTP {$r['kode']}"); }
    header('Content-Type: ' . ($r['header']['content-type'] ?? 'image/jpeg'));
    header('Cache-Control: private, max-age=86400');   // URL membawa ?v=... sehingga foto baru langsung terambil
    header('X-Content-Type-Options: nosniff');
    echo $r['isi'];
} catch (RuntimeException $e) {
    error_log('foto.php: ' . $e->getMessage());
    galat(502, "Layanan penyimpanan foto sedang bermasalah. Coba lagi nanti.");
}
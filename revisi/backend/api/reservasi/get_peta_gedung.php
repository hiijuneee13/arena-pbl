<?php
require_once __DIR__ . '/../../config/koneksi.php';
header('Content-Type: application/json; charset=utf-8');

$waktuMulai   = $_GET['waktu_mulai']   ?? date('Y-m-d 08:00:00');
$waktuSelesai = $_GET['waktu_selesai'] ?? date('Y-m-d 17:00:00');

try {
    $sql = "
        SELECT
            v.gedung_id,
            v.nama_gedung,
            v.geojson,
            v.lat,
            v.lng,
            v.total_ruangan,
            EXISTS (
                SELECT 1
                FROM reservasi_item ri
                JOIN reservasi res ON res.id = ri.reservasi_id
                WHERE ri.gedung_id = v.gedung_id
                  AND ri.ruangan_id IS NULL
                  AND res.status IN ('diproses', 'revisi', 'disetujui')
                  AND res.waktu_mulai < :selesai
                  AND res.waktu_selesai > :mulai
            ) AS seluruh_gedung_terpakai,
            (
                SELECT COUNT(DISTINCT ri.ruangan_id)
                FROM reservasi_item ri
                JOIN reservasi res ON res.id = ri.reservasi_id
                WHERE ri.gedung_id = v.gedung_id
                  AND ri.ruangan_id IS NOT NULL
                  AND res.status IN ('diproses', 'revisi', 'disetujui')
                  AND res.waktu_mulai < :selesai
                  AND res.waktu_selesai > :mulai
            ) AS ruangan_terpakai
        FROM v_peta_gedung v
        WHERE EXISTS (SELECT 1 FROM gedung gx WHERE gx.id = v.gedung_id AND gx.is_active)
        ORDER BY v.gedung_id ASC
    ";

    $stmt = $pdo->prepare($sql);
    $stmt->execute([
        ':mulai'   => $waktuMulai,
        ':selesai' => $waktuSelesai,
    ]);

    $features = [];
    foreach ($stmt->fetchAll(PDO::FETCH_ASSOC) as $row) {
        $total    = (int) $row['total_ruangan'];
        $penuhAll = filter_var($row['seluruh_gedung_terpakai'], FILTER_VALIDATE_BOOLEAN);
        $terpakai = $penuhAll ? $total : (int) $row['ruangan_terpakai'];
        $tersedia = max(0, $total - $terpakai);

        $status = ($total === 0)
            ? ($penuhAll ? 'penuh' : 'tersedia')
            : ($tersedia > 0 ? 'tersedia' : 'penuh');

        $features[] = [
            'type'       => 'Feature',
            'geometry'   => json_decode($row['geojson'], true),
            'properties' => [
                'gedung_id'        => (int) $row['gedung_id'],
                'nama_gedung'      => $row['nama_gedung'],
                'lat'              => (float) $row['lat'],
                'lng'              => (float) $row['lng'],
                'total_ruangan'    => $total,
                'ruangan_tersedia' => $tersedia,
                'status'           => $status,
            ],
        ];
    }

    echo json_encode([
        'success'  => true,
        'type'     => 'FeatureCollection',
        'features' => $features,
    ], JSON_UNESCAPED_UNICODE);
} catch (Throwable $e) {
    http_response_code(500);
    echo json_encode([
        'success' => false,
        'message' => 'Gagal memuat data spasial gedung.',
    ]);
}
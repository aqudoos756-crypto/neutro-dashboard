<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/db.php';

function respond(array $payload, int $status = 200): void
{
    http_response_code($status);
    echo json_encode($payload);
    exit;
}

try {
    $teamId = isset($_GET['team_id']) ? trim((string)$_GET['team_id']) : '__ALL__';

    $pdo = db();
    $uploadId = $pdo->query(
        'SELECT id FROM brickwise_uploads WHERE status = "completed" ORDER BY id DESC LIMIT 1'
    )->fetchColumn();

    if (!$uploadId) {
        respond(['ok' => true, 'team_id' => $teamId, 'hos_names' => []]);
    }

    if ($teamId === '__ALL__') {
        $sumStmt = $pdo->prepare(
            'SELECT COALESCE(SUM(SaleValue), 0) AS total_sale_value
             FROM brickwise_sales
             WHERE upload_id = ?'
        );
        $sumStmt->execute([(int)$uploadId]);
        $totalSaleValue = (float)$sumStmt->fetchColumn();

        $stmt = $pdo->prepare(
            'SELECT DISTINCT HOSName
             FROM brickwise_sales
             WHERE upload_id = ?
               AND TRIM(COALESCE(HOSName, "")) <> ""
             ORDER BY HOSName'
        );
        $stmt->execute([(int)$uploadId]);
    } else {
        $sumStmt = $pdo->prepare(
            'SELECT COALESCE(SUM(SaleValue), 0) AS total_sale_value
             FROM brickwise_sales
             WHERE upload_id = ?
               AND TRIM(COALESCE(TeamId, "")) = ?'
        );
        $sumStmt->execute([(int)$uploadId, $teamId]);
        $totalSaleValue = (float)$sumStmt->fetchColumn();

        $stmt = $pdo->prepare(
            'SELECT DISTINCT HOSName
             FROM brickwise_sales
             WHERE upload_id = ?
               AND TRIM(COALESCE(HOSName, "")) <> ""
               AND TRIM(COALESCE(TeamId, "")) = ?
             ORDER BY HOSName'
        );
        $stmt->execute([(int)$uploadId, $teamId]);
    }

    $hosNames = [];
    while ($r = $stmt->fetch(PDO::FETCH_ASSOC)) {
        $hosNames[] = trim((string)$r['HOSName']);
    }

    respond([
        'ok' => true,
        'team_id' => $teamId,
        'hos_names' => $hosNames,
        'total_sale_value' => $totalSaleValue ?? 0,
    ]);
} catch (Throwable $e) {
    respond(['ok' => false, 'error' => $e->getMessage()], 500);
}

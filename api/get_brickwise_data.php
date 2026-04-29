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
    $pdo = db();

    $uploadStmt = $pdo->query(
        'SELECT id, file_name, total_rows, created_at
         FROM brickwise_uploads
         WHERE status = "completed"
         ORDER BY id DESC
         LIMIT 1'
    );
    $upload = $uploadStmt->fetch();

    if (!$upload) {
        respond(['ok' => true, 'source' => 'none', 'rows' => []]);
    }

    $rowsStmt = $pdo->prepare(
        'SELECT
            ZoneName,
            RegionName,
            DistributorCode,
            DistributorName,
            TerritoryCode,
            RepCode,
            RepName,
            BrickCode,
            BrickReferenceName,
            InvoiceNumber,
            BatchNumber,
            CustomerCode,
            ChemistName,
            ChemistType,
            TeamId,
            TeamName,
            ProductReferenceId,
            ProductName,
            ASMName,
            ASMID,
            ASMTCode,
            HOSID,
            HOSName,
            HOSTCode,
            BrandName,
            TranscationDate,
            TradePrice,
            Bonus,
            SaleUnits,
            SaleType,
            Discount,
            SaleValue,
            NetSale,
            ReturnUnits
         FROM brickwise_sales
         WHERE upload_id = ?
         ORDER BY id ASC'
    );
    $rowsStmt->execute([(int)$upload['id']]);
    $rows = $rowsStmt->fetchAll();

    respond([
        'ok' => true,
        'source' => 'database',
        'upload' => [
            'id' => (int)$upload['id'],
            'file_name' => (string)$upload['file_name'],
            'total_rows' => (int)$upload['total_rows'],
            'created_at' => (string)$upload['created_at'],
        ],
        'rows' => $rows,
    ]);
} catch (Throwable $e) {
    respond(['ok' => false, 'error' => $e->getMessage()], 500);
}


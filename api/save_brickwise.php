<?php
declare(strict_types=1);

header('Content-Type: application/json; charset=utf-8');

require_once __DIR__ . '/db.php';

function json_input(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === false || $raw === '') {
        return [];
    }
    $data = json_decode($raw, true);
    return is_array($data) ? $data : [];
}

function respond(array $payload, int $code = 200): void
{
    http_response_code($code);
    echo json_encode($payload);
    exit;
}

try {
    $payload = json_input();
    $action = $payload['action'] ?? '';
    $pdo = db();

    if ($action === 'init') {
        $fileName = trim((string)($payload['fileName'] ?? 'brick wise report.xlsx'));
        $stmt = $pdo->prepare('INSERT INTO brickwise_uploads (file_name, status) VALUES (?, "processing")');
        $stmt->execute([$fileName]);
        respond(['ok' => true, 'uploadId' => (int)$pdo->lastInsertId()]);
    }

    if ($action === 'chunk') {
        $uploadId = (int)($payload['uploadId'] ?? 0);
        $rows = $payload['rows'] ?? [];
        if ($uploadId <= 0 || !is_array($rows)) {
            respond(['ok' => false, 'error' => 'Invalid uploadId or rows'], 400);
        }

        $sql = 'INSERT INTO brickwise_sales
            (upload_id, ZoneName, RegionName, DistributorCode, DistributorName, TerritoryCode, RepCode, RepName,
             BrickCode, BrickReferenceName, InvoiceNumber, BatchNumber, CustomerCode, ChemistName, ChemistType,
             TeamId, TeamName, ProductReferenceId, ProductName, ASMName, ASMID, ASMTCode, HOSID, HOSName,
             HOSTCode, BrandName, TranscationDate, TradePrice, Bonus, SaleUnits, SaleType, Discount,
             SaleValue, NetSale, ReturnUnits)
            VALUES
            (:upload_id, :ZoneName, :RegionName, :DistributorCode, :DistributorName, :TerritoryCode, :RepCode, :RepName,
             :BrickCode, :BrickReferenceName, :InvoiceNumber, :BatchNumber, :CustomerCode, :ChemistName, :ChemistType,
             :TeamId, :TeamName, :ProductReferenceId, :ProductName, :ASMName, :ASMID, :ASMTCode, :HOSID, :HOSName,
             :HOSTCode, :BrandName, :TranscationDate, :TradePrice, :Bonus, :SaleUnits, :SaleType, :Discount,
             :SaleValue, :NetSale, :ReturnUnits)';
        $stmt = $pdo->prepare($sql);

        $pdo->beginTransaction();
        $inserted = 0;
        foreach ($rows as $r) {
            $stmt->execute([
                ':upload_id' => $uploadId,
                ':ZoneName' => (string)($r['ZoneName'] ?? ''),
                ':RegionName' => (string)($r['RegionName'] ?? ''),
                ':DistributorCode' => (string)($r['DistributorCode'] ?? ''),
                ':DistributorName' => (string)($r['DistributorName'] ?? ''),
                ':TerritoryCode' => (string)($r['TerritoryCode'] ?? ''),
                ':RepCode' => (string)($r['RepCode'] ?? ''),
                ':RepName' => (string)($r['RepName'] ?? ''),
                ':BrickCode' => (string)($r['BrickCode'] ?? ''),
                ':BrickReferenceName' => (string)($r['BrickReferenceName'] ?? ''),
                ':InvoiceNumber' => (string)($r['InvoiceNumber'] ?? ''),
                ':BatchNumber' => (string)($r['BatchNumber'] ?? ''),
                ':CustomerCode' => (string)($r['CustomerCode'] ?? ''),
                ':ChemistName' => (string)($r['ChemistName'] ?? ''),
                ':ChemistType' => (string)($r['ChemistType'] ?? ''),
                ':TeamId' => (string)($r['TeamId'] ?? ''),
                ':TeamName' => (string)($r['TeamName'] ?? ''),
                ':ProductReferenceId' => (string)($r['ProductReferenceId'] ?? ''),
                ':ProductName' => (string)($r['ProductName'] ?? ''),
                ':ASMName' => (string)($r['ASMName'] ?? ''),
                ':ASMID' => (string)($r['ASMID'] ?? ''),
                ':ASMTCode' => (string)($r['ASMTCode'] ?? ''),
                ':HOSID' => (string)($r['HOSID'] ?? ''),
                ':HOSName' => (string)($r['HOSName'] ?? ''),
                ':HOSTCode' => (string)($r['HOSTCode'] ?? ''),
                ':BrandName' => (string)($r['BrandName'] ?? ''),
                ':TranscationDate' => is_scalar($r['TranscationDate'] ?? null) ? (string)$r['TranscationDate'] : '',
                ':TradePrice' => (float)($r['TradePrice'] ?? 0),
                ':Bonus' => (float)($r['Bonus'] ?? 0),
                ':SaleUnits' => (float)($r['SaleUnits'] ?? 0),
                ':SaleType' => (string)($r['SaleType'] ?? ''),
                ':Discount' => (float)($r['Discount'] ?? 0),
                ':SaleValue' => (float)($r['SaleValue'] ?? 0),
                ':NetSale' => (float)($r['NetSale'] ?? 0),
                ':ReturnUnits' => (float)($r['ReturnUnits'] ?? 0),
            ]);
            $inserted++;
        }
        $pdo->commit();

        respond(['ok' => true, 'inserted' => $inserted]);
    }

    if ($action === 'finalize') {
        $uploadId = (int)($payload['uploadId'] ?? 0);
        if ($uploadId <= 0) {
            respond(['ok' => false, 'error' => 'Invalid uploadId'], 400);
        }

        $countStmt = $pdo->prepare('SELECT COUNT(*) FROM brickwise_sales WHERE upload_id = ?');
        $countStmt->execute([$uploadId]);
        $count = (int)$countStmt->fetchColumn();

        $up = $pdo->prepare('UPDATE brickwise_uploads SET status = "completed", total_rows = ? WHERE id = ?');
        $up->execute([$count, $uploadId]);

        respond(['ok' => true, 'totalRows' => $count]);
    }

    respond(['ok' => false, 'error' => 'Unknown action'], 400);
} catch (Throwable $e) {
    respond(['ok' => false, 'error' => $e->getMessage()], 500);
}

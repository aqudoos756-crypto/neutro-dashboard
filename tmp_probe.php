<?php
require __DIR__ . '/api/db.php';
$pdo = db();
$u = $pdo->query("SELECT id,file_name,total_rows FROM brickwise_uploads WHERE status='completed' ORDER BY id DESC LIMIT 1")->fetch(PDO::FETCH_ASSOC);
echo "UPLOAD:\n";
var_export($u);
echo "\n\nDATES SAMPLE:\n";
$rows = $pdo->query("SELECT TranscationDate, SaleValue, SaleUnits FROM brickwise_sales ORDER BY id DESC LIMIT 20")->fetchAll(PDO::FETCH_ASSOC);
var_export($rows);
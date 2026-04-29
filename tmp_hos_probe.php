<?php
require __DIR__ . '/api/db.php';
$pdo = db();
$u = $pdo->query("SELECT id FROM brickwise_uploads WHERE status='completed' ORDER BY id DESC LIMIT 1")->fetchColumn();
if(!$u){ echo "no upload"; exit; }
$q=$pdo->prepare("SELECT HOSTCode, HOSName, COUNT(*) c, SUM(SaleValue) sv FROM brickwise_sales WHERE upload_id=? AND HOSTCode='AP2C1-SWL1' GROUP BY HOSTCode,HOSName ORDER BY HOSName");
$q->execute([$u]);
foreach($q as $r){ echo $r['HOSTCode']." | ".$r['HOSName']." | rows=".$r['c']." | sale=".$r['sv']."\n"; }

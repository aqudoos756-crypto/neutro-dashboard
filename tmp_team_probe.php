<?php
require __DIR__ . '/api/db.php';
$pdo = db();
$u = $pdo->query("SELECT id FROM brickwise_uploads WHERE status='completed' ORDER BY id DESC LIMIT 1")->fetchColumn();
if (!$u) { echo "no upload\n"; exit; }
echo "upload_id=$u\n";
$q = $pdo->prepare("SELECT TeamId, TeamName, COUNT(*) c FROM brickwise_sales WHERE upload_id=? GROUP BY TeamId, TeamName ORDER BY TeamId");
$q->execute([$u]);
foreach($q as $r){ echo $r['TeamId']." | ".$r['TeamName']." | ".$r['c']."\n"; }

echo "\nHOS for TeamId=1 sample:\n";
$q2 = $pdo->prepare("SELECT DISTINCT HOSName FROM brickwise_sales WHERE upload_id=? AND TeamId='1' LIMIT 20");
$q2->execute([$u]);
foreach($q2 as $r){ echo $r['HOSName']."\n"; }

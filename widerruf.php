<?php
// Widerrufsfunktion nach § 356a BGB als einzelne PHP-Datei (ab PHP 8.0), ohne Abhängigkeiten.
// 1. Werte unten anpassen  2. als /widerruf.php hochladen  3. im Footer jeder Seite verlinken: <a href="/widerruf.php">Vertrag widerrufen</a>
// Technische Vorlage ohne Gewähr, keine Rechtsberatung. MIT-Lizenz, https://github.com/bfsgradar/widerrufsbutton
declare(strict_types=1);

$shop = getenv('WIDERRUF_SHOP') ?: 'Muster-Shop';
$from = getenv('WIDERRUF_FROM') ?: 'service@ihr-shop.de';            // Absender; an diese Adresse geht auch die interne Meldung
$log  = getenv('WIDERRUF_LOG') ?: dirname(__DIR__) . '/widerrufe.jsonl'; // MUSS außerhalb des öffentlichen Web-Ordners liegen
$limit = 10;                                                          // automatische Mails je IP und Stunde

date_default_timezone_set('Europe/Berlin');
mb_internal_encoding('UTF-8');
$esc = fn($s) => htmlspecialchars((string)$s, ENT_QUOTES | ENT_SUBSTITUTE, 'UTF-8');
$post = fn(string $k): string => is_string($_POST[$k] ?? null) ? mb_scrub($_POST[$k]) : '';
$line = fn(string $k, int $max): string => mb_substr(trim(preg_replace('/[\x00-\x1f\x7f]+/', ' ', $post($k))), 0, $max);
$labels = [
    'name'  => ['Ihr Name (Pflicht)', 'Bitte geben Sie Ihren Namen ein.', 'autocomplete="name"'],
    'order' => ['Bestellnummer (Pflicht)', 'Bitte geben Sie Ihre Bestellnummer ein.', 'autocomplete="off"'],
    'email' => ['E-Mail für die Eingangsbestätigung (Pflicht)', 'Bitte geben Sie eine gültige E-Mail-Adresse ein, z. B. name@beispiel.de.', 'type="email" autocomplete="email"'],
];
$data = ['name' => '', 'order' => '', 'email' => '', 'items' => ''];
$errors = [];
$message = '';

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') === 'POST') {
    $data = ['name' => $line('name', 100), 'order' => $line('order', 60), 'email' => $line('email', 200),
        'items' => mb_substr(trim(preg_replace('/[\x00-\x09\x0b-\x1f\x7f]+/', ' ', str_replace("\r\n", "\n", $post('items')))), 0, 1000)];
    foreach (['name', 'order'] as $k) if ($data[$k] === '') $errors[$k] = $labels[$k][1];
    if (!filter_var($data['email'], FILTER_VALIDATE_EMAIL)) $errors['email'] = $labels['email'][1];

    if ($errors) {
        http_response_code(422);
    } else {
        $now = new DateTimeImmutable('now'); // Zeitpunkt des Eingangs, Serverzeit
        $ip = hash('sha256', $log . ($_SERVER['REMOTE_ADDR'] ?? ''));
        // Honeypot und Limit verwerfen nichts: Die Erklärung wird immer gespeichert, nur die automatische Mail entfällt.
        $recent = 0;
        foreach (is_file($log) ? array_slice(file($log), -500) : [] as $row) {
            $r = json_decode($row, true);
            if (($r['ip'] ?? '') === $ip && strtotime($r['receivedAt']) > time() - 3600) $recent++;
        }
        $suspicious = $post('website') !== '' || $recent >= $limit;
        $row = json_encode($data + ['receivedAt' => $now->format(DATE_ATOM), 'suspicious' => $suspicious, 'ip' => $ip], JSON_UNESCAPED_UNICODE | JSON_INVALID_UTF8_SUBSTITUTE);
        $public = realpath($_SERVER['DOCUMENT_ROOT'] ?? '');
        $isPublic = $public && str_starts_with((realpath(dirname($log)) ?: '') . '/', $public . '/'); // Kundendaten nie öffentlich ablegen
        if ($isPublic || @file_put_contents($log, $row . "\n", FILE_APPEND | LOCK_EX) === false) {
            error_log('Widerruf nicht gespeichert, ' . ($isPublic ? 'Datei läge im öffentlichen Web-Ordner: ' : 'Datei nicht beschreibbar: ') . $log);
            http_response_code(500);
            $message = 'Ihr Widerruf konnte gerade nicht gespeichert werden. Bitte versuchen Sie es erneut oder schreiben Sie uns eine E-Mail.';
        } else {
            $when = $now->format('d.m.Y') . ' um ' . $now->format('H:i') . ' Uhr';
            $text = "Guten Tag {$data['name']},\n\nIhr Widerruf ist am $when bei uns eingegangen.\n\nInhalt Ihrer Erklärung:\n- Name: {$data['name']}\n"
                . "- Bestellnummer: {$data['order']}\n- E-Mail: {$data['email']}\n- Artikel: " . ($data['items'] ?: 'ganze Bestellung')
                . "\n\nWie es weitergeht (Rücksendung, Erstattung), steht in unserer Widerrufsbelehrung.\n\nFreundliche Grüße\n$shop\n";
            $headers = ['From' => $from, 'MIME-Version' => '1.0', 'Content-Type' => 'text/plain; charset=UTF-8', 'Content-Transfer-Encoding' => 'base64'];
            $send = fn(string $to, string $subject): bool => mail($to, mb_encode_mimeheader($subject, 'UTF-8', 'B'), chunk_split(base64_encode($text)), $headers);
            $mailed = !$suspicious && $send($data['email'], "Eingangsbestätigung Ihres Widerrufs – Bestellnummer {$data['order']}");
            $send($from, ($suspicious ? '[prüfen] ' : '') . "Neuer Widerruf – Bestellnummer {$data['order']}" . ($mailed ? '' : ' (Eingangsbestätigung noch senden)'));
            $message = "Ihr Widerruf ist am $when eingegangen. " . ($mailed ? "Die Eingangsbestätigung ist unterwegs an {$data['email']}." : 'Die Eingangsbestätigung schicken wir Ihnen gesondert zu.');
        }
    }
}
header('Content-Type: text/html; charset=utf-8');
header('Cache-Control: no-store');
?>
<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title><?= $errors ? 'Fehler: ' : '' ?>Vertrag widerrufen – <?= $esc($shop) ?></title>
<style>
body{font:1rem/1.5 system-ui,sans-serif;color:#1a1a1a;background:#fff;margin:0}main{max-width:36rem;margin:0 auto;padding:1.5rem}
label{display:block;margin-top:1rem;font-weight:600}input,textarea{box-sizing:border-box;width:100%;min-height:44px;padding:.5rem;font:inherit;border:1px solid #595959}
button{margin-top:1.25rem;min-height:44px;padding:.5rem 1.25rem;font:inherit;font-weight:600;color:#fff;background:#1a56db;border:0}
.err{color:#b00020;margin:.25rem 0 0}:focus-visible{outline:3px solid #1a56db;outline-offset:2px}
</style></head><body><main><h1>Vertrag widerrufen</h1>
<?php if ($message !== ''): ?>
<p role="status"><?= $esc($message) ?></p>
<?php else: ?>
<p>Hier widerrufen Sie Ihren Vertrag mit <?= $esc($shop) ?>. Eine Begründung ist nicht nötig.</p>
<?php if ($errors): ?>
<div role="alert"><p><strong>Bitte prüfen Sie Ihre Angaben:</strong></p><ul><?php foreach ($errors as $k => $e): ?><li><a href="#wr-<?= $k ?>"><?= $esc($e) ?></a></li><?php endforeach ?></ul></div>
<?php endif ?>
<form method="post" novalidate>
<?php foreach ($labels as $k => [$label, , $attrs]): ?>
<label for="wr-<?= $k ?>"><?= $label ?></label>
<input id="wr-<?= $k ?>" name="<?= $k ?>" value="<?= $esc($data[$k]) ?>" <?= $attrs ?> required<?= isset($errors[$k]) ? " aria-invalid=\"true\" aria-describedby=\"wr-$k-err\"" : '' ?>>
<?php if (isset($errors[$k])): ?><p class="err" id="wr-<?= $k ?>-err"><?= $esc($errors[$k]) ?></p><?php endif ?>

<?php endforeach ?>
<label for="wr-items">Welche Artikel? (freiwillig, leer = ganze Bestellung)</label>
<textarea id="wr-items" name="items" rows="3"><?= $esc($data['items']) ?></textarea>
<div hidden><label for="wr-website">Bitte leer lassen</label><input id="wr-website" name="website" tabindex="-1" autocomplete="off"></div>
<button type="submit">Widerruf bestätigen</button>
</form>
<?php endif ?>
</main></body></html>

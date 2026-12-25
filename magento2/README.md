# Zusatzmodul für den Magento-Widerrufsbutton von Zwernemann

Das kostenlose Modul [Zwernemann_Withdrawal](https://github.com/Zwernemann/magento2-withdrawl) bringt die Widerrufsfunktion in Magento 2. Dieses kleine Zusatzmodul schließt drei Lücken von Version 1.9.6, ohne dessen Dateien zu ändern:

1. **Link „Vertrag widerrufen“ im Footer** (Block `footer_links`, in Luma vorhanden) auf das Formular für Gäste.
2. **Gastbestellungen trotz Anmeldung widerrufen:** Bisher lehnt das Modul das Absenden mit „Sie sind nicht berechtigt, diese Bestellung zu widerrufen“ ab ([Issue 78](https://github.com/Zwernemann/magento2-withdrawl/issues/78)).
3. **Beschriftungen für Screenreader** an Auswahlkästchen und Mengenfeldern beim Teilwiderruf ([Issue 77](https://github.com/Zwernemann/magento2-withdrawl/issues/77)).

*English: small add-on for the Zwernemann_Withdrawal module: footer link, withdrawal of guest orders while logged in, accessible names for the partial withdrawal fields.*

## Einbau

Mit Composer: `composer require bfsgradar/module-withdrawal-addon` ([Packagist](https://packagist.org/packages/bfsgradar/module-withdrawal-addon), [eigenes Repository](https://github.com/bfsgradar/magento2-withdrawal-addon)), danach `bin/magento module:enable Zwernemann_Withdrawal Bfsgradar_WithdrawalAddon` und `bin/magento setup:upgrade`. Ohne Composer:

1. Zuerst das Modul von Zwernemann installieren: `composer require zwernemann/module-withdrawal`
2. Ordner `Bfsgradar` nach `app/code/` kopieren (Ergebnis: `app/code/Bfsgradar/WithdrawalAddon/registration.php`)
3. `bin/magento module:enable Bfsgradar_WithdrawalAddon && bin/magento setup:upgrade`, im Produktivmodus danach `setup:di:compile` und `setup:static-content:deploy de_DE`, dann `cache:flush`

**Sie nutzen die Abspaltung `run-as-root/module-withdrawal`?** Composer lehnt das Zusatzmodul dann ab, weil es das Original verlangt. Kopieren Sie stattdessen die Dateien nach `app/code/Bfsgradar/WithdrawalAddon/`. Formular, Templates und Konfiguration von 1.9.6-p1 sind mit dem Original 1.9.6 identisch (Quelltext am 25.12.2026 verglichen, nicht im Shop getestet).

Entfernen: `bin/magento module:disable Bfsgradar_WithdrawalAddon`, Ordner löschen, `setup:upgrade`. Das Zusatzmodul legt keine Daten an.

## Das bleibt von Hand

- **Frist erhöhen:** Die Vorgabe von 14 Tagen zählt ab dem Versand, die gesetzliche Frist beginnt in der Regel erst mit dem Erhalt der Ware.
- **Texte:** „Widerruf absenden“ im Theme durch „Widerruf bestätigen“ ersetzen.
- **Hervorheben:** Das Modul setzt einen normalen Footer-Link. § 356a Abs. 1 BGB verlangt „hervorgehoben platziert“, gestalten Sie ihn deshalb per CSS als Button: [Anleitung](https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop#hervorheben)
- **Hyvä:** Den Footer-Link im Footer-Template ergänzen. Mit Hyvä haben wir das Zusatzmodul nicht getestet.

Schritt für Schritt: [Ratgeber mit Testergebnissen](https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop?utm_source=github#magento)

Getestet am 24.12.2026 mit Mage-OS 4.2.0, PHP 8.3, Luma und Modul 1.9.6. Zuerst in einer Testumgebung einrichten. MIT-Lizenz, keine Rechtsberatung.

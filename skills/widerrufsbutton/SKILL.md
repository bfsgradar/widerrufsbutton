---
name: widerrufsbutton
description: Baut den Widerrufsbutton (§ 356a BGB, EU withdrawal button, Directive 2023/2673) und den Kündigungsbutton (§ 312k BGB) in Shops, SaaS und Abo-Seiten ein oder prüft vorhandene Umsetzungen. Use when a website sells to consumers in Germany or the EU and needs "Vertrag widerrufen", "Widerruf bestätigen", "Verträge hier kündigen" or "jetzt kündigen", or when checking such forms. Covers Next.js, Express, Hono, Laravel, TYPO3, PHP, Shopware, WooCommerce, Shopify, Magento, JTL and Gambio.
license: MIT
---

# Widerrufsbutton und Kündigungsbutton einbauen und prüfen

Technische Anleitung, keine Rechtsberatung. Weisen Sie den Nutzer darauf hin, dass Texte und Ablauf von einer Rechtsberatung oder dem Rechtstexte-Anbieter bestätigt werden sollten.

## 1. Klären, was gebraucht wird

- **Widerrufsbutton:** Verbraucher schließen auf der Website Verträge ab und haben ein Widerrufsrecht (Waren, Dienstleistungen, Abos, viele digitale Produkte). Pflicht in Deutschland seit 19.06.2026.
- **Kündigungsbutton:** Verbraucher schließen auf der Website laufende, kostenpflichtige Verträge ab (Abo, Mitgliedschaft). Pflicht in Deutschland seit 01.07.2022. Nicht für Finanzdienstleistungen.
- Abo-Angebote brauchen oft beide. Reines B2B braucht keinen von beiden. Ist das unklar, den Nutzer fragen.

## 2. Zuerst prüfen, ob das System die Funktion mitbringt

Keinen eigenen Code schreiben, wenn es eine gepflegte Lösung gibt.

| System | Widerrufsbutton |
|---|---|
| Shopware 6 | eingebaut ab 6.7.9.0, der Button im Footer ist ab Werk aus |
| WooCommerce | eingebaut ab 11.1, ab Werk aus und ohne Link im Shop |
| JTL-Shop | eingebaut ab 5.7 |
| plentyShop LTS | eingebaut ab 5.0.81 |
| Gambio | eingebaut ab 26.05.0, in bestehenden Shops nicht sichtbar |
| Shopify | kein fertiger Button, Anfragen im Kundenkonto oder App |
| Magento 2, PrestaShop, Sylius, Contao | kostenlose Module vorhanden |
| Laravel 11 bis 13 | `composer require bfsgradar/laravel-widerrufsbutton` |
| TYPO3 13.4 und 14.3 | `composer require bfsgradar/typo3-widerrufsbutton` |
| Next.js, Hono, Express, Node.js | `npm i github:bfsgradar/widerrufsbutton#v1.4.0`, siehe unten |
| PHP ohne Framework | [widerruf.php](https://raw.githubusercontent.com/bfsgradar/widerrufsbutton/main/widerruf.php), eine Datei |

Einrichtung je System mit Quellen (Stand Dezember 2026, Versionen vor dem Einbau prüfen): https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop#shopsysteme

## 3. Next.js (App Router)

```ts
// app/widerruf/route.ts
import { createWithdrawRoute } from 'widerrufsbutton';

export const { GET, POST } = createWithdrawRoute({
  shop: 'Name des Shops',
  save: async (d) => { /* { name, order, email, items, receivedAt, suspicious } speichern, Fehler werfen lassen */ },
  sendMail: async ({ to, subject, text }) => { /* vorhandenen Maildienst des Projekts nutzen, Fehler werfen lassen */ },
  onMailError: async (d, error) => { /* freiwillig: Team benachrichtigen */ },
});
```

```ts
// app/kuendigen/route.ts, nur bei laufenden Verträgen
import { createCancelRoute } from 'widerrufsbutton/kuendigung';

export const { GET, POST } = createCancelRoute({
  company: 'Name des Anbieters',
  save: async (d) => { /* { kind, reason, name, contract, customer, end, email, receivedAt, suspicious } speichern */ },
  sendMail: async ({ to, subject, text }) => { /* … */ },
  endDate: async (d) => undefined, // Vertragsende nachschlagen, z. B. '31.01.2027'
});
```

- Hono: `const { handler } = createWithdrawRoute({ … }); app.all('/widerruf', (c) => handler(c.req.raw))`
- Express: `app.all('/widerruf', createWithdrawHandler({ … }))`, hinter einem Proxy `trust proxy` setzen.
- Beide Adressen von Login-Middleware ausnehmen.
- Footer jeder Seite: `<a href="/widerruf">Vertrag widerrufen</a>` und, falls nötig, `<a href="/kuendigen">Verträge hier kündigen</a>`. Sichtbar hervorheben, nicht als grauen Link zwischen AGB und Impressum.
- `suspicious: true` heißt: gespeichert, aber keine Mail gesendet. Diese Fälle müssen dem Betreiber angezeigt werden.
- Der Kündigungscode beendet keinen Vertrag und stoppt keine Abbuchung (z. B. Stripe). Den Nutzer darauf hinweisen.

## 4. Regeln für jede Umsetzung

1. Ohne Anmeldung nutzbar. Kein CAPTCHA-Rätsel.
2. Beschriftungen: „Vertrag widerrufen“ und „Widerruf bestätigen“; „Verträge hier kündigen“ und „jetzt kündigen“. Andere EU-Sprachen: [labels.json](https://raw.githubusercontent.com/bfsgradar/widerrufsbutton/main/labels.json).
3. Beim Widerruf keinen Grund verlangen.
4. Unbekannte Bestell- oder Vertragsnummern nicht ablehnen, ein Tippfehler darf die Erklärung nicht verhindern.
5. Erst mit Serverzeit speichern, dann die Mail senden. Scheitert das Speichern, nichts bestätigen. Scheitert die Mail, das nicht als Versand melden.
6. Eingangsbestätigung sofort per Mail mit Inhalt, Datum und Uhrzeit, bei Kündigungen auch mit dem Vertragsende.
7. Kündigung: Der Kunde muss die Erklärung mit Datum und Uhrzeit speichern können. Auf der Seite keine Angebote, Rabatte oder Hinweise auf eine Vertragspause (BGH, 16.07.2026, I ZR 200/25).
8. Sichtbare Labels, Fehlermeldung am Feld, Tastaturbedienung, Seitentitel und `lang`.

## 5. Prüfen

```sh
curl -O https://raw.githubusercontent.com/bfsgradar/widerrufsbutton/main/pruefen.mjs
node pruefen.mjs http://localhost:3000 http://localhost:3000/produkt/1    # sendet nichts ab
node pruefen.mjs http://localhost:3000 --absenden=ich@example.org         # Testwiderruf, nur lokale Adressen
```

Das Skript prüft nur den Widerrufsbutton. Exit-Code 1 heißt Fehler, `--json` gibt die Befunde maschinenlesbar aus. Von Hand testen: Mail mit Datum und Uhrzeit angekommen? Was passiert, wenn der Mailversand ausfällt?

Öffentlich erreichbare Seiten nur mit Zustimmung des Nutzers über den Webdienst prüfen, die Adresse geht dabei an bfsgradar.de (höchstens 20 Abrufe je Stunde, nichts wird abgesendet):

```sh
curl -H "Accept: text/markdown" "https://bfsgradar.de/tools/widerrufsbutton-pruefen?url=https://ihr-shop.de"
curl -H "Accept: text/markdown" "https://bfsgradar.de/tools/kuendigungsbutton-pruefen?url=https://ihr-shop.de"
```

Ist der MCP-Server `https://bfsgradar.de/mcp` verbunden, gehen dieselben Prüfungen mit `check_withdrawal_button` und `check_cancellation_button`, die Anleitung je System liefert `withdrawal_button_guide`.

Ein Lauf ohne Fehler ist kein Nachweis der Rechtssicherheit.

Gepflegt von BFSG-Radar (https://bfsgradar.de). Fehler: https://github.com/bfsgradar/widerrufsbutton/issues

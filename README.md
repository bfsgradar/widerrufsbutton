# Widerrufsbutton nach § 356a BGB: Formular, Speicherung, Eingangsbestätigung

Fertige, getestete Umsetzung der elektronischen Widerrufsfunktion, die Onlineshops in Deutschland seit dem 19. Juni 2026 anbieten müssen. Für eigene Shops und für Systeme ohne eingebaute Funktion. Ohne Abhängigkeiten, MIT-Lizenz.

- **PHP** (ab 8.0): [`widerruf.php`](widerruf.php), eine einzelne Datei
- **Laravel** (11 bis 13): eigenes Paket [`bfsgradar/laravel-widerrufsbutton`](https://github.com/bfsgradar/laravel-widerrufsbutton), Einbau per Composer mit Migration, Mail und Blade-Komponente
- **TYPO3** (13.4 und 14.3): Erweiterung [`bfsgradar/typo3-widerrufsbutton`](https://github.com/bfsgradar/typo3-widerrufsbutton) mit Inhaltselement, Backend-Liste und Footer-Link
- **Next.js, Express und andere Node.js-Server** (ab 20): [`widerruf.mjs`](widerruf.mjs) mit TypeScript-Typen, deutsch und englisch, `npm i github:bfsgradar/widerrufsbutton#v1.4.0`

> **Erst prüfen, ob Sie das brauchen:** JTL-Shop (ab 5.7) und plentyShop LTS (ab 5.0.81) bringen die Funktion mit. Bei JTL-Shop fehlt der Formularseite ein eigener Titel ([Test](https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop?utm_source=github#jtl)). Shopware 6 hat sie ab 6.7.9.0, der Button im Footer ist aber ab Werk ausgeschaltet ([Anleitung und Test](https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop?utm_source=github#shopware)); eine Liste der Widerrufe mit Warnung bei gescheiterter Mail ergänzt das Plugin [Widerrufsprotokoll](https://github.com/bfsgradar/shopware-widerrufsprotokoll). WooCommerce hat sie ab 11.1 eingebaut, aber ausgeschaltet und ohne Link im Shop ([Anleitung und Plugin-Test](https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop?utm_source=github#woocommerce)). Gambio hat sie ab 26.05.0, in bestehenden Shops aber nicht sichtbar. Shopify verweist auf Anfragen im Kundenkonto; in deren Bestätigungs-Mail fehlen ab Werk Datum und Uhrzeit, der [Liquid-Baustein](shopify/) ergänzt sie. Für Magento 2, Sylius und Contao gibt es kostenlose Module; für das verbreitete Magento-Modul liegt hier ein geprüftes [Zusatzmodul](magento2/) (Footer-Link, Gastbestellungen, Beschriftungen), außerdem sollten Sie [Link, Frist und Texte anpassen](https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop?utm_source=github#magento). [Übersicht je Shopsystem mit Quellen](https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop?utm_source=github#shopsysteme)

**[English version: labels in all 24 EU languages, checker, code](README.en.md)**

## Mit Claude Code, Cursor und anderen KI-Werkzeugen

```sh
npx skills add bfsgradar/widerrufsbutton
```

Der [Skill](skills/widerrufsbutton/SKILL.md) erklärt dem Werkzeug, welche Systeme die Funktion schon mitbringen, wie der Code eingebaut wird und wie es das Ergebnis prüft.

Über den [MCP-Server](https://bfsgradar.de/tools?utm_source=github#mcp) ruft das Werkzeug unsere Prüfer (Widerrufsbutton, Kündigungsbutton, Impressum, GPSR, Barrierefreiheit) und die Anleitung je System direkt auf, ohne Anmeldung:

```sh
claude mcp add --transport http bfsgradar https://bfsgradar.de/mcp
```

## PHP einbauen

1. `$shop`, `$from` und `$log` oben in der Datei anpassen (oder als Umgebungsvariablen `WIDERRUF_SHOP`, `WIDERRUF_FROM`, `WIDERRUF_LOG` setzen). `$log` muss außerhalb des öffentlichen Web-Ordners liegen, sonst verweigert das Skript das Speichern.
2. Datei hochladen, z. B. nach `/widerruf.php`.
3. Im Footer **jeder** Seite verlinken: `<a href="/widerruf.php">Vertrag widerrufen</a>`. Der Link muss sich sichtbar von AGB und Impressum abheben, ein grauer Textlink dazwischen wurde bereits abgemahnt: [CSS und Hintergrund](https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop#hervorheben)

Der Versand läuft über die PHP-Funktion `mail()`. Kommen Mails nicht an, ersetzen Sie die Funktion `$send` durch den SMTP-Versand Ihres Shops.

## Next.js einbauen (App Router)

```sh
npm i github:bfsgradar/widerrufsbutton#v1.4.0
```

```ts
// app/widerruf/route.ts
import { createWithdrawRoute } from 'widerrufsbutton';

export const { GET, POST } = createWithdrawRoute({
  shop: 'Muster-Shop',
  save: async (erklaerung) => { /* in die Datenbank schreiben, Fehler werfen lassen */ },
  sendMail: async ({ to, subject, text }) => { /* nodemailer, Resend, SES … Fehler werfen lassen */ },
  onMailError: async (erklaerung, fehler) => { /* freiwillig: Team benachrichtigen */ },
});
```

Dazu in `app/layout.tsx` im Footer: `<a href="/widerruf">Vertrag widerrufen</a>`, sichtbar hervorgehoben. Nehmen Sie `<a>` statt `<Link>`, weil die Adresse eine Route und keine React-Seite ist. Schützt eine Middleware Ihre Seiten mit einem Login, nehmen Sie `/widerruf` davon aus.

Die Funktion arbeitet mit `Request` und `Response`. Damit passt sie auch zu Hono (`app.all('/widerruf', (c) => handler(c.req.raw))`, `handler` kommt aus demselben Aufruf) und nach demselben Muster zu Astro, SvelteKit, Bun und Deno. Geprüft sind Next.js 15 und 16 sowie Hono 5.

- **Gleiches Aussehen wie Ihr Shop:** `layout: ({ title, content, lang }) => '<!doctype html>…'` setzt das Formular in Ihr eigenes Seitengerüst. Ohne `layout` erscheint eine schlichte, barrierefreie Seite.
- **Sprachen:** `lang: 'en'`, `'fr'`, `'nl'`, `'it'`, `'es'` oder `'pl'`, Standard ist Deutsch. Französisch, Niederländisch, Italienisch, Spanisch und Polnisch sind mit KI übersetzt (Button nach dem Wortlaut der Richtlinie), bitte vor dem Einsatz gegenlesen lassen. Einzelne Texte ersetzt `texts: { order: 'Kursnummer (Pflicht)' }`.
- **Limit:** Die Zählung liegt im Arbeitsspeicher und gilt bei Serverless-Hosting nur je Instanz. Die Adresse kommt aus `x-real-ip` oder `x-forwarded-for`; setzt Ihr Hoster andere Kopfzeilen, geben Sie `clientIp` an.

## Express und node:http einbauen

```js
import express from 'express';
import { createWithdrawHandler } from 'widerrufsbutton'; // oder './widerruf.mjs', die Datei kommt ohne Abhängigkeiten aus

const app = express();
app.all('/widerruf', createWithdrawHandler({
  shop: 'Muster-Shop',
  save: async (erklaerung) => { /* in die Datenbank schreiben, Fehler werfen lassen */ },
  sendMail: async ({ to, subject, text }) => { /* z. B. nodemailer */ },
}));
```

Hinter einem Reverse-Proxy in Express `app.set('trust proxy', 1)` setzen, sonst zählt das Limit alle Kunden als eine Adresse.

## Auch dabei: Kündigungsbutton nach § 312k BGB

Wer Abos, Mitgliedschaften oder andere laufende Verträge online an Verbraucher verkauft, braucht zusätzlich „Verträge hier kündigen“. [`kuendigung.mjs`](kuendigung.mjs) ist im selben Paket enthalten:

```ts
// Next.js: app/kuendigen/route.ts
import { createCancelRoute } from 'widerrufsbutton/kuendigung';

export const { GET, POST } = createCancelRoute({
  company: 'Muster-App',
  save: async (kuendigung) => { /* in die Datenbank schreiben, Fehler werfen lassen */ },
  sendMail: async ({ to, subject, text }) => { /* Fehler werfen lassen */ },
  endDate: async (kuendigung) => undefined, // freiwillig: Vertragsende nachschlagen, z. B. '31.01.2027'
});
```

Express: `app.all('/kuendigen', createCancelHandler({ … }))`. Im Footer jeder Seite: `<a href="/kuendigen">Verträge hier kündigen</a>`.

- Die Seite fragt nur ab, was § 312k Abs. 2 BGB vorsieht: Art der Kündigung, Grund, Angaben zur Person, Vertrag, Zeitpunkt, E-Mail.
- Nach „jetzt kündigen“ kann der Kunde seine Erklärung mit Datum und Uhrzeit als Datei speichern (Abs. 3) und bekommt die Bestätigung per Mail (Abs. 4).
- **`endDate` möglichst angeben.** Die Bestätigung muss nennen, wann der Vertrag endet. Ohne Angabe steht dort das Wunschdatum oder „nächstmöglicher Zeitpunkt“.
- **Keine Angebote ergänzen.** Hinweise auf Vertragspause, Rabatte oder Tarifwechsel sind auf dieser Seite unzulässig (BGH, 16.07.2026, I ZR 200/25), auch im eigenen `layout`.
- Das Modul beendet keinen Vertrag und stoppt keine Abbuchung. Das erledigen Sie nach dem Speichern.

Geprüft mit Next.js 16. [Prüfer und Hintergrund zum Kündigungsbutton](https://bfsgradar.de/tools/kuendigungsbutton-pruefen?utm_source=github#code)

## Beschriftungen für andere EU-Länder

[`labels.json`](labels.json) enthält „Vertrag widerrufen“ und „Widerruf bestätigen“ in allen 24 Amtssprachen, wörtlich aus Artikel 11a der Richtlinie (Tabelle in der [englischen Fassung](README.en.md)). Das nationale Recht kann andere Worte verwenden.

## Abnahmeliste

Gilt für jede Umsetzung, auch wenn Sie den Code hier nicht verwenden:

| Anforderung | Grundlage |
|---|---|
| Link oder Button „Vertrag widerrufen“, gut lesbar, hervorgehoben, während der ganzen Widerrufsfrist auf jeder Seite erreichbar | § 356a Abs. 1 BGB |
| Auch ohne Kundenkonto und Login nutzbar (Gastbestellungen) | § 356a Abs. 1 BGB („leicht zugänglich“), unsere Auslegung |
| Abgefragt werden nur Name, Angabe zum Vertrag und E-Mail; kein Pflichtfeld für einen Grund | § 356a Abs. 2 BGB |
| Absenden über „Widerruf bestätigen“ | § 356a Abs. 3 BGB |
| Eingangsbestätigung sofort per E-Mail, mit Inhalt der Erklärung, Datum und Uhrzeit | § 356a Abs. 4 BGB |
| Zeitpunkt des Eingangs serverseitig gespeichert | § 356a Abs. 5 BGB (Nachweis der Frist) |
| Sichtbare Beschriftungen, Fehlermeldung am Feld, Tastaturbedienung, sichtbarer Fokus, Statusmeldung, kein CAPTCHA-Rätsel | WCAG 2.1 AA; Pflicht, wenn der Shop unter das BFSG fällt |

Gesetzestext: [§ 356a BGB](https://www.gesetze-im-internet.de/bgb/__356a.html)

## Entscheidungen im Code

- **Erst speichern, dann mailen.** Schlägt das Speichern fehl, sieht der Kunde einen Fehler und keine falsche Bestätigung. Schlägt nur die Mail fehl, bleibt der Widerruf mit Zeitstempel erhalten.
- **Spam-Verdacht löscht nichts.** Honeypot und Limit (10 je IP und Stunde) verhindern nur die automatische Mail an fremde Adressen. Die Erklärung wird mit `suspicious: true` gespeichert. **Diese Fälle müssen Sie zeitnah selbst prüfen und bestätigen.**
- **Keine Prüfung der Bestellnummer.** Ein Tippfehler darf den Widerruf nicht verhindern; gleichen Sie die Nummer bei der Bearbeitung ab.
- **Personenbezogene Daten:** Nehmen Sie die Speicherung in Ihre Datenschutzerklärung und Ihr Löschkonzept auf. Die PHP-Fassung speichert die IP-Adresse nur als Hashwert für das Limit.

## Selbsttest für jeden Shop (localhost, Staging, CI)

[`pruefen.mjs`](pruefen.mjs) funktioniert unabhängig von unserem Code mit jedem Shop. Eine Datei, Node.js ab 20, keine Abhängigkeiten:

```sh
curl -O https://raw.githubusercontent.com/bfsgradar/widerrufsbutton/main/pruefen.mjs
node pruefen.mjs http://localhost:3000 http://localhost:3000/produkt/1   # sendet nichts ab
node pruefen.mjs http://localhost:3000 --absenden=ich@example.org        # Testwiderruf, nur lokale Adressen
node pruefen.mjs http://localhost:3000 --browser                         # React, Vue & Co., braucht Playwright im Projekt
```

Geprüft werden Schaltfläche, Anmeldezwang, „Widerruf bestätigen“, Beschriftungen, Pflichtfeld „Grund“, Seitentitel und mit `--absenden` auch Fehlermeldungen und unbekannte Bestellnummern. Exit-Code 1 bei Fehlern, `--json` für Maschinen. Die Eingangsbestätigung kontrollieren Sie selbst im Postfach. [Alle Abnahmekriterien](https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop?utm_source=github#abnahme)

## Testen

`npm test` prüft beide Fassungen und den Selbsttest über echtes HTTP (PHP nur, wenn `php` installiert ist). Den fertigen, öffentlich erreichbaren Shop prüft der kostenlose [Widerrufsbutton-Prüfer](https://bfsgradar.de/tools/widerrufsbutton-pruefen?utm_source=github): Er sucht die Schaltfläche, folgt ihr und kontrolliert Beschriftungen, CAPTCHA und Login-Pflicht.

Der Prüfer lässt sich auch im Terminal, in der CI oder von einem KI-Werkzeug aufrufen (kostenlos, ohne Anmeldung, höchstens 20 Abrufe je Stunde; der Shop muss öffentlich erreichbar sein, abgesendet wird nichts):

```sh
curl -H "Accept: text/markdown" "https://bfsgradar.de/tools/widerrufsbutton-pruefen?url=https://ihr-shop.de"
```

## Mehrere Kunden-Shops betreuen

Der kostenlose [Referenz-Check](https://bfsgradar.de/agenturen/referenz-check?utm_source=github) sucht die Schaltfläche in bis zu 10 Shops auf einmal und prüft sie auf Barrierefreiheit. Vorlagen für Angebot und Abnahmeprotokoll gibt es kostenpflichtig im [Agentur-Kit](https://bfsgradar.de/agentur-kit?utm_source=github#widerrufsbutton) (49 € netto).

## Hinweis

Technische Vorlage ohne Gewähr und keine Rechtsberatung. Texte und Ablauf stimmen Sie mit Ihrem Rechtstexte-Anbieter ab. Für Österreich gilt § 13a FAGG mit eigener Terminologie; [der Generator](https://bfsgradar.de/tools/widerrufsbutton-pruefen?utm_source=github#generator) gibt dafür passende Texte aus.

Gepflegt von [BFSG-Radar](https://bfsgradar.de/?utm_source=github). Fehler bitte als Issue melden.

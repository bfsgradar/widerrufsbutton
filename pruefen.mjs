#!/usr/bin/env node
// Prüft die Widerrufsfunktion nach § 356a BGB im eigenen Shop, auch auf localhost oder Staging. Node.js ab 20, ohne Abhängigkeiten.
//   node pruefen.mjs http://localhost:3000 [weitere Seiten …]
//   --absenden=ich@example.org   schickt einen Testwiderruf ab (nur lokale Adressen)
//   --browser                    lädt die Seiten mit Playwright, falls im Projekt installiert (für React, Vue & Co.)
//   --json                       Ausgabe als JSON
// Exit-Code: 0 = keine Fehler, 1 = Fehler gefunden, 2 = Prüfung nicht möglich
// Findet typische Fehler, ersetzt keine Rechtsberatung. MIT-Lizenz, https://github.com/bfsgradar/widerrufsbutton
import { createRequire } from 'node:module';
import { realpathSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ENT = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", auml: 'ä', ouml: 'ö', uuml: 'ü', Auml: 'Ä', Ouml: 'Ö', Uuml: 'Ü', szlig: 'ß' };
const code = (n) => { try { return String.fromCodePoint(n); } catch { return ''; } };
const decode = (s) => String(s).replace(/&#x([0-9a-f]+);/gi, (m, n) => code(parseInt(n, 16))).replace(/&#(\d+);/g, (m, n) => code(+n)).replace(/&(\w+);/g, (m, n) => ENT[n] ?? m);
const clean = (s) => decode(String(s).replace(/<img\b[^>]*\balt\s*=\s*["']([^"']+)["'][^>]*>/gi, ' $1 ').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
const attr = (tag, name) => { const m = new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i').exec(tag); return m ? decode(m[1] ?? m[2] ?? m[3]) : null; };
const has = (tag, name) => new RegExp(`\\s${name}(?=[\\s=>/])`, 'i').test(tag.replace(/"[^"]*"|'[^']*'/g, '""'));
const strip = (h) => String(h).replace(/<!--[\s\S]*?-->/g, ' ').replace(/<(script|style|template|noscript)\b[\s\S]*?<\/\1\s*>/gi, ' ');

const OPEN = /^vertrag(?: hier)? widerrufen$/i;
const OPEN_LIKE = /\b(vertrag|kaufvertrag|bestellung|auftrag|kauf)\b.*\bwiderrufen\b|\bwiderrufen\b.*\b(vertrag|bestellung)\b|^(jetzt|online) widerrufen$|^widerruf (erklären|einreichen|starten)$|\bvertrag\b.*\bzurücktreten\b/i;
const INFO = /widerrufsbelehrung|widerrufsrecht|widerrufsformular|rückgabe/i;
const CONFIRM = /^widerruf bestätigen$/i;
// Beschriftungen aus Art. 11a der Richtlinie 2011/83/EU in allen EU-Sprachen, siehe labels.json
export const EU_LABELS = {
  bg: ["откажете се от договора тук", "потвърждавам отказа"],
  cs: ["zde odstoupit od smlouvy", "potvrdit odstoupení od smlouvy"],
  da: ["Fortryd aftale", "Bekræft fortrydelse"],
  de: ["Vertrag widerrufen", "Widerruf bestätigen"],
  el: ["Πατήστε εδώ για υπαναχώρηση", "επιβεβαίωση υπαναχώρησης"],
  en: ["withdraw from contract here", "confirm withdrawal"],
  es: ["desistir del contrato aquí", "confirmar desistimiento"],
  et: ["Taganen lepingust", "Kinnitan taganemise"],
  fi: ["Peruuta sopimus tästä", "Vahvista peruuttaminen"],
  fr: ["renoncer au contrat ici", "confirmer la rétractation"],
  ga: ["tarraing siar ón gconradh anseo", "dearbhaigh an tarraingt siar"],
  hr: ["odustati od ugovora", "potvrditi odustajanje"],
  hu: ["elállás a szerződéstől", "elállás megerősítése"],
  it: ["recedere dal contratto qui", "conferma recesso"],
  lt: ["atsisakyti sutarties čia", "patvirtinti sutarties atsisakymą"],
  lv: ["Atteikties no līguma", "Apstiprināt atteikumu"],
  mt: ["irtira mill-kuntratt hawnhekk", "ikkonferma r-reċess"],
  nl: ["hier de overeenkomst herroepen", "herroeping bevestigen"],
  pl: ["odstąp od umowy tutaj", "potwierdź odstąpienie od umowy"],
  pt: ["retrate-se do contrato aqui", "confirmar retratação"],
  ro: ["retrageți-vă din contract aici", "confirmați retragerea"],
  sk: ["odstúpiť od zmluvy tu", "potvrdiť odstúpenie od zmluvy"],
  sl: ["kliknite tukaj za odstop od pogodbe", "potrdi odstop od pogodbe"],
  sv: ["ångra avtalet här", "bekräfta frånträde"],
};
const norm = (s) => s.toLowerCase().replace(/\s+/g, ' ').trim();
const euWord = (i) => { const set = new Set(Object.values(EU_LABELS).map((l) => norm(l[i]))); return (s) => set.has(norm(s)); };
const isOpen = ((eu) => (s) => OPEN.test(s) || eu(s))(euWord(0));
const isConfirm = ((eu) => (s) => CONFIRM.test(s) || eu(s))(euWord(1));
const CAPTCHA = /g-recaptcha|recaptcha\/api|hcaptcha\.com|h-captcha|challenges\.cloudflare\.com\/turnstile|cf-turnstile|friendlycaptcha|frc-captcha/i;

export function controls(html) {
  const out = [];
  const re = /<(a|button)\b([^>]*)>([\s\S]*?)<\/\1\s*>|<input\b([^>]*\btype\s*=\s*["']?(?:submit|button)\b[^>]*)>|<(div|span|li|p)\b([^>]*(?:\bonclick\s*=|\brole\s*=\s*["']button["'])[^>]*)>([\s\S]*?)<\/\5\s*>/gi;
  for (let m; (m = re.exec(strip(html)));) {
    const tag = `<x ${m[2] ?? m[4] ?? m[6]}>`; const kind = m[1]?.toLowerCase() || (m[4] !== undefined ? 'input' : 'pseudo');
    const name = (attr(tag, 'aria-label') || (kind === 'input' ? attr(tag, 'value') : clean(m[3] ?? m[7])) || '').trim();
    if (name) out.push({ kind, name, href: kind === 'a' ? attr(tag, 'href') : null, hidden: has(tag, 'hidden') || attr(tag, 'aria-hidden') === 'true' });
  }
  return out;
}

export function findEntry(html) {
  const c = controls(html).filter((x) => x.name.length <= 120);
  return c.find((x) => isOpen(x.name)) || c.find((x) => OPEN_LIKE.test(x.name) && !INFO.test(x.name)) || null;
}

export function findForm(html) {
  const body = strip(html);
  const forms = (body.match(/<form\b[\s\S]*?<\/form\s*>/gi) || []).filter((f) => !/^<form\b[^>]*role\s*=\s*["']search/i.test(f) && !/type\s*=\s*["']?search/i.test(f));
  const names = (f) => controls(f).filter((c) => c.kind !== 'a').map((c) => c.name);
  const form = forms.find((f) => names(f).some(isConfirm)) || forms.find((f) => names(f).some((n) => /widerruf/i.test(n))) || forms.find((f) => /type\s*=\s*["']?email/i.test(f) && !/newsletter/i.test(f)) || null;
  if (!form) return null;
  // Per hidden ausgeblendete Behälter (z. B. ein Honeypot) sind für niemanden erreichbar
  const visible = form.replace(/<(div|p|span)\b(?=[^>]*\shidden(?=[\s=>]))[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ');
  const labels = [...body.matchAll(/<label\b([^>]*)>([\s\S]*?)<\/label\s*>/gi)].map((m) => ({ for: attr(`<x ${m[1]}>`, 'for'), text: clean(m[2]), html: m[2] }));
  const fields = [...visible.matchAll(/<(input|select|textarea)\b([^>]*)>/gi)].map((m) => {
    const tag = `<x ${m[2]}>`; const id = attr(tag, 'id');
    const label = labels.find((l) => l.text && ((id && l.for === id) || l.html.includes(m[0])))?.text || attr(tag, 'aria-label') || (attr(tag, 'aria-labelledby') ? '(aria-labelledby)' : '');
    return { tag: m[1].toLowerCase(), type: (attr(tag, 'type') || 'text').toLowerCase(), name: attr(tag, 'name') || '', value: attr(tag, 'value') ?? '', auto: attr(tag, 'autocomplete') || '', skip: attr(tag, 'tabindex') === '-1', required: has(tag, 'required') || attr(tag, 'aria-required') === 'true', checked: has(tag, 'checked'), label };
  });
  const open = /^<form\b[^>]*>/i.exec(form)[0];
  return { action: attr(open, 'action') || '', method: (attr(open, 'method') || 'get').toLowerCase(), type: attr(open, 'enctype') || '', buttons: names(form), hidden: fields.filter((f) => f.type === 'hidden'), fields: fields.filter((f) => !/^(hidden|submit|button|image|reset)$/.test(f.type)) };
}

const REASON = /grund|reason|begründ/i;
const what = (f) => `${f.name} ${f.label}`;
const isMail = (f) => f.type === 'email' || /mail/i.test(what(f));
export const isLocal = (url) => { const h = new URL(url).hostname.replace(/^\[|\]$/g, ''); return /^(localhost|::1|127\.\d+\.\d+\.\d+|10\.\d+\.\d+\.\d+|192\.168\.\d+\.\d+|172\.(1[6-9]|2\d|3[01])\.\d+\.\d+)$|\.(localhost|test|local)$/i.test(h) && !/^\d.*[a-z]/i.test(h); };

export async function check(urls, { submit = '', get, rendered = false }) {
  const out = []; const add = (level, title, law = '') => out.push({ level, title, law });
  let entry = null; let from = '';
  for (const url of urls) {
    const page = await get(url);
    if (page.status >= 400) throw new Error(`${url} antwortet mit Status ${page.status}`);
    const e = findEntry(page.html);
    if (!e) { add('fehler', `${url}: kein Link und kein Button „Vertrag widerrufen“ ${rendered ? 'gefunden' : 'im HTML. Lädt der Footer per JavaScript, mit --browser prüfen'}`, '§ 356a Abs. 1 BGB'); continue; }
    if (!entry) { entry = e; from = page.url; }
    add(isOpen(e.name) ? 'ok' : 'hinweis', `${url}: „${e.name}“ gefunden${isOpen(e.name) ? '' : ', Gesetzeswortlaut ist „Vertrag widerrufen“'}`, '§ 356a Abs. 1 BGB');
    if (e.kind === 'pseudo') add('fehler', 'Die Schaltfläche ist ein div/span mit Klick-Handler statt Link oder Button', 'WCAG 2.1.1, 4.1.2');
    if (e.hidden) add('hinweis', 'Die Schaltfläche ist mit hidden oder aria-hidden versteckt', '§ 356a Abs. 1 BGB');
  }
  if (!entry) return out;
  if (urls.length === 1) add('hinweis', 'Nur eine Seite geprüft. Geben Sie auch Produktseite, Warenkorb und Konto an: Der Link gehört auf jede Seite', '§ 356a Abs. 1 BGB');
  if (!entry.href || /^(#|javascript:)/i.test(entry.href)) { add('hinweis', 'Die Schaltfläche öffnet vermutlich einen Dialog. Das Formular darin bitte von Hand prüfen'); return out; }
  const target = await get(new URL(entry.href, from).href);
  if (target.status >= 400) { add('fehler', `Die Formularseite ${target.url} antwortet mit Status ${target.status}`, '§ 356a Abs. 1 BGB'); return out; }
  if (CAPTCHA.test(target.html)) add('hinweis', 'CAPTCHA-Dienst eingebunden. Rätselaufgaben sind eine Hürde, besser ist ein Honeypot-Feld', 'WCAG 3.3.8');
  let form = findForm(target.html); let formUrl = target.url;
  // Apps liefern das Formular oft in einem iframe (gesehen bei einer Shopify-App)
  const frame = form ? null : [...strip(target.html).matchAll(/<iframe\b[^>]*>/gi)].map((m) => attr(m[0], 'src')).find((src) => /widerruf|withdraw|revo[ck]/i.test(src || ''));
  if (frame) {
    const f = await get(new URL(frame, target.url).href).catch(() => null);
    if (f?.status < 400) { form = findForm(f.html); formUrl = f.url; }
    add('hinweis', `Das Formular liegt in einem iframe von ${new URL(frame, target.url).host}${form ? '' : ' und war nicht auslesbar, bitte von Hand prüfen'}`);
    if (!form) return out;
  }
  if (/type\s*=\s*["']?password/i.test(strip(target.html)) && !form?.buttons.some((b) => /widerruf/i.test(b) || isConfirm(b))) { add('fehler', 'Die Zielseite verlangt eine Anmeldung. Gastbesteller haben kein Konto', '§ 356a Abs. 1 BGB, unsere Auslegung'); return out; }
  if (!form) { add(rendered ? 'fehler' : 'hinweis', rendered ? 'Kein Widerrufsformular auf der Zielseite gefunden' : 'Kein Widerrufsformular im HTML der Zielseite, Rest nicht geprüft. Lädt es per JavaScript, mit --browser prüfen', '§ 356a Abs. 2 BGB'); return out; }
  if (!clean(/<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(target.html)?.[1] || '')) add('fehler', 'Die Formularseite hat keinen Titel', 'WCAG 2.4.2');
  if (!/<html\b[^>]*\slang\s*=\s*["']?[a-z]/i.test(target.html)) add('fehler', 'Auf der Formularseite fehlt die Sprache (<html lang="de">)', 'WCAG 3.1.1');
  const confirm = form.buttons.find(isConfirm);
  add(confirm ? 'ok' : 'hinweis', confirm ? `Button „${confirm}“ gefunden` : `Kein Button „Widerruf bestätigen“ (gefunden: ${form.buttons.map((b) => `„${b}“`).join(', ') || 'keiner'}). Bei mehreren Schritten den letzten von Hand prüfen`, '§ 356a Abs. 3 BGB');
  const nameless = form.fields.filter((f) => !f.label && !f.skip); // tabindex=-1: Spamschutz, nicht per Tab erreichbar
  if (nameless.length) add('fehler', `Felder ohne Beschriftung: ${nameless.map((f) => f.name || f.type).join(', ')}. Ausnahme: per CSS ganz ausgeblendetes Spamschutz-Feld`, 'WCAG 1.3.1, 3.3.2, 4.1.2');
  else add('ok', 'Alle Felder sind beschriftet', 'WCAG 1.3.1, 3.3.2, 4.1.2');
  const reason = form.fields.find((f) => REASON.test(what(f)) && f.required);
  if (reason) add('fehler', `„${reason.label || reason.name}“ ist Pflichtfeld. Ein Widerruf braucht keine Begründung`, '§ 355 Abs. 1, § 356a Abs. 2 BGB');
  const mail = form.fields.find(isMail);
  if (!mail) add('hinweis', 'Kein E-Mail-Feld gefunden. Wohin geht die Eingangsbestätigung?', '§ 356a Abs. 2 und 4 BGB');
  else if (!/email/i.test(mail.auto)) add('hinweis', 'E-Mail-Feld ohne autocomplete="email"', 'WCAG 1.3.5');
  if (submit) await trySubmit({ add, form, url: formUrl, get, submit });
  else add('hinweis', 'Nicht geprüft: Speicherung mit Uhrzeit und Eingangsbestätigung. Lokal mit --absenden=ich@example.org testen', '§ 356a Abs. 4 BGB');
  return out;
}

async function trySubmit({ add, form, url, get, submit }) {
  const action = new URL(form.action || url, url).href;
  if (!isLocal(url) || !isLocal(action)) { add('hinweis', '--absenden funktioniert nur mit lokalen Adressen, damit kein echter Widerruf entsteht. Nichts gesendet'); return; }
  if (form.method !== 'post') { add('hinweis', 'Das Formular sendet nicht per POST (vermutlich JavaScript). Bitte von Hand absenden'); return; }
  const body = (full) => {
    const b = form.hidden.map((f) => [f.name, f.value]); const radios = new Set();
    for (const f of form.fields) {
      if (!f.name) continue;
      if (f.type === 'checkbox') { if (f.checked || (full && f.required)) b.push([f.name, f.value || 'on']); continue; }
      if (f.type === 'radio') { if (!radios.has(f.name) && (f.checked || full)) { radios.add(f.name); b.push([f.name, f.value || 'on']); } continue; }
      if (f.tag === 'select') continue;
      if (f.skip) b.push([f.name, '']);
      else if (isMail(f)) b.push([f.name, full ? submit : 'keine-adresse']);
      else if (/bestell|order|vertrag|auftrag|contract/i.test(what(f))) b.push([f.name, 'TEST-10001']);
      else if (/name/i.test(what(f))) b.push([f.name, 'Erika Test']);
      else b.push([f.name, full && f.required ? 'Test' : '']);
    }
    return b;
  };
  if (form.type && !/urlencoded/i.test(form.type)) { add('hinweis', `Formular nutzt ${form.type}. Bitte von Hand absenden`); return; }
  const bad = await get(action, body(false));
  const complains = bad.status >= 400 || /aria-invalid\s*=\s*["']true|role\s*=\s*["']alert/i.test(bad.html);
  add(complains && bad.status < 500 ? 'ok' : 'fehler', bad.status >= 500 ? `Falsche E-Mail-Adresse führt zu Status ${bad.status}` : complains ? 'Falsche E-Mail-Adresse wird gemeldet' : 'Falsche E-Mail-Adresse löst keine erkennbare Fehlermeldung aus (Status 4xx, role="alert" oder aria-invalid)', 'WCAG 3.3.1');
  if (complains && bad.status < 500 && !/aria-invalid\s*=\s*["']true/i.test(bad.html)) add('hinweis', 'Fehler nicht am Feld gekennzeichnet (aria-invalid und Meldung per aria-describedby)', 'WCAG 3.3.1');
  if (complains && bad.status < 500 && !bad.html.includes('TEST-10001')) add('hinweis', 'Nach einem Fehler sind die übrigen Eingaben weg', 'unsere Empfehlung');
  const ok = await get(action, body(true)); const txt = clean(strip(ok.html));
  if (ok.status >= 400 || /aria-invalid\s*=\s*["']true/i.test(ok.html)) { add('fehler', `Testwiderruf mit Bestellnummer TEST-10001 wurde abgelehnt (Status ${ok.status}). Eine unbekannte Nummer sollte den Widerruf nicht verhindern`, '§ 356a Abs. 2 BGB, unsere Auslegung'); return; }
  if (!/eingegangen|erhalten|bestätig/i.test(txt)) add('hinweis', 'Nach dem Absenden ist keine Erfolgsmeldung erkennbar');
  else add('ok', `Testwiderruf angenommen (Status ${ok.status})`);
  if (!/role\s*=\s*["'](status|alert)|aria-live/i.test(ok.html)) add('hinweis', 'Erfolgsmeldung ohne role="status". Bei einer neu geladenen Seite genügt eine passende Überschrift', 'WCAG 4.1.3');
  add('hinweis', `Bitte selbst prüfen: Kam die Mail an ${submit} an, mit Inhalt der Erklärung, Datum und Uhrzeit? Ist der Widerruf mit Zeitstempel gespeichert? Was sieht der Kunde, wenn der Mailversand ausfällt?`, '§ 356a Abs. 4 BGB');
}

// Abruf mit Cookies (Sitzung, CSRF) und höchstens fünf Weiterleitungen
export function httpGet() {
  const jar = new Map();
  return async (url, body = null) => {
    let next = new URL(url).href; let data = body && new URLSearchParams(body);
    for (let i = 0; i < 6; i++) {
      const { host, origin } = new URL(next); const cookies = jar.get(host) || new Map();
      const r = await fetch(next, { method: data ? 'POST' : 'GET', body: data || undefined, redirect: 'manual', signal: AbortSignal.timeout(20000), headers: { Accept: 'text/html', 'User-Agent': 'widerrufsbutton-pruefen/1.0', ...(cookies.size ? { Cookie: [...cookies].map(([k, v]) => `${k}=${v}`).join('; ') } : {}), ...(data ? { Origin: origin, Referer: url } : {}) } });
      for (const c of r.headers.getSetCookie()) { const [p] = c.split(';'); const at = p.indexOf('='); if (at > 0) cookies.set(p.slice(0, at).trim(), p.slice(at + 1)); }
      jar.set(host, cookies);
      const to = r.status >= 300 && r.status < 400 && r.headers.get('location');
      if (!to) return { url: next, status: r.status, html: await r.text() };
      await r.body?.cancel(); const goal = new URL(to, next).href;
      if (data && !isLocal(goal)) throw new Error('Weiterleitung auf eine fremde Adresse, Testwiderruf abgebrochen');
      if (![307, 308].includes(r.status)) data = null;
      next = goal;
    }
    throw new Error(`${url}: zu viele Weiterleitungen`);
  };
}

async function browserGet() {
  const req = createRequire(join(process.cwd(), 'x.js')); let pw;
  for (const n of ['playwright', '@playwright/test', 'playwright-core']) { try { pw = req(n); break; } catch { /* nächstes */ } }
  if (!pw) throw new Error('--browser braucht Playwright im Projekt: npm i -D playwright && npx playwright install chromium');
  const browser = await pw.chromium.launch(); const page = await browser.newPage();
  const get = async (url) => { const r = await page.goto(url, { waitUntil: 'load', timeout: 30000 }); await page.waitForLoadState('networkidle', { timeout: 5000 }).catch(() => {}); return { url: page.url(), status: r?.status() ?? 200, html: await page.content() }; };
  return { get, close: () => browser.close() };
}

async function main(argv) {
  const urls = argv.filter((a) => !a.startsWith('--')).map((u) => (/^https?:\/\//i.test(u) ? u : `${/^(localhost|127\.)/.test(u) ? 'http' : 'https'}://${u}`));
  const submit = argv.find((a) => a.startsWith('--absenden='))?.slice(11) || '';
  const unknown = argv.find((a) => a.startsWith('--') && !/^--(absenden=.+@.+|browser|json|help)$/.test(a));
  if (!urls.length || unknown || argv.includes('--help')) { console.error(`${unknown ? `Unbekannte Option ${unknown}\n` : ''}Aufruf: node pruefen.mjs http://localhost:3000 [weitere Seiten …] [--absenden=ich@example.org] [--browser] [--json]`); return 2; }
  if (submit && argv.includes('--browser')) { console.error('--absenden und --browser lassen sich nicht kombinieren.'); return 2; }
  let b = null; let out;
  try { b = argv.includes('--browser') ? await browserGet() : null; out = await check(urls, { submit, get: b?.get || httpGet(), rendered: !!b }); }
  catch (e) { console.error(`Prüfung nicht möglich: ${e.message}${e.cause?.code ? ` (${e.cause.code})` : ''}`); return 2; }
  finally { await b?.close(); }
  const errors = out.filter((o) => o.level === 'fehler').length;
  if (argv.includes('--json')) console.log(JSON.stringify({ fehler: errors, befunde: out }, null, 2));
  else {
    for (const o of out) console.log(`${{ ok: 'OK      ', hinweis: 'HINWEIS ', fehler: 'FEHLER  ' }[o.level]} ${o.title}${o.law ? ` [${o.law}]` : ''}`);
    console.log(`\n${errors} Fehler, ${out.filter((o) => o.level === 'hinweis').length} Hinweise. Automatische Prüfung ohne Gewähr, keine Rechtsberatung.\nErklärung der Punkte: https://bfsgradar.de/ratgeber/widerrufsbutton-onlineshop#abnahme`);
  }
  return errors ? 1 : 0;
}

if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) process.exitCode = await main(process.argv.slice(2));

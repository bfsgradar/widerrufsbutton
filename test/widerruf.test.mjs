// Dieselben Prüfungen gegen beide Fassungen (Node.js und PHP), über echtes HTTP.
import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { spawn, spawnSync } from 'node:child_process';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, readdirSync, chmodSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import { join } from 'node:path';
import { TEXTS, createWithdrawHandler, createWithdrawRoute, formatReceived } from '../widerruf.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const good = { name: 'Erika Müller', order: '10023', email: 'erika@example.org', items: 'Tasse\nTeller' };
const post = (url, body) => fetch(url, { method: 'POST', body: new URLSearchParams(body) });

function common(name, start) {
  describe(name, () => {
    let s;
    before(async () => { s = await start(); });
    after(() => s.stop());

    test('Formular mit Beschriftungen und Gesetzeswortlaut', async () => {
      const r = await fetch(s.url); const h = await r.text();
      assert.equal(r.status, 200);
      assert.match(h, /<h1>Vertrag widerrufen<\/h1>/);
      assert.match(h, /<button type="submit">Widerruf bestätigen<\/button>/);
      for (const id of ['name', 'order', 'email', 'items']) assert.match(h, new RegExp(`<label for="wr-${id}">`));
    });
    test('fehlende Angaben: 422, Meldung am Feld, nichts gespeichert, Eingaben bleiben', async () => {
      const r = await post(s.url, { name: 'Erika', order: '', email: 'falsch' }); const h = await r.text();
      assert.equal(r.status, 422);
      assert.match(h, /id="wr-order"[^>]*aria-invalid="true" aria-describedby="wr-order-err"/);
      assert.match(h, /id="wr-email-err"/);
      assert.match(h, /value="Erika"/);
      assert.equal(s.saved().length, 0);
    });
    test('Widerruf: gespeichert mit Zeitstempel, Mail mit Inhalt, Datum und Uhrzeit', async () => {
      const r = await post(s.url, good); const h = await r.text();
      assert.equal(r.status, 200);
      const [, day, time] = /role="status">Ihr Widerruf ist am (\d\d\.\d\d\.\d{4}) um (\d\d:\d\d) Uhr eingegangen/.exec(h);
      const row = s.saved().at(-1);
      assert.equal(row.name, good.name); assert.equal(row.items, good.items); assert.equal(row.suspicious, false);
      assert.ok(Math.abs(Date.parse(row.receivedAt) - Date.now()) < 60000);
      const mail = s.mails().find((m) => m.to === good.email);
      for (const t of [good.name, good.order, good.email, 'Tasse', day, time]) assert.ok(mail.text.includes(t), `Mail ohne ${t}`);
    });
    test('HTML wird maskiert, Zeilenumbrüche schleusen keine Mail-Kopfzeilen ein', async () => {
      const bad = await (await post(s.url, { name: '<script>x</script>', order: '', email: 'a@example.org' })).text();
      assert.ok(!bad.includes('<script>x')); assert.ok(bad.includes('&lt;script&gt;'));
      const n = s.mails().length;
      const r = await post(s.url, { name: 'A', order: '1\r\nBcc: opfer@example.org', email: 'b@example.org\r\nBcc: opfer@example.org' });
      assert.equal(r.status, 422); assert.equal(s.mails().length, n);
      await post(s.url, { name: 'A', order: '1\r\nBcc: opfer@example.org', email: 'b@example.org' });
      assert.ok(!/^Bcc:/m.test(s.mails().map((m) => m.raw).join('\n')));
    });
    test('Honeypot: Erklärung bleibt gespeichert, keine Mail an die angegebene Adresse', async () => {
      const r = await post(s.url, { ...good, email: 'bot@example.org', website: 'x' });
      assert.equal(r.status, 200);
      assert.match(await r.text(), /schicken wir Ihnen gesondert zu/);
      assert.equal(s.saved().at(-1).suspicious, true);
      assert.ok(!s.mails().some((m) => m.to === 'bot@example.org'));
    });
    test('Limit je Stunde: weitere Erklärungen werden gespeichert, aber nicht automatisch bestätigt', async () => {
      const before = s.saved().length;
      for (let i = 0; i < 12; i++) await (await post(s.url, { ...good, email: `x${i}@example.org` })).text();
      assert.equal(s.saved().length, before + 12);
      assert.equal(s.saved().at(-1).suspicious, true);
      assert.ok(!s.mails().some((m) => m.to === 'x11@example.org'));
    });
  });
}

common('Node.js', async () => {
  const rows = [], mails = [];
  const server = createServer(createWithdrawHandler({ shop: 'Test & Shop', save: async (d) => { rows.push(d); }, sendMail: async (m) => { mails.push({ ...m, raw: `To: ${m.to}\nSubject: ${m.subject}` }); } }));
  await new Promise((r) => server.listen(0, r));
  return { url: `http://localhost:${server.address().port}/widerruf`, saved: () => rows, mails: () => mails, stop: () => server.close() };
});

// Request/Response (Next.js, Hono …), hier über einen kleinen Adapter, damit dieselben Prüfungen über echtes HTTP laufen
common('Request/Response', async () => {
  const rows = [], mails = [];
  const route = createWithdrawRoute({ shop: 'Test & Shop', save: async (d) => { rows.push(d); }, sendMail: async (m) => { mails.push({ ...m, raw: `To: ${m.to}\nSubject: ${m.subject}` }); } });
  const server = createServer(async (req, res) => {
    const chunks = []; for await (const c of req) chunks.push(c);
    const r = await route[req.method](new Request('http://localhost' + req.url, { method: req.method, headers: { ...req.headers, 'x-real-ip': '192.0.2.1' }, body: req.method === 'POST' ? Buffer.concat(chunks) : undefined }));
    res.writeHead(r.status, Object.fromEntries(r.headers)); res.end(await r.text());
  });
  await new Promise((r) => server.listen(0, r));
  return { url: `http://localhost:${server.address().port}/widerruf`, saved: () => rows, mails: () => mails, stop: () => server.close() };
});

if (spawnSync('php', ['-v']).status === 0) common('PHP', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'widerruf-')), log = join(dir, 'log.jsonl'), box = join(dir, 'mail.sh');
  writeFileSync(box, `#!/bin/sh\nf=$(mktemp "${dir}/m-XXXXXX")\ncat > "$f.tmp" && mv "$f.tmp" "$f.eml"\n`); chmodSync(box, 0o755);
  const port = 20000 + (process.pid % 20000);
  const p = spawn('php', ['-d', `sendmail_path=${box}`, '-S', `127.0.0.1:${port}`, join(root, 'widerruf.php')], { env: { ...process.env, WIDERRUF_LOG: log, WIDERRUF_FROM: 'shop@example.org' }, stdio: 'ignore' });
  const url = `http://127.0.0.1:${port}/widerruf.php`;
  for (let i = 0; i < 50; i++) { try { await fetch(url); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const mails = () => readdirSync(dir).filter((f) => f.endsWith('.eml')).map((f) => {
    const raw = readFileSync(join(dir, f), 'utf8').replace(/\r\n/g, '\n'); const i = raw.indexOf('\n\n');
    return { raw: raw.slice(0, i), to: /^To: (.*)$/m.exec(raw)[1], text: Buffer.from(raw.slice(i), 'base64').toString() };
  });
  return { url, mails, saved: () => (existsSync(log) ? readFileSync(log, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : []), stop: () => p.kill() };
});

test('PHP: Datei im öffentlichen Web-Ordner → 500, keine Kundendaten abgelegt', { skip: spawnSync('php', ['-v']).status !== 0 }, async () => {
  const dir = mkdtempSync(join(tmpdir(), 'widerruf-')), log = join(dir, 'log.jsonl'), port = 41000 + (process.pid % 20000);
  const p = spawn('php', ['-d', 'sendmail_path=/usr/bin/false', '-S', `127.0.0.1:${port}`, '-t', dir, join(root, 'widerruf.php')], { env: { ...process.env, WIDERRUF_LOG: log }, stdio: 'ignore' });
  const url = `http://127.0.0.1:${port}/widerruf.php`;
  for (let i = 0; i < 50; i++) { try { await fetch(url); break; } catch { await new Promise((r) => setTimeout(r, 100)); } }
  const r = await post(url, good);
  p.kill();
  assert.equal(r.status, 500); assert.ok(!existsSync(log));
});

test('Node.js: Speichern schlägt fehl → 500 statt falscher Bestätigung, keine Mail', async () => {
  let mails = 0;
  const server = createServer(createWithdrawHandler({ shop: 'S', save: async () => { throw new Error('DB weg'); }, sendMail: async () => { mails++; } }));
  await new Promise((r) => server.listen(0, r));
  const r = await post(`http://localhost:${server.address().port}/`, good);
  assert.equal(r.status, 500); assert.match(await r.text(), /konnte gerade nicht gespeichert werden/); assert.equal(mails, 0);
  server.close();
});

test('Zeitangabe in deutscher Zeit, Sommer und Winter', () => {
  assert.deepEqual(formatReceived(new Date('2026-07-01T22:30:00Z')), { day: '02.07.2026', time: '00:30' });
  assert.deepEqual(formatReceived(new Date('2026-12-23T16:05:00Z')), { day: '23.12.2026', time: '17:05' });
});

const req = (body, headers = {}) => new Request('https://shop.example/widerruf', { method: 'POST', body: new URLSearchParams(body), headers });
const silent = { shop: 'S', save: async () => {}, sendMail: async () => {} };

test('Englisch: Seite, Fehler und Mail ohne deutsche Reste, mit Zeitzone', async () => {
  const mails = [];
  const { GET, POST } = createWithdrawRoute({ ...silent, lang: 'en', path: '/withdraw', sendMail: async (m) => { mails.push(m); }, now: () => new Date('2026-12-26T22:30:00Z') });
  const form = await (await GET(new Request('https://shop.example/withdraw'))).text();
  assert.match(form, /<html lang="en">/); assert.match(form, /action="\/withdraw"/); assert.match(form, /<button type="submit">Confirm withdrawal<\/button>/);
  const bad = await (await POST(req({}))).text(); const ok = await (await POST(req(good))).text();
  assert.match(bad, /<title>Error: Withdraw from contract/);
  assert.match(ok, /We received your withdrawal on 26 December 2026 at 23:30 \(CET\)/);
  assert.ok(mails[0].text.includes('26 December 2026 at 23:30 (CET)'));
  for (const h of [form, bad, ok, mails[0].text, mails[0].subject]) assert.ok(!/Widerruf|Bitte|Bestell|Pflicht|Uhr/.test(h.replaceAll('Erika Müller', '')), h);
});

test('Weitere Sprachen: vollständig, Button nach labels.json, keine deutschen oder englischen Reste', async () => {
  const labels = JSON.parse(readFileSync(new URL('../labels.json', import.meta.url), 'utf8')).labels;
  const DAY = { fr: '26 décembre 2026', nl: '26 december 2026', it: '26 dicembre 2026', es: '26 de diciembre de 2026', pl: '26 grudnia 2026' };
  for (const lang of Object.keys(DAY)) {
    assert.deepEqual(Object.keys(TEXTS[lang]).sort(), Object.keys(TEXTS.de).sort(), lang);
    assert.equal(TEXTS[lang].button.toLowerCase(), labels[lang].confirm.toLowerCase());
    const mails = []; const { GET, POST } = createWithdrawRoute({ ...silent, lang, sendMail: async (m) => { mails.push(m); }, now: () => new Date('2026-12-26T22:30:00Z') });
    const form = await (await GET(new Request('https://shop.example/widerruf'))).text(); const bad = await (await POST(req({}))).text(); const ok = await (await POST(req(good))).text();
    assert.ok(form.includes(`<html lang="${lang}">`)); assert.equal(bad.match(/class="err"/g).length, 3);
    for (const h of [ok, mails[0].text]) { assert.ok(h.includes(DAY[lang]) && h.includes('23:30'), h); }
    for (const h of [form, bad, ok, mails[0].text, mails[0].subject]) assert.ok(!/Widerruf\b|Bitte|Bestellnummer|Pflicht|Uhr|undefined|Please|withdrawal|\(required\)/.test(h), h);
  }
});

test('Eigenes Layout und eigene Texte, Shopname bleibt maskiert', async () => {
  const { GET } = createWithdrawRoute({ ...silent, shop: '<b>S</b>', texts: { order: 'Kursnummer (Pflicht)' }, layout: ({ title, content, lang }) => `<html lang="${lang}"><title>${title}</title><nav></nav>${content}</html>` });
  const h = await (await GET(new Request('https://shop.example/widerruf'))).text();
  assert.match(h, /<nav><\/nav><h1>Vertrag widerrufen/); assert.match(h, /Kursnummer \(Pflicht\)/); assert.ok(!h.includes('<b>S'));
});

test('Request/Response: Mail fällt aus, zu große Eingabe, HEAD, ohne IP kein Limit', async () => {
  const rows = [], open = [];
  const a = createWithdrawRoute({ ...silent, onMailError: async (d, e) => { open.push([d.order, e.message]); throw new Error('Slack weg'); }, save: async (d) => { rows.push(d); }, sendMail: async () => { throw new Error('SMTP weg'); } });
  assert.match(await (await a.POST(req(good))).text(), /schicken wir Ihnen gesondert zu/); assert.equal(rows.length, 1); assert.deepEqual(open, [['10023', 'SMTP weg']]);
  assert.equal((await a.POST(req({ ...good, items: 'x'.repeat(30000) }))).status, 413); assert.equal(rows.length, 1);
  const head = await a.handler(new Request('https://shop.example/widerruf', { method: 'HEAD' })); assert.equal(head.status, 200); assert.equal(await head.text(), '');
  for (let i = 0; i < 12; i++) await a.POST(req(good));
  assert.ok(rows.every((r) => !r.suspicious));
  for (let i = 0; i < 11; i++) await a.POST(req(good, { 'x-forwarded-for': '192.0.2.7, 10.0.0.1' }));
  assert.equal(rows.at(-1).suspicious, true);
});

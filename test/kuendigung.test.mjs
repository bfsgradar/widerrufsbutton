import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { createCancelHandler, createCancelRoute } from '../kuendigung.mjs';

const good = { kind: 'ordinary', name: 'Erika Müller', contract: 'Premium-Abo 4711', email: 'erika@example.org' };
const req = (body, headers = {}) => new Request('https://x.example/kuendigen', { method: 'POST', body: new URLSearchParams(body), headers });
const setup = (o = {}) => {
  const rows = [], mails = [];
  const r = createCancelRoute({ company: 'Studio & Co', save: async (d) => { rows.push(d); }, sendMail: async (m) => { mails.push(m); }, now: () => new Date('2026-12-26T16:05:00Z'), ...o });
  return { rows, mails, get: async () => (await r.GET(new Request('https://x.example/kuendigen'))).text(), post: async (b, h) => { const x = await r.POST(req(b, h)); return { status: x.status, html: await x.text() }; } };
};

test('Formular: Gesetzeswortlaut, alle Angaben nach § 312k Abs. 2, jedes Feld beschriftet', async () => {
  const h = await setup().get();
  assert.match(h, /<h1>Verträge hier kündigen<\/h1>/); assert.match(h, /<button type="submit">jetzt kündigen<\/button>/); assert.match(h, /<legend>Art der Kündigung<\/legend>/);
  for (const [, id] of h.matchAll(/<(?:input|textarea) id="([^"]+)"/g)) assert.ok(h.includes(`<label for="${id}">`), id);
  for (const n of ['kind', 'reason', 'name', 'contract', 'customer', 'end', 'email']) assert.ok(h.includes(`name="${n}"`), n);
});

test('Kündigung: gespeichert, Seite und Datei mit Datum, Uhrzeit und Schaltfläche, Mail mit Vertragsende', async () => {
  const s = setup({ endDate: async (d) => (d.contract.includes('4711') ? '31.01.2027' : undefined) });
  const { status, html } = await s.post(good);
  assert.equal(status, 200); assert.equal(s.rows[0].receivedAt, '2026-12-26T16:05:00.000Z'); assert.equal(s.rows[0].suspicious, false);
  assert.match(html, /role="status">Ihre Kündigung ist am 26\.12\.2026 um 17:05 Uhr eingegangen/);
  const file = decodeURIComponent(/href="data:text\/plain;charset=utf-8,([^"]+)"/.exec(html)[1]);
  for (const t of ['Abgegeben am 26.12.2026 um 17:05 Uhr über die Schaltfläche „jetzt kündigen“', 'Studio & Co', good.name, good.contract, 'ordentlich', 'Kündigung zum: nächstmöglicher Zeitpunkt']) { assert.ok(file.includes(t), t); assert.ok(s.mails[0].text.includes(t), t); }
  assert.match(s.mails[0].text, /soll enden: 31\.01\.2027/); assert.equal(s.mails[0].to, good.email);
});

test('Wunschdatum: geprüft und übernommen, unmögliches Datum wird am Feld gemeldet', async () => {
  const s = setup();
  for (const end of ['31.02.2027', '2027-01-31', 'bald']) { const r = await s.post({ ...good, end }); assert.equal(r.status, 422); assert.match(r.html, /id="kb-end-err"/); assert.ok(r.html.includes(`value="${end}"`)); }
  assert.equal(s.rows.length, 0);
  await s.post({ ...good, end: '1.2.2027' }); assert.equal(s.rows[0].end, '01.02.2027'); assert.match(s.mails[0].text, /soll enden: 01\.02\.2027/);
});

test('Außerordentlich: Grund steht in der Erklärung, fehlender Grund verhindert die Kündigung nicht', async () => {
  const s = setup();
  await s.post({ ...good, kind: 'extraordinary', reason: 'Umzug\nBeleg folgt' }); assert.match(s.mails[0].text, /außerordentlich\n- Kündigungsgrund: Umzug\nBeleg folgt/);
  assert.equal((await s.post({ ...good, kind: 'extraordinary' })).status, 200); assert.equal(s.rows.length, 2);
});

test('Fehler: Eingaben und Auswahl bleiben, HTML wird maskiert, keine Mail-Kopfzeilen', async () => {
  const s = setup();
  const r = await s.post({ kind: 'extraordinary', name: '<script>x</script>', reason: '</textarea><b>', email: 'falsch' });
  assert.equal(r.status, 422); assert.match(r.html, /value="extraordinary" checked/); assert.match(r.html, /<title>Fehler: /);
  assert.ok(!r.html.includes('<script>') && !r.html.includes('</textarea><b>'));
  const ok = await s.post({ ...good, contract: 'A"><img src=x>\r\nBcc: opfer@example.org' });
  assert.ok(!ok.html.includes('<img')); assert.ok(!/[\r\n]/.test(s.mails[0].subject));
});

test('Speichern scheitert → 500 ohne Bestätigung; Mail oder endDate scheitert → Kündigung bleibt', async () => {
  const a = setup({ save: async () => { throw new Error('DB weg'); } }); const r = await a.post(good);
  assert.equal(r.status, 500); assert.ok(!r.html.includes('data:text/plain')); assert.equal(a.mails.length, 0);
  const open = []; const b = setup({ sendMail: async () => { throw new Error('SMTP weg'); }, onMailError: (d) => { open.push(d.contract); } });
  assert.match((await b.post(good)).html, /schicken wir Ihnen gesondert zu/); assert.deepEqual(open, [good.contract]); assert.equal(b.rows.length, 1);
  const c = setup({ endDate: async () => { throw new Error('nicht gefunden'); } }); await c.post(good); assert.match(c.mails[0].text, /soll enden: nächstmöglicher Zeitpunkt/);
});

test('Honeypot und Limit: gespeichert, aber ohne automatische Mail', async () => {
  const s = setup();
  await s.post({ ...good, website: 'x' }); assert.equal(s.rows[0].suspicious, true); assert.equal(s.mails.length, 0);
  for (let i = 0; i < 11; i++) await s.post(good, { 'x-real-ip': '192.0.2.1' });
  assert.equal(s.rows.length, 12); assert.equal(s.mails.length, 10);
});

test('Express/node:http über echtes HTTP', async () => {
  const rows = []; const server = createServer(createCancelHandler({ company: 'S', save: (d) => { rows.push(d); }, sendMail() {} }));
  await new Promise((r) => server.listen(0, r)); const url = `http://localhost:${server.address().port}/`;
  assert.equal((await fetch(url, { method: 'POST', body: new URLSearchParams(good) })).status, 200); assert.equal(rows[0].name, good.name);
  assert.equal((await fetch(url, { method: 'DELETE' })).status, 405); server.close();
});

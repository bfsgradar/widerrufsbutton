import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { EU_LABELS, check, findEntry, findForm, httpGet, isLocal } from '../pruefen.mjs';
import { createWithdrawHandler } from '../widerruf.mjs';

const serve = async (fn) => { const s = createServer(fn); await new Promise((r) => { s.listen(0, '127.0.0.1', r); }); return { url: `http://127.0.0.1:${s.address().port}/`, stop: () => { s.closeAllConnections(); s.close(); } }; };
const page = (body) => `<!doctype html><html lang="de"><title>Shop</title>${body}</html>`;
const html = (res, h, status = 200) => { res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(h); };
const errors = (o) => o.filter((x) => x.level === 'fehler').map((x) => x.title);

test('eigene Vorlage besteht, Testwiderruf kommt genau einmal an', async () => {
  const saved = []; const mails = [];
  const h = createWithdrawHandler({ shop: 'Test', save: async (d) => { saved.push(d); }, sendMail: async (m) => { mails.push(m); } });
  const s = await serve((q, r) => (q.url.startsWith('/widerruf') ? h(q, r) : html(r, page('<footer><a href="/widerruf">Vertrag widerrufen</a></footer>'))));
  try {
    const plain = await check([s.url], { get: httpGet() });
    assert.deepEqual(errors(plain), []); assert.equal(saved.length, 0, 'ohne --absenden wird nichts gesendet');
    const out = await check([s.url], { get: httpGet(), submit: 'ich@example.org' });
    assert.deepEqual(errors(out), []);
    assert.equal(saved.length, 1); assert.equal(saved[0].order, 'TEST-10001'); assert.equal(saved[0].suspicious, false); assert.equal(mails[0].to, 'ich@example.org');
  } finally { s.stop(); }
});

test('findet typische Fehler', async () => {
  const s = await serve((q, r) => {
    if (q.url === '/ohne') return html(r, page('<a href="/w">Widerrufsbelehrung</a>'));
    if (q.url === '/w') return html(r, '<html><form method="post"><input name="email" type="email"><label>Grund <select name="grund" required><option>x</select></label><button>Absenden</button></form></html>');
    return html(r, page('<!-- <a href="/x">Vertrag widerrufen</a> --><a href="/w">Vertrag&nbsp;widerrufen</a>'));
  });
  try {
    const e = errors(await check([s.url, `${s.url}ohne`], { get: httpGet() })).join('\n');
    for (const t of [/ohne: kein Link/, /keinen Titel/, /fehlt die Sprache/, /ohne Beschriftung: email/, /Grund.*Pflichtfeld/]) assert.match(e, t);
  } finally { s.stop(); }
});

test('Formular per JavaScript: ohne Browser Hinweis, im Browser Fehler', async () => {
  const get = async (url) => ({ url, status: 200, html: page('<a href="/w">Vertrag widerrufen</a><div id="app"></div>') });
  assert.deepEqual(errors(await check(['http://shop.test/'], { get })), []);
  assert.match(errors(await check(['http://shop.test/'], { get, rendered: true })).join(), /Kein Widerrufsformular/);
});

test('Formular im iframe einer App', async () => {
  const pages = { '/': '<a href="/w">Vertrag widerrufen</a>', '/w': '<iframe src="https://app.example/withdrawal/form"></iframe>', '/withdrawal/form': '<form><input name="mail" type="email"><button>Widerruf bestätigen</button></form>' };
  const get = async (url) => ({ url, status: 200, html: page(pages[new URL(url).pathname]) });
  const out = await check(['http://shop.test/'], { get });
  assert.ok(out.some((o) => /iframe von app\.example/.test(o.title)));
  assert.match(errors(out).join(), /ohne Beschriftung: mail/);
});

test('Anmeldung, abgelehnte Bestellnummer, fehlende Fehlermeldung', async () => {
  const s = await serve((q, r) => {
    if (q.url === '/login') return html(r, page('<form><label for="p">Passwort</label><input id="p" type="password"><button>Anmelden</button></form>'));
    if (q.method === 'POST') return html(r, page('Bestellung nicht gefunden'), q.url === '/w' ? 200 : 404);
    if (q.url === '/w') return html(r, page('<form method="post" action="/w"><label for="e">E-Mail</label><input id="e" type="email" name="e" autocomplete="email"><button>Widerruf bestätigen</button></form>'));
    return html(r, page(`<a href="${q.url === '/a' ? '/login' : '/w'}">Vertrag widerrufen</a>`));
  });
  try {
    assert.match(errors(await check([`${s.url}a`], { get: httpGet() })).join(), /verlangt eine Anmeldung/);
    assert.match(errors(await check([`${s.url}b`], { get: httpGet(), submit: 'a@example.org' })).join(), /keine erkennbare Fehlermeldung/);
  } finally { s.stop(); }
});

test('abgesendet wird nur an lokale Adressen', async () => {
  for (const u of ['http://localhost:3000', 'http://127.0.0.1', 'http://[::1]:80', 'http://shop.test', 'http://192.168.1.5']) assert.ok(isLocal(u), u);
  for (const u of ['https://example.org', 'http://10.example.org', 'http://localhost.example.org', 'http://172.32.0.1']) assert.ok(!isLocal(u), u);
  const posts = []; const f = '<html lang="de"><title>W</title><a href="/w">Vertrag widerrufen</a><form method="post"><label>E-Mail <input type="email" name="m"></label><button>Widerruf bestätigen</button></form>';
  const out = await check(['https://shop.example'], { submit: 'a@example.org', get: async (url, body) => { if (body) posts.push(url); return { url, status: 200, html: f }; } });
  assert.equal(posts.length, 0); assert.ok(out.some((o) => /nur mit lokalen Adressen/.test(o.title)));
});

test('Erkennung: Beschriftungen und versteckte Felder', () => {
  assert.equal(findEntry('<a href="/w">Widerrufsrecht</a>'), null);
  assert.equal(findEntry('<div onclick="x()">Vertrag widerrufen</div>').kind, 'pseudo');
  const f = findForm('<form role="search"><input name="q"></form><form><label>Name <input name="n" required></label><div hidden><input name="website"></div><input type="hidden" name="csrf" value="1"><button>Widerruf bestätigen</button></form>');
  assert.deepEqual(f.fields.map((x) => [x.name, x.label, x.required]), [['n', 'Name', true]]);
  assert.equal(f.hidden[0].name, 'csrf');
});

test('Beschriftungen aller 24 EU-Sprachen werden erkannt und stimmen mit labels.json überein', async () => {
  const { labels } = JSON.parse(readFileSync(new URL('../labels.json', import.meta.url), 'utf8'));
  assert.equal(Object.keys(labels).length, 24);
  assert.deepEqual(Object.fromEntries(Object.entries(labels).map(([k, v]) => [k, [v.withdraw, v.confirm]])), EU_LABELS);
  for (const [lang, [open, confirm]] of Object.entries(EU_LABELS)) {
    const get = async (url) => ({ url, status: 200, html: page(url.endsWith('/w') ? `<form><label>E-Mail <input type="email" name="email" autocomplete="email"></label><button>${confirm}</button></form>` : `<a href="/w">${open}</a>`) });
    const out = await check(['http://shop.test/'], { get });
    assert.equal(out.filter((o) => o.level === 'ok').length, 3, lang); assert.deepEqual(errors(out), [], lang);
  }
});

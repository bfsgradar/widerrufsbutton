// Widerrufsfunktion nach § 356a BGB für Node.js (ab 20), ohne Abhängigkeiten.
// Läuft mit node:http und Express: app.all('/widerruf', createWithdrawHandler({ … }))
// Technische Vorlage ohne Gewähr, keine Rechtsberatung. MIT-Lizenz, https://github.com/bfsgradar/widerrufsbutton

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const line = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
const text = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, max);

const FIELDS = {
  name: ['Ihr Name (Pflicht)', 'Bitte geben Sie Ihren Namen ein.'],
  order: ['Bestellnummer (Pflicht)', 'Bitte geben Sie Ihre Bestellnummer ein.'],
  email: ['E-Mail für die Eingangsbestätigung (Pflicht)', 'Bitte geben Sie eine gültige E-Mail-Adresse ein, z. B. name@beispiel.de.'],
};

export function parseDeclaration(body = {}) {
  const data = { name: line(body.name, 100), order: line(body.order, 60), email: line(body.email, 200), items: text(body.items, 1000) };
  const errors = {};
  if (!data.name) errors.name = FIELDS.name[1];
  if (!data.order) errors.order = FIELDS.order[1];
  if (!/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:".]{2,}$/.test(data.email)) errors.email = FIELDS.email[1];
  return { data, errors };
}

export function formatReceived(date) {
  const part = (o) => new Intl.DateTimeFormat('de-DE', { timeZone: 'Europe/Berlin', ...o }).format(date);
  return { day: part({ day: '2-digit', month: '2-digit', year: 'numeric' }), time: part({ hour: '2-digit', minute: '2-digit' }) };
}

export function confirmationMail(shop, data, receivedAt) {
  const { day, time } = formatReceived(receivedAt);
  return {
    to: data.email,
    subject: `Eingangsbestätigung Ihres Widerrufs – Bestellnummer ${data.order}`,
    text: `Guten Tag ${data.name},

Ihr Widerruf ist am ${day} um ${time} Uhr bei uns eingegangen.

Inhalt Ihrer Erklärung:
- Name: ${data.name}
- Bestellnummer: ${data.order}
- E-Mail: ${data.email}
- Artikel: ${data.items || 'ganze Bestellung'}

Wie es weitergeht (Rücksendung, Erstattung), steht in unserer Widerrufsbelehrung.

Freundliche Grüße
${shop}
`,
  };
}

export function renderPage({ shop, path, data = {}, errors = {}, message = '' }) {
  const field = (id, attrs) => `<label for="wr-${id}">${FIELDS[id][0]}</label>
<input id="wr-${id}" name="${id}" value="${esc(data[id] ?? '')}" ${attrs} required${errors[id] ? ` aria-invalid="true" aria-describedby="wr-${id}-err"` : ''}>
${errors[id] ? `<p class="err" id="wr-${id}-err">${esc(errors[id])}</p>` : ''}`;
  const failed = Object.keys(errors);
  const form = `<p>Hier widerrufen Sie Ihren Vertrag mit ${esc(shop)}. Eine Begründung ist nicht nötig.</p>
${failed.length ? `<div role="alert"><p><strong>Bitte prüfen Sie Ihre Angaben:</strong></p><ul>${failed.map((id) => `<li><a href="#wr-${id}">${esc(errors[id])}</a></li>`).join('')}</ul></div>` : ''}
<form action="${esc(path)}" method="post" novalidate>
${field('name', 'autocomplete="name"')}
${field('order', 'autocomplete="off"')}
${field('email', 'type="email" autocomplete="email"')}
<label for="wr-items">Welche Artikel? (freiwillig, leer = ganze Bestellung)</label>
<textarea id="wr-items" name="items" rows="3">${esc(data.items ?? '')}</textarea>
<div hidden><label for="wr-website">Bitte leer lassen</label><input id="wr-website" name="website" tabindex="-1" autocomplete="off"></div>
<button type="submit">Widerruf bestätigen</button>
</form>`;
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${failed.length ? 'Fehler: ' : ''}Vertrag widerrufen – ${esc(shop)}</title>
<style>
body{font:1rem/1.5 system-ui,sans-serif;color:#1a1a1a;background:#fff;margin:0}main{max-width:36rem;margin:0 auto;padding:1.5rem}
label{display:block;margin-top:1rem;font-weight:600}input,textarea{box-sizing:border-box;width:100%;min-height:44px;padding:.5rem;font:inherit;border:1px solid #595959}
button{margin-top:1.25rem;min-height:44px;padding:.5rem 1.25rem;font:inherit;font-weight:600;color:#fff;background:#1a56db;border:0}
.err{color:#b00020;margin:.25rem 0 0}:focus-visible{outline:3px solid #1a56db;outline-offset:2px}
</style></head><body><main><h1>Vertrag widerrufen</h1>
${message ? `<p role="status">${esc(message)}</p>` : form}
</main></body></html>`;
}

async function readBody(req) {
  if (req.body && typeof req.body === 'object') return req.body; // z. B. express.urlencoded()
  let raw = '';
  for await (const chunk of req) { raw += chunk; if (raw.length > 20000) throw Object.assign(new Error('zu groß'), { status: 413 }); }
  return Object.fromEntries(new URLSearchParams(raw));
}

/**
 * shop      Name des Shops
 * path      Adresse der Seite, Standard /widerruf
 * save      async (erklärung) => void   Speichern, bevor irgendetwas anderes passiert (Datenbank, Datei …)
 * sendMail  async ({ to, subject, text }) => void   Versand an den Kunden (nodemailer, API …)
 * limit     höchstens so viele Absendungen je IP und Stunde (0 = aus)
 */
export function createWithdrawHandler({ shop, path = '/widerruf', save, sendMail, limit = 10, clientIp = (req) => req.ip || req.socket?.remoteAddress, now = () => new Date() }) {
  if (!shop || typeof save !== 'function' || typeof sendMail !== 'function') throw new TypeError('shop, save und sendMail sind nötig');
  const hits = new Map();
  const tooMany = (ip) => {
    if (!limit) return false;
    const since = Date.now() - 3600000;
    for (const [k, v] of hits) if (v.at(-1) < since) hits.delete(k);
    const list = (hits.get(ip) || []).filter((t) => t > since);
    if (list.length >= limit) return true;
    hits.set(ip, [...list, Date.now()]);
    return false;
  };
  return async (req, res) => {
    const send = (status, opts) => {
      res.statusCode = status;
      res.setHeader('Content-Type', 'text/html; charset=utf-8');
      res.setHeader('Cache-Control', 'no-store');
      res.end(renderPage({ shop, path, ...opts }));
    };
    try {
      if (req.method === 'GET' || req.method === 'HEAD') return send(200, {});
      if (req.method !== 'POST') { res.setHeader('Allow', 'GET, HEAD, POST'); return send(405, {}); }
      const body = await readBody(req);
      const { data, errors } = parseDeclaration(body);
      if (Object.keys(errors).length) return send(422, { data, errors });
      const receivedAt = now(); // Zeitpunkt des Eingangs, Serverzeit
      // Honeypot und Limit verwerfen nichts: Die Erklärung wird immer gespeichert, nur die automatische Mail entfällt.
      const suspicious = Boolean(body.website) || tooMany(clientIp(req));
      await save({ ...data, receivedAt: receivedAt.toISOString(), suspicious });
      const { day, time } = formatReceived(receivedAt);
      let mailed = false;
      if (!suspicious) {
        try { await sendMail(confirmationMail(shop, data, receivedAt)); mailed = true; } catch (e) { console.error('Widerruf gespeichert, Eingangsbestätigung fehlgeschlagen:', e.message); }
      }
      return send(200, { message: `Ihr Widerruf ist am ${day} um ${time} Uhr eingegangen. ${mailed ? `Die Eingangsbestätigung ist unterwegs an ${data.email}.` : 'Die Eingangsbestätigung schicken wir Ihnen gesondert zu.'}` });
    } catch (e) {
      console.error('Widerruf nicht verarbeitet:', e.message);
      return send(e.status || 500, { message: 'Ihr Widerruf konnte gerade nicht gespeichert werden. Bitte versuchen Sie es erneut oder schreiben Sie uns eine E-Mail.' });
    }
  };
}

// Widerrufsfunktion nach § 356a BGB für Node.js (ab 20), ohne Abhängigkeiten.
// node:http und Express: app.all('/widerruf', createWithdrawHandler({ … }))
// Next.js, Hono, Astro, SvelteKit, Bun, Deno (Request/Response): export const { GET, POST } = createWithdrawRoute({ … })
// Technische Vorlage ohne Gewähr, keine Rechtsberatung. MIT-Lizenz, https://github.com/bfsgradar/widerrufsbutton

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const line = (v, max) => String(v ?? '').replace(/[\u0000-\u001f\u007f]+/g, ' ').trim().slice(0, max);
const text = (v, max) => String(v ?? '').replace(/\r\n?/g, '\n').replace(/[\u0000-\u0009\u000b-\u001f\u007f]+/g, ' ').trim().slice(0, max);

// Alle Texte lassen sich einzeln überschreiben: createWithdrawHandler({ …, texts: { h1: '…' } })
export const TEXTS = {
  de: {
    title: 'Vertrag widerrufen', button: 'Widerruf bestätigen', errorPrefix: 'Fehler: ',
    intro: (shop) => `Hier widerrufen Sie Ihren Vertrag mit ${shop}. Eine Begründung ist nicht nötig.`,
    check: 'Bitte prüfen Sie Ihre Angaben:',
    name: 'Ihr Name (Pflicht)', nameError: 'Bitte geben Sie Ihren Namen ein.',
    order: 'Bestellnummer (Pflicht)', orderError: 'Bitte geben Sie Ihre Bestellnummer ein.',
    email: 'E-Mail für die Eingangsbestätigung (Pflicht)', emailError: 'Bitte geben Sie eine gültige E-Mail-Adresse ein, z. B. name@beispiel.de.',
    items: 'Welche Artikel? (freiwillig, leer = ganze Bestellung)', leaveEmpty: 'Bitte leer lassen',
    received: ({ day, time }) => `Ihr Widerruf ist am ${day} um ${time} Uhr eingegangen.`,
    mailSent: (email) => `Die Eingangsbestätigung ist unterwegs an ${email}.`, mailLater: 'Die Eingangsbestätigung schicken wir Ihnen gesondert zu.',
    failed: 'Ihr Widerruf konnte gerade nicht gespeichert werden. Bitte versuchen Sie es erneut oder schreiben Sie uns eine E-Mail.',
    mailSubject: (data) => `Eingangsbestätigung Ihres Widerrufs – Bestellnummer ${data.order}`,
    mailText: ({ shop, data, day, time }) => `Guten Tag ${data.name},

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
  },
  en: {
    title: 'Withdraw from contract', button: 'Confirm withdrawal', errorPrefix: 'Error: ',
    intro: (shop) => `Use this form to withdraw from your contract with ${shop}. You do not have to give a reason.`,
    check: 'Please check your details:',
    name: 'Your name (required)', nameError: 'Please enter your name.',
    order: 'Order or contract number (required)', orderError: 'Please enter your order or contract number.',
    email: 'Email for the acknowledgement of receipt (required)', emailError: 'Please enter a valid email address, e.g. name@example.com.',
    items: 'What are you withdrawing from? (optional, empty = entire contract)', leaveEmpty: 'Please leave empty',
    received: ({ day, time, zone }) => `We received your withdrawal on ${day} at ${time} (${zone}).`,
    mailSent: (email) => `The acknowledgement of receipt is on its way to ${email}.`, mailLater: 'We will send you the acknowledgement of receipt separately.',
    failed: 'We could not save your withdrawal. Please try again or send us an email.',
    mailSubject: (data) => `Acknowledgement of your withdrawal – ${data.order}`,
    mailText: ({ shop, data, day, time, zone }) => `Hello ${data.name},

We received your withdrawal on ${day} at ${time} (${zone}).

Content of your statement:
- Name: ${data.name}
- Order or contract number: ${data.order}
- Email: ${data.email}
- Scope: ${data.items || 'entire contract'}

Our withdrawal policy explains the next steps.

Kind regards
${shop}
`,
  },
};

export function parseDeclaration(body = {}, t = TEXTS.de) {
  const data = { name: line(body.name, 100), order: line(body.order, 60), email: line(body.email, 200), items: text(body.items, 1000) };
  const errors = {};
  if (!data.name) errors.name = t.nameError;
  if (!data.order) errors.order = t.orderError;
  if (!/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:".]{2,}$/.test(data.email)) errors.email = t.emailError;
  return { data, errors };
}

export function formatReceived(date, lang = 'de', timeZone = 'Europe/Berlin') {
  const part = (o, l = lang === 'de' ? 'de-DE' : 'en-GB') => new Intl.DateTimeFormat(l, { timeZone, ...o });
  return {
    day: part({ day: '2-digit', month: lang === 'de' ? '2-digit' : 'long', year: 'numeric' }).format(date),
    time: part({ hour: '2-digit', minute: '2-digit' }).format(date),
    ...(lang === 'de' ? {} : { zone: part({ timeZoneName: 'short' }).formatToParts(date).find((x) => x.type === 'timeZoneName').value }),
  };
}

export function confirmationMail(shop, data, receivedAt, { lang = 'de', timeZone, t = TEXTS[lang] } = {}) {
  return { to: data.email, subject: t.mailSubject(data), text: t.mailText({ shop, data, ...formatReceived(receivedAt, lang, timeZone) }) };
}

const STYLE = `body{font:1rem/1.5 system-ui,sans-serif;color:#1a1a1a;background:#fff;margin:0}main{max-width:36rem;margin:0 auto;padding:1.5rem}
label{display:block;margin-top:1rem;font-weight:600}input,textarea{box-sizing:border-box;width:100%;min-height:44px;padding:.5rem;font:inherit;border:1px solid #595959}
button{margin-top:1.25rem;min-height:44px;padding:.5rem 1.25rem;font:inherit;font-weight:600;color:#fff;background:#1a56db;border:0}
.err{color:#b00020;margin:.25rem 0 0}:focus-visible{outline:3px solid #1a56db;outline-offset:2px}`;

export function renderPage({ shop, path, data = {}, errors = {}, message = '', lang = 'de', t = TEXTS[lang], layout }) {
  const field = (id, attrs) => `<label for="wr-${id}">${esc(t[id])}</label>
<input id="wr-${id}" name="${id}" value="${esc(data[id] ?? '')}" ${attrs} required${errors[id] ? ` aria-invalid="true" aria-describedby="wr-${id}-err"` : ''}>
${errors[id] ? `<p class="err" id="wr-${id}-err">${esc(errors[id])}</p>` : ''}`;
  const failed = Object.keys(errors);
  const form = `<p>${esc(t.intro(shop))}</p>
${failed.length ? `<div role="alert"><p><strong>${esc(t.check)}</strong></p><ul>${failed.map((id) => `<li><a href="#wr-${id}">${esc(errors[id])}</a></li>`).join('')}</ul></div>` : ''}
<form action="${esc(path)}" method="post" novalidate>
${field('name', 'autocomplete="name"')}
${field('order', 'autocomplete="off"')}
${field('email', 'type="email" autocomplete="email"')}
<label for="wr-items">${esc(t.items)}</label>
<textarea id="wr-items" name="items" rows="3">${esc(data.items ?? '')}</textarea>
<div hidden><label for="wr-website">${esc(t.leaveEmpty)}</label><input id="wr-website" name="website" tabindex="-1" autocomplete="off"></div>
<button type="submit">${esc(t.button)}</button>
</form>`;
  const title = `${failed.length ? t.errorPrefix : ''}${t.title} – ${shop}`;
  const content = `<h1>${esc(t.title)}</h1>
${message ? `<p role="status">${esc(message)}</p>` : form}`;
  if (layout) return layout({ title: esc(title), content, lang });
  return `<!doctype html>
<html lang="${esc(lang)}"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
${STYLE}
</style></head><body><main>${content}
</main></body></html>`;
}

const tooLarge = () => Object.assign(new Error('zu groß'), { status: 413 });
async function collect(chunks) {
  const decoder = new TextDecoder(); let raw = '';
  for await (const chunk of chunks) { raw += typeof chunk === 'string' ? chunk : decoder.decode(chunk, { stream: true }); if (raw.length > 20000) throw tooLarge(); }
  return Object.fromEntries(new URLSearchParams(raw + decoder.decode()));
}

function createLimit(limit) {
  const hits = new Map();
  return (ip) => {
    if (!limit || !ip) return false; // ohne Adresse kein Limit, sonst zählten alle Kunden als einer
    const since = Date.now() - 3600000;
    for (const [k, v] of hits) if (v.at(-1) < since) hits.delete(k);
    const list = (hits.get(ip) || []).filter((x) => x > since);
    if (list.length >= limit) return true;
    hits.set(ip, [...list, Date.now()]);
    return false;
  };
}

const nodeIp = (req) => req.ip || req.socket?.remoteAddress;
const nodeHandler = (core, clientIp) => async (req, res) => {
  const r = await core(req.method, () => (req.body && typeof req.body === 'object' ? req.body : collect(req)), () => clientIp(req)); // req.body: z. B. express.urlencoded()
  res.statusCode = r.status;
  for (const [k, v] of Object.entries(r.headers)) res.setHeader(k, v);
  res.end(r.html);
};
const webIp = (request) => request.headers.get('x-real-ip') || request.headers.get('x-forwarded-for')?.split(',')[0].trim();
const webRoute = (core, clientIp) => {
  const handler = async (request) => {
    const r = await core(request.method, () => collect(request.body ?? []), () => clientIp(request));
    return new Response(request.method === 'HEAD' ? null : r.html, { status: r.status, headers: r.headers });
  };
  return { GET: handler, POST: handler, handler };
};

function createCore({ shop, path = '/widerruf', save, sendMail, onMailError, limit = 10, lang = 'de', texts = {}, timeZone = 'Europe/Berlin', layout, now = () => new Date() }) {
  if (!shop || typeof save !== 'function' || typeof sendMail !== 'function') throw new TypeError('shop, save und sendMail sind nötig');
  if (!TEXTS[lang]) throw new TypeError(`lang: nur ${Object.keys(TEXTS).join(' oder ')}, andere Sprachen über texts`);
  const t = { ...TEXTS[lang], ...texts };
  const tooMany = createLimit(limit);
  const page = (status, opts = {}, headers = {}) => ({
    status, html: renderPage({ shop, path, lang, t, layout, ...opts }),
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
  return async (method, getBody, getIp) => {
    try {
      if (method === 'GET' || method === 'HEAD') return page(200);
      if (method !== 'POST') return page(405, {}, { Allow: 'GET, HEAD, POST' });
      const body = await getBody();
      const { data, errors } = parseDeclaration(body, t);
      if (Object.keys(errors).length) return page(422, { data, errors });
      const receivedAt = now(); // Zeitpunkt des Eingangs, Serverzeit
      // Honeypot und Limit verwerfen nichts: Die Erklärung wird immer gespeichert, nur die automatische Mail entfällt.
      const suspicious = Boolean(body.website) || tooMany(getIp());
      const declaration = { ...data, receivedAt: receivedAt.toISOString(), suspicious };
      await save(declaration);
      let mailed = false;
      if (!suspicious) {
        try { await sendMail(confirmationMail(shop, data, receivedAt, { lang, timeZone, t })); mailed = true; } catch (e) {
          console.error('Widerruf gespeichert, Eingangsbestätigung fehlgeschlagen:', e.message);
          try { await onMailError?.(declaration, e); } catch (e2) { console.error('onMailError fehlgeschlagen:', e2.message); }
        }
      }
      return page(200, { message: `${t.received(formatReceived(receivedAt, lang, timeZone))} ${mailed ? t.mailSent(data.email) : t.mailLater}` });
    } catch (e) {
      console.error('Widerruf nicht verarbeitet:', e.message);
      return page(e.status || 500, { message: t.failed });
    }
  };
}

/**
 * Für node:http und Express.
 * shop      Name des Shops
 * path      Adresse der Seite, Standard /widerruf
 * save      async (erklärung) => void   Speichern, bevor irgendetwas anderes passiert (Datenbank, Datei …)
 * sendMail  async ({ to, subject, text }) => void   Versand an den Kunden (nodemailer, API …)
 * onMailError  async (erklärung, fehler) => void   freiwillig: Fall vormerken oder Team benachrichtigen, wenn die Mail scheitert
 * limit     höchstens so viele automatische Mails je IP und Stunde (0 = aus)
 * lang      'de' (Standard) oder 'en'; einzelne Texte über texts überschreiben
 * layout    ({ title, content, lang }) => html   eigenes Seitengerüst; title und content sind bereits maskiert
 */
export function createWithdrawHandler({ clientIp = nodeIp, ...options }) {
  return nodeHandler(createCore(options), clientIp);
}

/**
 * Dasselbe für Request/Response: Next.js (App Router), Hono, Astro, SvelteKit, Bun, Deno.
 * clientIp liest Kopfzeilen Ihres Hosters; ist keine davon gesetzt, entfällt das Limit.
 */
export function createWithdrawRoute({ clientIp = webIp, ...options }) {
  return webRoute(createCore(options), clientIp);
}

/** Nur für kuendigung.mjs, keine öffentliche Schnittstelle. */
export const intern = { esc, line, text, STYLE, createLimit, nodeIp, nodeHandler, webIp, webRoute };

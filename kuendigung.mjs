// Kündigungsbutton nach § 312k BGB für Node.js (ab 20), braucht nur widerruf.mjs aus demselben Ordner.
// Next.js, Hono …: export const { GET, POST } = createCancelRoute({ … })   ·   Express: app.all('/kuendigen', createCancelHandler({ … }))
// Technische Vorlage ohne Gewähr, keine Rechtsberatung. MIT-Lizenz, https://github.com/bfsgradar/widerrufsbutton
import { formatReceived, intern } from './widerruf.mjs';

const { esc, line, text, STYLE, createLimit, nodeIp, nodeHandler, webIp, webRoute } = intern;

// Alle Texte lassen sich einzeln überschreiben: createCancelRoute({ …, texts: { contract: '…' } })
export const CANCEL_TEXTS = {
  title: 'Verträge hier kündigen', button: 'jetzt kündigen', errorPrefix: 'Fehler: ',
  intro: (company) => `Hier kündigen Sie Ihren Vertrag mit ${company}. Ein Kundenkonto brauchen Sie dafür nicht.`,
  check: 'Bitte prüfen Sie Ihre Angaben:',
  kind: 'Art der Kündigung', ordinary: 'Ordentliche Kündigung (mit Kündigungsfrist)', extraordinary: 'Außerordentliche Kündigung (aus wichtigem Grund)',
  reason: 'Kündigungsgrund (nur bei außerordentlicher Kündigung)',
  name: 'Ihr Name (Pflicht)', nameError: 'Bitte geben Sie Ihren Namen ein.',
  contract: 'Welcher Vertrag? Vertragsnummer oder Bezeichnung (Pflicht)', contractError: 'Bitte geben Sie an, welchen Vertrag Sie kündigen.',
  customer: 'Kundennummer oder Anschrift, damit wir Sie zuordnen können (freiwillig)',
  end: 'Kündigen zum (freiwillig, TT.MM.JJJJ, leer = nächstmöglicher Zeitpunkt)', endError: 'Bitte geben Sie das Datum so ein: 31.01.2027. Oder lassen Sie das Feld leer.',
  email: 'E-Mail für die Kündigungsbestätigung (Pflicht)', emailError: 'Bitte geben Sie eine gültige E-Mail-Adresse ein, z. B. name@beispiel.de.',
  leaveEmpty: 'Bitte leer lassen', earliest: 'nächstmöglicher Zeitpunkt',
  received: ({ day, time }) => `Ihre Kündigung ist am ${day} um ${time} Uhr eingegangen.`,
  mailSent: (email) => `Die Bestätigung ist unterwegs an ${email}.`, mailLater: 'Die Bestätigung schicken wir Ihnen gesondert zu.',
  yours: 'Ihre Kündigungserklärung', download: 'Kündigungserklärung speichern (Textdatei)', filename: 'kuendigung.txt',
  failed: 'Ihre Kündigung konnte gerade nicht gespeichert werden. Bitte versuchen Sie es erneut oder schreiben Sie uns eine E-Mail.',
  mailSubject: (data) => `Bestätigung Ihrer Kündigung – ${data.contract}`,
  mailText: ({ company, data, day, time, end, declaration }) => `Guten Tag ${data.name},

Ihre Kündigung ist am ${day} um ${time} Uhr bei uns eingegangen.
Das Vertragsverhältnis soll enden: ${end}

${declaration}

Freundliche Grüße
${company}
`,
};

const validDate = (v) => {
  const m = /^(\d{1,2})\.(\d{1,2})\.(\d{4})$/.exec(v); if (!m) return null;
  const [d, mo, y] = [m[1], m[2], m[3]].map(Number); const x = new Date(Date.UTC(y, mo - 1, d));
  return x.getUTCFullYear() === y && x.getUTCMonth() === mo - 1 && x.getUTCDate() === d ? `${String(d).padStart(2, '0')}.${String(mo).padStart(2, '0')}.${y}` : null;
};

export function parseCancellation(body = {}, t = CANCEL_TEXTS) {
  const data = {
    kind: body.kind === 'extraordinary' ? 'extraordinary' : 'ordinary', reason: text(body.reason, 2000), name: line(body.name, 100),
    contract: line(body.contract, 120), customer: line(body.customer, 200), end: line(body.end, 20), email: line(body.email, 200),
  };
  const errors = {};
  if (!data.name) errors.name = t.nameError;
  if (!data.contract) errors.contract = t.contractError;
  if (data.end) { const d = validDate(data.end); if (d) data.end = d; else errors.end = t.endError; }
  if (!/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:".]{2,}$/.test(data.email)) errors.email = t.emailError;
  return { data, errors };
}

/** Wortlaut der Erklärung mit Datum und Uhrzeit, für Seite, Datei und Mail (§ 312k Abs. 3 und 4 BGB). */
export function declarationText({ company, data, day, time, end }, t = CANCEL_TEXTS) {
  return [
    `Kündigungserklärung an ${company}`,
    `Abgegeben am ${day} um ${time} Uhr über die Schaltfläche „${t.button}“`,
    `- Art der Kündigung: ${data.kind === 'extraordinary' ? 'außerordentlich' : 'ordentlich'}`,
    data.reason && `- Kündigungsgrund: ${data.reason}`,
    `- Name: ${data.name}`, `- Vertrag: ${data.contract}`, data.customer && `- Kundennummer oder Anschrift: ${data.customer}`,
    `- Kündigung zum: ${data.end || end}`, `- E-Mail: ${data.email}`,
  ].filter(Boolean).join('\n');
}

function renderCancelPage({ company, path, data = {}, errors = {}, message = '', declaration = '', t, layout }) {
  const err = (id) => (errors[id] ? `\n<p class="err" id="kb-${id}-err">${esc(errors[id])}</p>` : '');
  const field = (id, attrs = '') => `<label for="kb-${id}">${esc(t[id])}</label>
<input id="kb-${id}" name="${id}" value="${esc(data[id] ?? '')}" ${attrs}${errors[id] ? ` aria-invalid="true" aria-describedby="kb-${id}-err"` : ''}>${err(id)}`;
  const radio = (v) => `<div class="opt"><input id="kb-${v}" name="kind" type="radio" value="${v}"${(data.kind || 'ordinary') === v ? ' checked' : ''}><label for="kb-${v}">${esc(t[v])}</label></div>`;
  const failed = Object.keys(errors);
  const title = `${failed.length ? t.errorPrefix : ''}${t.title} – ${company}`;
  // Nach dem Klick auf „Verträge hier kündigen“ sind nur die gesetzlichen Angaben erlaubt, keine Angebote (BGH, 16.07.2026, I ZR 200/25).
  const content = `<h1>${esc(t.title)}</h1>
${message ? `<p role="status">${esc(message)}</p>
${declaration ? `<h2>${esc(t.yours)}</h2>
<p class="decl">${esc(declaration)}</p>
<p><a download="${esc(t.filename)}" href="data:text/plain;charset=utf-8,${encodeURIComponent(`\ufeff${declaration}\n`)}">${esc(t.download)}</a></p>` : ''}` : `<p>${esc(t.intro(company))}</p>
${failed.length ? `<div role="alert"><p><strong>${esc(t.check)}</strong></p><ul>${failed.map((id) => `<li><a href="#kb-${id}">${esc(errors[id])}</a></li>`).join('')}</ul></div>` : ''}
<form action="${esc(path)}" method="post" novalidate>
<fieldset><legend>${esc(t.kind)}</legend>
${radio('ordinary')}
${radio('extraordinary')}
</fieldset>
<label for="kb-reason">${esc(t.reason)}</label>
<textarea id="kb-reason" name="reason" rows="3">${esc(data.reason ?? '')}</textarea>
${field('name', 'autocomplete="name" required')}
${field('contract', 'autocomplete="off" required')}
${field('customer', 'autocomplete="off"')}
${field('end', 'autocomplete="off"')}
${field('email', 'type="email" autocomplete="email" required')}
<div hidden><label for="kb-website">${esc(t.leaveEmpty)}</label><input id="kb-website" name="website" tabindex="-1" autocomplete="off"></div>
<button type="submit">${esc(t.button)}</button>
</form>`}`;
  if (layout) return layout({ title: esc(title), content, lang: 'de' });
  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<style>
${STYLE}
fieldset{border:0;margin:1rem 0 0;padding:0}legend{font-weight:600;padding:0}.opt{display:flex;gap:.5rem;align-items:center;min-height:44px}.opt input{width:1.5rem;height:1.5rem;min-height:0;flex:none;margin:0}.opt label{margin:0;font-weight:400}
.decl{white-space:pre-line;overflow-wrap:anywhere;border:1px solid #595959;padding:1rem}a{color:#1a56db}
</style></head><body><main>${content}
</main></body></html>`;
}

function createCancelCore({ company, path = '/kuendigen', save, sendMail, onMailError, endDate, limit = 10, texts = {}, timeZone = 'Europe/Berlin', layout, now = () => new Date() }) {
  if (!company || typeof save !== 'function' || typeof sendMail !== 'function') throw new TypeError('company, save und sendMail sind nötig');
  const t = { ...CANCEL_TEXTS, ...texts };
  const tooMany = createLimit(limit);
  const page = (status, opts = {}, headers = {}) => ({
    status, html: renderCancelPage({ company, path, t, layout, ...opts }),
    headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', ...headers },
  });
  return async (method, getBody, getIp) => {
    try {
      if (method === 'GET' || method === 'HEAD') return page(200);
      if (method !== 'POST') return page(405, {}, { Allow: 'GET, HEAD, POST' });
      const body = await getBody();
      const { data, errors } = parseCancellation(body, t);
      if (Object.keys(errors).length) return page(422, { data, errors });
      const receivedAt = now();
      const suspicious = Boolean(body.website) || tooMany(getIp()); // gespeichert wird immer, nur die automatische Mail entfällt
      const stored = { ...data, receivedAt: receivedAt.toISOString(), suspicious };
      await save(stored);
      const at = formatReceived(receivedAt, 'de', timeZone);
      const declaration = declarationText({ company, data, ...at, end: t.earliest }, t);
      let mailed = false;
      if (!suspicious) {
        try {
          let end = data.end || t.earliest;
          // Ein Fehler beim Nachschlagen des Vertragsendes darf die Bestätigung nicht verhindern
          try { end = (await endDate?.(stored)) || end; } catch (e) { console.error('endDate fehlgeschlagen:', e.message); }
          await sendMail({ to: data.email, subject: t.mailSubject(data), text: t.mailText({ company, data, ...at, end, declaration }) });
          mailed = true;
        } catch (e) {
          console.error('Kündigung gespeichert, Bestätigung fehlgeschlagen:', e.message);
          try { await onMailError?.(stored, e); } catch (e2) { console.error('onMailError fehlgeschlagen:', e2.message); }
        }
      }
      return page(200, { message: `${t.received(at)} ${mailed ? t.mailSent(data.email) : t.mailLater}`, declaration });
    } catch (e) {
      console.error('Kündigung nicht verarbeitet:', e.message);
      return page(e.status || 500, { message: t.failed });
    }
  };
}

/**
 * company   Name des Anbieters
 * path      Adresse der Seite, Standard /kuendigen
 * save      async (kündigung) => void   Speichern, bevor irgendetwas anderes passiert
 * sendMail  async ({ to, subject, text }) => void
 * endDate   async (kündigung) => string | undefined   freiwillig: Vertragsende aus Ihrer Datenbank für die Bestätigung, z. B. „31.01.2027“
 * onMailError, limit, texts, timeZone, layout, clientIp   wie in widerruf.mjs
 */
export function createCancelHandler({ clientIp = nodeIp, ...options }) { return nodeHandler(createCancelCore(options), clientIp); }

/** Next.js (App Router), Hono, Astro, SvelteKit, Bun, Deno */
export function createCancelRoute({ clientIp = webIp, ...options }) { return webRoute(createCancelCore(options), clientIp); }

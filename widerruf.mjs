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
  // Übersetzungen mit KI erstellt, nicht von Muttersprachlern geprüft: vor dem Einsatz gegenlesen lassen. Button nach dem Wortlaut der Richtlinie (labels.json).
  fr: {
    title: 'Renoncer au contrat', button: 'Confirmer la rétractation', errorPrefix: 'Erreur : ',
    intro: (shop) => `Ce formulaire vous permet de vous rétracter de votre contrat avec ${shop}. Vous n’avez pas à indiquer de motif.`,
    check: 'Veuillez vérifier vos informations :',
    name: 'Votre nom (obligatoire)', nameError: 'Veuillez saisir votre nom.',
    order: 'Numéro de commande ou de contrat (obligatoire)', orderError: 'Veuillez saisir votre numéro de commande ou de contrat.',
    email: 'E-mail pour l’accusé de réception (obligatoire)', emailError: 'Veuillez saisir une adresse e-mail valide, par exemple nom@example.com.',
    items: 'Quels articles ? (facultatif, vide = tout le contrat)', leaveEmpty: 'Laissez ce champ vide',
    received: ({ day, time, zone }) => `Nous avons reçu votre rétractation le ${day} à ${time} (${zone}).`,
    mailSent: (email) => `L’accusé de réception est en route vers ${email}.`, mailLater: 'Nous vous enverrons l’accusé de réception séparément.',
    failed: 'Votre rétractation n’a pas pu être enregistrée. Veuillez réessayer ou nous écrire par e-mail.',
    mailSubject: (data) => `Accusé de réception de votre rétractation – ${data.order}`,
    mailText: ({ shop, data, day, time, zone }) => `Bonjour ${data.name},

Nous avons reçu votre rétractation le ${day} à ${time} (${zone}).

Contenu de votre déclaration :
- Nom : ${data.name}
- Numéro de commande ou de contrat : ${data.order}
- E-mail : ${data.email}
- Articles : ${data.items || 'tout le contrat'}

Nos informations sur le droit de rétractation expliquent la suite.

Cordialement
${shop}
`,
  },
  nl: {
    title: 'Overeenkomst herroepen', button: 'Herroeping bevestigen', errorPrefix: 'Fout: ',
    intro: (shop) => `Met dit formulier herroept u uw overeenkomst met ${shop}. U hoeft geen reden op te geven.`,
    check: 'Controleer uw gegevens:',
    name: 'Uw naam (verplicht)', nameError: 'Vul uw naam in.',
    order: 'Bestel- of contractnummer (verplicht)', orderError: 'Vul uw bestel- of contractnummer in.',
    email: 'E-mailadres voor de ontvangstbevestiging (verplicht)', emailError: 'Vul een geldig e-mailadres in, bijvoorbeeld naam@example.com.',
    items: 'Welke artikelen? (optioneel, leeg = hele overeenkomst)', leaveEmpty: 'Laat dit veld leeg',
    received: ({ day, time, zone }) => `Wij hebben uw herroeping ontvangen op ${day} om ${time} uur (${zone}).`,
    mailSent: (email) => `De ontvangstbevestiging is onderweg naar ${email}.`, mailLater: 'Wij sturen u de ontvangstbevestiging apart toe.',
    failed: 'Uw herroeping kon niet worden opgeslagen. Probeer het opnieuw of stuur ons een e-mail.',
    mailSubject: (data) => `Ontvangstbevestiging van uw herroeping – ${data.order}`,
    mailText: ({ shop, data, day, time, zone }) => `Beste ${data.name},

Wij hebben uw herroeping ontvangen op ${day} om ${time} uur (${zone}).

Inhoud van uw verklaring:
- Naam: ${data.name}
- Bestel- of contractnummer: ${data.order}
- E-mail: ${data.email}
- Artikelen: ${data.items || 'hele overeenkomst'}

In onze informatie over het herroepingsrecht leest u hoe het verdergaat.

Met vriendelijke groet
${shop}
`,
  },
  it: {
    title: 'Recedere dal contratto', button: 'Conferma recesso', errorPrefix: 'Errore: ',
    intro: (shop) => `Con questo modulo può recedere dal contratto con ${shop}. Non è necessario indicare un motivo.`,
    check: 'Verifichi i dati inseriti:',
    name: 'Nome e cognome (obbligatorio)', nameError: 'Inserisca nome e cognome.',
    order: 'Numero d’ordine o di contratto (obbligatorio)', orderError: 'Inserisca il numero d’ordine o di contratto.',
    email: 'E-mail per la conferma di ricezione (obbligatorio)', emailError: 'Inserisca un indirizzo e-mail valido, ad esempio nome@example.com.',
    items: 'Quali articoli? (facoltativo, vuoto = intero contratto)', leaveEmpty: 'Lasciare vuoto',
    received: ({ day, time, zone }) => `Abbiamo ricevuto il suo recesso in data ${day} alle ore ${time} (${zone}).`,
    mailSent: (email) => `La conferma di ricezione è in arrivo a ${email}.`, mailLater: 'Le invieremo la conferma di ricezione separatamente.',
    failed: 'Non è stato possibile salvare il recesso. Riprovi o ci scriva un’e-mail.',
    mailSubject: (data) => `Conferma di ricezione del recesso – ${data.order}`,
    mailText: ({ shop, data, day, time, zone }) => `Gentile ${data.name},

Abbiamo ricevuto il suo recesso in data ${day} alle ore ${time} (${zone}).

Contenuto della sua dichiarazione:
- Nome: ${data.name}
- Numero d’ordine o di contratto: ${data.order}
- E-mail: ${data.email}
- Articoli: ${data.items || 'intero contratto'}

Le nostre informazioni sul diritto di recesso spiegano i passi successivi.

Cordiali saluti
${shop}
`,
  },
  es: {
    title: 'Desistir del contrato', button: 'Confirmar desistimiento', errorPrefix: 'Error: ',
    intro: (shop) => `Con este formulario puede desistir de su contrato con ${shop}. No es necesario indicar ningún motivo.`,
    check: 'Revise sus datos:',
    name: 'Nombre y apellidos (obligatorio)', nameError: 'Introduzca su nombre y apellidos.',
    order: 'Número de pedido o de contrato (obligatorio)', orderError: 'Introduzca su número de pedido o de contrato.',
    email: 'Correo electrónico para el acuse de recibo (obligatorio)', emailError: 'Introduzca un correo electrónico válido, por ejemplo, nombre@example.com.',
    items: '¿Qué artículos? (opcional, vacío = todo el contrato)', leaveEmpty: 'Déjelo vacío',
    received: ({ day, time, zone }) => `Hemos recibido su desistimiento el ${day} a las ${time} (${zone}).`,
    mailSent: (email) => `El acuse de recibo está en camino a ${email}.`, mailLater: 'Le enviaremos el acuse de recibo por separado.',
    failed: 'No hemos podido guardar su desistimiento. Inténtelo de nuevo o escríbanos un correo electrónico.',
    mailSubject: (data) => `Acuse de recibo de su desistimiento – ${data.order}`,
    mailText: ({ shop, data, day, time, zone }) => `Hola, ${data.name}:

Hemos recibido su desistimiento el ${day} a las ${time} (${zone}).

Contenido de su declaración:
- Nombre: ${data.name}
- Número de pedido o de contrato: ${data.order}
- Correo electrónico: ${data.email}
- Artículos: ${data.items || 'todo el contrato'}

Nuestra información sobre el derecho de desistimiento explica los próximos pasos.

Atentamente
${shop}
`,
  },
  pl: {
    title: 'Odstąp od umowy', button: 'Potwierdź odstąpienie od umowy', errorPrefix: 'Błąd: ',
    intro: (shop) => `Za pomocą tego formularza można odstąpić od umowy zawartej z ${shop}. Nie trzeba podawać przyczyny.`,
    check: 'Proszę sprawdzić dane:',
    name: 'Imię i nazwisko (wymagane)', nameError: 'Proszę podać imię i nazwisko.',
    order: 'Numer zamówienia lub umowy (wymagane)', orderError: 'Proszę podać numer zamówienia lub umowy.',
    email: 'E-mail do potwierdzenia otrzymania (wymagane)', emailError: 'Proszę podać prawidłowy adres e-mail, na przykład nazwa@example.com.',
    items: 'Których produktów dotyczy odstąpienie? (opcjonalnie, puste = cała umowa)', leaveEmpty: 'Proszę zostawić puste',
    received: ({ day, time, zone }) => `Otrzymaliśmy oświadczenie o odstąpieniu od umowy: ${day}, godz. ${time} (${zone}).`,
    mailSent: (email) => `Potwierdzenie otrzymania zostało wysłane na adres ${email}.`, mailLater: 'Potwierdzenie otrzymania wyślemy osobno.',
    failed: 'Nie udało się zapisać oświadczenia. Proszę spróbować ponownie lub napisać do nas e-mail.',
    mailSubject: (data) => `Potwierdzenie otrzymania odstąpienia od umowy – ${data.order}`,
    mailText: ({ shop, data, day, time, zone }) => `Dzień dobry,

Otrzymaliśmy oświadczenie o odstąpieniu od umowy: ${day}, godz. ${time} (${zone}).

Treść oświadczenia:
- Imię i nazwisko: ${data.name}
- Numer zamówienia lub umowy: ${data.order}
- E-mail: ${data.email}
- Produkty: ${data.items || 'cała umowa'}

Dalsze kroki opisujemy w pouczeniu o prawie odstąpienia od umowy.

Z poważaniem
${shop}
`,
  },
};
const LOCALE = { de: 'de-DE', en: 'en-GB', fr: 'fr-FR', nl: 'nl-NL', it: 'it-IT', es: 'es-ES', pl: 'pl-PL' };

export function parseDeclaration(body = {}, t = TEXTS.de) {
  const data = { name: line(body.name, 100), order: line(body.order, 60), email: line(body.email, 200), items: text(body.items, 1000) };
  const errors = {};
  if (!data.name) errors.name = t.nameError;
  if (!data.order) errors.order = t.orderError;
  if (!/^[^\s@<>,;:"]+@[^\s@<>,;:"]+\.[^\s@<>,;:".]{2,}$/.test(data.email)) errors.email = t.emailError;
  return { data, errors };
}

export function formatReceived(date, lang = 'de', timeZone = 'Europe/Berlin') {
  const part = (o, l = LOCALE[lang] ?? 'en-GB') => new Intl.DateTimeFormat(l, { timeZone, ...o });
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
  if (!TEXTS[lang]) throw new TypeError(`lang: nur ${Object.keys(TEXTS).join(', ')}, andere Sprachen über texts`);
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
 * lang      'de' (Standard), 'en', 'fr', 'nl', 'it', 'es' oder 'pl'; einzelne Texte über texts überschreiben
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

export interface Declaration { name: string; order: string; email: string; items: string }
export interface StoredDeclaration extends Declaration { /** ISO 8601, Serverzeit */ receivedAt: string; /** true: Bitte von Hand prüfen und bestätigen, es ging keine Mail hinaus */ suspicious: boolean }
export interface Mail { to: string; subject: string; text: string }
export type Lang = 'de' | 'en' | 'fr' | 'nl' | 'it' | 'es' | 'pl';
export interface Received { day: string; time: string; zone?: string }
export interface Texts {
  title: string; button: string; errorPrefix: string; intro: (shop: string) => string; check: string;
  name: string; nameError: string; order: string; orderError: string; email: string; emailError: string;
  items: string; leaveEmpty: string; received: (at: Received) => string; mailSent: (email: string) => string; mailLater: string; failed: string;
  mailSubject: (data: Declaration) => string; mailText: (p: Received & { shop: string; data: Declaration }) => string;
}
export interface Options {
  shop: string;
  /** Adresse der Seite, Standard /widerruf */
  path?: string;
  /** Läuft vor dem Mailversand. Fehler werfen lassen, dann sieht der Kunde keine falsche Bestätigung. */
  save: (declaration: StoredDeclaration) => unknown;
  sendMail: (mail: Mail) => unknown;
  /** Freiwillig: Die Mail ist gescheitert, der Widerruf ist gespeichert. Fall vormerken oder Team benachrichtigen. */
  onMailError?: (declaration: StoredDeclaration, error: unknown) => unknown;
  /** Automatische Mails je IP und Stunde, Standard 10, 0 = aus */
  limit?: number;
  lang?: Lang;
  texts?: Partial<Texts>;
  /** Standard Europe/Berlin */
  timeZone?: string;
  /** Eigenes Seitengerüst; title und content sind bereits maskiert */
  layout?: (p: { title: string; content: string; lang: Lang }) => string;
  now?: () => Date;
}
export const TEXTS: Record<Lang, Texts>;
export function parseDeclaration(body?: Record<string, unknown>, t?: Texts): { data: Declaration; errors: Partial<Record<'name' | 'order' | 'email', string>> };
export function formatReceived(date: Date, lang?: Lang, timeZone?: string): Received;
export function confirmationMail(shop: string, data: Declaration, receivedAt: Date, o?: { lang?: Lang; timeZone?: string; t?: Texts }): Mail;
export function renderPage(p: { shop: string; path: string; data?: Partial<Declaration>; errors?: Partial<Record<'name' | 'order' | 'email', string>>; message?: string; lang?: Lang; t?: Texts; layout?: Options['layout'] }): string;
/** node:http und Express */
export function createWithdrawHandler(o: Options & { clientIp?: (req: any) => string | undefined }): (req: any, res: any) => Promise<void>;
/** Next.js (App Router), Hono, Astro, SvelteKit, Bun, Deno */
export function createWithdrawRoute(o: Options & { clientIp?: (request: Request) => string | null | undefined }): Record<'GET' | 'POST' | 'handler', (request: Request) => Promise<Response>>;

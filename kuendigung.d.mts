import type { Mail, Received } from './widerruf.mjs';

export interface Cancellation { kind: 'ordinary' | 'extraordinary'; reason: string; name: string; contract: string; customer: string; /** TT.MM.JJJJ oder leer = nächstmöglich */ end: string; email: string }
export interface StoredCancellation extends Cancellation { /** ISO 8601, Serverzeit */ receivedAt: string; /** true: Bitte von Hand prüfen und bestätigen, es ging keine Mail hinaus */ suspicious: boolean }
type Key = 'title' | 'button' | 'errorPrefix' | 'check' | 'kind' | 'ordinary' | 'extraordinary' | 'reason' | 'name' | 'nameError' | 'contract' | 'contractError' | 'customer' | 'end' | 'endError' | 'email' | 'emailError' | 'leaveEmpty' | 'earliest' | 'mailLater' | 'yours' | 'download' | 'filename' | 'failed';
export interface CancelTexts extends Record<Key, string> {
  intro: (company: string) => string; received: (at: Received) => string; mailSent: (email: string) => string;
  mailSubject: (data: Cancellation) => string; mailText: (p: Received & { company: string; data: Cancellation; end: string; declaration: string }) => string;
}
export interface CancelOptions {
  company: string;
  /** Adresse der Seite, Standard /kuendigen */
  path?: string;
  /** Läuft vor dem Mailversand. Fehler werfen lassen, dann sieht der Kunde keine falsche Bestätigung. */
  save: (cancellation: StoredCancellation) => unknown;
  sendMail: (mail: Mail) => unknown;
  onMailError?: (cancellation: StoredCancellation, error: unknown) => unknown;
  /** Freiwillig: Vertragsende aus Ihrer Datenbank für die Bestätigung, z. B. „31.01.2027“ */
  endDate?: (cancellation: StoredCancellation) => string | undefined | Promise<string | undefined>;
  /** Automatische Mails je IP und Stunde, Standard 10, 0 = aus */
  limit?: number;
  texts?: Partial<CancelTexts>;
  timeZone?: string;
  layout?: (p: { title: string; content: string; lang: 'de' }) => string;
  now?: () => Date;
}
export const CANCEL_TEXTS: CancelTexts;
export function parseCancellation(body?: Record<string, unknown>, t?: CancelTexts): { data: Cancellation; errors: Partial<Record<'name' | 'contract' | 'end' | 'email', string>> };
export function declarationText(p: Received & { company: string; data: Cancellation; end: string }, t?: CancelTexts): string;
export function createCancelHandler(o: CancelOptions & { clientIp?: (req: any) => string | undefined }): (req: any, res: any) => Promise<void>;
export function createCancelRoute(o: CancelOptions & { clientIp?: (request: Request) => string | null | undefined }): Record<'GET' | 'POST' | 'handler', (request: Request) => Promise<Response>>;

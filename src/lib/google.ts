/** Turns what Google sends into Hook OS records. No network and no storage in here, so it's easy to test. */
import type { Account, Ev, Mail } from './types.ts';
import { norm } from './format.ts';

/* ---- calendar ---- */
interface When { date?: string; dateTime?: string }
export interface GEvent {
  id: string; status?: string; summary?: string; visibility?: string; transparency?: string; eventType?: string; htmlLink?: string; iCalUID?: string;
  start?: When; end?: When; attendees?: { self?: boolean; responseStatus?: string }[];
}
export const addDays = (d: string, n: number) => new Date(Date.parse(`${d}T00:00Z`) + n * 864e5).toISOString().slice(0, 10);

/** One record per day the event covers. Declined and cancelled events are left out, and private ones only say "Busy". */
export function toEvents(who: string, list: GEvent[], from: string, to: string): Ev[] {
  const out: Ev[] = [];
  for (const g of list) {
    if (g.status === 'cancelled' || g.eventType === 'workingLocation' || g.eventType === 'birthday' || g.attendees?.some((a) => a.self && a.responseStatus === 'declined')) continue;
    const all = !!g.start?.date, a = g.start?.date || g.start?.dateTime || '', b = g.end?.date || g.end?.dateTime || a;
    if (!a) continue;
    const first = a.slice(0, 10), end = b.slice(0, 10), st = a.slice(11, 16), et = b.slice(11, 16);
    const last = end > first && (all || et === '00:00') ? addDays(end, -1) : end; // Google's end is the moment after
    const hidden = g.visibility === 'private' || g.visibility === 'confidential';
    for (let d = first < from ? from : first; d <= last && d <= to; d = addDays(d, 1)) {
      out.push({
        id: `g-${who}-${g.id}-${d}`, t: hidden ? 'Busy' : g.summary?.trim() || 'No title', who, d, s: all ? '' : d === first ? st : '00:00', e: all ? '' : d === end ? et : '23:59', src: 'google',
        ...(g.iCalUID && { uid: g.iCalUID }), ...(g.htmlLink?.startsWith('https://') && { link: g.htmlLink }), ...((all || g.transparency === 'transparent') && { free: true }),
      });
    }
  }
  return out;
}

/* ---- mail ---- */
interface Part { mimeType?: string; filename?: string; headers?: { name: string; value: string }[]; body?: { data?: string; size?: number }; parts?: Part[] }
export interface GMessage { id: string; snippet?: string; labelIds?: string[]; internalDate?: string; payload?: Part }
export interface GThread { id: string; historyId?: string; messages?: GMessage[] }
const head = (m: GMessage, name: string) => m.payload?.headers?.find((h) => h.name.toLowerCase() === name)?.value || '';
const NAMED: Record<string, string> = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', rsquo: '’', lsquo: '‘', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', hellip: '…', zwnj: '' };
const char = (n: number) => (n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : '');
export const decode = (s: string) => s.replace(/&(?:#x([0-9a-f]+)|#(\d+)|([a-z]+));/gi, (all, x, n, w) => (x ? char(parseInt(x, 16)) : n ? char(+n) : NAMED[w.toLowerCase()] ?? all));
export function address(v: string) {
  const m = v.match(/^\s*"?(.*?)"?\s*<([^<>]+)>\s*$/), email = (m ? m[2] : v).trim();
  return { n: m?.[1].trim() || email, email };
}
const mine = (m: GMessage, email: string) => !!m.labelIds?.includes('SENT') || norm(address(head(m, 'from')).email) === norm(email);
const sent = (t: GThread) => (t.messages || []).filter((m) => !m.labelIds?.includes('DRAFT'));
export const mailId = (acc: string, thread: string) => `g-${acc}-${thread}`;

/** A conversation as one row. Who it's assigned to, read and replied carry over until a new message arrives. */
export function toMail(acc: Account, t: GThread, old?: Mail): Mail | null {
  const l = sent(t), last = l[l.length - 1];
  if (!last) return null;
  const answered = mine(last, acc.email), them = [...l].reverse().find((m) => !mine(m, acc.email)) || last, who = address(head(them, 'from')), known = old?.last === last.id ? old : undefined;
  const auto = /^(no-?reply|do-?not-?reply|notifications?|mailer-daemon|alerts?)\b/i.test(who.email) || !!head(them, 'list-unsubscribe');
  return {
    id: mailId(acc.id, t.id), acc: acc.id, from: who.n, email: who.email, sub: head(l[0], 'subject').trim() || 'No subject', txt: decode(last.snippet || ''), at: Number(last.internalDate) || 0,
    to: old?.to || acc.to || 'Prajkta', read: known ? known.read : answered || !last.labelIds?.includes('UNREAD'), rep: known ? known.rep || answered : answered, src: 'google', th: t.id, last: last.id, h: t.historyId || '', ...(auto && { auto: true }),
  };
}

export const plain = (html: string) => decode(html.replace(/<!--[\s\S]*?-->/g, '').replace(/<(style|script|head|title)\b[\s\S]*?<\/\1\s*>/gi, '').replace(/\s+/g, ' ')
  .replace(/<br\s*\/?>/gi, '\n').replace(/<\/(p|div|tr|li|h[1-6]|blockquote|table)\s*>/gi, '\n').replace(/<[^>]*>/g, ''));
function find(p: Part | undefined, type: string): string {
  if (!p || p.filename) return '';
  if (p.mimeType === type && p.body?.data) return Buffer.from(p.body.data, 'base64url').toString('utf8');
  for (const x of p.parts || []) { const r = find(x, type); if (r) return r; }
  return '';
}
const files = (p?: Part): string[] => [...(p?.filename ? [p.filename] : []), ...(p?.parts || []).flatMap(files)];
export interface Letter { id: string; from: string; at: number; text: string; files: string[] }
/** The newest messages of a conversation as plain text, so nothing in an email can run or load in Hook OS. */
export const letters = (t: GThread): Letter[] => sent(t).slice(-10).map((m) => ({
  id: m.id, from: address(head(m, 'from')).n, at: Number(m.internalDate) || 0, files: files(m.payload),
  text: (find(m.payload, 'text/plain') || plain(find(m.payload, 'text/html')) || decode(m.snippet || '')).replace(/\r/g, '').replace(/[ \t\u00a0\u200c]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim().slice(0, 20_000),
}));

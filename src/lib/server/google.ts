import 'server-only';
import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'crypto';
import { cookies, headers } from 'next/headers';
import { load, privateRows, savePrivate, write } from './db';
import { GOOGLE_ID, GOOGLE_SECRET, googleReady, seal, signInEmail, unseal } from './session';
import { addDays, letters, mailId, toEvents, toMail, type GEvent, type GThread, type Letter } from '../google';
import { byId } from '../rules';
import { norm } from '../format';
import { FOUNDERS } from '../constants';
import type { Account, Data, GoogleInfo, Op, Row } from '../types';

/**
 * Google sign-in, both founders' calendars and the creators' Gmail inboxes.
 * Hook OS only asks to read. It can't send, change or delete anything in Google.
 */
export type Kind = 'login' | 'cal' | 'mail';
const SCOPE: Record<Kind, string> = { login: '', cal: 'https://www.googleapis.com/auth/calendar.events.readonly', mail: 'https://www.googleapis.com/auth/gmail.readonly' };
const COOKIE = 'hook_google', ZONE = 'Asia/Kolkata', BACK = 30, AHEAD = 90, MAX = 50;
const CAL = 'https://www.googleapis.com/calendar/v3/calendars/primary/events', GMAIL = 'https://gmail.googleapis.com/gmail/v1/users/me/threads';
const AGAIN = 'Google needs this connected again';

/** `token` is encrypted with the Google client secret, so a copy of the database alone can't open anyone's account. */
interface Link extends Row { email: string; token: string; at: number; ok: number; error: string }
const key = () => createHash('sha256').update(`hook-google:${GOOGLE_SECRET}`).digest();
function lock(s: string) {
  const iv = randomBytes(12), c = createCipheriv('aes-256-gcm', key(), iv), b = Buffer.concat([c.update(s, 'utf8'), c.final()]);
  return [iv, c.getAuthTag(), b].map((x) => x.toString('base64url')).join('.');
}
function unlock(s: string) {
  try {
    const [iv, tag, b] = s.split('.').map((x) => Buffer.from(x, 'base64url')), d = createDecipheriv('aes-256-gcm', key(), iv, { authTagLength: 16 });
    d.setAuthTag(tag);
    return Buffer.concat([d.update(b), d.final()]).toString('utf8');
  } catch { throw new Error(AGAIN); }
}

export async function redirectUri() {
  const host = (await headers()).get('host') || 'localhost:3000';
  return `${/^(localhost|127\.0\.0\.1)(:|$)/.test(host) ? 'http' : 'https'}://${host}/api/google/callback`;
}
export async function info(): Promise<GoogleInfo> {
  const l = googleReady() ? await privateRows<Link>() : [];
  return { ready: googleReady(), redirect: await redirectUri(), links: l.map((x) => ({ key: x.id, email: x.email, ok: x.ok, error: x.error })) };
}

/* ---- connecting ---- */
interface State { n: string; kind: Kind; id: string; me: string }
export async function begin(kind: Kind, id = '', me = '', hint = ''): Promise<string> {
  const n = randomBytes(24).toString('base64url');
  // Lax, because Google sends the person back from another site. It only lasts ten minutes.
  (await cookies()).set({ name: COOKIE, value: seal({ n, kind, id, me, exp: Date.now() + 600_000 }), httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'lax', path: '/api/google', maxAge: 600 });
  const q = new URLSearchParams({
    client_id: GOOGLE_ID, redirect_uri: await redirectUri(), response_type: 'code', state: n, scope: `openid email ${SCOPE[kind]}`.trim(),
    ...(hint && { login_hint: hint }), ...(kind === 'login' ? { prompt: 'select_account' } : { access_type: 'offline', prompt: 'consent select_account' }),
  });
  return `https://accounts.google.com/o/oauth2/v2/auth?${q}`;
}

/** Finishes what `begin` started. Returns the page to open next, or throws a message to show. */
export async function finish(q: URLSearchParams): Promise<string> {
  const jar = await cookies(), s = unseal<State>(jar.get(COOKIE)?.value || '');
  jar.set({ name: COOKIE, value: '', path: '/api/google', maxAge: 0 });
  if (!s?.n || s.n !== q.get('state')) throw new Error('That took too long, or it started in another window. Try again');
  const code = q.get('code');
  if (!code) throw new Error(q.get('error') === 'access_denied' ? 'Nothing was connected, because access was not allowed' : "Google couldn't finish this. Try again");
  const t = await token({ grant_type: 'authorization_code', code, redirect_uri: await redirectUri() });
  // This came straight from Google over a secure connection, so its contents can be trusted.
  const who = JSON.parse(Buffer.from((t.id_token || '').split('.')[1] || 'e30', 'base64url').toString()) as { aud?: string; email?: string; email_verified?: boolean };
  if (who.aud !== GOOGLE_ID || !who.email || !who.email_verified) throw new Error("Google didn't confirm the email address");
  if (s.kind === 'login') {
    if (!(await signInEmail(who.email))) throw new Error(`${who.email} isn't a founder's account in Hook OS`);
    return '/';
  }
  if (!t.scope?.split(' ').includes(SCOPE[s.kind])) throw new Error(`Tick the box that lets Hook OS see ${s.kind === 'cal' ? 'the calendar' : 'the emails'}, then try again`);
  if (!t.refresh_token) throw new Error("Google didn't give lasting access. Try again");
  if (s.kind === 'mail') {
    const a = byId((await load()).accounts, s.id);
    if (!a) throw new Error('That inbox is no longer on the list');
    if (norm(a.email) !== norm(who.email)) throw new Error(`You signed in as ${who.email}, but this inbox is ${a.email}. Try again with that account`);
    if (!a.to) await write([{ list: 'accounts', id: a.id, row: { ...a, to: s.me } as Account }]);
  }
  const id = `${s.kind}:${s.id}`;
  await savePrivate(id, { id, email: who.email, token: lock(t.refresh_token), at: 0, ok: 0, error: '' } as Link);
  return s.kind === 'cal' ? '/calendar' : '/inbox';
}

const rest = (id: string) => id.slice(id.indexOf(':') + 1);
/** Removes the connection and everything it brought in. Google is told to end the access too. */
export async function disconnect(id: string) {
  const all = await privateRows<Link>(), l = all.find((x) => x.id === id);
  if (l) {
    await savePrivate(id, null);
    // Ending access covers every connection of that Google account, so wait until the last one goes.
    if (!all.some((x) => x.id !== id && x.email === l.email)) {
      try { await fetch('https://oauth2.googleapis.com/revoke', { method: 'POST', body: new URLSearchParams({ token: unlock(l.token) }), signal: AbortSignal.timeout(8000) }); } catch { /* it's deleted here either way */ }
    }
  }
  const D = await load(), who = rest(id);
  await write(id.startsWith('cal:')
    ? D.events.filter((e) => e.src && e.who === who).map((e) => ({ list: 'events' as const, id: e.id, row: null }))
    : D.mails.filter((m) => m.src && m.acc === who).map((m) => ({ list: 'mails' as const, id: m.id, row: null })));
}

/* ---- talking to Google ---- */
interface Tokens { access_token: string; refresh_token?: string; id_token?: string; scope?: string }
async function token(p: Record<string, string>): Promise<Tokens> {
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', body: new URLSearchParams({ client_id: GOOGLE_ID, client_secret: GOOGLE_SECRET, ...p }), cache: 'no-store', signal: AbortSignal.timeout(15_000) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error === 'invalid_grant' ? AGAIN : j.error === 'invalid_client' ? "Google didn't accept the client ID and secret. Check them in Vercel" : `Google didn't answer (${r.status})`);
  return j;
}
const access = async (l: Link) => (await token({ grant_type: 'refresh_token', refresh_token: unlock(l.token) })).access_token;
type Query = [string, string][];
async function get<T>(url: string, tok: string, q: Query): Promise<T | null> {
  const r = await fetch(`${url}?${new URLSearchParams(q)}`, { headers: { Authorization: `Bearer ${tok}` }, cache: 'no-store', signal: AbortSignal.timeout(15_000) });
  if (r.ok) return r.json();
  if (r.status === 404) return null;
  const text = await r.text();
  if (/accessNotConfigured|SERVICE_DISABLED|has not been used in project/.test(text)) throw new Error(`Turn on the ${url.includes('calendar') ? 'Google Calendar' : 'Gmail'} API in Google Cloud`);
  throw new Error(r.status === 401 ? AGAIN : r.status === 429 || /rateLimit/i.test(text) ? 'Google asked Hook OS to slow down. It will try again shortly' : `Google didn't answer (${r.status})`);
}
/** Runs a few at a time. */
async function pool<T, R>(items: T[], n: number, fn: (x: T) => Promise<R>): Promise<R[]> {
  const out: R[] = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k]); } }));
  return out;
}

async function readCalendar(l: Link, who: string) {
  const now = new Date().toLocaleDateString('en-CA', { timeZone: ZONE }), from = addDays(now, -BACK), to = addDays(now, AHEAD), tok = await access(l), list: GEvent[] = [];
  for (let page = '', n = 0; n < 10; n++) {
    const q: Query = [['singleEvents', 'true'], ['maxResults', '2500'], ['timeZone', ZONE], ['timeMin', `${from}T00:00:00+05:30`], ['timeMax', `${addDays(to, 1)}T00:00:00+05:30`]];
    if (page) q.push(['pageToken', page]);
    const r = await get<{ items?: GEvent[]; nextPageToken?: string }>(CAL, tok, q);
    if (!r) throw new Error("Google couldn't find this calendar");
    list.push(...(r.items || []));
    page = r.nextPageToken || '';
    if (!page) break;
  }
  return toEvents(who, list, from, to);
}
/** Only conversations that changed since last time are read again. */
async function readInbox(l: Link, acc: Account, D: Data) {
  const tok = await access(l), r = await get<{ threads?: GThread[] }>(GMAIL, tok, [['labelIds', 'INBOX'], ['q', `newer_than:${BACK}d -category:promotions -category:social`], ['maxResults', String(MAX)]]);
  if (!r) throw new Error("Google couldn't open this inbox");
  const all = r.threads || [], was = new Map(D.mails.map((m) => [m.id, m.h])), q: Query = [['format', 'metadata'], ['metadataHeaders', 'From'], ['metadataHeaders', 'Subject'], ['metadataHeaders', 'List-Unsubscribe']];
  const fresh = await pool(all.filter((t) => !t.historyId || was.get(mailId(acc.id, t.id)) !== t.historyId), 8, (t) => get<GThread>(`${GMAIL}/${t.id}`, tok, q));
  return { keep: new Set(all.map((t) => mailId(acc.id, t.id))), fresh: fresh.filter((t): t is GThread => !!t) };
}

const sameRow = (a: object, b: object) => { const x = a as Record<string, unknown>, y = b as Record<string, unknown>; return [...new Set([...Object.keys(x), ...Object.keys(y)])].every((k) => x[k] === y[k]); };
/** What to save for one source: rows that are new or different, and rows Google no longer has. */
const changed = (list: 'events' | 'mails', was: Row[], rows: Row[], gone: (r: Row) => boolean): Op[] => {
  const old = new Map(was.map((r) => [r.id, r]));
  return [...rows.filter((r) => !old.has(r.id) || !sameRow(old.get(r.id)!, r)).map((row) => ({ list, id: row.id, row })), ...was.filter(gone).map((r) => ({ list, id: r.id, row: null }))];
};

/** Brings in what's new. Everything is read from Google first, then compared with the latest records, so nobody's edits are lost. */
export async function sync(force: boolean): Promise<boolean> {
  if (!googleReady()) return false;
  const now = Date.now(), due = (await privateRows<Link>()).filter((l) => now - l.at > (force ? 10_000 : 4 * 60_000));
  if (!due.length) return false;
  const before = await load(), jobs: { id: string; ops: (D: Data) => Op[] }[] = [];
  await pool(due, 5, async (l) => {
    const who = rest(l.id), next = { ...l, at: Date.now() };
    try {
      if (l.id.startsWith('cal:')) {
        const rows = await readCalendar(l, who), ids = new Set(rows.map((r) => r.id));
        jobs.push({ id: l.id, ops: (D) => changed('events', D.events, rows, (r) => { const e = byId(D.events, r.id)!; return !!e.src && e.who === who && !ids.has(e.id); }) });
      } else {
        const acc = byId(before.accounts, who);
        if (!acc) { await disconnect(l.id); return; } // its inbox was taken off the list
        const { keep, fresh } = await readInbox(l, acc, before);
        jobs.push({ id: l.id, ops: (D) => changed('mails', D.mails, fresh.flatMap((t) => toMail(byId(D.accounts, who) || acc, t, byId(D.mails, mailId(who, t.id))) || []), (r) => { const m = byId(D.mails, r.id)!; return !!m.src && m.acc === who && !keep.has(m.id); }) });
      }
      next.ok = Date.now(); next.error = '';
    } catch (e) {
      next.error = e instanceof Error && !['TimeoutError', 'AbortError', 'TypeError', 'SyntaxError'].includes(e.name) ? e.message : "Google couldn't be reached. It will try again shortly";
    }
    await savePrivate(l.id, next, true);
  });
  if (!jobs.length) return false;
  const still = new Set((await privateRows<Link>()).map((l) => l.id)), D = await load(), ops = jobs.filter((j) => still.has(j.id)).flatMap((j) => j.ops(D));
  await write(ops);
  return ops.length > 0;
}

/** The full text of a conversation, read from Gmail when it's opened. It isn't stored. */
export async function readMail(id: string): Promise<Letter[]> {
  const m = byId((await load()).mails, id), l = m?.th && (await privateRows<Link>()).find((x) => x.id === `mail:${m.acc}`);
  if (!m || !l) throw new Error("This inbox isn't connected any more");
  const t = await get<GThread>(`${GMAIL}/${encodeURIComponent(m.th!)}`, await access(l), [['format', 'full']]);
  if (!t) throw new Error('This conversation was deleted in Gmail');
  return letters(t);
}

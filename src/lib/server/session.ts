import 'server-only';
import { createHash, createHmac, randomBytes, scryptSync, timingSafeEqual } from 'crypto';
import { cookies, headers } from 'next/headers';
import { dbKind, load, SB_KEY, SB_URL } from './db';
import { FOUNDERS } from '../constants';
import type { Data, Rep, Session } from '../types';

/** Grew out of the creator dashboard's password login: same idea, with one password per person. */
const COOKIE = 'hook_os', DAYS = 30;
const founderPassword = (n: string) => (n === 'Prajkta' ? process.env.PRAJKTA_PASSWORD : n === 'Keshav' ? process.env.KESHAV_PASSWORD : '') || '';
/** Short passwords count as missing: this page is open to the whole internet. */
const MIN = 10;
/** Founders sign in with their Google account. A password works too, if one is set. */
export const GOOGLE_ID = (process.env.GOOGLE_CLIENT_ID || '').trim(), GOOGLE_SECRET = (process.env.GOOGLE_CLIENT_SECRET || '').trim();
export const googleReady = () => Boolean(GOOGLE_ID && GOOGLE_SECRET);
const founderEmail = (n: string) => ((n === 'Prajkta' ? process.env.PRAJKTA_EMAIL : n === 'Keshav' ? process.env.KESHAV_EMAIL : '') || '').trim().toLowerCase();
const byPassword = (n: string) => founderPassword(n).length >= MIN, byGoogle = (n: string) => googleReady() && founderEmail(n).includes('@');
export const googleLogin = () => FOUNDERS.some(byGoogle);
export const loginsReady = () => FOUNDERS.some((n) => byPassword(n) || byGoogle(n));
/** What still has to be added in Vercel. Says only whether each value is there, never what it is. */
export const setupSteps = (): [string, boolean, string][] => [
  ['SUPABASE_URL', !!SB_URL, 'The address of the Supabase project behind the Hook website'], ['SUPABASE_SECRET_KEY', !!SB_KEY, 'Its secret key'],
  ['GOOGLE_CLIENT_ID', !!GOOGLE_ID, 'From Google Cloud, for signing in and for Calendar and Gmail'], ['GOOGLE_CLIENT_SECRET', !!GOOGLE_SECRET, 'Comes with the client ID'],
  ['PRAJKTA_EMAIL', !!founderEmail('Prajkta'), 'The Google account Prajkta signs in with'], ['KESHAV_EMAIL', !!founderEmail('Keshav'), 'The Google account Keshav signs in with'],
];
export const mode = (): Session['mode'] => (dbKind() === 'none' || (dbKind() === 'supabase' && !loginsReady()) ? 'setup' : dbKind() === 'file' && !loginsReady() ? 'local' : 'live');

const secret = () => `hook-os:${SB_KEY}:${GOOGLE_SECRET}:${process.env.PRAJKTA_PASSWORD || ''}:${process.env.KESHAV_PASSWORD || ''}`;
const hmac = (s: string) => createHmac('sha256', secret()).update(s).digest('base64url');
const same = (a: string, b: string) => timingSafeEqual(createHash('sha256').update(a).digest(), createHash('sha256').update(b).digest());

type StoredRep = Rep & { hash?: string };
export function hashPass(p: string) { const salt = randomBytes(16).toString('hex'); return `${salt}:${scryptSync(p, salt, 32).toString('hex')}`; }
const checkHash = (p: string, h: string) => { const [salt, want] = h.split(':'); return same(scryptSync(p, salt, 32).toString('hex'), want || ''); };

/** Signs a value so it can be kept in a cookie. Opening it gives null if it was changed or has run out. */
export const seal = (v: { exp: number; [k: string]: unknown }) => { const b = Buffer.from(JSON.stringify(v)).toString('base64url'); return `${b}.${hmac(b)}`; };
export function unseal<T>(v: string): T | null {
  const [b, sig] = v.split('.');
  if (!b || !sig || !same(sig, hmac(b))) return null;
  const x = JSON.parse(Buffer.from(b, 'base64url').toString()) as T & { exp: number };
  return x.exp > Date.now() ? x : null;
}

/** Changes when the person's password changes, which signs their other devices out. */
const stamp = (me: string, rep?: StoredRep) => hmac(`stamp:${me}:${rep?.hash || `${founderPassword(me)}:${founderEmail(me)}`}`).slice(0, 16);

export async function signIn(typed: string, password: string): Promise<Session | null> {
  const who = typed.trim().toLowerCase(), reps = (await load()).reps as StoredRep[];
  const name = [...FOUNDERS, ...reps.map((r) => r.n)].find((n) => n.toLowerCase() === who) || '';
  let role: Session['role'] = 'founder', rep: StoredRep | undefined;
  if (FOUNDERS.includes(name)) { if (!byPassword(name) || !same(password, founderPassword(name))) return null; } else {
    rep = reps.find((r) => r.n === name);
    if (!rep?.hash || !checkHash(password, rep.hash)) return null;
    role = 'sales';
  }
  return start(name, role, rep);
}
/** For a founder Google has just confirmed. Anyone else is turned away. */
export async function signInEmail(email: string): Promise<Session | null> {
  const name = FOUNDERS.find((n) => byGoogle(n) && founderEmail(n) === email.trim().toLowerCase());
  return name ? start(name, 'founder') : null;
}
async function start(name: string, role: Session['role'], rep?: StoredRep): Promise<Session> {
  (await cookies()).set({ name: COOKIE, value: seal({ me: name, role, exp: Date.now() + DAYS * 864e5, st: stamp(name, rep) }), httpOnly: true, secure: process.env.NODE_ENV === 'production', sameSite: 'strict', path: '/', maxAge: DAYS * 86400 });
  return { mode: 'live', me: name, role };
}
export async function signOut() { (await cookies()).set({ name: COOKIE, value: '', path: '/', maxAge: 0 }); }

/** Who is asking. Returns null when they need to sign in. Pass the loaded data so salespeople can be checked against it. */
export async function getSession(D: Data | null): Promise<Session | null> {
  const m = mode();
  if (m !== 'live') return { mode: m, me: 'Prajkta', role: 'founder' };
  const s = unseal<{ me: string; role: Session['role']; st: string }>((await cookies()).get(COOKIE)?.value || '');
  if (!s?.st) return null;
  const rep = s.role === 'sales' ? (D?.reps as StoredRep[] | undefined)?.find((r) => r.n === s.me) : undefined;
  if (s.role === 'sales' ? !rep?.hash : !byPassword(s.me) && !byGoogle(s.me)) return null;
  return same(s.st, stamp(s.me, rep)) ? { mode: 'live', me: s.me, role: s.role } : null;
}

/** Blocks other websites from using a signed-in browser, and keeps the local file reachable from this computer only. */
export async function trusted(): Promise<boolean> {
  const h = await headers(), host = h.get('host') || '', origin = h.get('origin');
  if (mode() === 'local' && !/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(host)) return false;
  try { return !origin || new URL(origin).host === host; } catch { return false; }
}

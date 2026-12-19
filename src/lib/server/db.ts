import 'server-only';
import { promises as fs } from 'fs';
import path from 'path';
import { emptyData, LISTS, type Data, type List, type Op, type Row } from '../types';

/**
 * Where records are kept:
 *  - Supabase, when SUPABASE_URL and SUPABASE_SECRET_KEY are set (one locked table, see supabase/schema.sql)
 *  - a private file, data/db.json, when running on your own computer (npm run dev)
 *  - nowhere, on a website without the keys: the app then shows a setup page
 */
const originOf = (u: string) => { try { return new URL(u.trim()).origin; } catch { return ''; } };
export const SB_URL = originOf(process.env.SUPABASE_URL || '');
export const SB_KEY = process.env.SUPABASE_SECRET_KEY || process.env.SUPABASE_SERVICE_ROLE_KEY || '';
export const sbHeaders = (extra: Record<string, string> = {}) => ({ apikey: SB_KEY, ...(SB_KEY.startsWith('eyJ') && { Authorization: `Bearer ${SB_KEY}` }), ...extra });

const FILE = path.join(process.cwd(), 'data', 'db.json');
export const dbKind = (): 'supabase' | 'file' | 'none' =>
  SB_URL && SB_KEY ? 'supabase' : process.env.NODE_ENV !== 'production' || process.env.HOOK_LOCAL === '1' ? 'file' : 'none';

async function ok(res: Response, what: string) {
  if (res.ok) return res;
  const text = (await res.text()).slice(0, 200);
  throw new Error(res.status === 404 || /hook_rows/.test(text) ? 'The database table is missing. Run supabase/schema.sql in Supabase once.' : `${what} failed (${res.status})`);
}

async function readFile(): Promise<Data | null> {
  try { return { ...emptyData(), ...JSON.parse(await fs.readFile(FILE, 'utf8')) }; } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return null;
    throw new Error("data/db.json can't be read. Nothing was changed.");
  }
}
async function writeFile(d: Data) {
  await fs.mkdir(path.dirname(FILE), { recursive: true });
  await fs.writeFile(FILE + '.tmp', JSON.stringify(d));
  await fs.rename(FILE + '.tmp', FILE);
}

export async function load(): Promise<Data> {
  if (dbKind() === 'file') return (await readFile()) || emptyData();
  const d = emptyData(), page = 1000;
  for (let from = 0; ; from += page) {
    const res = await ok(await fetch(`${SB_URL}/rest/v1/hook_rows?select=list,id,data&list=neq.google&order=list,id&limit=${page}&offset=${from}`, { headers: sbHeaders(), cache: 'no-store' }), 'Reading the database');
    const rows = (await res.json()) as { list: List; id: string; data: Row }[];
    for (const r of rows) if (LISTS.includes(r.list)) (d[r.list] as Row[]).push({ ...r.data, id: r.id });
    if (rows.length < page) return d;
  }
}

let queue: Promise<unknown> = Promise.resolve();
/** Writes only the records that changed, so two people saving at once keep each other's work. */
export async function write(ops: Op[]): Promise<void> {
  if (!ops.length) return;
  if (dbKind() === 'file') {
    const job = queue.then(async () => {
      const d = (await readFile()) || emptyData();
      for (const o of ops) {
        const l = d[o.list] as Row[], i = l.findIndex((x) => x.id === o.id);
        if (!o.row) { if (i >= 0) l.splice(i, 1); } else if (i >= 0) l[i] = { ...o.row, id: o.id }; else l.push({ ...o.row, id: o.id });
      }
      await writeFile(d);
    });
    queue = job.catch(() => {});
    return job;
  }
  const last = new Map(ops.map((o) => [`${o.list}/${o.id}`, o]));
  const up = [...last.values()].filter((o) => o.row).map((o) => ({ list: o.list, id: o.id, data: o.row, updated_at: new Date().toISOString() }));
  if (up.length) await ok(await fetch(`${SB_URL}/rest/v1/hook_rows`, { method: 'POST', headers: sbHeaders({ 'Content-Type': 'application/json', Prefer: 'resolution=merge-duplicates,return=minimal' }), body: JSON.stringify(up), cache: 'no-store' }), 'Saving');
  for (const o of [...last.values()].filter((x) => !x.row)) {
    await ok(await fetch(`${SB_URL}/rest/v1/hook_rows?list=eq.${o.list}&id=eq.${encodeURIComponent(o.id)}`, { method: 'DELETE', headers: sbHeaders({ Prefer: 'return=minimal' }), cache: 'no-store' }), 'Deleting');
  }
}

/* Google sign-ins live apart from the records, so they can never be sent to a browser or end up in a backup. */
const PRIVATE = path.join(process.cwd(), 'data', 'google.json');
let privateQueue: Promise<unknown> = Promise.resolve();
const readPrivate = async (): Promise<Row[]> => {
  try { return JSON.parse(await fs.readFile(PRIVATE, 'utf8')); } catch (e) {
    if ((e as NodeJS.ErrnoException).code === 'ENOENT') return [];
    throw new Error("data/google.json can't be read. Nothing was changed.");
  }
};
export async function privateRows<T extends Row>(): Promise<T[]> {
  if (dbKind() === 'file') return (await readPrivate()) as T[];
  const res = await ok(await fetch(`${SB_URL}/rest/v1/hook_rows?select=id,data&list=eq.google&order=id`, { headers: sbHeaders(), cache: 'no-store' }), 'Reading the database');
  return ((await res.json()) as { id: string; data: T }[]).map((r) => ({ ...r.data, id: r.id }));
}
/** A null row deletes. With `only`, saves only if the row is still there, so a sync can't bring back a connection someone just removed. */
export async function savePrivate(id: string, row: Row | null, only = false): Promise<void> {
  if (dbKind() === 'file') {
    const job = privateQueue.then(async () => {
      const l = await readPrivate();
      if (only && !l.some((r) => r.id === id)) return;
      await fs.mkdir(path.dirname(PRIVATE), { recursive: true });
      await fs.writeFile(PRIVATE + '.tmp', JSON.stringify([...l.filter((r) => r.id !== id), ...(row ? [row] : [])]));
      await fs.rename(PRIVATE + '.tmp', PRIVATE);
    });
    privateQueue = job.catch(() => {});
    return job;
  }
  const all = `${SB_URL}/rest/v1/hook_rows`, one = `${all}?list=eq.google&id=eq.${encodeURIComponent(id)}`, updated_at = new Date().toISOString(), json = { 'Content-Type': 'application/json' };
  if (!row) await ok(await fetch(one, { method: 'DELETE', headers: sbHeaders({ Prefer: 'return=minimal' }), cache: 'no-store' }), 'Deleting');
  else if (only) await ok(await fetch(one, { method: 'PATCH', headers: sbHeaders({ ...json, Prefer: 'return=minimal' }), body: JSON.stringify({ data: row, updated_at }), cache: 'no-store' }), 'Saving');
  else await ok(await fetch(all, { method: 'POST', headers: sbHeaders({ ...json, Prefer: 'resolution=merge-duplicates,return=minimal' }), body: JSON.stringify([{ list: 'google', id, data: row, updated_at }]), cache: 'no-store' }), 'Saving');
}

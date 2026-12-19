import 'server-only';
import { promises as fs } from 'fs';
import { neon, type NeonQueryFunction } from '@neondatabase/serverless';
import path from 'path';
import { emptyData, LISTS, type Data, type List, type Op, type Row } from '../types';

/**
 * Where records are kept:
 *  - a Postgres database, when DATABASE_URL is set. Vercel adds it when you create the database there
 *  - a private file, data/db.json, when running on your own computer (npm run dev)
 *  - nowhere, on a website without a database: the app then shows a setup page
 */
const url = (process.env.DATABASE_URL || process.env.POSTGRES_URL || '').trim();
export const DB_URL = /^postgres(ql)?:\/\//.test(url) ? url : '';

const FILE = path.join(process.cwd(), 'data', 'db.json');
export const dbKind = (): 'postgres' | 'file' | 'none' => (DB_URL ? 'postgres' : process.env.NODE_ENV !== 'production' || process.env.HOOK_LOCAL === '1' ? 'file' : 'none');

let client: NeonQueryFunction<false, false> | undefined;
/** Runs the queries together: either all of them are saved, or none. The first one ever also makes the table. */
async function sql<T>(...q: [string, unknown[]][]): Promise<T[]> {
  const db = (client ||= neon(DB_URL, { fetchOptions: { cache: 'no-store' } }));
  const run = async () => (await db.transaction(q.map(([text, values]) => db.query(text, values)))).at(-1) as T[];
  try { return await run(); } catch (e) {
    if ((e as { code?: string }).code === '42P01') {
      await db.query('create table if not exists hook_rows (list text not null, id text not null, data jsonb not null, updated_at timestamptz not null default now(), primary key (list, id))').catch(() => {}); // someone else may have just made it
      return run();
    }
    console.error(e);
    throw new Error("The database didn't answer. Try again in a moment");
  }
}
const SAVE = 'insert into hook_rows (list, id, data) select list, id, data from jsonb_to_recordset($1::jsonb) as x(list text, id text, data jsonb) on conflict (list, id) do update set data = excluded.data, updated_at = now()';
const DROP = 'delete from hook_rows h using jsonb_to_recordset($1::jsonb) as x(list text, id text) where h.list = x.list and h.id = x.id';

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
  const d = emptyData();
  for (const r of await sql<{ list: List; id: string; data: Row }>(["select list, id, data from hook_rows where list <> 'google' order by list, id", []])) if (LISTS.includes(r.list)) (d[r.list] as Row[]).push({ ...r.data, id: r.id });
  return d;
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
  const last = [...new Map(ops.map((o) => [`${o.list}/${o.id}`, o])).values()];
  const up = last.filter((o) => o.row).map((o) => ({ list: o.list, id: o.id, data: o.row })), gone = last.filter((o) => !o.row).map((o) => ({ list: o.list, id: o.id }));
  await sql([SAVE, [JSON.stringify(up)]], [DROP, [JSON.stringify(gone)]]);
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
  return (await sql<{ id: string; data: T }>(["select id, data from hook_rows where list = 'google' order by id", []])).map((r) => ({ ...r.data, id: r.id }));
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
  if (!row) await sql(["delete from hook_rows where list = 'google' and id = $1", [id]]);
  else if (only) await sql(["update hook_rows set data = $2::jsonb, updated_at = now() where list = 'google' and id = $1", [id, JSON.stringify(row)]]);
  else await sql([SAVE, [JSON.stringify([{ list: 'google', id, data: row }])]]);
}

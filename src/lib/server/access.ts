import 'server-only';
import { createHash } from 'crypto';
import { hashPass } from './session';
import { emptyData, LISTS, type Data, type Lead, type Op, type Rep, type Row, type Rtask, type Session } from '../types';

type StoredRep = Rep & { hash?: string };
/** What this person may see. Salespeople get their own work and nothing else: no deals, expenses, contacts or inboxes. */
export function visible(D: Data, s: Session): Data {
  const reps = (D.reps as StoredRep[]).map(({ hash, pass, ...r }) => ({ ...r, login: !!hash }));
  if (s.role === 'founder') return { ...D, reps };
  return { ...emptyData(), reps: reps.filter((r) => r.n === s.me), rtasks: D.rtasks.filter((x) => x.rep === s.me), leads: D.leads.filter((x) => x.rep === s.me), eod: D.eod.filter((x) => x.rep === s.me) };
}
export const revOf = (d: Data) => createHash('sha1').update(JSON.stringify(d)).digest('base64url');

const MAX_ROW = 600_000;
/** Checks every change against what this person may do. Returns the changes to save, or the reason they were refused. */
export function allow(D: Data, s: Session, raw: unknown): Op[] | string {
  if (!Array.isArray(raw) || raw.length > 2000) return 'Bad request';
  const out: Op[] = [];
  for (const o of raw as Op[]) {
    if (!o || !LISTS.includes(o.list) || typeof o.id !== 'string' || !o.id || o.id.length > 160) return 'Bad request';
    if (o.row !== null && (typeof o.row !== 'object' || Array.isArray(o.row) || JSON.stringify(o.row).length > MAX_ROW)) return 'That record is too large to save';
    const old = (D[o.list] as Row[]).find((x) => x.id === o.id);
    let row = o.row && { ...o.row, id: o.id };
    if (s.role === 'sales') {
      const mine = (x: unknown) => (x as { rep?: string } | undefined)?.rep === s.me;
      if (!row) return "You can't delete this. Ask a founder";
      if (o.list === 'rtasks') { if (!mine(old)) return 'Not allowed'; row = { ...(old as Rtask), done: String((row as Rtask).done || '') } as Row; }
      else if (o.list === 'leads' || o.list === 'eod') { if ((old && !mine(old)) || !mine(row as Lead)) return 'Not allowed'; }
      else return 'Not allowed';
    }
    if (o.list === 'approvals' && row && s.mode === 'live' && (row as { who?: string }).who !== s.me) return 'You can only approve as yourself';
    if (o.list === 'reps' && row) {
      const { pass, login, ...r } = row as StoredRep;
      const hash = pass ? (pass.length >= 8 ? hashPass(pass) : '') : (old as StoredRep | undefined)?.hash;
      if (pass && !hash) return 'Use at least 8 characters for the password';
      row = { ...r, ...(hash && { hash }) } as Row;
    }
    out.push({ list: o.list, id: o.id, row });
  }
  return out;
}

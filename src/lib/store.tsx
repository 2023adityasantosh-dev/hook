'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { produce } from 'immer';
import { LISTS, type Data, type GoogleInfo, type Op, type Row, type Session } from './types';
import { counts } from './rules';
import { setCatCounts } from '@/cats/engine';

/** One place for data and shared screen state. Screens read `D` and change it with `update`. */
interface Store {
  D: Data; session: Session; me: string; sales: boolean;
  /** Changes records, saves only what changed, then shows the message once it's saved. */
  update: (fn: (d: Data) => void, message?: string | (() => string)) => void;
  viewAs: (name: string) => void;
  reload: () => Promise<void>;
  /** What's connected to Google. Null until the first check. */
  google: GoogleInfo | null; syncGoogle: (force?: boolean) => Promise<void>;
  /** Opens Google's own page, where the person allows or refuses. */
  connectGoogle: (kind: 'cal' | 'mail', id: string) => Promise<void>; disconnectGoogle: (kind: 'cal' | 'mail', id: string) => Promise<boolean>;
  q: string; setQ: (q: string) => void;
  drawer: ReactNode; open: (n: ReactNode) => void; close: () => void;
  toast: (m: string) => void; message: { text: string; n: number } | null;
}
const Ctx = createContext<Store | null>(null);
export const useStore = () => useContext(Ctx)!;

const get = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const put = (k: string, v: string) => { try { localStorage.setItem(k, v); return true; } catch { return false; } };

/** Finds the records that changed. Immer keeps untouched records identical, so this is a quick comparison. */
export function diff(a: Data, b: Data): Op[] {
  const ops: Op[] = [];
  for (const list of LISTS) {
    if (a[list] === b[list]) continue;
    const was = new Map((a[list] as Row[]).map((r) => [r.id, r]));
    for (const r of b[list] as Row[]) { if (was.get(r.id) !== r) ops.push({ list, id: r.id, row: r }); was.delete(r.id); }
    for (const id of was.keys()) ops.push({ list, id, row: null });
  }
  return ops;
}

export function StoreProvider({ session, initial, children }: { session: Session; initial: { data: Data; rev: string }; children: ReactNode }) {
  const router = useRouter(), path = usePathname();
  const [D, setD] = useState<Data>(initial.data);
  const [me, setMe] = useState(() => {
    const r = session.mode === 'live' ? session.me : get('hook-role-v2') || session.me;
    return r === 'Prajkta' || r === 'Keshav' || D.reps.some((x) => x.n === r) ? r : 'Prajkta';
  });
  const [q, setQ] = useState(''), [drawer, setDrawer] = useState<ReactNode>(null), [message, setMessage] = useState<Store['message']>(null);
  const now = useRef(D), rev = useRef(initial.rev), saving = useRef(0), chain = useRef<Promise<unknown>>(Promise.resolve());
  const sales = session.role === 'sales' || (me !== 'Prajkta' && me !== 'Keshav');

  const set = useCallback((d: Data) => { now.current = d; setD(d); }, []);
  const toast = useCallback((text: string) => setMessage({ text, n: Date.now() }), []);
  const close = useCallback(() => setDrawer(null), []);

  const reload = useCallback(async () => {
    if (saving.current) return;
    const res = await fetch(`/api/data?rev=${rev.current}`, { cache: 'no-store' }).catch(() => null);
    if (res?.status === 401) { location.reload(); return; }
    const j = res?.ok ? await res.json() : null;
    if (j?.data && !saving.current) { rev.current = j.rev; set(j.data); }
  }, [set]);

  const update = useCallback((fn: (d: Data) => void, message?: string | (() => string)) => {
    const before = now.current, after = produce(before, (d) => { fn(d as Data); }), ops = diff(before, after);
    const text = typeof message === 'function' ? message() : message;
    if (!ops.length) { if (text) toast(text); return; }
    set(after);
    saving.current++;
    chain.current = chain.current.then(async () => {
      const res = await fetch('/api/data', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ops }) }).catch(() => null);
      const error = res?.ok ? '' : (await res?.json().catch(() => null))?.error || "Couldn't reach Hook OS. Check your connection";
      saving.current--;
      if (error) { toast(`Not saved. ${error}`); rev.current = ''; await reload(); } else if (text) toast(text);
    });
  }, [reload, set, toast]);

  // Other people's changes show up within half a minute, or as soon as you come back to the tab.
  useEffect(() => {
    const f = () => { if (!document.hidden) reload(); }, t = setInterval(f, 30_000);
    document.addEventListener('visibilitychange', f);
    return () => { clearInterval(t); document.removeEventListener('visibilitychange', f); };
  }, [reload, set]);

  /* ---- Google ---- */
  const [google, setGoogle] = useState<GoogleInfo | null>(null), busy = useRef(false);
  const ask = useCallback(async (body: object) => {
    const r = await fetch('/api/google', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }).catch(() => null), j = await r?.json().catch(() => null);
    return r?.ok && j ? (j as GoogleInfo & { changed?: boolean; url?: string }) : ((j?.error as string) || "Couldn't reach Hook OS. Check your connection");
  }, []);
  const syncGoogle = useCallback(async (force = false) => {
    if (busy.current) return;
    busy.current = true;
    const j = await ask({ action: 'sync', force });
    busy.current = false;
    if (typeof j === 'string') { if (force) toast(j); return; }
    setGoogle(j);
    if (j.changed) await reload();
    if (force) toast(j.links.some((l) => l.error) ? "Some accounts couldn't be checked" : 'Up to date');
  }, [ask, reload, toast]);
  const connectGoogle = useCallback(async (kind: 'cal' | 'mail', id: string) => {
    const j = await ask({ action: 'connect', kind, id, me });
    if (typeof j === 'string') toast(j); else location.href = j.url!;
  }, [ask, me, toast]);
  const disconnectGoogle = useCallback(async (kind: 'cal' | 'mail', id: string) => {
    const j = await ask({ action: 'disconnect', kind, id, me });
    if (typeof j === 'string') { toast(j); return false; }
    setGoogle(j); await reload(); return true;
  }, [ask, me, reload, toast]);
  useEffect(() => {
    if (sales) return;
    const f = () => { if (!document.hidden) syncGoogle(); }, t = setInterval(f, 5 * 60_000);
    f();
    return () => clearInterval(t);
  }, [sales, syncGoogle]);

  const viewAs = useCallback((name: string) => { put('hook-role-v2', name); setMe(name); setQ(''); setDrawer(null); router.push('/'); }, [router]);
  useEffect(() => { const s = me === 'Keshav' ? 'mono' : ''; document.documentElement.dataset.skin = s; put('hook-skin', s); }, [me]);
  useEffect(() => { const c = counts(D.tasks); setCatCounts(c.late, c.review); }, [D.tasks]);
  useEffect(() => { setDrawer(null); }, [path]);

  const value = useMemo(() => ({ D, session, me, sales, update, viewAs, reload, google, syncGoogle, connectGoogle, disconnectGoogle, q, setQ, drawer, open: setDrawer, close, toast, message }),
    [D, session, me, sales, update, viewAs, reload, google, syncGoogle, connectGoogle, disconnectGoogle, q, drawer, close, toast, message]);
  return <Ctx value={value}>{children}</Ctx>;
}

/** Case-insensitive match against the search box. */
export const useHit = () => { const { q } = useStore(); return (...s: (string | undefined)[]) => !q || s.join(' ').toLowerCase().includes(q.toLowerCase()); };

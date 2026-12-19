'use client';
import { useEffect, useState, type CSSProperties, type InputHTMLAttributes, type ReactNode } from 'react';
import { useStore } from '@/lib/store';
import { hue, initials, SITE, STATUS } from '@/lib/constants';
import { dueIn, dueText, isLate } from '@/lib/rules';
import { when } from '@/lib/format';
import type { Creator, Hist, Task } from '@/lib/types';
import { ICONS } from './icons';

export const css = (v: Record<string, string | number>) => v as CSSProperties;

export const Icon = ({ name, className = '' }: { name: string; className?: string }) => (
  <svg className={`i ${className}`} viewBox="0 0 24 24" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] || '' }} />
);

export const Avatar = ({ name }: { name: string }) => <span className="av" title={name} style={css({ '--hue': hue(name) })}>{initials(name)}</span>;
/** Older creator photos live on the Hook website itself, so their address starts with a slash. */
export const photoUrl = (p: string) => (p.startsWith('/') ? SITE + p : p);
export function CreatorPhoto({ c, size }: { c: Creator; size?: 'l' }) {
  const [bad, setBad] = useState('');
  if (!c.photo || bad === c.photo) return size ? <span className="photo"><Icon name="star" /></span> : <Avatar name={c.n} />;
  return <img className={size ? 'photo' : 'av'} src={photoUrl(c.photo)} alt={size ? `${c.n}` : ''} loading="lazy" decoding="async" onError={() => setBad(c.photo)} />;
}
export const Who = ({ name }: { name: string }) => <div className="who"><Avatar name={name} />{name}</div>;

/** Says when a page is showing made-up rows. Pass the rows the page shows. */
export function SampleTag({ rows }: { rows: { demo?: boolean }[] }) {
  const n = rows.filter((r) => r.demo).length;
  return n ? <span className="sample"><Icon name="eye" />{n === rows.length ? 'Sample data' : 'Some rows are sample data'}</span> : null;
}
export const PageHead = ({ title, text, sample = [], children }: { title: ReactNode; text?: ReactNode; sample?: { demo?: boolean }[]; children?: ReactNode }) => (
  <div className="ph"><div><h1>{title}</h1>{text && <p>{text}</p>}<SampleTag rows={sample} /></div><div className="ph-acts">{children}</div></div>
);
export const SectionHead = ({ title, side }: { title: ReactNode; side?: ReactNode }) => <div className="sh"><h3>{title}</h3>{side !== undefined && side !== '' && <span>{side}</span>}</div>;
export const Section = ({ title, side, children, style }: { title: ReactNode; side?: ReactNode; children?: ReactNode; style?: CSSProperties }) => (
  <div className="sec" style={style}><SectionHead title={title} side={side} />{children}</div>
);
export const Empty = ({ children }: { children: ReactNode }) => <div className="empty">{children}</div>;
export const EmptyRow = ({ cols, children }: { cols: number; children: ReactNode }) => <tr><td colSpan={cols} className="empty">{children}</td></tr>;

export function Seg({ items, value, onPick }: { items: [string, string, (number | string)?][]; value: string; onPick: (k: string) => void }) {
  return (
    <div className="seg">
      {items.map(([k, label, n]) => <button key={k} className={value === k ? 'on' : ''} aria-pressed={value === k} onClick={() => onPick(k)}>{label}{n !== undefined && <span className="c">{n}</span>}</button>)}
    </div>
  );
}
export const Tick = ({ on, label, onClick }: { on: boolean; label: string; onClick: () => void }) => (
  <button type="button" className={`tick ${on ? 'on' : ''}`} style={{ margin: 0 }} role="checkbox" aria-checked={on} aria-label={label} onClick={onClick}>{on && <Icon name="check" />}</button>
);

/** Counts up to the number when it first appears. */
export function Count({ n }: { n: number }) {
  const [v, setV] = useState(() => (matchMedia('(prefers-reduced-motion: reduce)').matches ? n : 0));
  useEffect(() => {
    let id = 0, from = -1, start = 0;
    const f = (t: number) => setV((cur) => {
      if (from < 0) { from = cur; start = t; }
      const k = Math.min(1, (t - start) / 700);
      if (k < 1) id = requestAnimationFrame(f);
      return k < 1 ? Math.round(from + (n - from) * (1 - (1 - k) ** 3)) : n;
    });
    id = requestAnimationFrame(f);
    const done = setTimeout(() => setV(n), 900); // a hidden tab doesn't animate
    return () => { cancelAnimationFrame(id); clearTimeout(done); };
  }, [n]);
  return <>{v}</>;
}

/* ---- tasks ---- */
export const Due = ({ t }: { t: Task }) => <span className={`due ${isLate(t) ? 'late' : dueIn(t) === 0 && t.st !== 'done' ? 'today' : ''}`}>{dueText(t)}</span>;
export const StatusPill = ({ st }: { st: string }) => <span className={`st ${STATUS[st][1]}`}>{STATUS[st][0]}</span>;
export const Priority = ({ p }: { p: string }) => <span className={`pri ${p}`}>{p}</span>;
export const History = ({ hist }: { hist: Hist[] }) => <div className="hist">{[...hist].reverse().map((h, i) => <div key={i}>{h.x}<span>{when(h.at)}</span></div>)}</div>;

/* ---- forms ---- */
type Opt = string | [string, string];
export const Options = ({ items }: { items: Opt[] }) => <>{items.map((o) => { const [k, t] = Array.isArray(o) ? o : [o, o]; return <option key={k} value={k}>{t}</option>; })}</>;
export const Field = ({ label, wide, hint, ...p }: { label: string; wide?: boolean; hint?: string } & InputHTMLAttributes<HTMLInputElement>) => (
  <label className={`f ${wide ? 'w' : ''}`}>{label}<input {...p} />{hint && <small className="hint">{hint}</small>}</label>
);
export const Select = ({ label, items, wide, ...p }: { label: string; items: Opt[]; wide?: boolean; name: string; defaultValue?: string; onChange?: (e: React.ChangeEvent<HTMLSelectElement>) => void }) => (
  <label className={`f ${wide ? 'w' : ''}`}>{label}<select {...p}><Options items={items} /></select></label>
);
export const Area = ({ label, ...p }: { label: string } & React.TextareaHTMLAttributes<HTMLTextAreaElement>) => <label className="f w">{label}<textarea {...p} /></label>;

export function DrawerHead({ title, children }: { title: ReactNode; children?: ReactNode }) {
  const { close } = useStore();
  return <div className="dh"><div><h2>{title}</h2>{children}</div><button type="button" className="iconbtn" aria-label="Close" onClick={close}><Icon name="x" /></button></div>;
}

export type Values = Record<string, string>;
/** The form every page uses. `onSave` returns a message to keep the form open, or nothing to close it. */
export function FormDrawer({ title, children, onSave, onDelete, onInput, save = 'Save' }: {
  title: string; children: ReactNode; save?: string; onSave: (v: Values, form: HTMLFormElement) => string | void; onDelete?: () => void; onInput?: (v: Values) => void;
}) {
  const { close, toast } = useStore(), read = (f: HTMLFormElement) => Object.fromEntries(new FormData(f)) as Values;
  return (
    <form className="sheet" onInput={(e) => onInput?.(read(e.currentTarget))} onSubmit={(e) => { e.preventDefault(); const bad = onSave(read(e.currentTarget), e.currentTarget); if (bad) toast(bad); else close(); }}>
      <DrawerHead title={title} />
      <div className="db"><div className="fgrid">{children}</div></div>
      <div className="df">
        {onDelete && <button type="button" className="btn" style={{ marginRight: 'auto' }} onClick={onDelete}>Delete</button>}
        <button type="button" className="btn" onClick={close}>Cancel</button><button className="btn go">{save}</button>
      </div>
    </form>
  );
}
/** Asks first, then deletes. */
export function useDelete() {
  const { update, close } = useStore();
  return (what: string, fn: Parameters<typeof update>[0], done = 'Deleted') => { if (confirm(`Delete ${what}? This can't be undone.`)) { close(); update(fn, done); } };
}
/** Applies edits. A sample row someone has edited counts as theirs from then on. */
export const edit = <T extends { demo?: boolean }>(row: T | undefined, v: Partial<T>) => { if (row) { Object.assign(row, v); delete row.demo; } };

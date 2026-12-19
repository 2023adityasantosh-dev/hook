'use client';
import { useState } from 'react';
import { useHit, useStore } from '@/lib/store';
import type { Data, Eod } from '@/lib/types';
import { LEAD_STAGES, PEOPLE } from '@/lib/constants';
import { byId, eodOf, isOpenLead } from '@/lib/rules';
import { dayOff, inr, newId, nice, norm, num, today } from '@/lib/format';
import { Avatar, edit, Empty, EmptyRow, Field, FormDrawer, Icon, PageHead, Section, Select, useDelete, Who } from '../ui';

export const eodSent = (D: Data) => `${D.reps.filter((r) => eodOf(D, r.n, today())).length} of ${D.reps.length} sent`;

export const EodCard = ({ e }: { e: Eod }) => (
  <div className="eod"><div className="hd"><Avatar name={e.rep} /><b>{e.rep}</b><small>{e.date === today() ? 'Today' : nice(e.date)}</small></div><p>{e.worked}</p>
    {e.done.length > 0 && <p><b>Finished:</b> {e.done.join(', ')}</p>}{e.follow && <p><b>Follow-ups:</b> {e.follow}</p>}{e.hard && <p><b>Challenges:</b> {e.hard}</p>}</div>
);
export function TodayNotes() {
  const { D } = useStore();
  if (!D.reps.length) return <Empty>No salespeople yet.</Empty>;
  return <>{D.reps.map((r) => { const e = eodOf(D, r.n, today()); return e ? <EodCard key={r.id} e={e} /> : <div className="eod" key={r.id}><div className="hd"><Avatar name={r.n} /><b>{r.n}</b><small>No update yet today</small></div></div>; })}</>;
}

export function Sales() {
  const { D, open } = useStore(), hit = useHit(), [older, setOlder] = useState(false);
  const past = D.eod.filter((e) => e.date !== today()).sort((a, b) => b.date.localeCompare(a.date)), pending = D.rtasks.filter((x) => !x.done), leads = D.leads.filter((l) => hit(l.brand, l.rep, l.next));
  return <>
    <PageHead title="Sales team" text="End-of-day notes appear here as soon as they're sent." sample={[...D.reps, ...D.leads, ...D.rtasks, ...D.eod]}>
      <button className="btn" onClick={() => open(<Reps />)}>Salespeople</button><button className="btn" onClick={() => open(<RepTaskForm />)}><Icon name="plus" />Assign task</button><button className="btn go" onClick={() => open(<LeadForm />)}><Icon name="plus" />Assign lead</button>
    </PageHead>
    <div className="cols">
      <Section title="Today's updates" side={eodSent(D)}><TodayNotes /></Section>
      <Section title="Pending tasks" side={pending.length}>
        {pending.map((x) => <div className="item" key={x.id}><div className="body"><b>{x.t}</b><p>{x.rep}</p></div><button className="btn sm" onClick={() => open(<RepTaskForm id={x.id} />)}>Edit</button></div>)}{!pending.length && <Empty>Nothing pending.</Empty>}
      </Section>
    </div>
    <div className="tw gap"><table><thead><tr><th>Salesperson</th><th className="num">Tasks done</th><th className="num">Open leads</th><th className="num">Won</th><th className="num">Business won</th><th className="num">Updates, last 7 days</th></tr></thead><tbody>
      {D.reps.map(({ id, n }) => { const l = D.leads.filter((x) => x.rep === n), k = D.rtasks.filter((x) => x.rep === n), w = l.filter((x) => x.stage === 'Won'); return (
        <tr key={id}><td><Who name={n} /></td><td className="num">{k.filter((x) => x.done).length} of {k.length}</td><td className="num">{l.filter(isOpenLead).length}</td><td className="num">{w.length}</td><td className="num">{inr(w.reduce((s, x) => s + x.value, 0))}</td><td className="num">{D.eod.filter((e) => e.rep === n && e.date > dayOff(-7)).length}</td></tr>); })}
      {!D.reps.length && <EmptyRow cols={6}>No salespeople yet. Add one from Salespeople.</EmptyRow>}
    </tbody></table></div>
    <div className="tw gap"><table><thead><tr><th>Lead</th><th>Salesperson</th><th>Stage</th><th>Next step</th><th className="num">Value</th><th /></tr></thead><tbody>
      {leads.map((l) => <tr key={l.id}><td className="t">{l.brand}</td><td>{l.rep}</td><td><span className={`st ${l.stage === 'Won' ? 'done' : l.stage === 'Lost' ? '' : 'progress'}`}>{l.stage}</span></td><td>{l.next || '—'}</td><td className="num">{inr(l.value)}</td><td><button className="btn sm" onClick={() => open(<LeadForm id={l.id} />)}>Edit</button></td></tr>)}
      {!leads.length && <EmptyRow cols={6}>No leads here.</EmptyRow>}
    </tbody></table></div>
    <Section title="Earlier updates">{past.slice(0, older ? undefined : 10).map((e) => <EodCard key={e.id} e={e} />)}{past.length > 10 && !older && <button className="btn sm" style={{ margin: '8px 0' }} onClick={() => setOlder(true)}>Show all {past.length}</button>}{!past.length && <Empty>No earlier updates.</Empty>}</Section>
  </>;
}

export function RepTaskForm({ id }: { id?: string }) {
  const { D, update } = useStore(), del = useDelete(), old = id ? byId(D.rtasks, id) : undefined;
  if (!D.reps.length) return <Reps />;
  return (
    <FormDrawer title={old ? 'Edit sales task' : 'Assign task'} onDelete={old && (() => del('this task', (d) => { d.rtasks = d.rtasks.filter((x) => x.id !== id); }))}
      onSave={(v) => update((d) => { if (old) edit(byId(d.rtasks, old.id), v); else d.rtasks.push({ id: newId(), t: v.t, rep: v.rep, done: '' }); }, old ? 'Task saved' : `Assigned to ${v.rep}`)}>
      <Field wide label="Task" name="t" defaultValue={old?.t} required /><Select label="Salesperson" name="rep" items={D.reps.map((r) => r.n)} defaultValue={old?.rep} />
    </FormDrawer>
  );
}

/** Founders can assign and delete leads. Salespeople can add and edit their own. */
export function LeadForm({ id }: { id?: string }) {
  const { D, me, sales, update } = useStore(), del = useDelete(), old = id ? byId(D.leads, id) : undefined;
  if (!D.reps.length && !sales) return <Reps />;
  return (
    <FormDrawer title={old ? 'Edit lead' : sales ? 'Add lead' : 'Assign lead'} onDelete={old && !sales ? () => del('this lead', (d) => { d.leads = d.leads.filter((x) => x.id !== id); }) : undefined}
      onSave={(v) => { const row = { brand: v.brand.trim(), value: num(v.value), rep: sales ? me : v.rep, stage: v.stage, next: v.next.trim() }; if (!row.brand) return 'Add the brand'; update((d) => { if (old) edit(byId(d.leads, old.id), row); else d.leads.push({ id: newId(), ...row }); }, old ? 'Lead saved' : sales ? 'Lead added' : `Assigned to ${row.rep}`); }}>
      <Field label="Brand" name="brand" defaultValue={old?.brand} required /><Field label="Expected value (₹)" name="value" type="number" min="0" step="any" defaultValue={old?.value || ''} />
      {!sales && <Select label="Salesperson" name="rep" items={D.reps.map((r) => r.n)} defaultValue={old?.rep} />}<Select label="Stage" name="stage" items={LEAD_STAGES} defaultValue={old?.stage || 'New'} /><Field wide label="Next step" name="next" defaultValue={old?.next} />
    </FormDrawer>
  );
}

export function Reps() {
  const { D, session, update, toast, open } = useStore(), live = session.mode === 'live';
  const remove = (id: string, n: string) => {
    if (D.rtasks.some((t) => t.rep === n && !t.done) || D.leads.some((l) => l.rep === n && isOpenLead(l))) { toast(`Move ${n}'s open tasks and leads to someone else first`); return; }
    if (confirm(`Remove ${n}? ${live ? "They won't be able to sign in. " : ''}Their past updates stay.`)) update((d) => { d.reps = d.reps.filter((r) => r.id !== id); }, `${n} removed`);
  };
  return (
    <FormDrawer title="Salespeople" save="Add" onSave={(v) => {
      const n = v.n.replace(/<[^>]*>/g, '').replace(/[^\p{L}\p{N} .-]/gu, '').trim().replace(/\s+/g, ' ');
      if (!/[\p{L}\p{N}]/u.test(n)) return 'Enter a name';
      if ([...Object.keys(PEOPLE), ...D.reps.map((r) => r.n)].some((x) => norm(x) === norm(n))) return `${n} is already on the team`;
      if (live && v.pass && v.pass.length < 8) return 'Use at least 8 characters for the password';
      update((d) => { d.reps.push({ id: newId(), n, ...(live && v.pass && { pass: v.pass, login: true }) }); }, `${n} added`);
    }}>
      <div className="f w">{D.reps.map((r) => <div className="item" style={{ alignItems: 'center' }} key={r.id}><Avatar name={r.n} /><div className="body"><b>{r.n}</b>{live && <p>{r.login ? 'Can sign in' : 'No password yet'}</p>}</div>
        {live && <button type="button" className="btn sm" onClick={() => open(<RepPassword id={r.id} />)}>{r.login ? 'Reset password' : 'Set password'}</button>}<button type="button" className="btn sm" onClick={() => remove(r.id, r.n)}>Remove</button></div>)}</div>
      <Field wide={!live} label="Add a salesperson" name="n" maxLength={24} placeholder="Name" required />{live && <Field label="Their password" name="pass" type="password" autoComplete="new-password" placeholder="At least 8 characters" />}
      <p className="f w hint">{live ? 'They sign in with their name and this password, and see only their own work.' : 'This adds their page. They sign in on their own once the shared database is connected.'}</p>
    </FormDrawer>
  );
}
function RepPassword({ id }: { id: string }) {
  const { D, update } = useStore(), r = byId(D.reps, id);
  if (!r) return null;
  return <FormDrawer title={`Password for ${r.n}`} onSave={(v) => { if (v.pass.length < 8) return 'Use at least 8 characters'; update((d) => { const x = byId(d.reps, id)!; x.pass = v.pass; x.login = true; }, `Password set for ${r.n}`); }}><Field wide label="New password" name="pass" type="password" autoComplete="new-password" required hint="They're signed out everywhere and use this one from now on." /></FormDrawer>;
}

'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useStore } from '@/lib/store';
import type { Flow, Step } from '@/lib/types';
import { TEAM } from '@/lib/constants';
import { byId, creatorName } from '@/lib/rules';
import { daysTo, iso, newId, nice, num, today } from '@/lib/format';
import { Avatar, edit, Field, FormDrawer, History, Icon, Options, PageHead, Section, Seg, Select, Tick } from '../ui';

const log = (f: Flow, x: string) => f.hist.push({ x, at: Date.now() });

export function Workflows() {
  const { D, me, open, update } = useStore(), router = useRouter(), wanted = useSearchParams().get('id'), f = byId(D.flows, wanted) || D.flows[0];
  const acts = <><button className="btn" onClick={() => open(<TemplateForm />)}>Edit template</button><button className="btn go" onClick={() => open(<StartForm />)}><Icon name="plus" />Start onboarding</button></>;
  if (!f) return <><PageHead title="Creator onboarding" text="No one is being onboarded.">{acts}</PageHead><Section title="The steps everyone follows">{[...D.tpl].sort((a, b) => a.ord - b.ord).map((t) => <div className="fact" key={t.id}><span>{t.n}</span><b style={{ fontWeight: 600 }}>{t.o}, day {t.days}</b></div>)}</Section></>;
  const done = (x: Flow) => x.steps.filter((s) => s.s === 'd').length;
  const tick = (i: number) => update((d) => { const x = byId(d.flows, f.id)!, s = x.steps[i]; s.s = s.s === 'd' ? '' : 'd'; s.x = ''; log(x, `${s.s === 'd' ? 'Finished' : 'Reopened'} by ${me}: ${s.n}`); });
  return <>
    <PageHead title={`Creator onboarding: ${creatorName(D, f.c)}`} text={`Started on ${nice(f.start)}. ${done(f)} of ${f.steps.length} steps done.`} sample={[f]}>{acts}</PageHead>
    {D.flows.length > 1 && <div className="toolbar"><Seg value={f.id} onPick={(k) => router.replace(`/workflows?id=${k}`, { scroll: false })} items={D.flows.map((x) => [x.id, creatorName(D, x.c), `${done(x)}/${x.steps.length}`])} /></div>}
    {f.steps.map((s, i) => { const late = s.s !== 'd' && daysTo(s.d) < 0; return (
      <div className="wstep" key={i}><Tick on={s.s === 'd'} label={s.n} onClick={() => tick(i)} /><div><b>{s.n}</b>{s.s === 'b' && <small style={{ color: 'var(--late)' }}>{s.x}</small>}</div><div className="who"><Avatar name={s.o} />{s.o}</div>
        <div className="acts" style={{ alignItems: 'center', justifyContent: 'space-between' }}><span className={`st ${s.s === 'd' ? 'done' : s.s === 'b' || late ? 'blocked' : ''}`}>{s.s === 'd' ? 'Done' : `${late ? 'Late,' : 'Due'} ${nice(s.d, { day: 'numeric', month: 'short' })}`}</span><button className="btn sm" onClick={() => open(<StepForm id={f.id} i={i} />)}>Edit</button></div></div>); })}
    <Section title="History" style={{ marginTop: 18 }}><div style={{ margin: '12px 0' }}><History hist={f.hist} /></div></Section>
    <button className="btn sm" onClick={() => confirm("Remove this onboarding and its history? This can't be undone.") && update((d) => { d.flows = d.flows.filter((x) => x.id !== f.id); }, 'Onboarding removed')}>Remove this onboarding</button>
  </>;
}

function StepForm({ id, i }: { id: string; i: number }) {
  const { D, me, update } = useStore(), s = byId(D.flows, id)?.steps[i];
  if (!s) return null;
  return (
    <FormDrawer title="Edit step" onSave={(v) => update((d) => {
      const f = byId(d.flows, id)!, x = f.steps[i], block = v.x.trim();
      if (v.o !== x.o) log(f, `${me} gave "${v.n}" to ${v.o}`);
      if (block && block !== x.x) log(f, `Blocked: ${block}`);
      Object.assign(x, v, { x: block, s: block ? 'b' : x.s === 'b' ? '' : x.s });
    }, 'Step saved')}>
      <Field wide label="Step" name="n" defaultValue={s.n} required /><Select label="Owner" name="o" items={TEAM} defaultValue={s.o} /><Field label="Due date" name="d" type="date" defaultValue={s.d} required /><Field wide label="What's blocking it?" name="x" defaultValue={s.x} placeholder="Leave empty if nothing is" />
    </FormDrawer>
  );
}

function StartForm() {
  const { D, me, update, close } = useStore(), router = useRouter(), rank = (c: { st: string }) => (c.st === 'Onboarding' ? 0 : c.st === 'Prospect' ? 1 : 2);
  const free = D.creators.filter((c) => c.st !== 'Left' && !D.flows.some((f) => f.c === c.id)).sort((a, b) => rank(a) - rank(b) || a.n.localeCompare(b.n));
  return (
    <FormDrawer title="Start onboarding" save="Start" onSave={(v) => {
      if (!v.c) return 'Add a creator first';
      const id = newId(), steps: Step[] = [...D.tpl].sort((a, b) => a.ord - b.ord).map((p) => { const d = new Date(v.start + 'T00:00'); d.setDate(d.getDate() + p.days); return { n: p.n, o: p.o, d: iso(d), s: '', x: '' }; });
      update((d) => { d.flows.push({ id, c: v.c, start: v.start, steps, hist: [{ x: `Onboarding started by ${me}`, at: Date.now() }] }); }, 'Onboarding started');
      close(); router.replace(`/workflows?id=${id}`);
    }}>
      <Select label="Creator" name="c" items={free.map((c) => [c.id, `${creatorName(D, c.id)}${c.st === 'Active' ? '' : `, ${c.st.toLowerCase()}`}`] as [string, string])} /><Field label="Start date" name="start" type="date" defaultValue={today()} required />
    </FormDrawer>
  );
}

function TemplateForm() {
  const { D, update } = useStore(), rows = [...[...D.tpl].sort((a, b) => a.ord - b.ord), { id: 'new-1', n: '', o: 'Sai', days: 5 }, { id: 'new-2', n: '', o: 'Sai', days: 5 }];
  return (
    <FormDrawer title="Onboarding template" onSave={(v) => {
      const l = rows.map((r, i) => ({ id: r.id.startsWith('new-') ? newId() : r.id, n: v[`n${i}`].trim(), o: v[`o${i}`], days: Math.round(num(v[`k${i}`])) })).filter((x) => x.n);
      if (!l.length) return 'Keep at least one step';
      update((d) => { d.tpl = d.tpl.filter((t) => l.some((x) => x.id === t.id)); l.forEach((x, ord) => { const t = byId(d.tpl, x.id); if (t) edit(t, { ...x, ord }); else d.tpl.push({ ...x, ord }); }); }, 'Template saved');
    }}>
      <p className="f w">Step, owner, and how many days after the start it&apos;s due. Clear a step&apos;s name to remove it. Changes apply to new onboardings.</p>
      {rows.map((p, i) => <div className="f w tpl" key={p.id}><input name={`n${i}`} defaultValue={p.n} aria-label={`Step ${i + 1}`} placeholder="Step" /><select name={`o${i}`} defaultValue={p.o} aria-label={`Owner of step ${i + 1}`}><Options items={TEAM} /></select><input name={`k${i}`} type="number" min="0" defaultValue={p.days} aria-label={`Due on day, step ${i + 1}`} /></div>)}
    </FormDrawer>
  );
}

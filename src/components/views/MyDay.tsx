'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { LEAD_STAGES } from '@/lib/constants';
import { byId, doneToday, eodOf, isOpenLead } from '@/lib/rules';
import { inr, newId, today } from '@/lib/format';
import { burst } from '@/cats/engine';
import { edit, Empty, Icon, Options, PageHead, Section, Tick } from '../ui';
import { LeadForm } from './Sales';

/** The only page a salesperson has: their tasks, their leads and the end-of-day note. */
export function MyDay() {
  const { D, me, open, update } = useStore(), tasks = D.rtasks.filter((x) => x.rep === me && (!x.done || x.done === today())), leads = D.leads.filter((x) => x.rep === me);
  const tick = (id: string) => update((d) => { const t = byId(d.rtasks, id)!; t.done = t.done ? '' : today(); const e = eodOf(d, me, today()); if (e) e.done = doneToday(d, me); });
  const lead = (id: string, v: { stage?: string; next?: string }) => update((d) => edit(byId(d.leads, id), v), 'Lead updated');
  return <>
    <PageHead title={`Hi ${me}`} text={`Open tasks: ${tasks.filter((x) => !x.done).length}. Open leads: ${leads.filter(isOpenLead).length}.`} sample={[...tasks, ...leads]}><button className="btn go" onClick={() => open(<LeadForm />)}><Icon name="plus" />Add lead</button></PageHead>
    <div className="cols"><div>
      <Section title="Your tasks" side={`${tasks.filter((x) => x.done).length} of ${tasks.length} done`}>
        {tasks.map((x) => <div className="item" style={{ alignItems: 'center' }} key={x.id}><Tick on={!!x.done} label={x.t} onClick={() => tick(x.id)} /><div className="body"><b>{x.t}</b></div></div>)}{!tasks.length && <Empty>No tasks right now.</Empty>}
      </Section>
      <Section title="Your leads" side={leads.length}>
        {leads.map((l) => <div className="item" style={{ flexWrap: 'wrap', alignItems: 'center' }} key={l.id}><div className="body" style={{ minWidth: 130 }}><b>{l.brand}</b><p>{inr(l.value)}</p></div>
          <select className="inp s" aria-label={`Stage for ${l.brand}`} value={l.stage} onChange={(e) => lead(l.id, { stage: e.target.value })}><Options items={LEAD_STAGES} /></select>
          <input key={l.next} className="inp s" style={{ flex: '1 1 150px' }} aria-label={`Next step for ${l.brand}`} defaultValue={l.next} placeholder="Next step" onBlur={(e) => e.target.value !== l.next && lead(l.id, { next: e.target.value })} />
          <button className="btn sm" onClick={() => open(<LeadForm id={l.id} />)}>Edit</button></div>)}{!leads.length && <Empty>No leads yet.</Empty>}
      </Section>
    </div><EndOfDay key={me + today()} /></div>
  </>;
}

function EndOfDay() {
  const { D, me, update, toast } = useStore(), sent = eodOf(D, me, today()), [v, set] = useState({ worked: sent?.worked || '', follow: sent?.follow || '', hard: sent?.hard || '' });
  const send = () => {
    const n = { worked: v.worked.trim(), follow: v.follow.trim(), hard: v.hard.trim() };
    if (!n.worked) { toast('Say what you worked on first'); return; }
    update((d) => { const e = eodOf(d, me, today()), row = { ...n, done: doneToday(d, me) }; if (e) edit(e, row); else d.eod.push({ id: newId(), rep: me, date: today(), ...row }); }, 'Sent to Prajkta and Keshav');
    burst();
  };
  const box = (label: string, k: keyof typeof v, hint: string) => <label className="f w">{label}<textarea placeholder={hint} value={v[k]} onChange={(e) => set({ ...v, [k]: e.target.value })} /></label>;
  return (
    <form className="sec" style={{ alignSelf: 'start' }} onSubmit={(e) => { e.preventDefault(); send(); }}>
      <div className="sh"><h3>End of day</h3><span>{sent ? 'Sent today' : 'Not sent yet'}</span></div>
      <div className="fgrid" style={{ padding: '8px 0 14px' }}>{box('What did you work on?', 'worked', 'Calls, pitches, replies')}{box('Follow-ups', 'follow', 'Who needs a reply, and when')}{box('Challenges', 'hard', 'Anything slowing you down')}
        <button className="btn go" style={{ justifySelf: 'start', gridColumn: '1/-1' }}>{sent ? 'Update note' : 'Send to Prajkta and Keshav'}</button></div>
      <p className="foot" style={{ margin: '0 0 10px' }}>Tasks you finished today are included.</p>
    </form>
  );
}

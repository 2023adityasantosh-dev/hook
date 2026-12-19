'use client';
import { Children, type ReactNode } from 'react';
import { useRouter } from 'next/navigation';
import { useStore } from '@/lib/store';
import { CAMP_STAGES, FOUNDERS, PEOPLE, TEAM } from '@/lib/constants';
import { approvers, counts, creatorName, dueIn, isLate, monthsOf, other, todos, tomorrowKey, tomorrowTasks, totals } from '@/lib/rules';
import { dayOff, fmt, inr, month, pl, today } from '@/lib/format';
import { Avatar, Count, css, Empty, Icon, SampleTag, Section } from '../ui';
import { Notifications, TodoList, useApprove } from '../Notifications';
import { TaskForm } from './Tasks';
import { eodSent, TodayNotes } from './Sales';

/** Reveals a headline word by word. */
function Words({ children }: { children: ReactNode }) {
  let i = 0;
  return <>{Children.toArray(children).map((c, k) => typeof c === 'string' ? c.split(/(\s+)/).map((w, j) => (w.trim() ? <span key={`${k}-${j}`} className="w" style={css({ '--i': i++ })}>{w}</span> : w)) : <span key={k} className="w" style={css({ '--i': i++ })}>{c}</span>)}</>;
}

export function Overview() {
  const { D, me, open } = useStore(), router = useRouter(), approve = useApprove();
  const c = counts(D.tasks), n = tomorrowTasks(D).length, ok = approvers(D, tomorrowKey()), both = ok.length === 2, mine = ok.includes(me), att = todos(D, me, false);
  const events = D.events.filter((e) => e.d === today()).sort((a, b) => a.s.localeCompare(b.s));
  const tail: ReactNode = !n ? 'nothing is planned for tomorrow yet.' : both ? "tomorrow's list is approved." : mine ? `tomorrow's list is waiting on ${other(me)}.` : "tomorrow's list needs";
  return <>
    <div className="date">{fmt(new Date(), { weekday: 'long', day: 'numeric', month: 'long' })}</div>
    <h1 className="brief"><Words>
      {c.late ? <button key="a" className="bad" onClick={() => router.push('/tasks?filter=late')}>{c.late === 1 ? '1 task is' : `${c.late} tasks are`} late</button> : 'Nothing is late'}{' and '}{tail}
      {n > 0 && !mine && !both && ' '}{n > 0 && !mine && !both && <button key="b" onClick={() => document.getElementById('gate')?.scrollIntoView({ behavior: 'smooth' })}>your approval.</button>}
    </Words></h1>
    <SampleTag rows={D.tasks} />
    <Glance />
    <section className="gate" id="gate" aria-label="Daily task list approval">
      <div className="clock"><b>9:00</b><span>Tomorrow morning</span></div>
      <div>
        <h2>Tomorrow&apos;s task list {!n ? 'is empty' : both ? 'is approved' : 'is waiting on approval'}</h2>
        <p>{!n ? 'Add tasks due tomorrow to plan the day.' : both ? `${pl(n, 'task')}, approved by both founders.` : `${pl(n, 'task')}. Both founders need to approve.`}</p>
        {n > 0 && <div className="signers">{FOUNDERS.map((w) => <div key={w} className={`signer ${ok.includes(w) ? 'ok' : ''}`}>{ok.includes(w) ? <span className="av"><Icon name="check" /></span> : <Avatar name={w} />}<div>{w}<small>{ok.includes(w) ? 'Approved' : 'Not yet approved'}</small></div></div>)}</div>}
      </div>
      <div className="ph-acts">{n ? <><button className="btn" onClick={() => router.push('/tasks?filter=tomorrow')}>View {pl(n, 'task')}</button>{!mine && <button className="btn go" onClick={approve}>Approve list</button>}</> : <button className="btn go" onClick={() => open(<TaskForm />)}>Add task</button>}</div>
    </section>
    <div className="cols">
      <div>
        <MoneyCard />
        <Workload />
        <Section title="Creator onboarding" side={`${D.flows.filter((f) => f.steps.some((s) => s.s !== 'd')).length} in progress`}>
          {D.flows.map((f) => { const nx = f.steps.find((s) => s.s === 'b') || f.steps.find((s) => s.s !== 'd'); return (
            <div className="onb" key={f.id}><button className="link" onClick={() => router.push(`/workflows?id=${f.id}`)}>{creatorName(D, f.c)}</button>
              <div className="segs" style={{ gridTemplateColumns: `repeat(${f.steps.length},1fr)` }}>{f.steps.map((s, i) => <i key={i} className={s.s || (s === nx ? 'n' : '')} />)}</div>
              <small>{!nx ? 'All done' : nx.s === 'b' ? `Blocked: ${nx.x}` : `${nx.o} is next`}</small></div>); })}
          {!D.flows.length && <Empty>No one is being onboarded. <button className="link" onClick={() => router.push('/workflows')}>Start one</button></Empty>}
        </Section>
        <Section title="Sales updates today" side={eodSent(D)}><TodayNotes /><button className="btn sm" style={{ margin: '4px 0 10px' }} onClick={() => router.push('/sales')}>Open sales</button></Section>
      </div>
      <div>
        <Section title="Waiting on you" side={pl(att.length, 'item')}>
          {att.length ? <TodoList items={att.slice(0, 6)} /> : <Empty>You&apos;re all caught up.</Empty>}
          {att.length > 6 && <button className="btn sm" style={{ margin: '8px 0' }} onClick={() => open(<Notifications />)}>See all {att.length}</button>}
        </Section>
        <Section title="Meetings today" side={events.length}>
          {events.map((e) => <div className="item" key={e.id}><div className="body"><b>{e.t}</b><p>{e.s} to {e.e}, {e.who === 'Both' ? 'both of you' : e.who}</p></div></div>)}
          {!events.length && <Empty>No meetings today.</Empty>}
        </Section>
        <Pipeline />
      </div>
    </div>
  </>;
}

/** The newest month with deals, so the founders see money without opening Deals. */
function MoneyCard() {
  const { D } = useStore(), router = useRouter(), m = monthsOf(D)[0];
  if (!m) return null;
  const list = D.deals.filter((d) => d.date.startsWith(m)), t = totals(list), due = totals(D.deals).earn - D.payments.reduce((s, p) => s + p.amt, 0);
  return (
    <Section title={`Deals in ${month(m)}`} side={pl(list.length, 'deal')}>
      <div className="fact"><span>Total business</span><b>{inr(t.bill)}</b></div>
      <div className="fact"><span>Hook&apos;s earnings</span><b>{inr(t.earn)}</b></div>
      <div className="fact"><span>Still to collect, all months</span><b>{inr(Math.max(0, due))}</b></div>
      <button className="btn sm" style={{ margin: '10px 0' }} onClick={() => router.push('/deals')}>Open deals</button>
    </Section>
  );
}

function Glance() {
  const { D } = useStore(), c = counts(D.tasks), done = D.tasks.length - c.open, pct = D.tasks.length ? Math.round((done / D.tasks.length) * 100) : 0;
  const people = new Set(D.tasks.filter((t) => dueIn(t) === 0 && t.st !== 'done').map((t) => t.who)).size;
  const week = Array.from({ length: 7 }, (_, i) => { const k = dayOff(i - 6); return { k, day: fmt(new Date(k + 'T00:00'), { weekday: 'narrow' }), n: D.tasks.filter((t) => t.doneOn === k).length }; }), max = Math.max(1, ...week.map((w) => w.n));
  return (
    <div className="bento" aria-label="Today at a glance">
      <div className="tile t-late"><span className="tl">Late</span><b><Count n={c.late} /></b><em>{c.late === 1 ? 'task' : 'tasks'} past deadline</em><i className="blob" /></div>
      <div className="tile t-today"><span className="tl">Due today</span><b><Count n={c.today} /></b><em>{people === 1 ? 'for 1 person' : `across ${people} people`}</em></div>
      <div className="tile t-rev"><span className="tl">In review</span><b><Count n={c.review} /></b><em>waiting for approval</em></div>
      <div className="tile t-ring"><svg viewBox="0 0 80 80" aria-hidden="true"><circle cx="40" cy="40" r="32" className="rt" /><circle cx="40" cy="40" r="32" className="rf" pathLength={100} style={css({ '--p': pct })} /></svg><div><b>{pct}%</b><em>approved</em></div></div>
      <div className="tile t-spark"><span className="tl">Approved in the last 7 days</span>
        <div className="bars">{week.map((w, i) => <div key={w.k} className={i === 6 ? 'now' : ''} title={`${w.n}`}><i style={css({ '--h': `${Math.round((w.n / max) * 52)}px`, '--g': i })} /><small>{w.day}</small></div>)}</div><em>{week.reduce((a, w) => a + w.n, 0)} total</em></div>
    </div>
  );
}

function Workload() {
  const { D } = useStore();
  return (
    <Section title="Team workload" side={pl(counts(D.tasks).open, 'open task')}>
      {TEAM.filter((w) => D.tasks.some((t) => t.who === w)).map((w) => {
        const l = D.tasks.filter((t) => t.who === w), bad = l.filter((t) => t.st !== 'done' && (isLate(t) || t.st === 'blocked')), rest = l.filter((t) => !bad.includes(t)), late = l.filter(isLate).length;
        const seg: [string, number][] = [['k-done', rest.filter((t) => t.st === 'done').length], ['k-prog', rest.filter((t) => t.st === 'progress').length], ['k-rev', rest.filter((t) => t.st === 'review' || t.st === 'changes').length], ['k-late', bad.length], ['k-todo', rest.filter((t) => t.st === 'todo').length]];
        return <div className="person" key={w}><div><b>{w}</b><small>{PEOPLE[w].role}</small></div><div className="stack">{seg.map(([k, n]) => n > 0 && <i key={k} className={k} style={{ flex: n }} />)}</div><div className="cnt">{l.filter((t) => t.st !== 'done').length} open{late > 0 && <em>{late} late</em>}</div></div>;
      })}
      <div className="legend">{[['k-done', 'Approved'], ['k-prog', 'In progress'], ['k-rev', 'In review'], ['k-late', 'Late or blocked'], ['k-todo', 'Not started']].map(([k, t]) => <span key={k}><i className={k} />{t}</span>)}</div>
    </Section>
  );
}

function Pipeline() {
  const { D } = useStore(), at = CAMP_STAGES.map((s) => D.camps.filter((c) => c.stage === s).length), max = Math.max(1, ...at);
  return (
    <Section title="Campaigns by stage" side={`${D.camps.filter((c) => c.stage !== 'Invoiced').length} live`}>
      <div className="pipe">{CAMP_STAGES.map((s, i) => <div key={s} className={at[i] === max ? 'hot' : ''}><i style={css({ '--h': `${4 + Math.round((at[i] / max) * 80)}px`, '--g': i })} /><b><Count n={at[i]} /></b><span>{s}</span></div>)}</div>
    </Section>
  );
}

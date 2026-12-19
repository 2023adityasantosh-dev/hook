'use client';
import { Fragment } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import { useHit, useStore } from '@/lib/store';
import type { Data, Task } from '@/lib/types';
import { STATUS, TEAM } from '@/lib/constants';
import { byId, dueIn, isLate, resetApproval, tomorrowKey } from '@/lib/rules';
import { dayOff, newId, nice, today } from '@/lib/format';
import { burst, Cats } from '@/cats/engine';
import { Area, Avatar, DrawerHead, Due, edit, EmptyRow, Field, FormDrawer, History, Icon, PageHead, Priority, Seg, Select, StatusPill, useDelete, Who, type Values } from '../ui';

const open_ = (t: Task) => t.st !== 'done';
const FILTERS: [string, string, (t: Task, me: string) => boolean][] = [
  ['all', 'All', () => true], ['mine', 'Mine', (t, me) => t.who === me && open_(t)], ['late', 'Late', isLate], ['blocked', 'Blocked', (t) => t.st === 'blocked'], ['review', 'In review', (t) => t.st === 'review'],
  ['today', 'Due today', (t) => dueIn(t) === 0 && open_(t)], ['tomorrow', 'Tomorrow', (t) => dueIn(t) === 1 && open_(t)], ['done', 'Approved', (t) => !open_(t)],
];
const GROUPS: [string, (t: Task) => boolean][] = [['Late', isLate], ['Today', (t) => dueIn(t) === 0 && open_(t)], ['Coming up', (t) => dueIn(t) > 0 && open_(t)], ['Approved', (t) => !open_(t)]];

export function Tasks() {
  const { D, me, open, setQ } = useStore(), hit = useHit(), router = useRouter(), f = FILTERS.find((x) => x[0] === useParam('filter')) || FILTERS[0];
  const list = D.tasks.filter((t) => f[2](t, me) && hit(t.t, t.who, t.link)).sort((a, b) => a.d.localeCompare(b.d));
  const pick = (k: string) => router.replace(k === 'all' ? '/tasks' : `/tasks?filter=${k}`, { scroll: false });
  return <>
    <PageHead title="Tasks" text="Everything the team is working on, grouped by deadline."><button className="btn go" onClick={() => open(<TaskForm />)}><Icon name="plus" />New task</button></PageHead>
    <div className="toolbar"><Seg value={f[0]} onPick={pick} items={FILTERS.map(([k, l, t]) => [k, l, D.tasks.filter((x) => t(x, me)).length])} /></div>
    <div className="tw"><table><thead><tr><th>Task</th><th>Owner</th><th>Due</th><th>Priority</th><th>Status</th></tr></thead><tbody>
      {GROUPS.map(([g, test]) => { const rows = list.filter(test); return rows.length > 0 && <Fragment key={g}>
        <tr className={`grp ${g === 'Late' ? 'late' : ''}`}><td colSpan={5}>{g}<span>{rows.length}</span></td></tr>
        {rows.map((t) => <tr key={t.id} className="click" tabIndex={0} onClick={() => open(<TaskDetail id={t.id} />)} onKeyDown={(e) => e.key === 'Enter' && open(<TaskDetail id={t.id} />)}>
          <td><div className="t">{t.t}</div><div className="sub">{t.link}</div></td><td><Who name={t.who} /></td><td><Due t={t} /></td><td><Priority p={t.pri} /></td><td><StatusPill st={t.st} /></td></tr>)}
      </Fragment>; })}
      {!list.length && <EmptyRow cols={5}>{D.tasks.length ? <>No tasks here. <button className="link" onClick={() => { setQ(''); pick('all'); }}>Show all tasks</button></> : <>No tasks yet. <button className="link" onClick={() => open(<TaskForm />)}>Add the first one</button></>}</EmptyRow>}
    </tbody></table></div>
  </>;
}
const useParam = (k: string) => useSearchParams().get(k);

function setStatus(t: Task, st: string, me: string) {
  if (t.st === st) return;
  t.st = st;
  if (st === 'done') t.doneOn = today(); else delete t.doneOn;
  t.hist.push({ x: `${STATUS[st][0]}, by ${me}`, at: Date.now() });
}

export function TaskDetail({ id }: { id: string }) {
  const { D, me, open, close, update } = useStore(), t = byId(D.tasks, id);
  if (!t) return null;
  const move = (st: string, msg: string) => { close(); update((d) => setStatus(byId(d.tasks, id)!, st, me), msg); if (st === 'done') { burst(); Cats.cheer('Nice. One less thing.'); } };
  return <>
    <DrawerHead title={t.t}><div className="meta"><StatusPill st={t.st} /><Priority p={t.pri} /></div></DrawerHead>
    <div className="db">
      <dl className="kv"><dt>Owner</dt><dd><div className="who"><Avatar name={t.who} />{t.who}</div></dd><dt>Due</dt><dd><Due t={t} /></dd><dt>Linked to</dt><dd>{t.link || '—'}</dd><dt>Created by</dt><dd>{t.by}</dd></dl>
      {t.dod && <div><h5>Done means</h5><div className="dod" style={{ margin: 0 }}>{t.dod}</div></div>}
      {t.st === 'blocked' && t.block && <div><h5>Blocker</h5><div className="blockednote" style={{ margin: 0 }}><Icon name="flag" />{t.block}</div></div>}
      <div><h5>History</h5><History hist={t.hist} /></div>
    </div>
    <div className="df">
      <button className="btn" style={{ marginRight: 'auto' }} onClick={() => open(<TaskForm id={id} />)}>Edit</button>
      {t.st === 'review' ? <><button className="btn" onClick={() => move('changes', 'Changes requested')}>Request changes</button><button className="btn go" onClick={() => move('done', 'Approved')}>Approve</button></>
        : t.st !== 'done' ? <button className="btn go" onClick={() => move('done', 'Approved')}>Mark as done</button> : <button className="btn" onClick={() => move('progress', 'Task reopened')}>Reopen</button>}
    </div>
  </>;
}

const WATCHED = ['t', 'who', 'd', 'time', 'pri', 'dod'] as const;
export function TaskForm({ id }: { id?: string }) {
  const { D, me, update } = useStore(), del = useDelete(), old = id ? byId(D.tasks, id) : undefined;
  if (id && !old) return null;
  const t = old || { t: '', who: 'Pranav', d: dayOff(1), time: '', pri: 'Medium', st: 'todo', link: '', dod: '', block: '' };
  const save = (v: Values) => {
    if (v.st === 'blocked' && !v.block.trim()) return "Say what's blocking it";
    const { st, ...f } = v, k = tomorrowKey(), changed = !old || WATCHED.some((x) => (old[x] || '') !== (v[x] || ''));
    const reset = changed && (v.d === k || old?.d === k) && D.approvals.some((a) => a.key === k);
    update((d: Data) => {
      let x = old && byId(d.tasks, old.id);
      if (x && old) {
        if (old.who !== v.who) x.hist.push({ x: `Moved from ${old.who} to ${v.who} by ${me}`, at: Date.now() });
        if (old.d !== v.d) x.hist.push({ x: `Due date moved to ${nice(v.d)} by ${me}`, at: Date.now() });
        edit(x, f);
      } else { x = { id: newId(), ...f, st: 'todo', by: me, hist: [{ x: `Created by ${me}`, at: Date.now() }] } as Task; d.tasks.push(x); x = d.tasks[d.tasks.length - 1]; }
      setStatus(x, st, me);
      if (reset) resetApproval(d, k);
    }, (old ? 'Task saved' : 'Task added') + (reset ? ". Tomorrow's list needs approving again" : ''));
  };
  return (
    <FormDrawer title={old ? 'Edit task' : 'New task'} onSave={save} onDelete={old && (() => del('this task', (d) => { d.tasks = d.tasks.filter((x) => x.id !== id); if (old.d === tomorrowKey()) resetApproval(d, old.d); }))}>
      <Field wide label="Task" name="t" defaultValue={t.t} required />
      <Select label="Owner" name="who" items={TEAM} defaultValue={t.who} /><Select label="Priority" name="pri" items={['Urgent', 'High', 'Medium', 'Low']} defaultValue={t.pri} />
      <Field label="Due date" name="d" type="date" defaultValue={t.d} required /><Field label="Time (optional)" name="time" type="time" defaultValue={t.time} />
      <Select label="Status" name="st" items={Object.entries(STATUS).map(([k, v]) => [k, v[0]])} defaultValue={t.st} /><Field label="Linked to" name="link" defaultValue={t.link} placeholder="Creator, brand or campaign" />
      <Field wide label="What's blocking it?" name="block" defaultValue={t.block} placeholder="Only if it's blocked" /><Area label="Done means" name="dod" defaultValue={t.dod} />
    </FormDrawer>
  );
}

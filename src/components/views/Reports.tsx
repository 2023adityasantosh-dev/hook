'use client';
import { useStore } from '@/lib/store';
import { PEOPLE, TEAM } from '@/lib/constants';
import { approve, approvers, byId, calc, creatorName, followers, isLate, resetApproval } from '@/lib/rules';
import { dateOf, fmt, inr, iso, pl, weekStart } from '@/lib/format';
import { CreatorPhoto, Count, DrawerHead, Empty, Icon, PageHead, Section, Who } from '../ui';

export function Team() {
  const { D } = useStore(), wk = iso(weekStart());
  return <>
    <PageHead title="Team" text="Who's doing what this week." sample={D.tasks} />
    <div className="tw"><table><thead><tr><th>Person</th><th>Role</th><th className="num">Open</th><th className="num">Late</th><th className="num">In review</th><th className="num">Approved this week</th></tr></thead><tbody>
      {TEAM.map((n) => { const l = D.tasks.filter((t) => t.who === n), late = l.filter(isLate).length; return <tr key={n}><td><Who name={n} /></td><td>{PEOPLE[n].role}</td><td className="num">{l.filter((t) => t.st !== 'done').length}</td><td className="num" style={late ? { color: 'var(--late)', fontWeight: 600 } : undefined}>{late}</td><td className="num">{l.filter((t) => t.st === 'review').length}</td><td className="num">{l.filter((t) => (t.doneOn || '') >= wk).length}</td></tr>; })}
    </tbody></table></div>
    <p className="foot">These are task counts only. They don&apos;t show how complex or how good the work was. Salespeople are on the Sales page.</p>
  </>;
}

export function Reports() {
  const { D, me, open, update } = useStore(), a = weekStart(), b = new Date(a); b.setDate(b.getDate() + 6);
  const wk = iso(a), end = iso(b), key = `week-${wk}`, ok = approvers(D, key), notes = byId(D.reports, wk)?.notes || '', T = D.tasks, o = { day: 'numeric', month: 'long' } as const;
  const facts: [string, number][] = [['Due this week', T.filter((t) => t.d >= wk && t.d <= end).length], ['Approved', T.filter((t) => (t.doneOn || '') >= wk).length], ['Still open', T.filter((t) => t.st !== 'done').length], ['Late', T.filter(isLate).length], ['Sent back for changes', T.filter((t) => t.st === 'changes').length], ['Blocked', T.filter((t) => t.st === 'blocked').length]];
  const write = (text: string) => { if (text !== notes) update((d) => { const r = byId(d.reports, wk); if (r) r.notes = text; else d.reports.push({ id: wk, notes: text }); resetApproval(d, key); }, ok.length ? 'Notes saved. The report needs approving again' : 'Notes saved'); };
  const deals = D.deals.filter((d) => !d.monthOnly && d.date >= wk && d.date <= end), won = deals.reduce((s, d) => s + calc(d).earn, 0);
  return <>
    <PageHead title="Weekly report" text={`${fmt(a, o)} to ${fmt(b, o)}. ${ok.length ? `Approved by ${ok.join(' and ')}.` : 'Not approved yet.'}`} sample={D.tasks}>
      <button className="btn" onClick={() => print()}><Icon name="down" />Save as PDF</button>{!ok.includes(me) && <button className="btn go" onClick={() => update((d) => approve(d, key, me), 'Report approved')}>Approve report</button>}
    </PageHead>
    <div className="rep">
      <Section title="Tasks this week">{facts.map(([k, n]) => <div className="fact" key={k}><span>{k}</span><b><Count n={n} /></b></div>)}<div className="fact"><span>Deals logged</span><b>{deals.length ? `${deals.length}, ${inr(won)} earned` : 0}</b></div></Section>
      <Section title="Notes for the week"><label className="f" style={{ margin: '10px 0' }}>What should both founders know?<textarea key={notes} style={{ minHeight: 180 }} defaultValue={notes} onBlur={(e) => write(e.target.value)} /></label></Section>
    </div>
    <Section title="Creator reports" side={D.creators.length}>
      {D.creators.map((c) => { const d = D.deals.filter((x) => x.creator === c.id), k = D.camps.filter((x) => x.stage !== 'Invoiced' && x.cr.includes(c.id)); return { c, d, k }; }).sort((x, y) => y.d.length + y.k.length - x.d.length - x.k.length).map(({ c, d, k }) => (
        <div className="item" key={c.id}><CreatorPhoto c={c} /><div className="body"><b>{creatorName(D, c.id)}</b><p>{pl(d.length, 'deal')}, {pl(k.length, 'live campaign')}</p></div><button className="btn sm" onClick={() => open(<CreatorReport id={c.id} />)}>Preview</button></div>))}
      {!D.creators.length && <Empty>No creators yet.</Empty>}
    </Section>
  </>;
}

function CreatorReport({ id }: { id: string }) {
  const { D } = useStore(), c = byId(D.creators, id);
  if (!c) return null;
  const d = D.deals.filter((x) => x.creator === id).sort((x, y) => y.date.localeCompare(x.date)), k = D.camps.filter((x) => x.cr.includes(id)), sum = (f: (x: (typeof d)[0]) => number) => inr(d.reduce((s, x) => s + f(x), 0));
  return <>
    <DrawerHead title={creatorName(D, id)} />
    <div className="db">
      <dl className="kv"><dt>Type</dt><dd>{c.type}</dd><dt>Followers</dt><dd>{followers(c) || '—'}</dd><dt>Deal value</dt><dd>{sum((x) => x.value)}</dd><dt>Creator&apos;s share</dt><dd>{sum((x) => calc(x).creator)}</dd><dt>Hook earns</dt><dd>{sum((x) => calc(x).earn)}</dd></dl>
      <div><h5>Deals</h5>{d.map((x) => <div className="item" key={x.id}><div className="body"><b>{x.brand}</b><p>{dateOf(x)}, {inr(x.value)}</p></div></div>)}{!d.length && 'No deals yet.'}</div>
      <div><h5>Campaigns</h5>{k.map((x) => <div className="item" key={x.id}><div className="body"><b>{x.n}</b><p>{x.brand}, {x.stage}</p></div></div>)}{!k.length && 'No campaigns yet.'}</div>
    </div>
  </>;
}

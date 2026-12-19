'use client';
import { useState } from 'react';
import { useHit, useStore } from '@/lib/store';
import { ECATS } from '@/lib/constants';
import { byId } from '@/lib/rules';
import { dayOff, inr, iso, newId, nice, num, pl, today } from '@/lib/format';
import { css, edit, EmptyRow, Field, FormDrawer, Icon, PageHead, Section, Seg, Select, useDelete } from '../ui';

const PERIODS: [string, string][] = [['month', 'This month'], ['last', 'Last month'], ['year', 'This year'], ['all', 'All time'], ['custom', 'Custom']];
function range(p: string, from: string, to: string) {
  const t = new Date(), y = t.getFullYear(), m = t.getMonth();
  if (p === 'month') return [iso(new Date(y, m, 1)), iso(new Date(y, m + 1, 0))];
  if (p === 'last') return [iso(new Date(y, m - 1, 1)), iso(new Date(y, m, 0))];
  if (p === 'year') return [`${y}-01-01`, `${y}-12-31`];
  return p === 'custom' ? [from || '0000', to || '9999'] : ['0000', '9999'];
}

export function Expenses() {
  const { D, open } = useStore(), hit = useHit(), [p, setP] = useState('month'), [from, setFrom] = useState(dayOff(-30)), [to, setTo] = useState(today()), [a, b] = range(p, from, to);
  const list = D.expenses.filter((e) => e.date >= a && e.date <= b && hit(e.n, e.cat)).sort((x, y) => y.date.localeCompare(x.date)), sum = (l: typeof list) => l.reduce((s, e) => s + e.amt, 0);
  const cats = ECATS.map((c) => [c, sum(list.filter((e) => e.cat === c))] as const), max = Math.max(1, ...cats.map((c) => c[1]));
  return <>
    <PageHead title="Expenses" text="Everything Hook spends, for Prajkta and Keshav." sample={D.expenses}><button className="btn go" onClick={() => open(<ExpenseForm />)}><Icon name="plus" />Add expense</button></PageHead>
    <div className="toolbar"><Seg value={p} onPick={setP} items={PERIODS} />{p === 'custom' && <><input className="inp s" type="date" aria-label="From" value={from} onChange={(e) => setFrom(e.target.value)} /><span>to</span><input className="inp s" type="date" aria-label="To" value={to} onChange={(e) => setTo(e.target.value)} /></>}</div>
    <Section title={`${inr(sum(list))} spent`} side={pl(list.length, 'expense')}><div className="cats2">{cats.map(([c, n]) => <div className="cbar" key={c}><span>{c}</span><div>{n > 0 && <i style={css({ '--w': `${(n / max) * 100}%` })} />}</div><b>{inr(n)}</b></div>)}</div></Section>
    <div className="tw"><table><thead><tr><th>Expense</th><th>Category</th><th>Date</th><th className="num">Amount</th><th /></tr></thead><tbody>
      {list.map((e) => <tr key={e.id}><td className="t">{e.n}</td><td>{e.cat}</td><td>{nice(e.date)}</td><td className="num">{inr(e.amt)}</td><td><div className="acts"><button className="btn sm" onClick={() => open(<ExpenseForm id={e.id} />)}>Edit</button></div></td></tr>)}{!list.length && <EmptyRow cols={5}>No expenses in this period.</EmptyRow>}
    </tbody></table></div>
  </>;
}

export function ExpenseForm({ id }: { id?: string }) {
  const { D, update } = useStore(), del = useDelete(), old = id ? byId(D.expenses, id) : undefined;
  if (id && !old) return null;
  return (
    <FormDrawer title={old ? 'Edit expense' : 'Add expense'} onDelete={old && (() => del('this expense', (d) => { d.expenses = d.expenses.filter((x) => x.id !== id); }))}
      onSave={(v) => { const row = { n: v.n.trim(), cat: v.cat, date: v.date, amt: num(v.amt) }; if (!row.n) return 'Say what it was for'; if (!row.amt) return 'The amount must be more than ₹0'; update((d) => { if (old) edit(byId(d.expenses, old.id), row); else d.expenses.push({ id: newId(), ...row }); }, old ? 'Expense saved' : 'Expense added'); }}>
      <Field wide label="What was it for?" name="n" defaultValue={old?.n} required /><Select label="Category" name="cat" items={ECATS} defaultValue={old?.cat || 'Software'} />
      <Field label="Amount (₹)" name="amt" type="number" min="0.01" step="any" defaultValue={old?.amt} required /><Field label="Date" name="date" type="date" defaultValue={old?.date || today()} required />
    </FormDrawer>
  );
}

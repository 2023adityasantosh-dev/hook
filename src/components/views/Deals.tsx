'use client';
import { useState } from 'react';
import { useHit, useStore } from '@/lib/store';
import type { Deal, Unit } from '@/lib/types';
import { COMMISSION } from '@/lib/constants';
import { badCommission, brandName, byId, calc, creatorName, findBrand, linkContact, monthsOf, totals } from '@/lib/rules';
import { dateOf, inr, month, newId, num, today } from '@/lib/format';
import { Area, edit, EmptyRow, Field, FormDrawer, Icon, Options, PageHead, Seg, Select, useDelete, type Values } from '../ui';
import { ContactForm } from './Brands';

export function Deals() {
  const { D, open, update, toast } = useStore(), hit = useHit(), [m, setM] = useState('all'), months = monthsOf(D);
  const inMonth = (x: { date: string }) => m === 'all' || x.date.startsWith(m);
  const list = D.deals.filter((d) => inMonth(d) && hit(creatorName(D, d.creator), d.brand, byId(D.contacts, d.poc)?.n, d.dir)).sort((a, b) => b.date.localeCompare(a.date) || creatorName(D, a.creator).localeCompare(creatorName(D, b.creator)));
  const pays = D.payments.filter((p) => inMonth(p) && hit(creatorName(D, p.creator), p.note)).sort((a, b) => b.date.localeCompare(a.date)), T = totals(list), got = pays.reduce((s, p) => s + p.amt, 0);

  const flip = (d: Deal, k: 'com' | 'mk') => {
    const v = k === 'com' ? d.cv : d.mv, bad = k === 'com' && !d.com && badCommission({ ...d, com: true });
    if (bad) toast(bad);
    if (bad || (!d[k] && !num(v))) { open(<DealForm id={d.id} turnOn={k} />); return; }
    update((x) => { const r = byId(x.deals, d.id)!; r[k] = !r[k]; });
  };
  const Switch = ({ d, k }: { d: Deal; k: 'com' | 'mk' }) => {
    const c = calc(d), on = d[k], u = k === 'com' ? d.cu : d.mu, v = k === 'com' ? d.cv : d.mv;
    return <div className="tgc"><button className="tg" role="switch" aria-checked={on} aria-label={`${k === 'com' ? 'Hook earns commission' : 'Markup'} on ${creatorName(D, d.creator)} and ${d.brand}`} onClick={() => flip(d, k)} /><div>{on ? inr(c[k]) : 'None'}{on && u === '%' && <small>{num(v)}%</small>}</div></div>;
  };

  return <>
    <PageHead title="Brand deals" text="Commission and markup on every deal, for Prajkta and Keshav." sample={[...D.deals, ...D.payments]}>
      <button className="btn" onClick={() => open(<PaymentForm />)}><Icon name="plus" />Record payment</button><button className="btn go" onClick={() => open(<DealForm />)}><Icon name="plus" />Add deal</button>
    </PageHead>
    <div className="toolbar"><Seg value={m} onPick={setM} items={[['all', 'All months', D.deals.length], ...months.map((x) => [x, month(x), D.deals.filter((d) => d.date.startsWith(x)).length] as [string, string, number])]} /></div>
    <div className="tw"><table><thead><tr><th>Deal</th><th>Contact</th><th className="num">Deal value</th><th>Commission</th><th>Markup</th><th className="num">Hook earns</th><th /></tr></thead><tbody>
      {list.map((d) => { const p = byId(D.contacts, d.poc); return (
        <tr key={d.id}><td><div className="t">{creatorName(D, d.creator)} × {d.brand}</div><div className="sub">{[dateOf(d), d.dir && d.dir.toLowerCase(), d.note].filter(Boolean).join(', ')}</div></td>
          <td><button className="link" onClick={() => open(p ? <ContactForm id={p.id} /> : <DealForm id={d.id} />)}>{p ? p.n : 'Add contact'}</button></td>
          <td className="num">{inr(d.value)}</td><td><Switch d={d} k="com" /></td><td><Switch d={d} k="mk" /></td><td className="num"><b>{inr(calc(d).earn)}</b></td><td><button className="btn sm" onClick={() => open(<DealForm id={d.id} />)}>Edit</button></td></tr>); })}
      {!list.length && <EmptyRow cols={7}>{D.deals.length ? 'No deals match.' : 'No deals yet. Add your first one, or bring in the Brand Collabs sheet from Settings.'}</EmptyRow>}
    </tbody></table></div>
    <div className="sums">
      {([['Deals', list.length], ['Total business', inr(T.bill)], ['Commission', inr(T.com)], ['Markup', inr(T.mk)]] as const).map(([k, v]) => <div className="sum" key={k}><span>{k}</span><b>{v}</b></div>)}
      <div className="sum hot"><span>Hook&apos;s total earnings</span><b>{inr(T.earn)}</b></div>
      <div className="sum"><span>Received</span><b>{inr(got)}</b></div><div className="sum"><span>Still to collect</span><b>{inr(Math.max(0, T.earn - got))}</b></div>
    </div>
    <p className="foot">Deal value is the price before markup. Commission comes out of it and markup is added on top, so total business is deal value plus markup.</p>
    <div className="tw" style={{ marginTop: 22 }}><table><thead><tr><th>Payment received by Hook</th><th>Date</th><th>Note</th><th className="num">Amount</th><th /></tr></thead><tbody>
      {pays.map((p) => <tr key={p.id}><td className="t">{creatorName(D, p.creator)}</td><td>{dateOf(p)}</td><td>{p.note || '—'}</td><td className="num">{inr(p.amt)}</td><td><button className="btn sm" onClick={() => open(<PaymentForm id={p.id} />)}>Edit</button></td></tr>)}
      {!pays.length && <EmptyRow cols={5}>No payments recorded here yet.</EmptyRow>}
    </tbody></table></div>
  </>;
}

/** Creators for a dropdown, with people who've left kept only if they're already chosen. */
export function useCreatorOptions(keep?: string): [string, string][] {
  const { D } = useStore();
  return D.creators.filter((c) => c.st !== 'Left' || c.id === keep).map((c) => [c.id, creatorName(D, c.id)] as [string, string]).sort((a, b) => a[1].localeCompare(b[1]));
}

const read = (v: Values) => ({ value: num(v.value), com: !!v.com, cv: num(v.cv), cu: v.cu as Unit, mk: !!v.mk, mv: num(v.mv), mu: v.mu as Unit });

export function DealForm({ id, turnOn }: { id?: string; turnOn?: 'com' | 'mk' }) {
  const { D, me, update } = useStore(), del = useDelete(), old = id ? byId(D.deals, id) : undefined, names = useCreatorOptions(old?.creator);
  const d = { creator: names[0]?.[0] || '', brand: '', poc: null, date: today(), dir: '' as Deal['dir'], note: '', com: true, cv: COMMISSION, cu: '%' as Unit, mk: false, mv: 0, mu: '%' as Unit, value: 0, ...old, ...(turnOn && { [turnOn]: true }) };
  const [live, setLive] = useState(() => read({ ...d, com: d.com ? 'on' : '', mk: d.mk ? 'on' : '' } as unknown as Values)), [poc, setPoc] = useState(d.poc || ''), c = calc(live);
  if (id && !old) return null;

  const save = (v: Values) => {
    const n = read(v), bad = badCommission(n), brand = v.brand.trim();
    if (!brand) return 'Add the brand';
    if (!n.value) return 'The deal value must be more than ₹0';
    if (bad) return bad;
    if (v.poc === 'new' && !v.pn.trim()) return "Add the contact's name";
    // A close match is a suggestion, not a correction: "Equal" may really be a new brand.
    const near = findBrand(D.brands, brand), name = near && near.n.toLowerCase() !== brand.toLowerCase() && confirm(`Is this the same brand as ${near.n}?`) ? near.n : brand;
    let msg = old ? 'Deal saved' : 'Deal added';
    update((x) => {
      const row = { ...n, creator: v.creator, brand: brandName(x, name, me), date: v.date, dir: v.dir as Deal['dir'], note: v.note.trim(), poc: v.poc || null, monthOnly: !!old?.monthOnly && v.date === old.date };
      if (v.poc === 'new') { const r = linkContact(x, { n: v.pn, org: v.po.trim() || row.brand, kind: v.pk as 'Brand', email: v.pe, phone: v.pp, notes: '' }); row.poc = r.c.id; msg += r.isNew ? `. ${r.c.n} added to contacts` : `. Linked to ${r.c.n}, already in contacts`; }
      if (old) edit(byId(x.deals, old.id), row); else x.deals.push({ id: newId(), ...row });
    }, () => msg);
  };
  const amount = (label: string, k: 'com' | 'mk', v: 'cv' | 'mv', u: 'cu' | 'mu') => <>
    <label className="ck"><input type="checkbox" name={k} defaultChecked={d[k]} />{label}</label>
    <div className="f w" hidden={!live[k]}><div className="money"><input name={v} type="number" min="0" step="any" defaultValue={d[v] || ''} aria-label={`${label}: amount`} /><select name={u} defaultValue={d[u]} aria-label={`${label}: percent or rupees`}><Options items={['%', '₹']} /></select></div></div></>;
  return (
    <FormDrawer title={old ? 'Edit deal' : 'Add deal'} onSave={save} onInput={(v) => setLive(read(v))} onDelete={old && (() => del('this deal', (x) => { x.deals = x.deals.filter((r) => r.id !== id); }))}>
      <Select label="Creator" name="creator" items={names} defaultValue={d.creator} />
      <Field label="Brand" name="brand" defaultValue={d.brand} list="brands" required /><datalist id="brands">{D.brands.map((b) => <option key={b.id} value={b.n} />)}</datalist>
      <Field label="Deal value (₹)" name="value" type="number" min="0" step="any" defaultValue={d.value || ''} required /><Field label="Date" name="date" type="date" defaultValue={d.date} required />
      <Select label="How it came in" name="dir" items={[['', 'Not set'], ['Inbound', 'Inbound: they wrote to us'], ['Outbound', 'Outbound: we pitched']]} defaultValue={d.dir} wide />
      {amount('Hook earns commission', 'com', 'cv', 'cu')}{amount("There's a markup", 'mk', 'mv', 'mu')}
      <div className="calc">{([['Commission', c.com], ['Markup', c.mk], ['Brand pays', c.bill], ['Creator gets', c.creator], ['Hook earns', c.earn]] as const).map(([k, n]) => <div key={k}><span>{k}</span><b>{inr(n)}</b></div>)}</div>
      <Select wide label="Contact person" name="poc" defaultValue={d.poc || ''} onChange={(e) => setPoc(e.target.value)} items={[['', 'No contact'], ['new', 'Add a new contact'], ...[...D.contacts].sort((a, b) => a.org.localeCompare(b.org)).map((x) => [x.id, `${x.n}, ${x.org}`] as [string, string])]} />
      {poc === 'new' && <div className="fgrid f w"><Field label="Name" name="pn" /><Field label="Brand or agency" name="po" placeholder="Same as the brand" /><Select label="Type" name="pk" items={['Brand', 'Agency']} defaultValue="Brand" /><Field label="Phone" name="pp" type="tel" /><Field wide label="Email" name="pe" type="email" /></div>}
      <Area label="Notes" name="note" defaultValue={d.note} />
    </FormDrawer>
  );
}

export function PaymentForm({ id }: { id?: string }) {
  const { D, update } = useStore(), del = useDelete(), old = id ? byId(D.payments, id) : undefined, names = useCreatorOptions(old?.creator);
  if (id && !old) return null;
  return (
    <FormDrawer title={old ? 'Edit payment' : 'Record payment'} onDelete={old && (() => del('this payment', (d) => { d.payments = d.payments.filter((x) => x.id !== id); }))}
      onSave={(v) => {
        const row = { creator: v.creator, amt: num(v.amt), date: v.date, note: v.note.trim(), monthOnly: !!old?.monthOnly && v.date === old.date };
        if (!row.amt) return 'The amount must be more than ₹0';
        update((d) => { if (old) edit(byId(d.payments, old.id), row); else d.payments.push({ id: newId(), ...row }); }, old ? 'Payment saved' : 'Payment recorded');
      }}>
      <p className="f w">Money that reached Hook: its commission and markup, not the creator&apos;s share.</p>
      <Select label="Creator" name="creator" items={names} defaultValue={old?.creator} /><Field label="Amount (₹)" name="amt" type="number" min="0" step="any" defaultValue={old?.amt} required />
      <Field label="Date" name="date" type="date" defaultValue={old?.date || today()} required /><Field label="Note" name="note" defaultValue={old?.note} placeholder="Which brand or deal" />
    </FormDrawer>
  );
}

'use client';
import { useRouter, useSearchParams } from 'next/navigation';
import { useHit, useStore } from '@/lib/store';
import { BRAND_STATUS, TEAM } from '@/lib/constants';
import { byId, creatorName, findBrand, findContact, linkContact } from '@/lib/rules';
import { inr, mailto, newId, nice, norm, today } from '@/lib/format';
import type { Contact } from '@/lib/types';
import { Area, edit, EmptyRow, Field, FormDrawer, Icon, PageHead, Seg, Select, useDelete, Who } from '../ui';

/** The central database: brands on one tab, the people at them on the other. */
export function Brands() {
  const { D } = useStore(), router = useRouter(), contacts = useSearchParams().get('tab') === 'Contacts';
  const tabs = <Seg value={contacts ? 'Contacts' : 'Brands'} onPick={(k) => router.replace(k === 'Contacts' ? '/brands?tab=Contacts' : '/brands', { scroll: false })} items={[['Brands', 'Brands', D.brands.length], ['Contacts', 'Contacts', D.contacts.length]]} />;
  return contacts ? <ContactList tabs={tabs} /> : <BrandList tabs={tabs} />;
}

function BrandList({ tabs }: { tabs: React.ReactNode }) {
  const { D, open } = useStore(), hit = useHit(), list = D.brands.filter((b) => hit(b.n, b.cat, b.o, b.next)).sort((a, b) => a.n.localeCompare(b.n));
  return <>
    <PageHead title="Brands" text="Relationship status and next follow-ups." sample={D.brands}><button className="btn go" onClick={() => open(<BrandForm />)}><Icon name="plus" />Add brand</button></PageHead>
    <div className="toolbar">{tabs}</div>
    <div className="tw"><table><thead><tr><th>Brand</th><th>Owner</th><th>Status</th><th>Last contact</th><th>Next step</th><th className="num">Deals</th><th className="num">Business</th><th>On website</th><th /></tr></thead><tbody>
      {list.map((b) => { const ds = D.deals.filter((d) => norm(d.brand) === norm(b.n)); return (
        <tr key={b.id}><td><div className="t">{b.n}</div><div className="sub">{b.cat}</div></td><td><Who name={b.o} /></td><td><span className={`st ${b.st === 'Confirmed' ? 'done' : b.st === 'Negotiation' ? 'review' : 'progress'}`}>{b.st}</span></td>
          <td>{nice(b.last) || '—'}</td><td>{b.next || '—'}</td><td className="num">{ds.length}</td><td className="num">{ds.length ? inr(ds.reduce((s, d) => s + d.value, 0)) : '—'}</td><td>{b.site ? 'Yes' : 'No'}</td><td><button className="btn sm" onClick={() => open(<BrandForm id={b.id} />)}>Edit</button></td></tr>); })}
      {!list.length && <EmptyRow cols={9}>{D.brands.length ? 'No brands match your search.' : 'No brands yet.'}</EmptyRow>}
    </tbody></table></div>
    <p className="foot">Brands are added here automatically when you log a deal or campaign.</p>
  </>;
}

export function BrandForm({ id }: { id?: string }) {
  const { D, me, update, toast } = useStore(), del = useDelete(), old = id ? byId(D.brands, id) : undefined;
  if (id && !old) return null;
  const b = old || { n: '', cat: '', o: me, st: 'Prospect', last: today(), next: '', site: false };
  const remove = () => {
    if ([...D.deals, ...D.camps].some((d) => norm(d.brand) === norm(b.n))) { toast('This brand has deals or campaigns. Remove those first'); return; }
    del('this brand', (d) => { d.brands = d.brands.filter((x) => x.id !== id); });
  };
  return (
    <FormDrawer title={old ? 'Edit brand' : 'Add brand'} onDelete={old && remove} onSave={(v) => {
      const n = v.n.trim(), { site, ...f } = v;
      if (!n) return 'Add the brand name';
      if (D.brands.some((x) => x.id !== id && norm(x.n) === norm(n))) return `${n} is already listed`;
      const near = !old && findBrand(D.brands, n);
      if (near && !confirm(`${near.n} is already listed. Add ${n} as a separate brand?`)) return `Nothing added. Look for ${near.n}`;
      const row = { ...f, n, site: !!site, ord: site ? old?.ord ?? D.brands.length : undefined };
      update((d) => {
        if (!old) { d.brands.push({ id: newId(), ...row } as never); return; }
        const was = norm(old.n);
        [...d.deals, ...d.camps].forEach((x) => { if (norm(x.brand) === was) x.brand = n; });
        d.contacts.forEach((c) => { if (c.kind === 'Brand' && norm(c.org) === was) c.org = n; });
        edit(byId(d.brands, old.id), row);
      }, old ? 'Brand saved' : 'Brand added');
    }}>
      <Field label="Brand" name="n" defaultValue={b.n} required /><Field label="Category" name="cat" defaultValue={b.cat} />
      <Select label="Owner" name="o" items={TEAM} defaultValue={b.o} /><Select label="Status" name="st" items={BRAND_STATUS} defaultValue={b.st} />
      <Field label="Last contact" name="last" type="date" defaultValue={b.last} /><Field label="Next step" name="next" defaultValue={b.next} />
      <label className="ck"><input type="checkbox" name="site" defaultChecked={b.site} />Show in &ldquo;Brands we&apos;ve worked with&rdquo; on the Hook website</label>
      <p className="f w hint">Website changes go live when you publish them from the Creators page.</p>
    </FormDrawer>
  );
}

function ContactList({ tabs }: { tabs: React.ReactNode }) {
  const { D, open } = useStore(), hit = useHit(), list = D.contacts.filter((c) => hit(c.n, c.org, c.email, c.phone, c.notes)).sort((a, b) => a.n.localeCompare(b.n));
  return <>
    <PageHead title="Contacts" text="Everyone at brands and agencies Hook has worked with." sample={D.contacts}><button className="btn go" onClick={() => open(<ContactForm />)}><Icon name="plus" />Add contact</button></PageHead>
    <div className="toolbar">{tabs}</div>
    <div className="tw"><table><thead><tr><th>Name</th><th>Brand or agency</th><th>Email</th><th>Phone</th><th>Worked with</th><th className="num">Deals</th><th /></tr></thead><tbody>
      {list.map((c) => { const ds = D.deals.filter((d) => d.poc === c.id); return (
        <tr key={c.id}><td><div className="t">{c.n}</div>{c.notes && <div className="sub">{c.notes}</div>}</td><td>{c.org}<div className="sub">{c.kind}</div></td>
          <td>{c.email ? <a className="link" href={mailto(c.email)}>{c.email}</a> : '—'}</td><td>{c.phone ? <a className="link nw" href={`tel:${c.phone.replace(/[^\d+]/g, '')}`}>{c.phone}</a> : '—'}</td>
          <td>{[...new Set(ds.map((d) => creatorName(D, d.creator)))].join(', ') || '—'}</td><td className="num">{ds.length}</td><td><button className="btn sm" onClick={() => open(<ContactForm id={c.id} />)}>Edit</button></td></tr>); })}
      {!list.length && <EmptyRow cols={7}>{D.contacts.length ? 'No contacts match your search.' : "No contacts yet. They're also added when you log a deal."}</EmptyRow>}
    </tbody></table></div>
  </>;
}

export function ContactForm({ id, start }: { id?: string; start?: Partial<Contact> }) {
  const { D, update } = useStore(), del = useDelete(), old = id ? byId(D.contacts, id) : undefined;
  if (id && !old) return null;
  const c = { n: '', org: '', kind: 'Brand', email: '', phone: '', notes: '', ...start, ...old };
  return (
    <FormDrawer title={old ? 'Edit contact' : 'Add contact'} onDelete={old && (() => del('this contact', (d) => { d.contacts = d.contacts.filter((x) => x.id !== id); d.deals.forEach((x) => { if (x.poc === id) x.poc = null; }); }))}
      onSave={(v) => {
        const f = v as unknown as Omit<Contact, 'id'>, same = findContact(D.contacts, f, id);
        if (old && same) return `${same.n} at ${same.org} already has these details`;
        update((d) => { if (old) edit(byId(d.contacts, old.id), f); else linkContact(d, f); }, old ? 'Contact saved' : same ? `${same.n} is already in your contacts` : 'Contact added');
      }}>
      <Field label="Name" name="n" defaultValue={c.n} required /><Field label="Brand or agency" name="org" defaultValue={c.org} required /><Select label="Type" name="kind" items={['Brand', 'Agency']} defaultValue={c.kind} />
      <Field label="Phone" name="phone" type="tel" defaultValue={c.phone} /><Field wide label="Email" name="email" type="email" defaultValue={c.email} /><Area label="Notes" name="notes" defaultValue={c.notes} />
    </FormDrawer>
  );
}

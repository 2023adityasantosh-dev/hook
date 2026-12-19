'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useHit, useStore } from '@/lib/store';
import type { Mail } from '@/lib/types';
import { byId, findContact } from '@/lib/rules';
import { mailto, newId, norm } from '@/lib/format';
import { Empty, Field, FormDrawer, Options, PageHead, Seg } from '../ui';
import { ContactForm } from './Brands';

export function Inbox() {
  const { D, me, open, update, toast } = useStore(), hit = useHit(), [box, setBox] = useState('mine'), wanted = useSearchParams().get('id'), [id, setId] = useState(wanted || '');
  const list = D.mails.filter((m) => (box === 'all' || m.to === me) && hit(m.from, m.sub, m.txt)), m = byId(D.mails, id);
  const show = (k: string) => { setId(k); if (byId(D.mails, k)?.read === false) update((d) => { byId(d.mails, k)!.read = true; }); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (wanted) show(wanted); }, [wanted]);
  const set = (v: Partial<Mail>, msg: string) => update((d) => { Object.assign(byId(d.mails, id)!, v); }, msg);
  const keep = (x: Mail) => { const c = findContact(D.contacts, { n: x.from, org: '', email: x.email }); if (c) toast(`${c.n} is already in your contacts`); else open(<ContactForm start={{ n: x.from, email: x.email }} />); };
  return <>
    <PageHead title="Creator inbox" text="Email from every creator account in one place." sample={D.mails}><button className="btn" onClick={() => open(<Accounts />)}>Email accounts</button></PageHead>
    <div className="note">No real inbox is connected yet, so these are sample emails. Reply opens your own email app, so it sends from your address, not the creator&apos;s.</div>
    <div className="toolbar"><Seg value={box} onPick={(k) => { setBox(k); setId(''); }} items={[['mine', 'Assigned to me', D.mails.filter((x) => x.to === me).length], ['all', 'All emails', D.mails.length]]} /></div>
    <div className="inbox">
      <div className="mails">{list.map((x) => <button key={x.id} className={`mail ${x.read ? '' : 'un'} ${x.id === id ? 'on' : ''}`} onClick={() => show(x.id)}><span className="l"><span>{x.from}{byId(D.accounts, x.acc) && ` to ${byId(D.accounts, x.acc)!.c}`}</span><span>{x.when}</span></span><b>{x.sub}</b><div className="sub">{x.to}, {x.rep ? 'replied' : 'needs a reply'}</div></button>)}{!list.length && <Empty>No emails here.</Empty>}</div>
      <div className="sec read" style={{ paddingBottom: 22 }}>{m ? <>
        <h2>{m.sub}</h2><div style={{ color: 'var(--muted)' }}>{m.from}, {m.email}</div><div className="txt">{m.txt}</div>
        <div className="toolbar" style={{ margin: 0 }}>
          <select className="inp s" aria-label="Assigned to" value={m.to} onChange={(e) => set({ to: e.target.value }, `Assigned to ${e.target.value}`)}><Options items={[['Prajkta', 'Assigned to Prajkta'], ['Keshav', 'Assigned to Keshav']]} /></select>
          <button className="btn sm" onClick={() => set({ rep: !m.rep }, m.rep ? 'Marked as needs a reply' : 'Marked as replied')}>{m.rep ? 'Mark as needs a reply' : 'Mark as replied'}</button>
          <a className="btn sm" href={mailto(m.email, `Re: ${m.sub}`)}>Reply in email app</a><button className="btn sm" onClick={() => keep(m)}>Save sender to contacts</button>
        </div></> : <Empty>Pick an email to read it.</Empty>}</div>
    </div>
  </>;
}

export function Accounts() {
  const { D, update } = useStore();
  return (
    <FormDrawer title="Email accounts" save="Add" onSave={(v) => { if (D.accounts.some((a) => norm(a.email) === norm(v.email))) return 'That account is already listed'; update((d) => { d.accounts.push({ id: newId(), c: v.c.trim(), email: v.email.trim() }); }, 'Added to the list. It still needs connecting'); }}>
      <div className="f w">{D.accounts.map((a) => <div className="item" key={a.id}><div className="body"><b>{a.c}</b><p>{a.email}</p></div><span className="st">Not connected</span><button type="button" className="btn sm" onClick={() => confirm(`Remove ${a.email} from the list?`) && update((d) => { d.accounts = d.accounts.filter((x) => x.id !== a.id); }, 'Removed')}>Remove</button></div>)}</div>
      <Field label="Creator" name="c" required /><Field label="Email" name="email" type="email" required />
    </FormDrawer>
  );
}

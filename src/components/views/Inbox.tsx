'use client';
import { useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { useHit, useStore } from '@/lib/store';
import type { Letter } from '@/lib/google';
import type { Mail } from '@/lib/types';
import { byId, findContact, needsReply } from '@/lib/rules';
import { newId, norm, when } from '@/lib/format';
import { FOUNDERS } from '@/lib/constants';
import { Empty, Field, FormDrawer, Options, PageHead, Seg, Select } from '../ui';
import { ContactForm } from './Brands';

export function Inbox() {
  const { D, me, open, update, toast, google, syncGoogle } = useStore(), hit = useHit(), wanted = useSearchParams().get('id');
  const [box, setBox] = useState('reply'), [acc, setAcc] = useState(''), [id, setId] = useState('');
  const inBox = (m: Mail, k: string) => (!acc || m.acc === acc) && (k === 'all' || (m.to === me && (k === 'mine' || needsReply(m))));
  const list = D.mails.filter((m) => inBox(m, box) && hit(m.from, m.email, m.sub, m.txt)).sort((a, b) => b.at - a.at), m = byId(D.mails, id);
  const boxes = google?.links.filter((l) => l.key.startsWith('mail:')) || [], broken = boxes.filter((l) => l.error);
  const show = (k: string) => { setId(k); if (byId(D.mails, k)?.read === false) update((d) => { const x = byId(d.mails, k); if (x) x.read = true; }); };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { if (wanted) { setBox('all'); show(wanted); } }, [wanted]);
  const set = (v: Partial<Mail>, msg: string) => update((d) => { const x = byId(d.mails, id); if (x) Object.assign(x, v); }, msg);
  const keep = (x: Mail) => { const c = findContact(D.contacts, { n: x.from, org: '', email: x.email }); if (c) toast(`${c.n} is already in your contacts`); else open(<ContactForm start={{ n: x.from, email: x.email }} />); };
  const status = (x: Mail) => (x.rep ? 'replied' : x.auto ? 'no reply needed' : 'needs a reply');
  return <>
    <PageHead title="Creator inbox" text="Email from every creator account in one place.">{boxes.length > 0 && <button className="btn" onClick={() => syncGoogle(true)}>Check now</button>}<button className={`btn ${boxes.length ? '' : 'go'}`} onClick={() => open(<Accounts />)}>Email accounts</button></PageHead>
    {google && !boxes.length && <div className="note">{google.ready ? 'No inbox is connected yet. Open Email accounts to connect one.' : 'Gmail needs the Google client ID and secret first. Settings shows how.'}</div>}
    {broken.length > 0 && <div className="note" role="status">{broken.map((l) => <div key={l.key}>{l.email}: {l.error}.</div>)}</div>}
    <div className="toolbar">
      <Seg value={box} onPick={(k) => { setBox(k); setId(''); }} items={[['reply', 'Needs my reply', D.mails.filter((x) => inBox(x, 'reply')).length], ['mine', 'Assigned to me', D.mails.filter((x) => inBox(x, 'mine')).length], ['all', 'All emails', D.mails.filter((x) => inBox(x, 'all')).length]]} />
      {D.accounts.length > 1 && <select className="inp s" aria-label="Creator" value={acc} onChange={(e) => { setAcc(e.target.value); setId(''); }}><Options items={[['', 'Every creator'], ...D.accounts.map((a) => [a.id, a.c] as [string, string])]} /></select>}
    </div>
    <div className="inbox">
      <div className="mails">{list.map((x) => <button key={x.id} className={`mail ${x.read ? '' : 'un'} ${x.id === id ? 'on' : ''}`} onClick={() => show(x.id)}><span className="l"><span>{x.from}{byId(D.accounts, x.acc) && ` to ${byId(D.accounts, x.acc)!.c}`}</span><span>{when(x.at)}</span></span><b>{x.sub}</b><div className="sub">{x.to}, {status(x)}</div></button>)}{!list.length && <Empty>{!D.mails.length ? 'Emails show here once an inbox is connected.' : box === 'reply' ? 'Nothing is waiting for your reply.' : 'No emails here.'}</Empty>}</div>
      <div className="sec read" style={{ paddingBottom: 22 }}>{m ? <>
        <h2>{m.sub}</h2><div style={{ color: 'var(--muted)', overflowWrap: 'anywhere' }}>{m.from}, {m.email}</div>
        <Letters key={`${m.id}${m.last}`} m={m} />
        <div className="toolbar" style={{ margin: 0 }}>
          <select className="inp s" aria-label="Assigned to" value={m.to} onChange={(e) => set({ to: e.target.value }, `Assigned to ${e.target.value}`)}><Options items={FOUNDERS.map((f) => [f, `Assigned to ${f}`] as [string, string])} /></select>
          <a className="btn sm" href={`https://mail.google.com/mail/?authuser=${encodeURIComponent(byId(D.accounts, m.acc)?.email || '')}#all/${m.th || ''}`} target="_blank" rel="noreferrer">Reply in Gmail</a>
          <button className="btn sm" onClick={() => set(needsReply(m) ? { rep: true } : { rep: false, auto: undefined }, needsReply(m) ? 'Marked as replied' : 'Marked as needs a reply')}>{needsReply(m) ? 'Mark as replied' : 'Mark as needs a reply'}</button>
          <button className="btn sm" onClick={() => keep(m)}>Save sender to contacts</button>
        </div></> : <Empty>Pick an email to read it.</Empty>}</div>
    </div>
  </>;
}

/** Reads the whole conversation from Gmail when it's opened. */
function Letters({ m }: { m: Mail }) {
  const [l, setL] = useState<Letter[] | null>(null), [error, setError] = useState('');
  useEffect(() => {
    let on = true;
    fetch(`/api/google?mail=${encodeURIComponent(m.id)}`, { cache: 'no-store' }).then(async (r) => { const j = await r.json(); if (!on) return; if (r.ok) setL(j.letters); else setError(j.error); }).catch(() => on && setError("The full email couldn't be loaded. Check your connection"));
    return () => { on = false; };
  }, [m.id]);
  if (!l) return <div className="txt">{m.txt}{'\n\n'}<span role="status" style={{ color: 'var(--muted)' }}>{error ? `${error}.` : 'Loading the full email'}</span></div>;
  return <div className="letters">{l.map((x) => <article key={x.id}><div className="l"><b>{x.from}</b><span>{when(x.at)}</span></div><div className="txt">{x.text || 'This message has no text.'}</div>{x.files.length > 0 && <p className="foot">Attached: {x.files.join(', ')}. Open it in Gmail to download.</p>}</article>)}</div>;
}

export function Accounts() {
  const { D, me, update, google, connectGoogle, disconnectGoogle } = useStore(), [busy, setBusy] = useState('');
  const link = (id: string) => google?.links.find((l) => l.key === `mail:${id}`);
  const off = async (id: string, email: string, remove: boolean) => {
    const on = link(id);
    if (!confirm(`${remove ? 'Remove' : 'Disconnect'} ${email}?${on ? ' Its emails leave Hook OS. Nothing changes in Gmail.' : ''}`)) return;
    setBusy(id);
    if ((!on || await disconnectGoogle('mail', id)) && remove) update((d) => { d.accounts = d.accounts.filter((x) => x.id !== id); }, 'Removed');
    setBusy('');
  };
  return (
    <FormDrawer title="Email accounts" save="Add to list" onSave={(v) => { if (D.accounts.some((a) => norm(a.email) === norm(v.email))) return 'That account is already listed'; update((d) => { d.accounts.push({ id: newId(), c: v.c.trim(), email: v.email.trim().toLowerCase(), to: v.to }); }, 'Added. Open Email accounts to connect it'); }}>
      <div className="f w">{D.accounts.map((a) => { const on = link(a.id); return (
        <div className="item acct" key={a.id}><div className="body"><b>{a.c}</b><p>{a.email}</p>{on?.error && <p className="bad">{on.error}.</p>}
          <select className="inp s" aria-label={`New emails for ${a.c} go to`} value={a.to || me} onChange={(e) => update((d) => { const x = byId(d.accounts, a.id); if (x) x.to = e.target.value; }, `New emails for ${a.c} go to ${e.target.value}`)}><Options items={FOUNDERS.map((f) => [f, `New emails go to ${f}`] as [string, string])} /></select></div>
          <span className={`st ${on && !on.error ? 'done' : ''}`}>{!on ? 'Not connected' : on.error ? 'Needs attention' : 'Connected'}</span>
          {google?.ready && (!on || on.error) && <button type="button" className="btn sm go" onClick={() => connectGoogle('mail', a.id)}>{on ? 'Connect again' : 'Connect'}</button>}
          {on && <button type="button" className="btn sm" disabled={busy === a.id} onClick={() => off(a.id, a.email, false)}>Disconnect</button>}
          <button type="button" className="btn sm" disabled={busy === a.id} onClick={() => off(a.id, a.email, true)}>Remove</button></div>); })}
        <p className="foot">Connect opens Google. Sign in there with the creator&apos;s own inbox. Hook OS can read the last 30 days, up to 50 conversations for each inbox, and can&apos;t send or delete anything.</p></div>
      <Field label="Creator" name="c" required /><Field label="Gmail address" name="email" type="email" required /><Select label="New emails go to" name="to" items={FOUNDERS} defaultValue={me} />
    </FormDrawer>
  );
}

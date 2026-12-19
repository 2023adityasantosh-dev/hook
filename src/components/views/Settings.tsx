'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { LISTS, type Data, type List, type Row } from '@/lib/types';
import type { Result } from '@/lib/import';
import { pl, today } from '@/lib/format';
import { FOUNDERS } from '@/lib/constants';
import { Icon, PageHead, Section } from '../ui';

const NAMES: [List, string][] = [['creators', 'Creators'], ['brands', 'Brands'], ['contacts', 'Contacts'], ['deals', 'Deals'], ['payments', 'Payments'], ['camps', 'Campaigns'], ['flows', 'Onboarding'], ['tasks', 'Tasks'], ['events', 'Meetings'], ['expenses', 'Expenses'], ['mails', 'Emails'], ['reps', 'Salespeople'], ['rtasks', 'Sales tasks'], ['leads', 'Leads'], ['eod', 'End-of-day notes']];
const PART = 'Started', YES = 'Connected', NO = 'Not set up';

export function Settings() {
  const { D, session, google } = useStore(), boxes = google?.links.filter((l) => l.key.startsWith('mail:')).length || 0, cals = FOUNDERS.filter((f) => google?.links.some((l) => l.key === `cal:${f}`)), shared = session.mode === 'live', site = D.meta.some((m) => m.id === 'site');
  const links: [string, string, string][] = [
    ['Shared database', shared ? 'Everyone signed in sees the same records' : "Records are kept in a private file on this computer, so other devices can't see them", shared ? YES : 'This computer'],
    ['Separate logins', shared ? 'Founders use Google or a password, and each salesperson has a password' : 'They switch on with the shared database', shared ? YES : NO],
    ['Hook website', site ? 'The live creator and brand lists are copied here' : 'Copy the live list from the Creators page', site ? YES : NO],
    ['Google Calendar', cals.length === 2 ? 'Both founders' : cals.length ? `${cals[0]} only. The other founder connects from their own Calendar page` : 'Each founder connects theirs on the Calendar page', cals.length === 2 ? YES : cals.length ? PART : NO],
    ['Creator inboxes', `${boxes} of ${pl(D.accounts.length, 'inbox').replace('inboxs', 'inboxes')} connected. Add and connect them on the Inbox page`, !boxes ? NO : boxes < D.accounts.length ? PART : YES],
  ];
  return <>
    <PageHead title="Settings" text="Your data, who sees what, and what's connected." />
    <div className="cols">
      <div><Import /><Records /></div>
      <div>
        <Section title="Connections">{links.map(([t, x, s]) => <div className="item" key={t}><div className="body"><b>{t}</b><p>{x}</p></div><span className={`st ${s === NO ? '' : 'done'}`}>{s}</span></div>)}</Section>
        {google && !google.ready && <Section title="Turn on Google"><p style={{ margin: '10px 0' }}>Calendar and Gmail need a client ID and secret from Google Cloud. The README has the steps. Add them as GOOGLE_CLIENT_ID and GOOGLE_CLIENT_SECRET, with this redirect address in Google:</p><p style={{ overflowWrap: 'anywhere', marginBottom: 14 }}><code>{google.redirect}</code></p></Section>}
        <Section title="Who sees what"><table className="mx" style={{ minWidth: 0 }}><thead><tr><th /><th>Founders</th><th>Salespeople</th></tr></thead><tbody>
          {([['Deals, commission and markup', 0], ['Expenses', 0], ['Brands and contacts', 0], ['Creator inboxes', 0], ['Both calendars', 0], ['All sales updates', 0], ['Own tasks, leads and notes', 1]] as const).map(([t, s]) => <tr key={t}><td>{t}</td><td className="yes">Yes</td><td className={s ? 'yes' : 'no'}>{s ? 'Yes' : 'No'}</td></tr>)}
        </tbody></table>{!shared && <p className="foot">This applies once people sign in with their own passwords. Until then, anyone using Hook OS here can open every page.</p>}</Section>
      </div>
    </div>
  </>;
}

/** Reads the spreadsheets in the browser, shows what would change, and waits for a yes. */
function Import() {
  const { D, update, toast } = useStore(), [r, setR] = useState<Result | null>(null), [busy, setBusy] = useState(false);
  const site = D.creators.some((c) => c.onSite);
  const pick = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true); setR(null);
    try {
      const [{ readXlsx }, { readSheets }] = await Promise.all([import('@/lib/xlsx'), import('@/lib/import')]);
      const x = readSheets(D, (await Promise.all(files.map(readXlsx))).flat());
      setR(x);
    } catch (e) { toast((e as Error).message); }
    setBusy(false);
  };
  const save = () => {
    update((d) => { for (const o of r!.ops) { const l = d[o.list] as Row[], i = l.findIndex((x) => x.id === o.id); if (i >= 0) l[i] = o.row!; else l.push(o.row!); } }, 'Imported');
    setR(null);
  };
  return (
    <Section title="Bring in spreadsheets">
      <p style={{ margin: '10px 0' }}>Choose the Brand Contacts file, or the Brand Collabs sheet (in Google Sheets: File, Download, Microsoft Excel). You can do this every month: anything already here is skipped.</p>
      {!site ? <div className="note">Copy the creators from the website first, on the Creators page, so deals link to the right people.</div> : (
        <label className="btn filebtn">{busy ? 'Reading' : 'Choose files'}<input type="file" accept=".xlsx" multiple onChange={(e) => { pick([...(e.target.files || [])]); e.target.value = ''; }} /></label>)}
      {r && <div className="found-in">
        <ul>{r.lines.map((x) => <li key={x}>{x}</li>)}</ul>
        {r.warnings.length > 0 && <><b>Please check</b><ul>{r.warnings.map((x) => <li key={x}>{x}</li>)}</ul></>}
        {r.ops.length ? <div className="ph-acts"><button className="btn" onClick={() => setR(null)}>Cancel</button><button className="btn go" onClick={save}>Import</button></div> : <p>Everything in this file is already in Hook OS.</p>}
      </div>}
    </Section>
  );
}

/** How much is stored, with a file that backs it all up or moves it to another Hook OS, such as from this computer to the website. */
function Records() {
  const { D, update, toast } = useStore(), total = NAMES.reduce((n, [l]) => n + D[l].length, 0);
  const save = () => {
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([JSON.stringify({ hookOS: 1, data: { ...D, events: D.events.filter((e) => !e.src), mails: D.mails.filter((m) => !m.src) } })], { type: 'application/json' })); a.download = `hook-os-backup-${today()}.json`; a.click(); URL.revokeObjectURL(a.href);
    toast('Backup downloaded. It holds private data, so keep it somewhere safe');
  };
  const load = async (f?: File) => {
    if (!f) return;
    let x: { hookOS?: number; data?: Partial<Data> } | null = null;
    try { x = JSON.parse(await f.text()); } catch { /* handled below */ }
    if (x?.hookOS !== 1 || !x.data) { toast("That isn't a Hook OS backup"); return; }
    const fresh = LISTS.map((l) => { const have = new Set((D[l] as Row[]).map((r) => r.id)), rows = x!.data![l] as Row[] | undefined; return [l, (Array.isArray(rows) ? rows : []).filter((r) => r && typeof r.id === 'string' && !have.has(r.id))] as const; });
    const n = fresh.reduce((t, [, r]) => t + r.length, 0);
    if (!n) { toast('Everything in this backup is already here'); return; }
    if (confirm(`Add ${pl(n, 'record')} from this backup? Nothing already here is changed.`)) update((d) => { for (const [l, rows] of fresh) (d[l] as Row[]).push(...rows); }, `${pl(n, 'record')} added`);
  };
  return (
    <Section title="Your records" side={pl(total, 'record')}>
      <table className="mx" style={{ minWidth: 0 }}><tbody>{NAMES.map(([l, n]) => <tr key={l}><td>{n}</td><td className="num">{D[l].length}</td></tr>)}</tbody></table>
      <p style={{ margin: '12px 0 8px' }}>A backup holds everything except passwords and what comes from Google. Load it on another Hook OS to move your records there.</p>
      <div className="ph-acts"><button className="btn" style={{ margin: '4px 0 14px' }} onClick={save}><Icon name="down" />Download backup</button><label className="btn filebtn">Load backup<input type="file" accept=".json" onChange={(e) => { load(e.target.files?.[0]); e.target.value = ''; }} /></label></div>
    </Section>
  );
}

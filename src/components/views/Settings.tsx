'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import { LISTS, type Data, type List, type Row } from '@/lib/types';
import type { Result } from '@/lib/import';
import { pl } from '@/lib/format';
import { Empty, PageHead, Section } from '../ui';

const NAMES: [List, string][] = [['creators', 'Creators'], ['brands', 'Brands'], ['contacts', 'Contacts'], ['deals', 'Deals'], ['payments', 'Payments'], ['camps', 'Campaigns'], ['flows', 'Onboarding'], ['tasks', 'Tasks'], ['events', 'Meetings'], ['expenses', 'Expenses'], ['mails', 'Emails'], ['reps', 'Salespeople'], ['rtasks', 'Sales tasks'], ['leads', 'Leads'], ['eod', 'End-of-day notes']];
const YES = 'Connected', NO = 'Not set up';

export function Settings() {
  const { D, session } = useStore(), shared = session.mode === 'live', site = D.meta.some((m) => m.id === 'site');
  const links: [string, string, string][] = [
    ['Shared database', shared ? 'Everyone signed in sees the same records' : session.mode === 'local' ? "Records are kept in a private file on this computer, so other devices can't see them" : 'This site shows sample data only', shared ? YES : session.mode === 'local' ? 'This computer' : NO],
    ['Separate logins', shared ? 'One password per founder, and one per salesperson' : 'They switch on with the shared database', shared ? YES : NO],
    ['Hook website', site ? 'The live creator and brand lists are copied here' : 'Copy the live list from the Creators page', site ? YES : NO],
    ['Google Calendar', "Needs Prajkta's and Keshav's accounts", NO], ['Creator inboxes', `${pl(D.accounts.length, 'account')} listed, none connected`, NO],
  ];
  return <>
    <PageHead title="Settings" text="Your data, who sees what, and what's connected." />
    <div className="cols">
      <div><Import /><DataTable /></div>
      <div>
        <Section title="Connections">{links.map(([t, x, s]) => <div className="item" key={t}><div className="body"><b>{t}</b><p>{x}</p></div><span className={`st ${s === NO ? '' : 'done'}`}>{s}</span></div>)}</Section>
        <Section title="Who sees what"><table className="mx" style={{ minWidth: 0 }}><thead><tr><th /><th>Founders</th><th>Salespeople</th></tr></thead><tbody>
          {([['Deals, commission and markup', 0], ['Expenses', 0], ['Brands and contacts', 0], ['Creator inboxes', 0], ['Both calendars', 0], ['All sales updates', 0], ['Own tasks, leads and notes', 1]] as const).map(([t, s]) => <tr key={t}><td>{t}</td><td className="yes">Yes</td><td className={s ? 'yes' : 'no'}>{s ? 'Yes' : 'No'}</td></tr>)}
        </tbody></table>{!shared && <p className="foot">This applies once people sign in with their own passwords. Until then, anyone using Hook OS here can open every page.</p>}</Section>
      </div>
    </div>
  </>;
}

/** Reads the spreadsheets in the browser, shows what would change, and waits for a yes. */
function Import() {
  const { D, session, update, toast } = useStore(), [r, setR] = useState<Result | null>(null), [busy, setBusy] = useState(false);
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
      {session.mode === 'demo' ? <div className="note">Connect the database first, so real contacts and deals are kept somewhere private.</div> : !site ? <div className="note">Copy the creators from the website first, on the Creators page, so deals link to the right people.</div> : (
        <label className="btn filebtn">{busy ? 'Reading' : 'Choose files'}<input type="file" accept=".xlsx" multiple onChange={(e) => { pick([...(e.target.files || [])]); e.target.value = ''; }} /></label>)}
      {r && <div className="found-in">
        <ul>{r.lines.map((x) => <li key={x}>{x}</li>)}</ul>
        {r.warnings.length > 0 && <><b>Please check</b><ul>{r.warnings.map((x) => <li key={x}>{x}</li>)}</ul></>}
        {r.ops.length ? <div className="ph-acts"><button className="btn" onClick={() => setR(null)}>Cancel</button><button className="btn go" onClick={save}>Import</button></div> : <p>Everything in this file is already in Hook OS.</p>}
      </div>}
    </Section>
  );
}

/** Says plainly which records are real and which were made up. */
function DataTable() {
  const { D, session, update } = useStore(), demo = LISTS.reduce((n, l) => n + (D[l] as Row[]).filter((x) => x.demo).length, 0);
  const clear = () => confirm(`Remove ${pl(demo, 'sample record')}? Your real records stay.`) && update((d) => { for (const l of LISTS) (d as Record<List, Row[]>)[l] = (d[l] as Row[]).filter((x) => !x.demo) as never; }, 'Sample data removed');
  return (
    <Section title="Real and sample data" side={demo ? `${demo} sample` : 'All real'}>
      <table className="mx" style={{ minWidth: 0 }}><thead><tr><th>Records</th><th className="num">Real</th><th className="num">Sample</th></tr></thead><tbody>
        {NAMES.map(([l, n]) => { const all = D[l as keyof Data] as Row[], s = all.filter((x) => x.demo).length; return <tr key={l}><td>{n}</td><td className="num">{all.length - s}</td><td className="num">{s}</td></tr>; })}
      </tbody></table>
      {demo > 0 && session.mode !== 'demo' ? <button className="btn sm" style={{ margin: '12px 0' }} onClick={clear}>Remove all sample data</button> : !demo && <Empty>No sample data left.</Empty>}
    </Section>
  );
}

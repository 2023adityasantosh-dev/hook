'use client';
import { useMemo, useState } from 'react';
import { useStore } from '@/lib/store';
import type { Ev } from '@/lib/types';
import { hue } from '@/lib/constants';
import { byId, calendarOf, clash, other, sameTime, times } from '@/lib/rules';
import { fmt, iso, newId, nice, today, weekStart, when } from '@/lib/format';
import { css, DrawerHead, edit, Field, FormDrawer, Icon, PageHead, SectionHead, Seg, Select, useDelete, type Values } from '../ui';

export function Calendar() {
  const { D, me, open, google, syncGoogle, connectGoogle, disconnectGoogle } = useStore(), all = useMemo(() => calendarOf(D.events), [D.events]), [view, setView] = useState('both'), [week, setWeek] = useState(0), them = other(me), who = view === 'mine' ? me : view === 'other' ? them : '';
  const start = weekStart(), days = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + week * 7 + i));
  const link = (n: string) => google?.links.find((l) => l.key === `cal:${n}`), mine = link(me), theirs = link(them);
  return <>
    <PageHead title="Calendar" text={`${fmt(days[0], { day: 'numeric', month: 'short' })} to ${fmt(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}`}>
      <button className="btn" onClick={() => setWeek(week - 1)}>Previous</button><button className="btn" onClick={() => setWeek(0)}>This week</button><button className="btn" onClick={() => setWeek(week + 1)}>Next</button><button className="btn go" onClick={() => open(<EventForm />)}><Icon name="plus" />Add meeting</button>
    </PageHead>
    <div className="toolbar"><Seg value={view} onPick={setView} items={[['mine', 'My calendar'], ['other', `${them}'s calendar`], ['both', 'Combined']]} /></div>
    <div className="cal">{days.map((d) => { const k = iso(d); return (
      <div key={k} className={`day ${k === today() ? 'now' : ''}`}><h4>{fmt(d, { weekday: 'short', day: 'numeric' })}</h4>
        {all.filter((e) => e.d === k && (!who || e.who === who || e.who === 'Both')).sort((a, b) => a.s.localeCompare(b.s)).map((e) => { const same = !who && sameTime(all, e); return (
          <button key={e.id} className={`ev ${e.who === me ? 'mine' : ''}`} style={css({ '--hue': e.who === 'Both' ? '#862e9c' : hue(e.who) })} onClick={() => open(e.src ? <GoogleEvent e={e} /> : <EventForm id={e.id} />)}>
            <b>{e.t}</b><small>{times(e)}</small><small>{e.who === 'Both' ? 'Prajkta and Keshav' : e.who}</small>{clash(all, e) ? <em>Double-booked</em> : same && <em>Same time as {same.who}</em>}</button>); })}
      </div>); })}</div>
    {google && <div className="sec" style={{ marginTop: 18 }}><SectionHead title="Google Calendar" />
      <div className="item acct"><div className="body"><b>{me}</b><p>{mine ? mine.error ? `${mine.error}.` : `${mine.email}. ${mine.ok ? `Checked ${when(mine.ok)}` : 'Getting your meetings'}` : google.ready ? 'Your Google meetings will show here. Hook OS can only read them.' : 'Add the Google client ID and secret first. Settings shows how.'}</p></div>
        {mine && <button className="btn sm" onClick={() => syncGoogle(true)}>Check now</button>}
        {mine && <button className="btn sm" onClick={() => confirm('Disconnect your Google Calendar? Its meetings leave Hook OS. Nothing changes in Google.') && disconnectGoogle('cal', me)}>Disconnect</button>}
        {google.ready && (!mine || mine.error) && <button className="btn sm go" onClick={() => connectGoogle('cal', me)}>{mine ? 'Connect again' : 'Connect'}</button>}</div>
      <div className="item"><div className="body"><b>{them}</b><p>{theirs ? theirs.error ? `${theirs.error}. ${them} can fix this from their own login.` : theirs.ok ? `Connected. Checked ${when(theirs.ok)}` : 'Connected' : `Not connected. ${them} connects it from their own login.`}</p></div></div>
      <p className="foot" style={{ margin: '10px 0 14px' }}>Google meetings show from 30 days ago to 90 days ahead. Private ones only say &quot;Busy&quot;.</p></div>}
  </>;
}

/** Google meetings are changed in Google, so Hook OS only shows them. */
function GoogleEvent({ e }: { e: Ev }) {
  return <><DrawerHead title={e.t}><p>{nice(e.d)}, {times(e).toLowerCase()}</p></DrawerHead><div className="db"><p>{e.who === 'Both' ? 'On both calendars' : `On ${e.who}'s calendar`}, from Google.</p>{e.link && e.t !== 'Busy' && <a className="btn" href={e.link} target="_blank" rel="noreferrer">Open in Google Calendar</a>}</div></>;
}
const toGoogle = (e: Ev) => { const at = (t: string) => `${e.d}T${t}00`.replace(/[-:]/g, ''); return `https://calendar.google.com/calendar/render?${new URLSearchParams({ action: 'TEMPLATE', text: e.t, dates: `${at(e.s)}/${at(e.e)}`, ctz: 'Asia/Kolkata' })}`; };

export function EventForm({ id }: { id?: string }) {
  const { D, me, update } = useStore(), all = useMemo(() => calendarOf(D.events), [D.events]), del = useDelete(), old = id ? byId(D.events, id) : undefined, e = old || { t: '', who: me, d: today(), s: '11:00', e: '11:30' }, [live, setLive] = useState<Values>(e as unknown as Values);
  if (id && !old) return null;
  const at = { ...live, id: id || 'new' } as unknown as Ev, c = live.s && live.e ? clash(all, at) || sameTime(all, at) : undefined;
  return (
    <FormDrawer title={old ? 'Edit meeting' : 'Add meeting'} onInput={setLive} onDelete={old && (() => del('this meeting', (d) => { d.events = d.events.filter((x) => x.id !== id); }))}
      onSave={(v) => { if (v.e <= v.s) return 'The end time must be after the start'; update((d) => { if (old) edit(byId(d.events, old.id), v); else d.events.push({ id: newId(), ...v } as unknown as Ev); }, old ? 'Meeting saved' : 'Meeting added'); }}>
      <Field wide label="Meeting" name="t" defaultValue={e.t} required /><Select label="Whose calendar?" name="who" items={['Prajkta', 'Keshav', 'Both']} defaultValue={e.who} /><Field label="Date" name="d" type="date" defaultValue={e.d} required />
      <Field label="Starts" name="s" type="time" defaultValue={e.s} required /><Field label="Ends" name="e" type="time" defaultValue={e.e} required />
      <div className="calc warn" role="status">{c && `${c.who === 'Both' ? 'Both founders have' : `${c.who} has`} "${c.t}" from ${c.s} to ${c.e}.`}</div>
      {old && <a className="btn f w" style={{ justifyContent: 'center' }} href={toGoogle(old)} target="_blank" rel="noreferrer">Add to Google Calendar too</a>}
    </FormDrawer>
  );
}

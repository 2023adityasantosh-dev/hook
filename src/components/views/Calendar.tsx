'use client';
import { useState } from 'react';
import { useStore } from '@/lib/store';
import type { Ev } from '@/lib/types';
import { hue } from '@/lib/constants';
import { byId, clash, other, sameTime } from '@/lib/rules';
import { fmt, iso, newId, today, weekStart } from '@/lib/format';
import { css, edit, Field, FormDrawer, Icon, PageHead, Seg, Select, useDelete, type Values } from '../ui';

export function Calendar() {
  const { D, me, open } = useStore(), [view, setView] = useState('both'), [week, setWeek] = useState(0), them = other(me), who = view === 'mine' ? me : view === 'other' ? them : '';
  const start = weekStart(), days = Array.from({ length: 7 }, (_, i) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + week * 7 + i));
  return <>
    <PageHead title="Calendar" text={`${fmt(days[0], { day: 'numeric', month: 'short' })} to ${fmt(days[6], { day: 'numeric', month: 'short', year: 'numeric' })}`} sample={D.events}>
      <button className="btn" onClick={() => setWeek(week - 1)}>Previous</button><button className="btn" onClick={() => setWeek(0)}>This week</button><button className="btn" onClick={() => setWeek(week + 1)}>Next</button><button className="btn go" onClick={() => open(<EventForm />)}><Icon name="plus" />Add meeting</button>
    </PageHead>
    <div className="toolbar"><Seg value={view} onPick={setView} items={[['mine', 'My calendar'], ['other', `${them}'s calendar`], ['both', 'Combined']]} /></div>
    <div className="cal">{days.map((d) => { const k = iso(d); return (
      <div key={k} className={`day ${k === today() ? 'now' : ''}`}><h4>{fmt(d, { weekday: 'short', day: 'numeric' })}</h4>
        {D.events.filter((e) => e.d === k && (!who || e.who === who || e.who === 'Both')).sort((a, b) => a.s.localeCompare(b.s)).map((e) => { const same = !who && sameTime(D.events, e); return (
          <button key={e.id} className={`ev ${e.who === me ? 'mine' : ''}`} style={css({ '--hue': e.who === 'Both' ? '#862e9c' : hue(e.who) })} onClick={() => open(<EventForm id={e.id} />)}>
            <b>{e.t}</b><small>{e.s} to {e.e}</small><small>{e.who === 'Both' ? 'Prajkta and Keshav' : e.who}</small>{clash(D.events, e) ? <em>Double-booked</em> : same && <em>Same time as {same.who}</em>}</button>); })}
      </div>); })}</div>
    <p className="foot">Google Calendar isn&apos;t connected yet, so only meetings added here show up.</p>
  </>;
}

export function EventForm({ id }: { id?: string }) {
  const { D, me, update } = useStore(), del = useDelete(), old = id ? byId(D.events, id) : undefined, e = old || { t: '', who: me, d: today(), s: '11:00', e: '11:30' }, [live, setLive] = useState<Values>(e as unknown as Values);
  if (id && !old) return null;
  const at = { ...live, id: id || 'new' } as unknown as Ev, c = live.s && live.e ? clash(D.events, at) || sameTime(D.events, at) : undefined;
  return (
    <FormDrawer title={old ? 'Edit meeting' : 'Add meeting'} onInput={setLive} onDelete={old && (() => del('this meeting', (d) => { d.events = d.events.filter((x) => x.id !== id); }))}
      onSave={(v) => { if (v.e <= v.s) return 'The end time must be after the start'; update((d) => { if (old) edit(byId(d.events, old.id), v); else d.events.push({ id: newId(), ...v } as unknown as Ev); }, old ? 'Meeting saved' : 'Meeting added'); }}>
      <Field wide label="Meeting" name="t" defaultValue={e.t} required /><Select label="Whose calendar?" name="who" items={['Prajkta', 'Keshav', 'Both']} defaultValue={e.who} /><Field label="Date" name="d" type="date" defaultValue={e.d} required />
      <Field label="Starts" name="s" type="time" defaultValue={e.s} required /><Field label="Ends" name="e" type="time" defaultValue={e.e} required />
      <div className="calc warn" role="status">{c && `${c.who === 'Both' ? 'Both founders have' : `${c.who} has`} "${c.t}" from ${c.s} to ${c.e}.`}</div>
    </FormDrawer>
  );
}

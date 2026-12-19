'use client';
import { useState } from 'react';
import { useHit, useStore } from '@/lib/store';
import type { Creator, Social } from '@/lib/types';
import { CREATOR_STATUS, CREATOR_TYPES } from '@/lib/constants';
import { byId, followers } from '@/lib/rules';
import { inr, norm, num, pl, slug } from '@/lib/format';
import { Area, CreatorPhoto, edit, EmptyRow, Field, FormDrawer, Icon, PageHead, Seg, Select, useDelete, type Values } from '../ui';

export function Creators() {
  const { D, open, toast } = useStore(), hit = useHit(), [tab, setTab] = useState('All'), [sel, setSel] = useState<Set<string>>(new Set());
  const test = (c: Creator, k: string) => k === 'All' || c.type === k;
  const list = D.creators.filter((c) => test(c, tab) && hit(c.n, c.handle, c.niche, c.niches.join(' '), c.loc)).sort((a, b) => a.ord - b.ord);
  const pick = (ids: string[], on: boolean) => setSel((s) => { const n = new Set(s); ids.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; });
  const csv = () => {
    const rows = [['Creator', 'Instagram', 'Type', 'Niche', 'Followers', 'Average views', 'Engagement', 'Location', 'Audience', 'Package rate INR (1 Reel + 1 month ad rights)', 'Status'], ...D.creators.filter((c) => sel.has(c.id)).map((c) => [c.n, c.handle, c.type, c.niche, followers(c), c.avgViews, c.engagement, c.loc, c.aud, c.rate || '', c.st])];
    // A leading =, +, - or @ would run as a formula in Excel, so it gets an apostrophe.
    const cell = (x: unknown) => `"${String(x ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`, a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'hook-creators.csv'; a.click(); URL.revokeObjectURL(a.href);
    toast(`Exported ${pl(sel.size, 'creator')}`);
  };
  return <>
    <PageHead title="Creators" text={`${pl(D.creators.length, 'creator')} on the roster.`}><button className="btn go" onClick={() => open(<CreatorForm />)}><Icon name="plus" />Add creator</button></PageHead>
    <div className="toolbar"><Seg value={tab} onPick={setTab} items={([['All', 'All'], ...CREATOR_TYPES.map((t) => [t, t])] as [string, string][]).map(([k, l]) => [k, l, D.creators.filter((c) => test(c, k)).length])} /></div>
    <div className="tw"><table><thead><tr><th style={{ width: 36 }}><input type="checkbox" aria-label="Select all" checked={list.length > 0 && list.every((c) => sel.has(c.id))} onChange={(e) => pick(list.map((c) => c.id), e.target.checked)} /></th><th>Creator</th><th>Type</th><th>Main niche</th><th className="num">Followers</th><th className="num">Package rate</th><th>Status</th><th /></tr></thead><tbody>
      {list.map((c) => <tr key={c.id}><td><input type="checkbox" aria-label={`Select ${c.n}`} checked={sel.has(c.id)} onChange={(e) => pick([c.id], e.target.checked)} /></td>
        <td><div className="who"><CreatorPhoto c={c} /><div><span className="t">{c.n}</span>{c.handle && <div className="sub"><a href={`https://www.instagram.com/${c.handle.slice(1)}`} target="_blank" rel="noreferrer">{c.handle}</a></div>}{c.note && <div className="sub">{c.note}</div>}</div></div></td>
        <td>{c.type}</td><td>{c.niche || '—'}</td><td className="num">{followers(c) || '—'}</td><td className="num">{c.rate ? inr(c.rate) : 'Not set'}</td>
        <td><span className={`st ${c.st === 'Active' ? 'done' : c.st === 'Onboarding' ? 'progress' : ''}`}>{c.st}</span></td><td><button className="btn sm" onClick={() => open(<CreatorForm id={c.id} />)}>Edit</button></td></tr>)}
      {!list.length && <EmptyRow cols={8}>No creators match.</EmptyRow>}
    </tbody></table></div>
    <p className="foot">Package rate covers 1 Reel plus 1 month of ad rights.</p>
    {sel.size > 0 && <div className="selbar"><div><b>{sel.size} selected</b></div><div className="spacer" /><button className="btn sm ghost" onClick={() => setSel(new Set())}>Clear</button><button className="btn sm go" onClick={csv}><Icon name="down" />Export to CSV</button></div>}
  </>;
}

/** Crops to a square and shrinks, so photos stay small. */
async function shrink(f: File) {
  const b = await createImageBitmap(f), s = Math.min(b.width, b.height), n = Math.min(400, s), k = document.createElement('canvas');
  k.width = k.height = n; k.getContext('2d')!.drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, n, n);
  return k.toDataURL('image/jpeg', 0.84);
}
const list = (s: string) => [...new Set(s.split(',').map((x) => x.trim()).filter(Boolean))];
const cleanHandle = (v: string) => { const h = v.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@+/, ''); return h && `@${h}`; };
const LINKS = [['youtube', 'YouTube link'], ['linkedin', 'LinkedIn link'], ['twitter', 'X link'], ['github', 'GitHub link']] as const;

export function CreatorForm({ id }: { id?: string }) {
  const { D, update, toast } = useStore(), del = useDelete(), old = id ? byId(D.creators, id) : undefined, [photo, setPhoto] = useState(old?.photo || '');
  if (id && !old) return null;
  const c: Partial<Creator> = old || { type: 'Exclusive', st: 'Onboarding', country: 'India', niches: [] }, link = (p: string) => c.socials?.find((s) => s.platform === p)?.url || '';

  const save = (v: Values) => {
    const n = v.n.trim(), handle = cleanHandle(v.handle), niches = list(v.niches), niche = v.niche.trim() || niches[0] || '';
    if (!n) return 'Add a name';
    if (handle && D.creators.some((x) => x.id !== id && x.handle.toLowerCase() === handle.toLowerCase())) return `${handle} is already on the roster`;
    if (!handle && D.creators.some((x) => x.id !== id && norm(x.n) === norm(n))) return "There's already a creator with that name. Add their Instagram handle to tell them apart";
    const socials: Social[] = [];
    if (handle) socials.push({ ...c.socials?.find((s) => s.platform === 'instagram'), platform: 'instagram', url: `https://www.instagram.com/${handle.slice(1)}`, handle });
    for (const [p, label] of LINKS) { const u = v[p].trim(); if (!u) continue; if (!/^https?:\/\//i.test(u)) return `The ${label} should start with https://`; socials.push({ platform: p, url: u, handle: u === link(p) ? c.socials!.find((s) => s.platform === p)!.handle : u.replace(/^https?:\/\/(www\.)?/i, '') }); }
    const row = { n, handle, photo, niche, niches: niches.length ? niches : niche ? [niche] : [], type: v.type as Creator['type'], st: v.st as Creator['st'], f: v.f.trim(), avgViews: v.avgViews.trim(), engagement: v.engagement.trim(), country: v.country.trim() || 'India', tagline: v.tagline.trim(), bio: v.bio.trim(), specialties: list(v.specialties), socials, rate: num(v.rate), loc: v.loc.trim(), aud: v.aud.trim(), note: v.note.trim(), fk: v.fk.trim() };
    update((d) => {
      if (old) edit(byId(d.creators, old.id), row); else { let k = slug(n); for (let i = 2; byId(d.creators, k); i++) k = `${slug(n)}-${i}`; d.creators.push({ id: k, ord: Math.max(-1, ...d.creators.map((x) => x.ord)) + 1, ...row }); }
    }, old ? 'Creator saved' : 'Creator added');
  };
  const remove = () => {
    if (D.deals.some((d) => d.creator === id) || D.payments.some((p) => p.creator === id) || D.camps.some((k) => k.cr.includes(id!))) { toast(`${old!.n} has deals or campaigns. Set their status to Left instead`); return; }
    del(`${old!.n} from the roster`, (d) => { d.creators = d.creators.filter((x) => x.id !== id); d.flows = d.flows.filter((x) => x.c !== id); });
  };
  return (
    <FormDrawer title={old ? 'Edit creator' : 'Add creator'} onSave={save} onDelete={old && remove}>
      <div><CreatorPhoto c={{ ...c, n: c.n || 'New', photo } as Creator} size="l" /></div>
      <label className="f">Photo<input type="file" accept="image/*" onChange={async (e) => { const f = e.target.files?.[0]; if (f) try { setPhoto(await shrink(f)); } catch { toast("That file isn't a photo this browser can read"); } }} /></label>
      <Field label="Name" name="n" defaultValue={c.n} required /><Field label="Instagram" name="handle" defaultValue={c.handle} placeholder="@handle or link" />
      <Select label="Type" name="type" items={CREATOR_TYPES} defaultValue={c.type} /><Select label="Status" name="st" items={CREATOR_STATUS} defaultValue={c.st} />
      <Field label="Main niche" name="niche" defaultValue={c.niche} /><Field label="Niches, separated by commas" name="niches" defaultValue={c.niches?.join(', ')} />
      <h3 className="f w fh">Working with Hook</h3>
      <Field label="Package rate (₹)" name="rate" type="number" min="0" step="any" defaultValue={c.rate || ''} /><Field label="Followers, from the sheet" name="fk" defaultValue={c.fk} placeholder="130K" />
      <Field label="Location" name="loc" defaultValue={c.loc} /><Field label="Audience" name="aud" defaultValue={c.aud} /><Area label="Private note" name="note" defaultValue={c.note} />
      <h3 className="f w fh">Profile</h3>
      <Field label="Followers" name="f" defaultValue={c.f === '—' ? '' : c.f} placeholder="130K" /><Field label="Average views" name="avgViews" defaultValue={c.avgViews} />
      <Field label="Engagement" name="engagement" defaultValue={c.engagement} placeholder="8.5%" /><Field label="Country" name="country" defaultValue={c.country} />
      <Field wide label="Tagline" name="tagline" defaultValue={c.tagline} /><Area label="Bio" name="bio" defaultValue={c.bio} /><Field wide label="Specialties, separated by commas" name="specialties" defaultValue={c.specialties?.join(', ')} />
      {LINKS.map(([p, label]) => <Field key={p} label={label} name={p} defaultValue={link(p)} placeholder="https://" />)}
    </FormDrawer>
  );
}

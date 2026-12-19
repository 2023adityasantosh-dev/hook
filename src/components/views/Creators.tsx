'use client';
import { useCallback, useEffect, useState } from 'react';
import { useHit, useStore } from '@/lib/store';
import type { Creator, Social } from '@/lib/types';
import { CREATOR_STATUS, CREATOR_TYPES } from '@/lib/constants';
import { byId, followers } from '@/lib/rules';
import { inr, norm, num, pl, slug } from '@/lib/format';
import { Area, CreatorPhoto, edit, EmptyRow, Field, FormDrawer, Icon, PageHead, Seg, Select, useDelete, type Values } from '../ui';

export function Creators() {
  const { D, open, toast } = useStore(), hit = useHit(), [tab, setTab] = useState('All'), [sel, setSel] = useState<Set<string>>(new Set());
  const test = (c: Creator, k: string) => k === 'All' || (k === 'Website' ? c.onSite : k === 'Off' ? !c.onSite : c.type === k);
  const list = D.creators.filter((c) => test(c, tab) && hit(c.n, c.handle, c.niche, c.niches.join(' '), c.loc)).sort((a, b) => +b.onSite - +a.onSite || a.ord - b.ord);
  const pick = (ids: string[], on: boolean) => setSel((s) => { const n = new Set(s); ids.forEach((i) => (on ? n.add(i) : n.delete(i))); return n; });
  const csv = () => {
    const rows = [['Creator', 'Instagram', 'Type', 'Niche', 'Followers', 'Average views', 'Engagement', 'Location', 'Audience', 'Package rate INR (1 Reel + 1 month ad rights)', 'Status'], ...D.creators.filter((c) => sel.has(c.id)).map((c) => [c.n, c.handle, c.type, c.niche, followers(c), c.avgViews, c.engagement, c.loc, c.aud, c.rate || '', c.st])];
    // A leading =, +, - or @ would run as a formula in Excel, so it gets an apostrophe.
    const cell = (x: unknown) => `"${String(x ?? '').replace(/^([=+\-@])/, "'$1").replace(/"/g, '""')}"`, a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob(['\ufeff' + rows.map((r) => r.map(cell).join(',')).join('\n')], { type: 'text/csv' })); a.download = 'hook-creators.csv'; a.click(); URL.revokeObjectURL(a.href);
    toast(`Exported ${pl(sel.size, 'creator')}`);
  };
  return <>
    <PageHead title="Creators" text={`${pl(D.creators.length, 'creator')} on the roster.`} sample={D.creators}><button className="btn go" onClick={() => open(<CreatorForm />)}><Icon name="plus" />Add creator</button></PageHead>
    <Website />
    <div className="toolbar"><Seg value={tab} onPick={setTab} items={([['All', 'All'], ...CREATOR_TYPES.map((t) => [t, t]), ['Website', 'On website'], ['Off', 'Not on website']] as [string, string][]).map(([k, l]) => [k, l, D.creators.filter((c) => test(c, k)).length])} /></div>
    <div className="tw"><table><thead><tr><th style={{ width: 36 }}><input type="checkbox" aria-label="Select all" checked={list.length > 0 && list.every((c) => sel.has(c.id))} onChange={(e) => pick(list.map((c) => c.id), e.target.checked)} /></th><th>Creator</th><th>Type</th><th>Main niche</th><th className="num">Followers</th><th className="num">Package rate</th><th>Status</th><th>On website</th><th /></tr></thead><tbody>
      {list.map((c) => <tr key={c.id}><td><input type="checkbox" aria-label={`Select ${c.n}`} checked={sel.has(c.id)} onChange={(e) => pick([c.id], e.target.checked)} /></td>
        <td><div className="who"><CreatorPhoto c={c} /><div><span className="t">{c.n}</span>{c.handle && <div className="sub"><a href={`https://www.instagram.com/${c.handle.slice(1)}`} target="_blank" rel="noreferrer">{c.handle}</a></div>}{c.note && <div className="sub">{c.note}</div>}</div></div></td>
        <td>{c.type}</td><td>{c.niche || '—'}</td><td className="num">{followers(c) || '—'}</td><td className="num">{c.rate ? inr(c.rate) : 'Not set'}</td>
        <td><span className={`st ${c.st === 'Active' ? 'done' : c.st === 'Onboarding' ? 'progress' : ''}`}>{c.st}</span></td><td>{c.onSite ? 'Yes' : 'No'}</td><td><button className="btn sm" onClick={() => open(<CreatorForm id={c.id} />)}>Edit</button></td></tr>)}
      {!list.length && <EmptyRow cols={9}>No creators match.</EmptyRow>}
    </tbody></table></div>
    <p className="foot">Package rate covers 1 Reel plus 1 month of ad rights. Rates, status and notes stay in Hook OS and are never published.</p>
    {sel.size > 0 && <div className="selbar"><div><b>{sel.size} selected</b></div><div className="spacer" /><button className="btn sm ghost" onClick={() => setSel(new Set())}>Clear</button><button className="btn sm go" onClick={csv}><Icon name="down" />Export to CSV</button></div>}
  </>;
}

interface SiteInfo { url: string; creators: number; brands: number; canPublish: boolean; copied: boolean; stale: boolean; changes: string[] }
/** What's live on the Hook website, and a button to publish what changed. */
function Website() {
  const { D, session, toast, reload } = useStore(), [info, setInfo] = useState<SiteInfo | null>(null), [error, setError] = useState(''), [busy, setBusy] = useState('');
  const look = useCallback(async () => {
    const r = await fetch('/api/website', { cache: 'no-store' }).catch(() => null), j = await r?.json().catch(() => null);
    if (r?.ok) { setInfo(j); setError(''); } else setError(j?.error || "The website's list couldn't be reached");
  }, []);
  useEffect(() => { const t = setTimeout(look, 700); return () => clearTimeout(t); }, [look, D.creators, D.brands]);
  const run = async (action: 'pull' | 'publish') => {
    if (action === 'pull' && info?.changes.length && !info.stale && !confirm(`This replaces ${pl(info.changes.length, 'unpublished change')} with what's on the website. Continue?`)) return;
    if (action === 'publish' && !confirm(`Publish ${pl(info!.changes.length, 'change')} to the live Hook website?\n\n${info!.changes.join('\n')}`)) return;
    setBusy(action);
    const r = await fetch('/api/website', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action }) }).catch(() => null), j = await r?.json().catch(() => null);
    setBusy('');
    toast(!r?.ok ? j?.error || "Couldn't reach the website" : action === 'pull' ? `Copied ${j.creators} creators and ${j.brands} brands from the website` : j.refreshed ? 'Published. The website is up to date' : 'Published. The website picks it up within 4 hours');
    await reload(); look();
  };
  const site = info?.url.replace(/^https?:\/\//, '');
  return (
    <div className="site">
      <span className="ic"><Icon name="eye" /></span>
      <div className="body">
        <b>{error ? 'Hook website' : info ? <>Live on <a className="link" href={info.url} target="_blank" rel="noreferrer">{site}</a>: {info.creators} creators, {info.brands} brands</> : 'Checking the Hook website'}</b>
        <p>{error || !info ? error : session.mode === 'demo' ? 'Connect the database to manage the website from here.' : !info.copied ? 'Copy the live list here to start managing it.' : info.stale ? 'Someone changed the website outside Hook OS. Get the latest list before publishing.'
          : info.changes.length ? `${pl(info.changes.length, 'change')} not published: ${info.changes.slice(0, 3).join(', ')}${info.changes.length > 3 ? ' and more' : ''}.${info.canPublish ? '' : ' Publishing needs the Supabase secret key.'}` : 'Hook OS matches the website.'}</p>
      </div>
      {session.mode !== 'demo' && info && <div className="ph-acts">
        <button className={`btn sm ${info.copied && !info.stale ? '' : 'go'}`} disabled={!!busy} onClick={() => run('pull')}>{busy === 'pull' ? 'Copying' : info.copied ? 'Get latest from website' : 'Copy from website'}</button>
        {info.copied && info.canPublish && !info.stale && info.changes.length > 0 && <button className="btn sm go" disabled={!!busy} onClick={() => run('publish')}>{busy === 'publish' ? 'Publishing' : 'Publish'}</button>}
      </div>}
    </div>
  );
}

/** Crops to a square and shrinks, so photos stay small. */
async function shrink(f: File) {
  const b = await createImageBitmap(f), s = Math.min(b.width, b.height), n = Math.min(640, s), k = document.createElement('canvas');
  k.width = k.height = n; k.getContext('2d')!.drawImage(b, (b.width - s) / 2, (b.height - s) / 2, s, s, 0, 0, n, n);
  return k.toDataURL('image/jpeg', 0.84);
}
const list = (s: string) => [...new Set(s.split(',').map((x) => x.trim()).filter(Boolean))];
const cleanHandle = (v: string) => { const h = v.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@+/, ''); return h && `@${h}`; };
const LINKS = [['youtube', 'YouTube link'], ['linkedin', 'LinkedIn link'], ['twitter', 'X link'], ['github', 'GitHub link']] as const;

export function CreatorForm({ id }: { id?: string }) {
  const { D, update, toast } = useStore(), del = useDelete(), old = id ? byId(D.creators, id) : undefined, [photo, setPhoto] = useState(old?.photo || ''), [onSite, setOnSite] = useState(old?.onSite || false);
  if (id && !old) return null;
  const c: Partial<Creator> = old || { type: 'Exclusive', st: 'Onboarding', country: 'India', niches: [] }, link = (p: string) => c.socials?.find((s) => s.platform === p)?.url || '';
  const others = D.creators.filter((x) => x.onSite && x.id !== id).sort((a, b) => a.ord - b.ord), place = old?.onSite ? others.filter((x) => x.ord < old.ord).length : others.length;

  const save = (v: Values) => {
    const n = v.n.trim(), handle = cleanHandle(v.handle), niches = list(v.niches), niche = v.niche.trim() || niches[0] || '';
    if (!n) return 'Add a name';
    if (handle && D.creators.some((x) => x.id !== id && x.handle.toLowerCase() === handle.toLowerCase())) return `${handle} is already on the roster`;
    if (!handle && D.creators.some((x) => x.id !== id && norm(x.n) === norm(n))) return "There's already a creator with that name. Add their Instagram handle to tell them apart";
    if (onSite && (!handle || !photo || !niche)) return `The website needs ${!handle ? 'an Instagram handle' : !photo ? 'a photo' : 'a main niche'}`;
    const socials: Social[] = [];
    if (handle) socials.push({ ...c.socials?.find((s) => s.platform === 'instagram'), platform: 'instagram', url: `https://www.instagram.com/${handle.slice(1)}`, handle });
    for (const [p, label] of LINKS) { const u = v[p].trim(); if (!u) continue; if (!/^https?:\/\//i.test(u)) return `The ${label} should start with https://`; socials.push({ platform: p, url: u, handle: u === link(p) ? c.socials!.find((s) => s.platform === p)!.handle : u.replace(/^https?:\/\/(www\.)?/i, '') }); }
    const row = { n, handle, photo, niche, niches: niches.length ? niches : niche ? [niche] : [], type: v.type as Creator['type'], st: v.st as Creator['st'], onSite, f: v.f.trim(), avgViews: v.avgViews.trim(), engagement: v.engagement.trim(), country: v.country.trim() || 'India', tagline: v.tagline.trim(), bio: v.bio.trim(), specialties: list(v.specialties), socials, rate: num(v.rate), loc: v.loc.trim(), aud: v.aud.trim(), note: v.note.trim(), fk: v.fk.trim() };
    update((d) => {
      let x = old && byId(d.creators, old.id);
      if (x) edit(x, row); else { let k = slug(n); for (let i = 2; byId(d.creators, k); i++) k = `${slug(n)}-${i}`; d.creators.push({ id: k, ord: d.creators.length, ...row }); x = d.creators[d.creators.length - 1]; }
      if (onSite) { const l = others.map((o) => byId(d.creators, o.id)!); l.splice(Math.min(l.length, Math.max(0, num(v.place) - 1)), 0, x); l.forEach((o, i) => { if (o.ord !== i) o.ord = i; }); }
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
      <h3 className="f w fh">Only in Hook OS</h3>
      <Field label="Package rate (₹)" name="rate" type="number" min="0" step="any" defaultValue={c.rate || ''} /><Field label="Followers, latest" name="fk" defaultValue={c.fk} placeholder="130K" />
      <Field label="Location" name="loc" defaultValue={c.loc} /><Field label="Audience" name="aud" defaultValue={c.aud} /><Area label="Private note" name="note" defaultValue={c.note} />
      <h3 className="f w fh">Hook website</h3>
      <label className="ck"><input type="checkbox" checked={onSite} onChange={(e) => setOnSite(e.target.checked)} />Show on the Hook website</label>
      <Field label="Followers shown" name="f" defaultValue={c.f === '—' ? '' : c.f} placeholder="130K" /><Field label="Average views" name="avgViews" defaultValue={c.avgViews} />
      <Field label="Engagement" name="engagement" defaultValue={c.engagement} placeholder="8.5%" /><Field label="Country" name="country" defaultValue={c.country} />
      {onSite && <Field label={`Position, 1 to ${others.length + 1}`} name="place" type="number" min="1" max={others.length + 1} defaultValue={place + 1} />}
      <Field wide label="Tagline" name="tagline" defaultValue={c.tagline} /><Area label="Bio" name="bio" defaultValue={c.bio} /><Field wide label="Specialties, separated by commas" name="specialties" defaultValue={c.specialties?.join(', ')} />
      {LINKS.map(([p, label]) => <Field key={p} label={label} name={p} defaultValue={link(p)} placeholder="https://" />)}
    </FormDrawer>
  );
}

import 'server-only';
import { createHash, createHmac } from 'crypto';
import { dbKind, SB_KEY, SB_URL } from './db';
import type { Brand, Creator, Data, Op, Social } from '../types';
import { findBrand } from '../rules';

/**
 * The Hook website reads two public files from Supabase storage: roster.json and brands.json.
 * This is the creator dashboard's storage code (muski987/hook-creator-add-dashboard), moved into Hook OS.
 * Reading needs no key. Publishing needs the secret key of the website's own project: WEBSITE_SUPABASE_KEY,
 * or SUPABASE_SECRET_KEY when Hook OS uses that same project.
 */
export const SITE_URL = (process.env.SITE_URL || 'https://hookmgmt.in').replace(/\/$/, '');
const BUCKET = 'hook-website', KEEP = 20;
const URL_ = (process.env.WEBSITE_SUPABASE_URL || 'https://ddlygfapvfqnpwjutlxt.supabase.co').trim().replace(/\/$/, '');
const KEY = (process.env.WEBSITE_SUPABASE_KEY || (SB_URL === URL_ ? SB_KEY : '')).trim();
const sbHeaders = (extra: Record<string, string> = {}) => ({ apikey: KEY, ...(KEY.startsWith('eyJ') && { Authorization: `Bearer ${KEY}` }), ...extra });
const PUBLIC = `${URL_}/storage/v1/object/public/${BUCKET}`;
export const canPublish = () => Boolean(KEY);

export interface SiteCreator {
  id: string; name: string; handle: string; image: string; followers: string; followersNum?: number; avgViews?: string; engagement?: string;
  niches: string[]; primaryNiche: string; platforms: string[]; country: string; type: 'exclusive' | 'partner'; bio: string; tagline: string; specialties: string[]; socials: Social[];
}

async function readJson<T>(file: string): Promise<T[]> {
  const res = await fetch(canPublish() ? `${URL_}/storage/v1/object/${BUCKET}/${file}` : `${PUBLIC}/${file}?t=${Date.now()}`, { headers: canPublish() ? sbHeaders() : {}, cache: 'no-store', signal: AbortSignal.timeout(10_000) });
  if (!res.ok) throw new Error(`The website's list couldn't be read (${res.status})`);
  const d = await res.json();
  if (!Array.isArray(d)) throw new Error("The website's list isn't in the expected format");
  return d as T[];
}
export const readSite = async () => { const [roster, brands] = await Promise.all([readJson<SiteCreator>('roster.json'), readJson<string>('brands.json')]); return { roster, brands }; };
export const hashOf = (v: unknown) => createHash('sha1').update(JSON.stringify(v)).digest('hex');

async function upload(path: string, body: BodyInit, type: string, seconds: number) {
  const res = await fetch(`${URL_}/storage/v1/object/${BUCKET}/${path}`, { method: 'POST', headers: sbHeaders({ 'Content-Type': type, 'x-upsert': 'true', 'cache-control': `max-age=${seconds}` }), body, cache: 'no-store' });
  if (!res.ok) throw new Error(`Saving to the website failed (${res.status})`);
}
async function pruneHistory() {
  const res = await fetch(`${URL_}/storage/v1/object/list/${BUCKET}`, { method: 'POST', headers: sbHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ prefix: 'history', limit: 1000, sortBy: { column: 'name', order: 'desc' } }), cache: 'no-store' });
  if (!res.ok) return;
  const old = ((await res.json()) as { name: string }[]).slice(KEEP).map((f) => `history/${f.name}`);
  if (old.length) await fetch(`${URL_}/storage/v1/object/${BUCKET}`, { method: 'DELETE', headers: sbHeaders({ 'Content-Type': 'application/json' }), body: JSON.stringify({ prefixes: old }), cache: 'no-store' });
}

/** Tells the website to refresh now. Without it, the site still picks changes up within 4 hours. */
async function notifySite() {
  const key = process.env.REFRESH_SECRET;
  if (!key) return false;
  const ts = String(Date.now()), sig = createHmac('sha256', key).update(`revalidate:${ts}`).digest('hex');
  try { return (await fetch(`${SITE_URL}/api/revalidate`, { method: 'POST', headers: { 'x-hook-ts': ts, 'x-hook-sig': sig }, cache: 'no-store', signal: AbortSignal.timeout(10_000) })).ok; } catch { return false; }
}

/* ---- Hook OS record <-> website record ---- */
export const handleOf = (v: string) => { const h = v.trim().replace(/^(https?:\/\/)?(www\.)?instagram\.com\//i, '').replace(/[/?#].*$/, '').replace(/^@+/, ''); return h ? `@${h}` : ''; };

/** Only these fields are ever published. Rates, notes and statuses stay in Hook OS. */
export function toSite(c: Creator): SiteCreator {
  const handle = handleOf(c.handle), prev = c.socials || [], insta = prev.find((s) => s.platform === 'instagram');
  const socials: Social[] = [{ platform: 'instagram', url: `https://www.instagram.com/${handle.slice(1)}`, handle, ...(insta?.followers && { followers: insta.followers }) },
    ...prev.filter((s) => s.platform !== 'instagram' && /^https?:\/\//i.test(s.url)).map((s) => ({ platform: s.platform, url: s.url, handle: s.handle || s.url.replace(/^https?:\/\/(www\.)?/i, '') }))];
  const niches = c.niches.filter(Boolean);
  return {
    id: c.id, name: c.n, handle, image: c.photo, followers: c.f || '—', ...(c.avgViews && { avgViews: c.avgViews }), ...(c.engagement && { engagement: c.engagement }),
    niches, primaryNiche: c.niche, platforms: [...new Set(socials.map((s) => s.platform))], country: c.country || 'India', type: c.type === 'Exclusive' ? 'exclusive' : 'partner',
    tagline: c.tagline || `${c.niche} creator on Instagram.`, bio: c.bio || `${c.n} creates ${niches.join(', ')} content for an engaged audience on Instagram.`,
    specialties: c.specialties?.length ? c.specialties : niches, socials,
  };
}
const fromSite = (s: SiteCreator, ord: number): Partial<Creator> & { id: string; n: string } => ({
  id: s.id, n: s.name, handle: s.handle, photo: s.image, f: s.followers, avgViews: s.avgViews || '', engagement: s.engagement || '', niche: s.primaryNiche, niches: s.niches,
  country: s.country, tagline: s.tagline, bio: s.bio, specialties: s.specialties, socials: s.socials, onSite: true, ord,
});
const missing = (c: Creator) => !c.handle ? 'an Instagram handle' : !c.photo ? 'a photo' : !c.niche ? 'a main niche' : !c.niches.length ? 'at least one niche' : '';

/** Compares by meaning, so a missing field and an empty one don't count as a change. */
const view = (s: SiteCreator) => JSON.stringify([s.name, s.handle, s.image, s.followers || '—', s.avgViews || '', s.engagement || '', s.niches, s.primaryNiche, s.country, s.type, s.tagline, s.bio, s.specialties, s.socials.map((x) => [x.platform, x.url])]);
export const siteCreators = (D: Data) => D.creators.filter((c) => c.onSite).sort((a, b) => a.ord - b.ord);
export const siteBrands = (D: Data) => D.brands.filter((b) => b.site).sort((a, b) => (a.ord || 0) - (b.ord || 0)).map((b) => b.n);

export function changes(D: Data, site: { roster: SiteCreator[]; brands: string[] }) {
  const mine = siteCreators(D).map(toSite), out: string[] = [];
  for (const m of mine) { const s = site.roster.find((x) => x.id === m.id); if (!s) out.push(`Add ${m.name}`); else if (view(s) !== view(m)) out.push(`Update ${m.name}`); }
  for (const s of site.roster) if (!mine.some((m) => m.id === s.id)) out.push(`Remove ${s.name}`);
  const keep = (a: string[], b: string[]) => a.filter((x) => b.includes(x)).join('|');
  const a = mine.map((m) => m.id), b = site.roster.map((s) => s.id);
  if (keep(a, b) !== keep(b, a)) out.push('Change the creator order');
  if (siteBrands(D).join('|') !== site.brands.join('|')) out.push('Update the brand strip');
  return out;
}

/** Copies the live website list into Hook OS. Internal details such as rates and notes are kept. */
export async function pull(D: Data): Promise<{ ops: Op[]; creators: number; brands: number }> {
  const site = await readSite(), ops: Op[] = [], seen = new Set<string>();
  site.roster.forEach((s, i) => {
    const old = D.creators.find((c) => c.id === s.id) || D.creators.find((c) => c.handle && c.handle.toLowerCase() === s.handle.toLowerCase());
    const type = s.type === 'partner' ? (old?.type === 'UGC' ? 'UGC' : 'Network') : 'Exclusive';
    const row = { type, st: 'Active', rate: 0, loc: '', aud: '', note: '', ...old, ...fromSite(s, i), id: old?.id || s.id } as Creator;
    row.type = type; seen.add(row.id); ops.push({ list: 'creators', id: row.id, row });
  });
  D.creators.filter((c) => c.onSite && !seen.has(c.id)).forEach((c) => ops.push({ list: 'creators', id: c.id, row: { ...c, onSite: false } as Creator }));
  const used = new Set<string>();
  site.brands.forEach((n, i) => {
    const old = findBrand(D.brands.filter((b) => !used.has(b.id)), n), id = old?.id || `site-${n.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`;
    used.add(id);
    ops.push({ list: 'brands', id, row: { cat: '', o: 'Prajkta', st: 'Confirmed', last: '', next: '', ...old, id, n, site: true, ord: i } as Brand });
  });
  D.brands.filter((b) => b.site && !used.has(b.id)).forEach((b) => ops.push({ list: 'brands', id: b.id, row: { ...b, site: false } as Brand }));
  ops.push({ list: 'meta', id: 'site', row: { id: 'site', value: hashOf(site) } as never });
  return { ops, creators: site.roster.length, brands: site.brands.length };
}

/** Puts Hook OS's list on the live website. Stops if someone changed the website since the last copy. */
export async function publish(D: Data): Promise<{ ops: Op[]; refreshed: boolean } | string> {
  if (!canPublish() || dbKind() !== 'supabase') return "Publishing needs the secret key of the website's Supabase project";
  const site = await readSite();
  if (D.meta.find((m) => m.id === 'site')?.value !== hashOf(site)) return 'The website was changed somewhere else. Get the latest version first, then make your change again';
  const list = siteCreators(D), ops: Op[] = [];
  if (!list.length) return 'This would empty the website, so nothing was published';
  for (const c of list) { const m = missing(c); if (m) return `${c.n} needs ${m} before publishing`; }
  const roster: SiteCreator[] = [];
  for (const c of list) {
    const m = c.photo.match(/^data:(image\/(?:jpeg|png|webp));base64,(.+)$/);
    let row = c;
    if (m) {
      const path = `photos/${c.id.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-${Date.now().toString(36)}.${m[1] === 'image/jpeg' ? 'jpg' : m[1].slice(6)}`;
      await upload(path, new Uint8Array(Buffer.from(m[2], 'base64')), m[1], 31_536_000);
      row = { ...c, photo: `${PUBLIC}/${path}` }; ops.push({ list: 'creators', id: c.id, row });
    }
    const num = site.roster.find((s) => s.id === c.id)?.followersNum;
    roster.push({ ...toSite(row), ...(num !== undefined && { followersNum: num }) });
  }
  const brands = siteBrands(D), stamp = new Date().toISOString().replace(/[:.]/g, '-');
  await upload(`history/${stamp}.json`, JSON.stringify(site.roster, null, 2), 'application/json', 3600);
  await upload('roster.json', JSON.stringify(roster, null, 2), 'application/json', 0);
  await upload('brands.json', JSON.stringify(brands, null, 2), 'application/json', 0);
  pruneHistory().catch(() => {});
  ops.push({ list: 'meta', id: 'site', row: { id: 'site', value: hashOf({ roster, brands }) } as never });
  return { ops, refreshed: await notifySite() };
}

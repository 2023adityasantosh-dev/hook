import { NextResponse } from 'next/server';
import { load, write } from '@/lib/server/db';
import { getSession, mode, trusted } from '@/lib/server/session';
import { canPublish, changes, hashOf, publish, pull, readSite, SITE_URL } from '@/lib/server/website';
import { emptyData } from '@/lib/types';

export const dynamic = 'force-dynamic';
const no = (error: string, status: number) => NextResponse.json({ error }, { status });

/** What's on the live website, and what would change if you published now. */
export async function GET() {
  if (!(await trusted())) return no('Not allowed', 403);
  try {
    const demo = mode() === 'demo', D = demo ? emptyData() : await load(), s = await getSession(D);
    if (s?.role !== 'founder') return no('Please sign in again', 401);
    const site = await readSite(), base = D.meta.find((m) => m.id === 'site')?.value;
    return NextResponse.json({ url: SITE_URL, creators: site.roster.length, brands: site.brands.length, canPublish: canPublish(), copied: !!base, stale: !!base && base !== hashOf(site), changes: base ? changes(D, site) : [] });
  } catch (e) { return no((e as Error).message, 502); }
}

export async function POST(req: Request) {
  if (mode() === 'demo') return no('Connect the database first', 404);
  if (!(await trusted())) return no('Not allowed', 403);
  const { action } = await req.json().catch(() => ({}));
  try {
    const D = await load(), s = await getSession(D);
    if (s?.role !== 'founder') return no('Please sign in again', 401);
    if (action === 'pull') { const r = await pull(D); await write(r.ops); return NextResponse.json({ creators: r.creators, brands: r.brands }); }
    if (action === 'publish') { const r = await publish(D); if (typeof r === 'string') return no(r, 409); await write(r.ops); return NextResponse.json({ refreshed: r.refreshed }); }
    return no('Bad request', 400);
  } catch (e) { return no((e as Error).message, 502); }
}

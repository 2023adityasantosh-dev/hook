import { NextResponse } from 'next/server';
import { load } from '@/lib/server/db';
import { getSession, googleLogin, googleReady, mode, trusted } from '@/lib/server/session';
import { begin, disconnect, info, readMail, sync } from '@/lib/server/google';
import { byId } from '@/lib/rules';
import { FOUNDERS } from '@/lib/constants';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;
const no = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The full text of one conversation. */
export async function GET(req: Request) {
  if (mode() === 'setup') return no('No database connected', 404);
  if (!(await trusted())) return no('Not allowed', 403);
  try {
    const s = await getSession(await load());
    if (s?.role !== 'founder') return no('Please sign in again', 401);
    return NextResponse.json({ letters: await readMail(new URL(req.url).searchParams.get('mail') || '') });
  } catch (e) { return no((e as Error).message, 502); }
}

/** login and connect answer with the Google address to open. sync and disconnect answer with what's connected. */
export async function POST(req: Request) {
  if (mode() === 'setup') return no('No database connected', 404);
  if (!(await trusted())) return no('Not allowed', 403);
  const b = ((await req.json().catch(() => null)) || {}) as { action?: string; kind?: string; id?: string; me?: string; force?: boolean };
  try {
    if (b.action === 'login') return googleLogin() && mode() === 'live' ? NextResponse.json({ url: await begin('login') }) : no("Google sign-in isn't set up yet", 503);
    const D = await load(), s = await getSession(D);
    if (s?.role !== 'founder') return no('Please sign in again', 401);
    if (b.action === 'sync') { const changed = await sync(!!b.force); return NextResponse.json({ ...(await info()), changed }); }
    const id = String(b.id || ''), me = s.mode === 'live' ? s.me : FOUNDERS.includes(b.me || '') ? b.me! : s.me;
    if (!googleReady()) return no('Add the Google client ID and secret first', 503);
    if (b.kind !== 'cal' && b.kind !== 'mail') return no('Bad request', 400);
    if (b.kind === 'cal' && id !== me) return no('You can only connect your own calendar', 403);
    if (b.action === 'disconnect') { await disconnect(`${b.kind}:${id}`); return NextResponse.json({ ...(await info()), changed: true }); }
    const acc = byId(D.accounts, id);
    if (b.action !== 'connect' || (b.kind === 'mail' && !acc)) return no('Bad request', 400);
    return NextResponse.json({ url: await begin(b.kind, id, me, b.kind === 'mail' ? acc!.email : '') });
  } catch (e) { return no((e as Error).message, 502); }
}

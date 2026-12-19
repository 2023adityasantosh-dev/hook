import { NextResponse } from 'next/server';
import { load, write } from '@/lib/server/db';
import { getSession, mode, trusted } from '@/lib/server/session';
import { allow, revOf, visible } from '@/lib/server/access';
import type { Op } from '@/lib/types';

export const dynamic = 'force-dynamic';
const no = (error: string, status: number) => NextResponse.json({ error }, { status });

/** The records this person may see. With ?rev=, answers "same" when nothing changed. */
export async function GET(req: Request) {
  if (mode() === 'setup') return no('No database connected', 404);
  if (!(await trusted())) return no('Not allowed', 403);
  try {
    const D = await load(), s = await getSession(D);
    if (!s) return no('Please sign in again', 401);
    const data = visible(D, s), rev = revOf(data);
    return NextResponse.json(new URL(req.url).searchParams.get('rev') === rev ? { same: true } : { rev, data });
  } catch (e) { return no((e as Error).message, 500); }
}

/** Saves the records that changed. */
export async function POST(req: Request) {
  if (mode() === 'setup') return no('No database connected', 404);
  if (!(await trusted())) return no('Not allowed', 403);
  const ops = ((await req.json().catch(() => null)) as { ops?: Op[] } | null)?.ops;
  try {
    const D = await load(), s = await getSession(D);
    if (!s) return no('Please sign in again', 401);
    const good = allow(D, s, ops);
    if (typeof good === 'string') return no(good, 400);
    await write(good);
    return NextResponse.json({ ok: true });
  } catch (e) { return no((e as Error).message, 500); }
}

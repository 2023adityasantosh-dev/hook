import { NextResponse } from 'next/server';
import { loginsReady, mode, signIn, signOut, trusted } from '@/lib/server/session';

export const dynamic = 'force-dynamic';

export async function POST(req: Request) {
  if (!(await trusted())) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  if (mode() !== 'live' || !loginsReady()) return NextResponse.json({ error: 'Logins are not set up yet. Add PRAJKTA_PASSWORD and KESHAV_PASSWORD, then redeploy.' }, { status: 503 });
  const { name, password } = await req.json().catch(() => ({}));
  if (typeof name === 'string' && typeof password === 'string' && password.length < 200) {
    try { if (await signIn(name, password)) return NextResponse.json({ ok: true }); } catch (e) { return NextResponse.json({ error: (e as Error).message }, { status: 500 }); }
  }
  await new Promise((r) => setTimeout(r, 900)); // slows down guessing
  return NextResponse.json({ error: "That name and password don't match" }, { status: 401 });
}
export async function DELETE() {
  if (!(await trusted())) return NextResponse.json({ error: 'Not allowed' }, { status: 403 });
  await signOut();
  return NextResponse.json({ ok: true });
}

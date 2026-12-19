import type { ReactNode } from 'react';
import { App } from '@/components/Shell';
import { Login } from '@/components/Login';
import { load, write } from '@/lib/server/db';
import { getSession, loginsReady, mode, trusted } from '@/lib/server/session';
import { revOf, visible } from '@/lib/server/access';
import { asOps, sampleWork, TEMPLATE } from '@/lib/sample';

export const dynamic = 'force-dynamic';

/** Checks who's asking, then sends only what they may see. Every page shares this, so moving between pages needs no reload. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  if (mode() === 'demo') return <App session={{ mode: 'demo', me: 'Prajkta', role: 'founder' }} initial={null}>{children}</App>;
  if (!(await trusted())) return <p style={{ padding: 40 }}>Open this from http://localhost:3000 on this computer.</p>;
  let D;
  try {
    D = await load();
    if (!D.tpl.length) { await write(asOps({ tpl: TEMPLATE, ...sampleWork() })); D = await load(); } // first run only
  } catch (e) { return <p style={{ padding: 40 }}>Hook OS can&apos;t open its database. {(e as Error).message}</p>; }
  const session = await getSession(D);
  if (!session) return <Login ready={loginsReady()} />;
  const data = visible(D, session);
  return <App session={session} initial={{ data, rev: revOf(data) }}>{children}</App>;
}

import type { ReactNode } from 'react';
import { App } from '@/components/Shell';
import { Login } from '@/components/Login';
import { load, write } from '@/lib/server/db';
import { getSession, googleLogin, mode, setupSteps, trusted } from '@/lib/server/session';
import { redirectUri } from '@/lib/server/google';
import { revOf, visible } from '@/lib/server/access';
import { asOps, TEMPLATE } from '@/lib/template';
import { Setup } from '@/components/Setup';

export const dynamic = 'force-dynamic';

/** Checks who's asking, then sends only what they may see. Every page shares this, so moving between pages needs no reload. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  if (mode() === 'setup') return <Setup steps={setupSteps()} redirect={await redirectUri()} />;
  if (!(await trusted())) return <p style={{ padding: 40 }}>Open this from http://localhost:3000 on this computer.</p>;
  let D;
  try {
    D = await load();
    if (!D.tpl.length) { await write(asOps({ tpl: TEMPLATE })); D = await load(); } // Hook's onboarding steps, on the first run
  } catch (e) { return <p style={{ padding: 40 }}>Hook OS can&apos;t open its database. {(e as Error).message}</p>; }
  const session = await getSession(D);
  if (!session) return <Login google={googleLogin()} />;
  const data = visible(D, session);
  return <App session={session} initial={{ data, rev: revOf(data) }}>{children}</App>;
}

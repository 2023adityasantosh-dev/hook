'use client';
import { useState } from 'react';
import { Icon } from './ui';

export function Login({ ready }: { ready: boolean }) {
  const [error, setError] = useState(ready ? '' : 'Logins are not set up yet. Add PRAJKTA_PASSWORD and KESHAV_PASSWORD, then redeploy.'), [busy, setBusy] = useState(false);
  const go = async (f: HTMLFormElement) => {
    setBusy(true); setError('');
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(f))) }).catch(() => null);
    if (r?.ok) { location.reload(); return; }
    setError((await r?.json().catch(() => null))?.error || "Couldn't reach Hook OS. Check your connection"); setBusy(false);
  };
  return (
    <main className="login"><form className="sec" onSubmit={(e) => { e.preventDefault(); go(e.currentTarget); }}>
      <div className="logo"><b><Icon name="hook" /></b>Hook OS</div>
      <label className="f">Your name<input name="name" autoComplete="username" required autoFocus placeholder="Prajkta" /></label>
      <label className="f">Password<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p className="bad" role="alert">{error}</p>}
      <button className="btn go" disabled={busy || !ready}>{busy ? 'Signing in' : 'Sign in'}</button>
    </form></main>
  );
}

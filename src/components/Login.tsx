'use client';
import { useState } from 'react';
import { Icon } from './ui';

export function Login({ google }: { google: boolean }) {
  const [error, setError] = useState(''), [busy, setBusy] = useState(false);
  const go = async (f: HTMLFormElement) => {
    setBusy(true); setError('');
    const r = await fetch('/api/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(f))) }).catch(() => null);
    if (r?.ok) { location.reload(); return; }
    setError((await r?.json().catch(() => null))?.error || "Couldn't reach Hook OS. Check your connection"); setBusy(false);
  };
  const withGoogle = async () => {
    setBusy(true); setError('');
    const r = await fetch('/api/google', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'login' }) }).catch(() => null), j = await r?.json().catch(() => null);
    if (r?.ok) { location.href = j.url; return; }
    setError(j?.error || "Couldn't reach Hook OS. Check your connection"); setBusy(false);
  };
  return (
    <main className="login"><form className="sec" onSubmit={(e) => { e.preventDefault(); go(e.currentTarget); }}>
      <div className="logo"><b><Icon name="hook" /></b>Hook OS</div>
      {google && <><button type="button" className="btn go" disabled={busy} onClick={withGoogle}>Founders: sign in with Google</button><p>Salespeople: use your name and password.</p></>}
      <label className="f">Your name<input name="name" autoComplete="username" required autoFocus={!google} /></label>
      <label className="f">Password<input name="password" type="password" autoComplete="current-password" required /></label>
      {error && <p className="bad" role="alert">{error}</p>}
      <button className={`btn ${google ? '' : 'go'}`} disabled={busy}>{busy ? 'Signing in' : 'Sign in'}</button>
    </form></main>
  );
}

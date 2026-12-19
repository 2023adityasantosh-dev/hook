'use client';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { StoreProvider, useStore } from '@/lib/store';
import type { Data, Session } from '@/lib/types';
import { FOUNDERS, hue, initials, NAV, PEOPLE } from '@/lib/constants';
import { counts, todos } from '@/lib/rules';
import { Avatar, css, Icon } from './ui';
import { CatButtons, CatCrew } from './Cats';
import { Notifications } from './Notifications';
import { Search } from './Search';
import { MyDay } from './views/MyDay';

/** The frame around every page. It loads in the browser, because "today" depends on the viewer's clock. */
export function App(p: { session: Session; initial: { data: Data; rev: string } | null; children: ReactNode }) {
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);
  if (!ready) return <div className="app" aria-busy="true"><aside className="side"><div className="logo"><b><Icon name="hook" /></b>Hook OS</div></aside><div><header className="top" /><main id="main"><div className="skel" /><div className="skel" /></main></div></div>;
  return <StoreProvider session={p.session} initial={p.initial}><Frame>{p.children}</Frame></StoreProvider>;
}

function Frame({ children }: { children: ReactNode }) {
  const { sales, session, me } = useStore(), path = usePathname(), main = useRef<HTMLElement>(null);
  useEffect(() => { if (main.current) enter(main.current); scrollTo(0, 0); }, [path, me]);
  useEffect(() => {
    // The soft light that follows the pointer across cards.
    const f = (e: PointerEvent) => { const c = (e.target as Element).closest?.<HTMLElement>('.tile,.sec,.tw,.camp,.wstep'); if (c) { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`); } };
    addEventListener('pointermove', f, { passive: true });
    return () => removeEventListener('pointermove', f);
  }, []);
  return (
    <>
      <div className="app">
        <Sidebar />
        <div><TopBar />
          <main id="main" ref={main}>
            {session.mode === 'demo' && <div className="note">This site isn&apos;t connected to a database yet, so everything here is sample data, saved in this browser only.</div>}
            {sales ? <MyDay /> : children}
          </main>
        </div>
      </div>
      <Drawer /><Toast /><CatCrew />
      <div className="fx" id="fx" aria-hidden="true" />
      <div className="aurora" aria-hidden="true">
        <i style={{ left: '-6%', top: '-10%', width: 520, height: 520, background: '#ff6a2b' }} />
        <i style={{ right: '-8%', top: '6%', width: 480, height: 480, background: '#ff4f93', animationDelay: '-6s' }} />
        <i style={{ left: '40%', bottom: '-18%', width: 520, height: 420, background: '#b6f23a', animationDelay: '-11s', opacity: 0.28 }} />
      </div>
    </>
  );
}

function Sidebar() {
  const { D, me, sales, session, viewAs, setQ } = useStore(), path = usePathname();
  const n: Record<string, number> = { '/tasks': counts(D.tasks).open, '/inbox': D.mails.filter((m) => !m.read).length };
  const items: typeof NAV = sales ? [['/', 'My day', 'list']] : NAV;
  return (
    <aside className="side">
      <div className="logo"><b><Icon name="hook" /></b>Hook OS</div>
      <nav className="navs" aria-label="Pages">
        {items.map((x, i) => !x ? <div key={i} className="navgap" /> : (
          <Link key={x[0]} href={x[0]} className={`nav ${path === x[0] || sales ? 'on' : ''}`} aria-current={path === x[0] ? 'page' : undefined} onClick={() => setQ('')}>
            <Icon name={x[2]} />{x[1]}{n[x[0]] !== undefined && <span className="n">{n[x[0]]}</span>}
          </Link>
        ))}
      </nav>
      <div className="me">
        <div className="mecard"><Avatar name={me} /><div><b>{me}</b><small>{PEOPLE[me]?.role || 'Sales'}</small></div></div>
        {session.mode === 'live' ? <button className="btn sm" onClick={logOut}>Sign out</button> : <>
          <label htmlFor="role">Viewing as</label>
          <select id="role" value={me} onChange={(e) => viewAs(e.target.value)}>
            {FOUNDERS.map((f) => <option key={f}>{f}</option>)}
            {D.reps.map((r) => <option key={r.id} value={r.n}>{r.n} (sales preview)</option>)}
          </select></>}
      </div>
    </aside>
  );
}
const logOut = async () => { await fetch('/api/login', { method: 'DELETE' }); location.href = '/'; };

function TopBar() {
  const { D, me, sales, session, viewAs, open, toast } = useStore(), path = usePathname();
  const page = sales ? 'My day' : NAV.find((x) => x && x[0] === path), title = typeof page === 'string' ? page : page ? page[1] : '';
  const theme = () => { const r = document.documentElement, t = r.dataset.theme === 'dark' ? 'light' : 'dark'; r.dataset.theme = t; try { localStorage.setItem('hook-theme', t); } catch { /* private window */ } toast(t === 'dark' ? 'Dark theme on' : 'Light theme on'); };
  const swap = me === 'Prajkta' ? 'Keshav' : 'Prajkta', label = session.mode === 'live' ? `Signed in as ${me}. Sign out` : `Switch to ${swap}`;
  return (
    <header className="top">
      <div className="crumb" data-title={title}>Hook <span>/</span> {title}</div><div className="spacer" />
      {!sales && <Search />}
      <button className="iconbtn theme" aria-label="Switch light or dark theme" onClick={theme}><Icon name="moon" className="moon" /><Icon name="sun" className="sun" /></button>
      <CatButtons />
      <button className="iconbtn" aria-label="Notifications" onClick={() => open(<Notifications />)}><Icon name="bell" />{todos(D, me, sales).length > 0 && <span className="pip" />}</button>
      <button className="av" style={css({ border: 0, cursor: 'pointer', '--hue': hue(me) })} aria-label={label} title={label} onClick={() => (session.mode === 'live' ? confirm('Sign out of Hook OS?') && logOut() : viewAs(swap))}>{initials(me)}</button>
    </header>
  );
}

/** The panel on the right. Escape closes it, Tab stays inside it, and focus returns to where it was. */
function Drawer() {
  const { drawer, close } = useStore(), box = useRef<HTMLElement>(null), from = useRef<HTMLElement | null>(null), on = !!drawer;
  const [shown, setShown] = useState<{ node: ReactNode; key: number }>({ node: null, key: 0 });
  useEffect(() => {
    if (drawer) { setShown({ node: drawer, key: Date.now() }); return; }
    const t = setTimeout(() => setShown({ node: null, key: 0 }), 260);
    return () => clearTimeout(t);
  }, [drawer]);
  useEffect(() => {
    if (!on) { from.current?.focus?.({ preventScroll: true }); from.current = null; return; }
    from.current ||= document.activeElement as HTMLElement;
    const key = (e: KeyboardEvent) => {
      if (e.key === 'Escape') close();
      if (e.key !== 'Tab' || !box.current) return;
      const l = [...box.current.querySelectorAll<HTMLElement>('button,input,select,textarea,a[href]')].filter((x) => x.offsetParent), a = document.activeElement;
      if (!l.length) return;
      if (e.shiftKey && (a === l[0] || !box.current.contains(a))) { e.preventDefault(); l[l.length - 1].focus(); } else if (!e.shiftKey && (a === l[l.length - 1] || !box.current.contains(a))) { e.preventDefault(); l[0].focus(); }
    };
    addEventListener('keydown', key);
    return () => removeEventListener('keydown', key);
  }, [on, close]);
  useEffect(() => { if (shown.node) box.current?.querySelector<HTMLElement>('.db input:not([type=file]),.db select,.iconbtn')?.focus({ preventScroll: true }); }, [shown.key, shown.node]);
  return <><div className={`scrim ${on ? 'on' : ''}`} onClick={close} /><aside ref={box} className={`drawer ${on ? 'on' : ''}`} role="dialog" aria-modal="true" aria-label="Details" key="drawer"><div key={shown.key} className="dwrap">{shown.node}</div></aside></>;
}

function Toast() {
  const { message } = useStore(), [on, setOn] = useState(false);
  useEffect(() => { if (!message) return; setOn(true); const t = setTimeout(() => setOn(false), Math.max(2400, message.text.length * 60)); return () => clearTimeout(t); }, [message]);
  return <div className={`toast ${on ? 'on' : ''}`} role="status">{message && <><Icon name="check" />{message.text}</>}</div>;
}

/** Staggers the first few rows in when a page opens. */
function enter(m: HTMLElement) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  m.classList.remove('anim'); void m.offsetWidth; m.classList.add('anim');
  m.querySelectorAll<HTMLElement>(':scope>*,.person,.item,.onb,tbody tr,.wstep,.lane,.fact,.camp').forEach((e, i) => { if (i < 18) { e.classList.add('rv'); e.style.setProperty('--d', String(i)); } });
  m.querySelectorAll('.stack,.segs').forEach((s, i) => [...s.children].forEach((c, j) => (c as HTMLElement).style.setProperty('--g', String(i + j))));
}

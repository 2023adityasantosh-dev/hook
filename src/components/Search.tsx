'use client';
import { useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { useHit, useStore } from '@/lib/store';
import { creatorName } from '@/lib/rules';
import { inr } from '@/lib/format';
import { Icon } from './ui';

/** Filters the page you're on, and lists matches from everywhere else. */
export function Search() {
  const { D, q, setQ } = useStore(), hit = useHit(), router = useRouter(), path = usePathname(), input = useRef<HTMLInputElement>(null), box = useRef<HTMLDivElement>(null);
  const [on, setOn] = useState(false), [at, setAt] = useState(0);
  useEffect(() => {
    const f = (e: KeyboardEvent) => { if (e.key === '/' && !/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) { e.preventDefault(); input.current?.focus(); } };
    const away = (e: PointerEvent) => { if (!box.current?.contains(e.target as Node)) setOn(false); };
    addEventListener('keydown', f); addEventListener('pointerdown', away);
    return () => { removeEventListener('keydown', f); removeEventListener('pointerdown', away); };
  }, []);
  const found: [string, string, string, string][] = !on || q.trim().length < 2 ? [] : ([
    ...D.creators.filter((c) => hit(c.n, c.handle, c.niche)).map((c) => ['/creators', 'star', creatorName(D, c.id), c.niche || 'Creator']),
    ...D.brands.filter((b) => hit(b.n)).map((b) => ['/brands', 'brand', b.n, 'Brand']),
    ...D.contacts.filter((c) => hit(c.n, c.org, c.email)).map((c) => ['/brands?tab=Contacts', 'mail', c.n, `Contact, ${c.org}`]),
    ...D.deals.filter((d) => hit(creatorName(D, d.creator), d.brand)).map((d) => ['/deals', 'deal', `${creatorName(D, d.creator)} × ${d.brand}`, inr(d.value)]),
    ...D.camps.filter((c) => hit(c.n, c.brand)).map((c) => ['/campaigns', 'camp', c.n, c.stage]),
    ...D.tasks.filter((t) => hit(t.t, t.who)).map((t) => ['/tasks', 'list', t.t, t.who]),
  ] as [string, string, string, string][]).sort((a, b) => +(b[0].split('?')[0] === path) - +(a[0].split('?')[0] === path)).slice(0, 8);
  const go = (r?: [string, string, string, string]) => { if (!r) return; setOn(false); router.push(r[0]); };
  return (
    <div className="search" ref={box} onClick={() => input.current?.focus()}>
      <Icon name="search" />
      <input ref={input} value={q} placeholder="Search everything" aria-label="Search" role="combobox" aria-expanded={found.length > 0} aria-controls="found" autoComplete="off"
        onFocus={() => setOn(true)} onChange={(e) => { setQ(e.target.value); setOn(true); setAt(0); }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); setAt((i) => Math.max(0, Math.min(found.length - 1, i + (e.key === 'ArrowDown' ? 1 : -1)))); }
          if (e.key === 'Enter') go(found[at]);
          if (e.key === 'Escape') { setQ(''); setOn(false); input.current?.blur(); }
        }} />
      {q ? <button className="clear" aria-label="Clear search" onClick={(e) => { e.stopPropagation(); setQ(''); }}><Icon name="x" /></button> : <span className="kbd">/</span>}
      {found.length > 0 && <div className="found" id="found" role="listbox">
        {found.map((r, i) => <button key={i} role="option" aria-selected={i === at} className={i === at ? 'on' : ''} onMouseEnter={() => setAt(i)} onClick={(e) => { e.stopPropagation(); go(r); }}><Icon name={r[1]} /><b>{r[2]}</b><small>{r[3]}</small></button>)}
      </div>}
    </div>
  );
}

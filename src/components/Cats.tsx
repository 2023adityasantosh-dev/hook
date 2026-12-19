'use client';
import { useEffect, useRef, useState } from 'react';
import { BREEDS, catSVG } from '@/cats/breeds';
import { Cats } from '@/cats/engine';
import { useStore } from '@/lib/store';
import { usePathname } from 'next/navigation';
import { Icon } from './ui';

let started = false;
const off = () => document.body.classList.contains('catoff');
const say = (name: string, detail?: unknown) => dispatchEvent(new CustomEvent(name, { detail }));

function toggleCats() {
  const now = document.body.classList.toggle('catoff');
  try { localStorage.setItem('hook-cat', now ? 'off' : 'on'); } catch { /* private window */ }
  say('hook-cats-switched');
  if (!now) Cats.cheer("I'm back!");
}
function useCatsOn() {
  const [on, setOn] = useState(() => { try { return localStorage.getItem('hook-cat') !== 'off'; } catch { return true; } });
  useEffect(() => { const f = () => setOn(!off()); addEventListener('hook-cats-switched', f); return () => removeEventListener('hook-cats-switched', f); }, []);
  return on;
}

export function CatButtons() {
  const on = useCatsOn();
  return <>
    <button className={`catsw ${on ? '' : 'off'}`} role="switch" aria-checked={on} aria-label="Cats on or off" onClick={toggleCats}><span className="k" /><span className="t">Cats</span></button>
    <button id="catbtn" className={`iconbtn catbtn ${on ? '' : 'off'}`} aria-label="Cat crew: rename or hide the cats" onClick={() => say('hook-crew')}><Icon name="paw" /></button>
  </>;
}

/** Starts the cats, and shows the panel where they can be renamed. */
export function CatCrew() {
  const [open, setOpen] = useState(false), [pick, setPick] = useState<number | null>(null), [names, setNames] = useState<string[]>([]);
  const on = useCatsOn(), box = useRef<HTMLDivElement>(null), path = usePathname(), { me } = useStore();
  useEffect(() => {
    document.body.classList.toggle('catoff', !on);
    if (!started) { started = true; Cats.start(); }
    setNames(BREEDS.map((b: { name: string }) => b.name));
    const cat = (e: Event) => { setPick((e as CustomEvent).detail); setOpen(true); }, crew = () => { setPick(null); setOpen((o) => !o); };
    const away = (e: PointerEvent) => { if (!(e.target as Element).closest('.crew,#catbtn,.cat')) setOpen(false); }, esc = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    addEventListener('hook-cat', cat); addEventListener('hook-crew', crew); addEventListener('pointerdown', away); addEventListener('keydown', esc);
    return () => { removeEventListener('hook-cat', cat); removeEventListener('hook-crew', crew); removeEventListener('pointerdown', away); removeEventListener('keydown', esc); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  useEffect(() => { Cats.drop(); }, [path]);
  useEffect(() => { if (me === 'Keshav') setOpen(false); }, [me]);
  useEffect(() => { if (open && pick != null) { const i = box.current?.querySelectorAll<HTMLInputElement>('.row input')[pick]; i?.focus({ preventScroll: true }); i?.select(); } }, [open, pick]);
  const rename = (i: number, v: string) => { Cats.rename(i, v); setNames((n) => n.map((x, j) => (j === i ? v : x))); };
  return (
    <div className={`crew ${open ? 'on' : ''}`} ref={box} role="dialog" aria-label="Cat crew">
      {open && <>
        <div className="ch"><h4>Your cat crew</h4><button className="iconbtn" aria-label="Close" onClick={() => setOpen(false)}><Icon name="x" /></button></div>
        <p className="cs">Click a name to rename. Names are saved on this device.</p>
        {BREEDS.map((b: { breed: string; name: string }, i: number) => (
          <label className="row" key={b.breed}><span className="pic" dangerouslySetInnerHTML={{ __html: catSVG(b) }} /><span>
            <input value={names[i] ?? ''} maxLength={14} aria-label={`Name for the ${b.breed}`} onChange={(e) => rename(i, e.target.value)} onBlur={() => setNames(BREEDS.map((x: { name: string }) => x.name))} /><small>{b.breed}</small></span></label>
        ))}
        <div className="cf"><label className="sw"><input type="checkbox" checked={on} onChange={toggleCats} />Show cats</label>
          <button className="link" onClick={() => { Cats.resetNames(); setNames(BREEDS.map((b: { name: string }) => b.name)); }}>Reset names</button></div>
      </>}
    </div>
  );
}

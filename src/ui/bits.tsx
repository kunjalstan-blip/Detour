import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { now } from '../lib/clock';
import { photoUrl } from '../lib/photos';
import { pic } from '../content/pics';
import type { Idea } from '../content/ideas';
import type { Fix } from '../lib/flight';

export const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** Detour, as a road sign: an elephant whose trunk is the arrow for "go the other way". */
export function Mark({ cls = '', flap = 0 }: { cls?: string; flap?: number }) {
  return <svg className={`mark ${cls}`} viewBox="0 0 100 100" role="img" aria-label="Detour" key={flap}>
    <g className="trunk" fill="none" stroke="currentColor" strokeWidth="15" strokeLinejoin="round"><path d="M56 40 C44 44 47 66 44 74 C41 85 22 86 18 72 L18 56" strokeLinecap="butt" /><path d="M3 58 L18 36 L33 58 Z" fill="currentColor" stroke="none" /></g>
    <circle cx="60" cy="38" r="25" fill="currentColor" />
    <path className="ear" d="M62 24 C82 10 100 24 97 46 C94 68 76 74 66 60 C60 52 58 34 62 24 Z" fill="currentColor" stroke="var(--under, #000)" strokeWidth="5" />
    <circle className="eye" cx="49" cy="33" r="4" fill="var(--under, #000)" />
  </svg>;
}
const LINE: Record<string, string> = {
  plane: 'M3 13l18-9-6 17-3.5-7.5L3 13z', train: 'M7 3h10a2 2 0 012 2v10a3 3 0 01-3 3H8a3 3 0 01-3-3V5a2 2 0 012-2zM5 11h14M8 18l-2 3M16 18l2 3M9 14.5h.01M15 14.5h.01', bed: 'M3 19v-8M3 15h18v4M21 15v-2a3 3 0 00-3-3h-7v5M7 12.5a1.7 1.7 0 100-3.400 1.700 1.700 0 000 3.400z',
  heart: 'M12 20s-8-4.900-8-10.700A4.300 4.300 0 0112 7a4.300 4.300 0 018 2.300C20 15.100 12 20 12 20z', x: 'M6 6l12 12M18 6L6 18', check: 'M5 12.500l4.500 4.500L19 7.500', mic: 'M12 3a3 3 0 013 3v5a3 3 0 01-6 0V6a3 3 0 013-3zM5.500 11a6.500 6.500 0 0013 0M12 17.500V21', camera: 'M4 8h3.500L9 5.500h6L16.500 8H20v11H4zM12 16.500a3.300 3.300 0 100-6.600 3.300 3.300 0 000 6.600z', back: 'M15 5l-7 7 7 7', gear: 'M4 7h10M18 7h2M4 17h2M10 17h10M16 9a2 2 0 100-4 2 2 0 000 4zM8 19a2 2 0 100-4 2 2 0 000 4z',
};
export const Icon = ({ k, cls = '', solid }: { k: string; cls?: string; solid?: boolean }) => <svg className={`icon ${cls}`} viewBox="0 0 24 24" aria-hidden="true"><path d={LINE[k]} fill={solid ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" /></svg>;

/** A line of type that always fills its width: short names go wide, long names go narrow. It stretches into place. */
export function Fit({ children, max = 156, min = 22, as: T = 'h1', cls = '', still }: { children: string; max?: number; min?: number; as?: 'h1' | 'h2' | 'h3' | 'span'; cls?: string; still?: boolean }) {
  const box = useRef<HTMLElement>(null), el = useRef<HTMLSpanElement>(null);
  useLayoutEffect(() => {
    let raf = 0, first = true;
    const run = () => {
      const b = box.current, e = el.current; if (!b || !e) return; const W = b.clientWidth; if (!W) return;
      const at = (w: number, s: number) => { e.style.fontSize = `${s}px`; e.style.fontVariationSettings = `"wdth" ${w}`; return e.offsetWidth; };
      e.style.transition = 'none'; let s = max, lo = 62, hi = 125;
      if (at(62, s) > W) { s = Math.max(min, Math.floor((s * W) / e.offsetWidth)); hi = 62; } else if (at(125, s) <= W) lo = 125;
      while (hi - lo > 0.6) { const m = (lo + hi) / 2; if (at(m, s) > W) hi = m; else lo = m; }
      const go = Math.min(lo, 125); if (at(go, s) > W + 1) at(62, s - 1);
      const end = e.style.fontVariationSettings;
      if (first && !still && !calm()) { e.style.fontVariationSettings = `"wdth" ${go > 90 ? 62 : 125}`; if (go <= 90) e.style.fontVariationSettings = '"wdth" 62'; void e.offsetWidth; raf = requestAnimationFrame(() => { e.style.transition = ''; e.style.fontVariationSettings = end; }); }
      first = false;
    };
    run(); void document.fonts?.ready.then(run); let w = box.current!.clientWidth; const o = new ResizeObserver(() => { const n = box.current?.clientWidth ?? w; if (n !== w) { w = n; run(); } }); o.observe(box.current!);
    return () => { cancelAnimationFrame(raf); o.disconnect(); };
  }, [children, max]);
  return <T ref={box as never} className={`fit ${cls}`}><span ref={el}>{children}</span></T>;
}
/** A photo, or giant characters where there isn't a good one. */
export const Pic = ({ k, zh, cls = '', style, alt = '' }: { k?: string; zh?: string; cls?: string; style?: CSSProperties; alt?: string }) => k ? <img className={`ph ${cls}`} src={pic(k)} alt={alt} style={style} draggable={false} decoding="async" /> : <span className={`ph type ${cls}`} style={style} lang="zh" aria-hidden="true">{[...(zh ?? '')].slice(0, 6).map((c, i) => <b key={i}>{c}</b>)}</span>;
/** Uncovers its photo the first time it scrolls into view. */
export function Wipe({ children, cls = '' }: { children: ReactNode; cls?: string }) {
  const r = useRef<HTMLDivElement>(null), [on, set] = useState(false);
  useEffect(() => { const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { set(true); o.disconnect(); } }, { threshold: 0.12 }); o.observe(r.current!); return () => o.disconnect(); }, []);
  return <div ref={r} className={`wipe ${on ? 'on' : ''} ${cls}`}>{children}</div>;
}
/** Shared-element travel between a card and its page. */
export const travel = { id: '', from: '' };
export const carry = (id: string) => (travel.id === id ? { viewTransitionName: 'travel' } : undefined);
export const lift = (id: string, el: Element | null) => { document.querySelectorAll<HTMLElement>('.ph').forEach((x) => { x.style.viewTransitionName = ''; }); travel.id = id; const p = el?.querySelector<HTMLElement>('.ph'); if (p) p.style.viewTransitionName = 'travel'; };

/** Swipe right to keep, left for not now. Tap to open. */
export function Deck({ items, tag, onKeep, open }: { items: Idea[]; tag: (i: Idea) => string; onKeep: (i: Idea) => void; open: (i: Idea, el: Element) => void }) {
  const [top, setTop] = useState(0), box = useRef<HTMLDivElement>(null), drag = useRef<{ x: number; y: number; t: number; dx: number; id: number; on: boolean } | null>(null), busy = useRef(false), key = items.map((i) => i.id).join();
  useEffect(() => { setTop(0); }, [key]);
  if (!items.length) return null;
  const n = items.length, show = Array.from({ length: Math.min(3, n) }, (_, k) => ({ i: items[(top + k) % n], k })).reverse();
  const card = () => box.current!.querySelector<HTMLElement>('[data-top]')!;
  const paint = (dx: number, dy = 0) => { const c = card(); c.style.transform = `translate(${dx}px, ${dy}px) rotate(${dx / 18}deg)`; box.current!.style.setProperty('--p', String(Math.min(1, Math.abs(dx) / 130))); c.style.setProperty('--keep', String(Math.max(0, Math.min(1, dx / 90)))); c.style.setProperty('--skip', String(Math.max(0, Math.min(1, -dx / 90)))); };
  const away = (dir: 1 | -1, dy = 0) => {
    if (busy.current) return; busy.current = true; const c = card(), it = items[top % n]; box.current!.classList.add('settle'); paint(dir * 60, dy);
    const done = () => { busy.current = false; box.current?.classList.remove('settle'); box.current?.style.setProperty('--p', '0'); if (dir > 0) onKeep(it); setTop((x) => (x + 1) % n); };
    box.current!.style.setProperty('--p', '1');
    if (calm()) return done(); c.animate([{ transform: c.style.transform }, { transform: `translate(${dir * (innerWidth + 80)}px, ${dy * 2 - 30}px) rotate(${dir * 28}deg)` }], { duration: 340, easing: 'cubic-bezier(.3,.1,.6,1)', fill: 'forwards' }).onfinish = done;
  };
  return <div className="deck"><div className="cards" ref={box}
    onPointerDown={(e) => { if (busy.current) return; drag.current = { x: e.clientX, y: e.clientY, t: e.timeStamp, dx: 0, id: e.pointerId, on: false }; box.current!.classList.remove('settle'); }}
    onPointerMove={(e) => { const d = drag.current; if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.on && Math.abs(dx) > 7) { d.on = true; box.current!.setPointerCapture(d.id); } if (d.on) { d.dx = dx; paint(dx, dy * 0.25); } }}
    onPointerUp={(e) => { const d = drag.current; drag.current = null; if (!d) return; if (!d.on) { if (Math.abs(e.clientY - d.y) < 8) open(items[top % n], card()); return; } const v = d.dx / Math.max(1, e.timeStamp - d.t); if (Math.abs(d.dx) > 95 || Math.abs(v) > 0.55) away(d.dx > 0 ? 1 : -1, (e.clientY - d.y) * 0.25); else { box.current!.classList.add('settle'); paint(0); } }}
    onPointerCancel={() => { if (!drag.current) return; drag.current = null; box.current!.classList.add('settle'); paint(0); }}>
    {show.map(({ i, k }) => <article key={`${i.id}-${top + k}`} data-top={k === 0 ? '' : undefined} className={`card k${k}`} aria-hidden={k > 0}><Pic k={i.pic} zh={i.zh} style={k === 0 ? carry(i.id) : undefined} /><div className="on"><p className="tag">{tag(i)}</p><h3>{i.name}</h3><p>{i.hook}</p></div>{k === 0 && <><i className="flag keep"><Icon k="heart" solid /></i><i className="flag skip"><Icon k="x" /></i></>}</article>)}
  </div><div className="deckbar"><button className="round" aria-label="Not now" onClick={() => away(-1)}><Icon k="x" /></button><button className="pill" onClick={() => open(items[top % n], card())}>Tell me more</button><button className="round" aria-label={`Keep ${items[top % n].name}`} onClick={() => away(1)}><Icon k="heart" /></button></div></div>;
}

export function useNow(ms = 1000) { const [, set] = useState(0); useEffect(() => { const i = setInterval(() => set((x) => x + 1), ms); return () => clearInterval(i); }, [ms]); return now(); }
export function useOnline() { const [o, s] = useState(navigator.onLine); useEffect(() => { const f = () => s(navigator.onLine); addEventListener('online', f); addEventListener('offline', f); return () => { removeEventListener('online', f); removeEventListener('offline', f); }; }, []); return o; }
export type Gps = { fix?: Fix; state: 'asking' | 'on' | 'denied' | 'lost' | 'none' };
/** The phone's own GPS. Works in airplane mode, whenever it can see the sky. */
export function useGps(on: boolean, keep?: (f: Fix) => void): Gps {
  const [g, set] = useState<Gps>({ state: 'asking' }); const k = useRef(keep); k.current = keep;
  useEffect(() => {
    if (!on) return;
    if (!navigator.geolocation) { set({ state: 'none' }); return; }
    const id = navigator.geolocation.watchPosition((p) => {
      const c = p.coords, fix: Fix = { lat: c.latitude, lon: c.longitude, t: now() - Math.max(0, Date.now() - p.timestamp), acc: c.accuracy, kmh: c.speed != null && c.speed >= 0 ? c.speed * 3.6 : undefined, alt: c.altitude != null ? c.altitude * 3.28084 : undefined };
      set({ fix, state: 'on' }); k.current?.(fix);
    }, (e) => set((o) => ({ ...o, state: e.code === 1 ? 'denied' : 'lost' })), { enableHighAccuracy: true, maximumAge: 5000, timeout: 30000 });
    return () => navigator.geolocation.clearWatch(id);
  }, [on]);
  return g;
}
export function Shot({ id, cls = '', alt = 'Trip photo' }: { id: string; cls?: string; alt?: string }) { const [u, s] = useState(''); useEffect(() => { let ok = true; void (id.startsWith('pic:') ? Promise.resolve(pic(id.slice(4))) : __PV__ ? Promise.resolve(pic(id)) : photoUrl(id)).then((x) => ok && s(x)).catch(() => {}); return () => { ok = false; }; }, [id]); return u ? <img src={u} alt={alt} className={cls} loading="lazy" /> : <span className={`blank ${cls}`} />; }
export const Back = ({ to, label = 'Back' }: { to: string; label?: string }) => <a className="back" href={to} aria-label={label}><Icon k="back" /></a>;
export const Head = ({ t, back, children }: { t: string; back?: string; children?: ReactNode }) => <header className="head">{back && <Back to={back} />}<h1>{t}</h1>{children}</header>;
export function Copy({ v, l }: { v: string; l: string }) { const [ok, s] = useState(false); return <button className="copy" onClick={() => { void navigator.clipboard?.writeText(v).then(() => { s(true); setTimeout(() => s(false), 1500); }).catch(() => {}); }}><span>{l}</span><b>{v}</b><i>{ok ? 'Copied' : 'Copy'}</i></button>; }
/** The address, as big as the phone allows, to hold up to a driver. */
export function Driver({ zh, addr, en, close }: { zh: string; addr?: string; en: string; close: () => void }) {
  useEffect(() => { document.body.style.overflow = 'hidden'; return () => { document.body.style.overflow = ''; }; }, []);
  return <button className="driver" onClick={close} aria-label={`${en}. Close`}><small lang="zh">师傅您好，请到：</small><b lang="zh">{zh}</b>{addr && <span lang="zh">{addr}</span>}<em>{en}. Tap to close.</em></button>;
}

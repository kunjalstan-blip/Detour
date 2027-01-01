import { isZh } from '../i18n/tr';
import { speak } from './store';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import type { CityId } from '../content/lines';
import { Driver } from './bits';
import { Pal } from './Pal';
import { Art, type Sticker } from './Stickers';
import { did, goAt } from './Checks';
import { goTo, say, useStore } from './store';
import { cityAt, stays, today, tonight, upcoming } from '../lib/trip';
import { dateIn, minsIn, now } from '../lib/clock';

/** Anything on any screen can ask for the menu, the driver card or a new moment. */
export type Ask = 'menu' | 'driver' | 'catch';
export const ask = (k: Ask) => { dispatchEvent(new CustomEvent('ask', { detail: k })); };
export const onAsk = (f: (k: Ask) => void) => { const g = (e: Event) => f((e as CustomEvent<Ask>).detail); addEventListener('ask', g); return () => removeEventListener('ask', g); };

/** What Detour has on, and whether it's up. */
export function usePal() { const { trip } = useStore(), t = now(), city: CityId = trip ? cityAt(trip, t) : 'home', m = minsIn(t, (trip && today(trip, t)?.tz) || trip?.tz || 'Australia/Brisbane'); return { wear: city, nap: m >= 1410 || m < 330 }; }

/** Detour with something to say, at the top of a screen. Tap it for everything the app can do. */
export function Buddy({ children, hold, w = 116, happy, cls = '' }: { children?: ReactNode; hold?: Sticker; w?: number; happy?: boolean; cls?: string }) {
  const p = usePal();
  return <button className={`buddy ${cls}`} onClick={() => ask('menu')}><Pal w={w} {...p} nap={p.nap && !hold} hold={hold} happy={happy} />{children && <span className="bubble">{children}</span>}<span className="hush">Open everything the app can do</span></button>;
}
/** The same elephant, sitting on the bar at the bottom whenever the big one has scrolled away. */
export function Sitter({ at }: { at: string }) {
  const p = usePal(), [big, set] = useState(false);
  useEffect(() => { let o: IntersectionObserver | undefined; const i = setTimeout(() => { const b = document.querySelector('.buddy'); if (!b) { set(false); return; } o = new IntersectionObserver((e) => set(e.at(-1)!.isIntersecting && e.at(-1)!.intersectionRatio > 0.35), { threshold: [0, 0.35, 0.6] }); o.observe(b); }, 60); return () => { clearTimeout(i); o?.disconnect(); }; }, [at]);
  return <button className={`sitter ${big ? 'off' : ''}`} onClick={() => ask('menu')} aria-label="Everything the app can do" tabIndex={big ? -1 : 0} aria-hidden={big || undefined}><Pal w={90} half {...p} /></button>;
}

interface Door { k: Sticker; n: string; go: () => void; soon?: boolean }
const to = (u: string, ...sel: string[]) => () => (sel.length ? goAt(u, ...sel) : goTo(u));
/** Every feature, once, with one name. */
function doors(next?: string) {
  return {
    around: { k: 'compass', n: 'Right around you', go: to('#/around') }, driver: { k: 'taxi', n: 'Show the driver', go: () => ask('driver') }, fits: { k: 'fit', n: 'What fits now', go: to('#/', '.canwe', '.around', '.doors') }, seat: { k: 'plane', n: 'Next flight or train', go: to(next ?? '#/booked') }, late: { k: 'late', n: 'If we run late', go: to('#/booked', '.joins') },
    fly: { k: 'route', n: 'Fly the route', go: to('#/booked', '.went') }, days: { k: 'pin', n: 'Map of each day', go: to('#/book', '.went') }, cards: { k: 'cards', n: 'Pick for me', go: () => { sessionStorage.setItem('pick', '1'); goTo('#/ideas'); dispatchEvent(new Event('pick')); } }, ideas: { k: 'cup', n: 'All the ideas', go: to('#/ideas') }, beds: { k: 'bed', n: 'Hotels', go: to('#/booked', '.row.stay') }, film: { k: 'film', n: 'Trip film', go: to('#/book', '.duo') },
    catch: { k: 'mic', n: 'Catch a moment', go: () => ask('catch') }, add: { k: 'photos', n: 'Add photos', go: to('#/book', '.drop') }, night: { k: 'moon', n: 'Tonight’s page', go: to('#/night') }, book: { k: 'book', n: 'Photo book', go: to('#/book') }, kept: { k: 'heart', n: 'Moments and voice', go: to('#/book', '.caught:not(.vids)') }, vids: { k: 'video', n: 'Saved videos', go: to('#/book', '.vids', '.duo') }, print: { k: 'print', n: 'Print the book', go: to('#/book', '.paper', '.duo') },
    ready: { k: 'check', n: 'Get ready', go: to('#/setup') }, live: { k: 'bell', n: 'Flight alerts', go: to('#/setup', '.livesetup') }, peek: { k: 'warp', n: 'Peek at a day', go: to('#/setup', '.peek') }, prac: { k: 'camera', n: 'Practice day', go: to('#/setup', '.prac') }, copy: { k: 'box', n: 'Save a copy', go: to('#/book', '.backup') }, fresh: { k: 'broom', n: 'Start fresh', go: to('#/setup', '.fresh') }, share: { k: 'share', n: 'Share with a friend', go: to('#/setup', '.sharetrip', '.livesetup') }, lang: { k: 'talk', n: isZh() ? 'English' : '中文', go: () => void speak(isZh() ? 'en' : 'zh') },
  } satisfies Record<string, Door>;
}
const Tile = ({ d, i = 0 }: { d: Door; i?: number }) => <button className={`door ${d.soon ? 'soon2' : ''}`} style={{ ['--i' as string]: i } as CSSProperties} onClick={d.go}><Art k={d.k} size={46} /><span>{d.n}</span></button>;
function useDoors() { const { trip } = useStore(), t = now(), nx = trip ? upcoming(trip, t).find((x) => x.kind !== 'stay') : undefined; return { D: doors(nx && `#/go/${nx.id}`), T: trip!, t }; }

/** On the first screen: the handful that make sense right now. */
export function Doors() {
  const { D, T, t } = useDoors(), date = dateIn(t, T.tz), city = cityAt(T, t), m = minsIn(t, T.tz), before = date < T.days[0].date, after = date > T.days.at(-1)!.date, there = city !== 'home' && city !== 'sky';
  const l: Door[] = before ? [D.fly, D.cards, D.ready, D.peek, D.book] : after ? [D.film, D.book, D.days, D.print, D.copy] : !there ? [D.seat, D.fly, D.late, D.catch, D.cards] : m >= 1200 || m < 240 ? [D.night, D.driver, D.around, D.catch, D.days] : [D.around, D.driver, D.cards, D.catch, D.days];
  return <section className="doors" aria-label="Things to do in the app">{l.map((d) => <Tile key={d.n} d={d} />)}<Tile d={{ k: 'more', n: 'Everything', go: () => ask('menu') }} /></section>;
}
/** The whole app on one sheet. */
export function Menu({ close }: { close: () => void }) {
  const { D, T, t } = useDoors(), p = usePal(), up = !['home', 'sky'].includes(cityAt(T, t)), box = useRef<HTMLDivElement>(null);
  const wait = (d: Door): Door => (up ? d : { ...d, soon: true, go: () => say('That one wakes up in China. Peek at a day to try it now.', '#/setup', 6000) });
  const G: [string, Door[]][] = [['Out and about', [D.around, D.driver, wait(D.fits), D.seat, D.late, D.beds]], ['Look and dream', [D.fly, D.days, D.film, D.cards, D.ideas]], ['Keep it', [D.catch, D.add, wait(D.night), D.book, D.kept, D.vids, D.print]], ['Get set', [D.ready, D.live, D.share, D.lang, D.peek, ...(dateIn(t, T.tz) < T.days[0].date ? [D.prac] : []), D.copy, D.fresh]]];
  useEffect(() => { const b = document.activeElement as HTMLElement | null; did('menu', Date.now()); box.current?.focus(); const k = (e: KeyboardEvent) => e.key === 'Escape' && close(); addEventListener('keydown', k); const o = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; return () => { removeEventListener('keydown', k); document.documentElement.style.overflow = o; b?.focus?.({ preventScroll: true }); }; }, []);
  return <div className="sheetup menuup" onClick={(e) => e.target === e.currentTarget && close()}><div className="menu" role="dialog" aria-modal="true" aria-label="Everything" tabIndex={-1} ref={box}><div className="hi"><Pal w={104} wear={p.wear} happy /><h2>Where to?</h2><button className="round" onClick={close} aria-label="Close"><svg className="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeWidth="2.600" strokeLinecap="round" /></svg></button></div>
    <div className="all">{G.map(([n, l]) => <section key={n}><h3>{n}</h3><div>{l.map((d, i) => <Tile key={d.n} i={i} d={{ ...d, go: () => { close(); setTimeout(d.go, 0); } }} />)}</div></section>)}</div></div></div>;
}
/** The address of wherever you're sleeping, or the next place you will be. */
export function DriverNow({ close }: { close: () => void }) { const { trip } = useStore(), t = now(), T = trip!, s = tonight(T, t) ?? stays(T).find((x) => x.date >= dateIn(t, T.tz)) ?? stays(T)[0]; useEffect(() => { if (!s?.zh) close(); }, []); return s?.zh ? <Driver zh={s.zh} addr={s.zhAddr} en={s.title} close={close} /> : null; }

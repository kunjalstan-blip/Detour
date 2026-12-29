import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { flushSync } from 'react-dom';
import { Fit, Pic, calm, travel, useNow } from './bits';
import { goTo, set, setTrip, useStore, wake } from './store';
import { Now, isNight } from './Now';
import { Credits, IdeaPage, Ideas } from './Ideas';
import { GoFlight, GoTrain } from './Go';
import { Around } from './Around';
import { usePing } from './ping';
import { Catch } from './Catch';
import { DriverNow, Menu, Sitter, onAsk, type Ask } from './Buddy';
import { Pal } from './Pal';
import { Art, type Sticker } from './Stickers';
import { doUndo } from './Can';
import { Booked, StayPage } from './Booked';
import { Book, Night, Setup } from './Book';
import { riding, shown } from '../lib/ride';
import { cityAt, isTrip, nextCity, today } from '../lib/trip';
import { PLACE, type CityId } from '../content/lines';
import { idea } from '../content/ideas';
import { Safe } from './Safe';
import { isRehearsing, jumpTo, timeIn, now, niceDate, dateIn } from '../lib/clock';

const PV = import.meta.env.VITE_PREVIEW;
const NAV: [string, string, Sticker][] = [['#/', 'Now', 'pin'], ['#/ideas', 'Ideas', 'cup'], ['#/booked', 'Booked', 'case'], ['#/book', 'Book', 'book']];
const JUMP = __PV__?.jump ?? [];
const deep = (h: string) => /^#\/(idea\/|stay|go|night|setup|credits|around)/.test(h), at: Record<string, number> = {};

/** Opens the plane or train page by itself when you're on one. Go back to Now and it stays out of the way until you next open the app. */
function useRide(h: string) {
  const s = useStore(), t = useNow(20000);
  useEffect(() => { let off = 0; const f = () => { if (document.hidden) off = Date.now(); else if (off && Date.now() - off > 5 * 60000) shown.clear(); }; document.addEventListener('visibilitychange', f); return () => document.removeEventListener('visibilitychange', f); }, []);
  const r = s.trip && s.ready ? riding(s.trip, t, s.live, s.d, isRehearsing() ? undefined : s.here) : undefined, id = r ? `${r.i.id}${r.by}${isRehearsing() ? 'r' : ''}` : '';
  useEffect(() => { if (!r || shown.has(id) || (h !== '#/' && h !== '')) return; shown.add(id); goTo(`#/go/${r.i.id}`); }, [id, h, Math.floor(t / 20000)]);
}
const inBrowser = () => /iPhone|iPad/.test(navigator.userAgent) && !(navigator as { standalone?: boolean }).standalone;

export function App() {
  const s = useStore(), [h, setH] = useState(PV ? '#/' : location.hash || '#/'), cur = useRef(h), [err, setErr] = useState(''), [up, setUp] = useState<Ask>(), t = useNow(60000);
  useEffect(() => {
    // Every move between screens can carry a photo with it.
    const move = (u: string) => {
      const from = cur.current; if (u === from) return; at[from] = scrollY; cur.current = u; if (!deep(from)) travel.from = from; const y = deep(from) && !deep(u) ? at[u] ?? 0 : 0;
      const swap = () => { flushSync(() => setH(u)); scrollTo(0, y); }, d = document as Document & { startViewTransition?: (f: () => void) => { finished: Promise<void>; ready: Promise<void> } };
      if (d.startViewTransition && !calm()) { const v = d.startViewTransition(swap); v.ready.catch(() => {}); void v.finished.catch(() => {}).then(() => { if (!deep(u)) { travel.id = ''; document.querySelectorAll<HTMLElement>('.ph').forEach((x) => { x.style.viewTransitionName = ''; }); } }); } else swap();
    };
    if (!PV) { const f = () => move(location.hash || '#/'); addEventListener('hashchange', f); return () => removeEventListener('hashchange', f); }
    // The preview runs inside another page, so it keeps its own place.
    const g = (e: Event) => move((e as CustomEvent<string>).detail), k = (e: MouseEvent) => { const a = (e.target as Element).closest?.('a[href^="#/"]'); if (a) { e.preventDefault(); move(a.getAttribute('href')!); } };
    addEventListener('goto', g); addEventListener('click', k); return () => { removeEventListener('goto', g); removeEventListener('click', k); };
  }, []);
  const T = s.trip, here: CityId = T ? cityAt(T, t) : 'home', [, page, id = ''] = h.split('/'), it = T?.items.find((i) => i.id === id), pl = page === 'idea' ? idea(id) : undefined;
  const wants = ((page === 'ideas' && id in PLACE ? id : here === 'home' || here === 'sky' ? (T && nextCity(T, t)?.city) || 'kunming' : here) as CityId);
  const look: CityId = page === 'ideas' ? wants : pl ? pl.city : it?.kind === 'stay' ? it.city : it?.kind === 'flight' ? 'sky' : it?.kind === 'train' ? (it.id === 't1' ? 'dali' : 'banna') : here, p = PLACE[look], night = !!T && isNight(here, t, today(T, t)?.tz ?? T.days[0].tz ?? T.tz) && (look === here || page === 'go');
  usePing(T, t); useRide(h);
  const css = { ['--field' as string]: night ? (look === 'sky' ? '#0a1a4a' : look === 'home' ? '#3a2b00' : `color-mix(in oklab, ${p.field} 62%, #000)`) : p.field, ['--ink' as string]: night ? '#ffffff' : p.ink, ['--pop' as string]: night && look === 'home' ? '#ffc21a' : p.pop, ['--popink' as string]: night && look === 'home' ? '#1a1200' : p.popInk };
  useLayoutEffect(() => { for (const [k, v] of Object.entries(css)) document.documentElement.style.setProperty(k, v); }, [look, night]);
  useEffect(() => onAsk(setUp), []); useEffect(() => { setUp((x) => (x === 'menu' ? undefined : x)); }, [h]);
  if (!s.ready) return null;
  if (!T) return <main className="welcome"><Pic k="lake" /><div><Pal w={170} hold="case" /><Fit max={96}>Detour</Fit>{inBrowser() ? <p>First, tap Share, then Add to Home Screen, and open it from there. Anything loaded here in Safari stays in Safari.</p> : <p>Load your trip file and it all appears: flights, hotels, and a pile of places you might like. It stays on this phone.</p>}<label className="pill solid wide">Choose detour-trip.json<input type="file" accept=".json,application/json" onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then((x) => { const j = JSON.parse(x); if (!isTrip(j)) throw 0; return setTrip(j); }).catch(() => setErr('That isn’t a Detour trip file. Look for detour-trip.json in Files.')); }} /></label>{err && <p role="status">{err}</p>}</div></main>;
  const view = pl ? <IdeaPage i={pl} key={id} /> : it?.kind === 'stay' ? <StayPage s={it} key={id} /> : it?.kind === 'flight' ? <GoFlight f={it} key={id} /> : it?.kind === 'train' ? <GoTrain r={it} key={id} /> : page === 'ideas' ? <Ideas city={wants} /> : page === 'booked' ? <Booked /> : page === 'book' ? <Book /> : page === 'night' ? <Night /> : page === 'setup' ? <Setup /> : page === 'credits' ? <Credits /> : page === 'around' ? <Around /> : <Now key={here} />;
  const tab = page === 'ideas' || pl ? 1 : ['setup', 'credits'].includes(page) ? Math.max(0, NAV.findIndex(([u]) => u !== '#/' && travel.from.startsWith(u))) : ['booked', 'stay', 'go'].includes(page) ? 2 : ['book', 'night'].includes(page) ? 3 : 0;
  return <div className={`app ${night ? 'night-time' : ''}`}>
    {PV && <div className="jump" role="group" aria-label="Jump to a moment">{JUMP.map(([n, a, u]) => <button key={n} onClick={() => { jumpTo(a + '+08:00'); set({ toast: null }); dispatchEvent(new CustomEvent('goto', { detail: u })); scrollTo(0, 0); }}>{n}</button>)}</div>}
    {!PV && isRehearsing() && <button className="rehearse" onClick={() => void wake()}>Peeking at {niceDate(dateIn(now(), 'Asia/Shanghai'))}, {timeIn(now(), 'Asia/Shanghai')} China. Tap to stop</button>}
    <Safe at={h}>{view}</Safe>
    <nav className="tabs" style={{ ['--n' as string]: tab < 2 ? tab : tab + 1 }}><i aria-hidden="true" />{NAV.map(([u, n, k], i) => <a key={u} href={u} style={{ order: i < 2 ? i : i + 1 }} aria-current={i === tab ? 'page' : undefined}><Art k={k} size={27} />{n}</a>)}<button className="plus" style={{ order: 2 }} onClick={() => setUp('catch')} aria-label="Catch a moment"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="3" strokeLinecap="round" /></svg></button></nav>
    {page !== 'night' && <Sitter at={h} />}{up === 'catch' && <Catch close={() => setUp(undefined)} />}{up === 'menu' && <Menu close={() => setUp(undefined)} />}{up === 'driver' && <DriverNow close={() => setUp(undefined)} />}
    {s.toast && <div className="toast" role="status" key={s.toast.id}><Pal w={46} half happy wear={here} />{s.toast.u === 'reload' ? <button onClick={() => location.reload()}>{s.toast.text}</button> : s.toast.u === 'undo:swap' ? <button onClick={() => { doUndo(); set({ toast: null }); }}>{s.toast.text}</button> : s.toast.u ? <a href={s.toast.u} onClick={() => set({ toast: null })}>{s.toast.text}</a> : <p>{s.toast.text}</p>}</div>}
    <label className="sr" aria-hidden="true"><input id="tick" type="checkbox" tabIndex={-1} {...{ switch: '' }} readOnly /></label>
  </div>;
}

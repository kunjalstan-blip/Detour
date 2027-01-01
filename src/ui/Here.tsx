import { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useAround } from './Around';
import { Art, type Sticker } from './Stickers';
import { Pal } from './Pal';
import { buzz, locateMe, useFollow, useStore } from './store';
import { idle } from '../lib/rest';
import { useNow } from './bits';
import { GROUPS, around, best, metres, say, spots, standing, townAt, walk, zoneOf, type Cat, type Near, type Spot } from '../lib/spot';
import { rainNow } from '../lib/can';
import { apple, chosen, google } from '../lib/maps';
import { ago, dur, timeIn } from '../lib/clock';
import { due } from '../lib/smart';
import type { LL } from '../lib/geo';
import type { CityId } from '../content/lines';
import { isZh, tr } from '../i18n/tr';
import { IDEAS } from '../content/ideas';

export const FACE: Record<Cat, Sticker> = { coffee: 'cup', eat: 'bowl', sweet: 'bun', drink: 'glass', see: 'camera', view: 'view', temple: 'gate', green: 'tree', market: 'bag', water: 'wave', tea: 'cup', books: 'book', art: 'photos', metro: 'train', ferry: 'boat', wc: 'loo', help: 'cross', shop: 'bag' };
const WAY = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
/** Walking directions. In China map apps shift raw pins, so there it searches by name beside the spot. */
const go = (s: Spot, cn: boolean) => { const g = chosen() === 'google', at = `${s.at[0]},${s.at[1]}`; return cn ? (g ? google(s.zh ?? s.n) : apple(s.zh ?? (s.n || '卫生间'), s.at[0], s.at[1])) : g ? `https://www.google.com/maps/dir/?api=1&destination=${at}&travelmode=walking` : `https://maps.apple.com/?daddr=${at}&dirflg=w`; };
/** Everything known about this exact spot. */
export function useHere() {
  const A = useAround(), { wx, live, seen } = useStore(), at = A.at, town = at && townAt(at), [l, set] = useState<Spot[]>(), [bad, setB] = useState(false);
  useEffect(() => { set(undefined); setB(false); if (!town) return; let on = true; spots(town).then((x) => on && set(x)).catch(() => on && setB(true)); return () => { on = false; }; }, [town]);
  const tz = town ? zoneOf(town) : A.T.tz, rain = town ? rainNow(wx, town as CityId, A.t) : undefined, key = at ? `${at[0].toFixed(5)},${at[1].toFixed(5)}` : '';
  // Nothing further than there's time to walk to and back from before the next plane or train.
  const n = due(A.T, A.t, live), left = n && n.go - A.t < 5 * 3600000 ? n.go - A.t : undefined, reach = left === undefined ? 15000 : Math.max(0, (left / 60000 - 20) * 20);
  const { l: now } = useMemo(() => (l && at && reach > 60 ? best(l, at, A.t, tz, { rain: rain?.now, most: reach }) : { l: [], reach: 0 }), [l, key, Math.floor(A.t / 60000), rain?.now, Math.min(300, Math.round(reach / 50))]), place = useMemo(() => (l && at ? standing(l, at) : undefined), [l, key]);
  return { ...A, at, town, l, bad, tz, rain, now, far: now.length > 0 && now.every((x) => x.d > 1200), place, n, left, wx, seen, acc: A.here?.acc ?? 30, course: A.here?.course };
}
type H = ReturnType<typeof useHere>;
function Arrow({ b, face }: { b: number; face?: number }) { const r = useRef(b), a = b - (face ?? 0); r.current += ((a - r.current + 540) % 360) - 180; return <svg className="needle" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: `rotate(${r.current}deg)` }}><path d="M12 2l7 19-7-4.500L5 21z" fill="currentColor" /></svg>; }
function Row({ x, h, face }: { x: Near; h: H; face?: number }) {
  const f = face ?? h.course, m = say(x.d, h.acc), here = m === 'Right here';
  return <li><a href={go(x.s, h.tz === 'Asia/Shanghai')} target="_blank" rel="noreferrer"><Art k={FACE[x.s.c]} size={40} /><span><b>{x.s.n || 'Toilets'}</b><small>{x.s.zh ? <span lang="zh">{x.s.zh} </span> : null}{x.s.n ? x.note : x.s.h ? x.note.replace(/^Toilets,? ?/, '') : ''}</small></span><em>{!here && <Arrow b={x.b} face={f} />}{m}{!here && <small>{f === undefined || x.d > 3000 ? WAY[Math.round(x.b / 45) % 8] : `${walk(x.d)} min`}</small>}</em></a></li>;
}
const Where = ({ h }: { h: H }) => <p className="where"><i className="live" />{h.here!.pretend ? 'Pretending you’re at your hotel' : <>{h.place ? (say(h.place.d, h.acc) === 'Right here' ? `At ${h.place.n}` : `${say(h.place.d, h.acc)} from ${h.place.n}`) : 'Found you'}{h.t - h.here!.t > 90000 ? `, ${ago(h.t - h.here!.t)}` : `, good to ${h.acc < 1000 ? `${Math.max(3, Math.round(h.acc))} m` : `${Math.round(h.acc / 1000)} km`}`}</>}</p>;
/** What could cut a wander short. */
const Heads = ({ h }: { h: H }) => { const l = [h.rain?.now ? 'Rain about, so it’s mostly indoors.' : h.rain?.dry ? `Dry until about ${timeIn(h.rain.dry, h.tz)}.` : '', h.left !== undefined && h.left > 0 ? `${dur(h.left)} until it’s time to go.` : ''].filter(Boolean); return l.length ? <p className="heads">{l.join(' ')}</p> : null; };
const Ask = () => <section className="here"><div className="ask"><h2>What’s right around you?</h2><p>Let Detour see your exact spot and it’ll find what’s good within a few minutes’ walk. Your position stays on this phone.</p><button className="pill wide solid" onClick={() => locateMe(true)}>Use my location</button></div></section>;
/** On the first screen: the best few things within a walk of this exact spot. */
export function RightHere() {
  const h = useHere(), { d } = useStore(), trip = h.T.days.some((x) => x.date === new Intl.DateTimeFormat('en-CA', { timeZone: x.tz ?? h.T.tz }).format(h.t)), flying = (h.here?.kmh ?? 0) > 60, [w, setW] = useState(false);
  useFollow(!!d.loc && !!h.town && !flying && 'near');
  if (!d.loc && !h.at) return trip && h.city === 'home' ? <Ask /> : null; if (!h.at || !h.l || flying || h.acc > 800 || (!h.now.length && !h.place)) return null;
  return <section className="here"><h2>{h.far ? 'Closest to you' : 'Right around you'}</h2><Where h={h} /><Heads h={h} />{h.now.length ? <ul>{h.now.slice(0, 4).map((x) => <Row key={x.s.id} x={x} h={h} />)}</ul> : <p className="lead">Nothing much open within a walk just now.</p>}
    <div className="acts"><button className="pill solid" onClick={() => setW(true)}>Walk with me</button><a className="pill" href="#/around">Everything here</a></div>{w && <Walk close={() => setW(false)} />}</section>;
}
/** The full list, by kind, for the page about where you are. */
export function Real({ turn }: { turn?: number }) {
  const h = useHere(), [g, setG] = useState(0), [w, setW] = useState(false), cats = GROUPS[g][1], l = useMemo(() => (!h.l || !h.at ? [] : cats ? ((x) => (x.length ? x : around(h.l!, h.at!, h.t, h.tz, { cats, reach: 15000 })))(around(h.l, h.at, h.t, h.tz, { cats, reach: 3000 })) : h.now), [h.l, h.at?.[0], h.at?.[1], g, h.now]);
  useFollow(!!h.at && !!h.town && 'near');
  if (!h.at || !h.town) return null; if (h.bad) return <p className="lead">The list of places didn’t load. Open Detour once with a connection.</p>; if (!h.l) return <p className="lead">Looking around.</p>;
  return <section className="here"><h2>{h.far ? 'Closest to you' : 'Within a walk'}</h2><Where h={h} /><Heads h={h} /><ul className="fresh" aria-label="How live this is"><li>Rain{h.wx ? `, ${ago(h.t - (h.wx.ha ?? h.wx.at))}` : ' not loaded yet'}</li><li>Flights{h.seen ? `, ${ago(h.t - h.seen)}` : ' not loaded yet'}</li></ul><div className="acts"><button className="pill solid" onClick={() => setW(true)}>Walk with me</button></div>
    <div className="chips" role="group" aria-label="What kind">{GROUPS.map(([n], i) => <button key={n} aria-pressed={g === i} onClick={() => setG(i)}>{n}</button>)}</div>
    {l.length ? <ul>{l.map((x) => <Row key={x.s.id} x={x} h={h} face={turn} />)}</ul> : <p className="lead">{cats ? 'None on the map within 15 km.' : 'Nothing much open within a walk just now.'}</p>}
    <p className="note">Places and hours from <a className="link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>, as of 1 January. Hours can be wrong or missing. Tapping one opens your map app.</p>{w && <Walk close={() => setW(false)} />}</section>;
}
const side = (b: number, face?: number) => { if (face === undefined) return `to the ${WAY[Math.round(b / 45) % 8]}`; const a = ((b - face + 540) % 360) - 180; return Math.abs(a) < 30 ? 'straight ahead' : Math.abs(a) > 150 ? 'behind you' : a > 0 ? 'on your right' : 'on your left'; };
/** Stays awake, follows every step, and points things out. The only way a web app can keep watching: it has to stay on screen. */
export function Walk({ close }: { close: () => void }) {
  const h = useHere(), t = useNow(5000), told = useRef(new Map<string, number>()), last = useRef(0), [voice, setV] = useState(false), [up, setU] = useState<{ n: string; m: string; note: string; b: number; at: LL; c: Cat } | null>(null), [sure, setS] = useState(false), ctx = useRef<AudioContext>(undefined), [awake, setA] = useState(true);
  // Nobody walking and nobody touching for five minutes? Then let the screen sleep.
  const spot = useRef<{ at?: LL; t: number }>({ t: Date.now() }); if (h.at && (!spot.current.at || metres(spot.current.at, h.at) > 40)) spot.current = { at: h.at, t: Date.now() };
  const parked = Date.now() - spot.current.t > 5 * 60000 && idle() > 5 * 60000; useFollow(parked ? 'near' : 'walk');
  useEffect(() => { if (parked) return; let lock: { release(): Promise<void> } | undefined, gone = false; const nav = navigator as Navigator & { wakeLock?: { request(k: 'screen'): Promise<{ release(): Promise<void> }> } }, ask = () => { if (document.hidden) return; if (!nav.wakeLock) { setA(false); return; } nav.wakeLock.request('screen').then((x) => { if (gone) void x.release(); else { lock = x; setA(true); } }).catch(() => setA(false)); }; ask(); document.addEventListener('visibilitychange', ask); return () => { gone = true; document.removeEventListener('visibilitychange', ask); void lock?.release(); }; }, [parked]);
  useEffect(() => { const o = document.documentElement.style.overflow; document.documentElement.style.overflow = 'hidden'; try { ctx.current = new AudioContext(); void ctx.current.resume(); } catch { /* silent */ } const key = (e: KeyboardEvent) => e.key === 'Escape' && close(); addEventListener('keydown', key); return () => { removeEventListener('keydown', key); document.documentElement.style.overflow = o; void ctx.current?.close(); speechSynthesis?.cancel(); }; }, []);
  useEffect(() => { if (sure) { const i = setTimeout(() => setS(false), 4000); return () => clearTimeout(i); } }, [sure]);
  const chime = () => { const c = ctx.current; if (!c) return; for (const [i, f] of [660, 880].entries()) { const o = c.createOscillator(), g = c.createGain(), s = c.currentTime + i * 0.14; o.frequency.value = f; g.gain.setValueAtTime(0, s); g.gain.linearRampToValueAtTime(0.12, s + 0.02); g.gain.exponentialRampToValueAtTime(0.001, s + 0.5); o.connect(g).connect(c.destination); o.start(s); o.stop(s + 0.55); } };
  const talk = (s: string) => { try { const u = new SpeechSynthesisUtterance(tr(s)); u.lang = isZh() ? 'zh-CN' : 'en-AU'; u.rate = 1.02; speechSynthesis.speak(u); } catch { /* no voice */ } };
  useEffect(() => {
    if (!h.at || !h.l || h.acc > 120 || Date.now() - last.current < 40000) return; const at = h.at, fresh = (id: string) => !told.current.has(id);
    // Something on Detour's own list beats anything on the map.
    const own = IDEAS.filter((i) => !i.rough && fresh(i.id)).map((i) => ({ i, d: metres(at, [i.lat, i.lon]) })).filter((x) => x.d < 260).sort((a, b) => a.d - b.d)[0], near = around(h.l, at, h.t, h.tz, { reach: 110, rain: h.rain?.now, max: 12 }).filter((x) => x.s.n && fresh(x.s.id) && !['shop', 'help', 'wc', 'metro'].includes(x.s.c)).sort((a, b) => b.score - a.score)[0];
    const x = own ? { id: own.i.id, n: own.i.name, d: own.d, note: own.i.hook.replace(/\.$/, ''), at: [own.i.lat, own.i.lon] as LL, c: 'see' as Cat, b: 0 } : near && { id: near.s.id, n: near.s.n, d: near.d, note: near.note, at: near.s.at, c: near.s.c, b: near.b }; if (!x) return;
    const b = own ? (Math.atan2((x.at[1] - at[1]) * Math.cos((at[0] * Math.PI) / 180), x.at[0] - at[0]) * 180) / Math.PI + 360 : x.b; told.current.set(x.id, Date.now()); last.current = Date.now(); const m = say(x.d, h.acc); setU({ n: x.n, m, note: x.note, b: b % 360, at: x.at, c: x.c }); chime(); buzz(); if (voice) talk(`${x.n}. ${m === 'Right here' ? 'Right here' : `${m.replace(' m', ' metres')}, ${side(b % 360, h.course)}`}. ${x.note}.`);
  }, [h.at?.[0], h.at?.[1], h.l, Math.floor(t / 20000)]);
  useEffect(() => { if (up && h.at && metres(h.at, up.at) > 420) setU(null); }, [h.at?.[0], h.at?.[1]]);
  const d = up && h.at ? metres(h.at, up.at) : 0, b = up && h.at ? (Math.atan2((up.at[1] - h.at[1]) * Math.cos((h.at[0] * Math.PI) / 180), up.at[0] - h.at[0]) * 180) / Math.PI + 360 : 0;
  return createPortal(<div className="walk" role="dialog" aria-modal="true" aria-label="Walking with you"><div className="mid"><Pal w={150} hold="compass" happy={!!up} />
    {up ? <div role="status"><h2>{up.n}</h2><p className="big">{say(d, h.acc) !== 'Right here' && <Arrow b={b % 360} face={h.course} />}{say(d, h.acc)}</p><p>{side(b % 360, h.course)[0].toUpperCase() + side(b % 360, h.course).slice(1)}. {up.note}.</p></div> : <div role="status"><h2>Off we go</h2><p>{h.at ? 'I’ll speak up when something good is close.' : 'Finding you.'}</p></div>}</div>
    <div className="foot">{h.at && <Where h={h} />}{!awake && <p className="note">The screen may switch off. Low Power Mode does that, so turn it off while we walk.</p>}<div className="acts"><button className="pill" aria-pressed={voice} onClick={() => { if (!voice) talk('I’ll tell you what I see.'); setV(!voice); }}>{voice ? 'Voice on' : 'Say it out loud'}</button><button className="pill solid" onClick={() => (sure ? close() : setS(true))}>{sure ? 'Yes, finish' : 'Finish'}</button></div><p className="note">{parked ? 'You’ve stopped, so the screen can sleep. Touch it to carry on.' : 'Keep this open. It’s dark to save battery, and it lets the screen sleep if you stop for five minutes.'}</p></div></div>, document.body);
}

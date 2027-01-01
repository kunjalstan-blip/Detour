import { Buddy } from './Buddy';
import { Real } from './Here';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Head, Icon, Pic, calm, lift, travel, useNow } from './bits';
import { goTo, locateMe, react, useStore, write } from './store';
import { cityNear, far, foot, lead, near, type Tip } from '../lib/smart';
import { choose, chosen, nearIn, type MapApp } from '../lib/maps';
import { cityAt, nextCity, today, tonight } from '../lib/trip';
import { PLACE } from '../content/lines';
import { joinTip } from './Can';
import { bearing, type LL } from '../lib/geo';
import { townAt } from '../lib/spot';
import { ago, isRehearsing } from '../lib/clock';

const NO = (id: string, t: number) => write((x) => { (x.no ??= {})[id] = t; });
/** What was on top a moment ago keeps a small advantage, so the list doesn't twitch as GPS wobbles. */
let held = new Set<string>();
export function useAround() {
  const { trip, d, live, here: real } = useStore(), T = trip!, t = useNow(30000), city = cityAt(T, t), night = tonight(T, t), bed = night?.city === city ? night : undefined, sham = (__PV__ || isRehearsing()) && city !== 'home' && city !== 'sky', here = sham ? { lat: bed?.lat ?? PLACE[city].lat, lon: bed?.lon ?? PLACE[city].lon, t, acc: 20, pretend: true } : real && t - real.t < 2700000 ? real : undefined, tz = today(T, t)?.tz ?? T.tz, at: LL | undefined = here ? [here.lat, here.lon] : undefined, spot = at ? `${at[0].toFixed(4)},${at[1].toFixed(4)}` : '';
  return useMemo(() => { const raw = at ? near(T, t, d, live, at, tz) : [], n = raw.sort((a, b) => b.score + (held.has(b.id) ? 4 : 0) - a.score - (held.has(a.id) ? 4 : 0)), l = lead(T, t, d, live, at, city, tz); held = new Set(n.slice(0, 2).map((x) => x.id)); return { t, T, city, at, here, near: n, first: [joinTip(T, live, t), ...l].filter((x) => !!x).filter((x) => !d.no?.[x.id] || t - d.no[x.id] > 6 * 3600000) }; }, [spot, Math.floor(t / 60000), d, live, T, here?.t]);
}
const COMPASS = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
type A = ReturnType<typeof useAround>;
/** An arrow to it. It turns as you walk; standing still, up is north. */
function Row({ x, A, turn }: { x: Tip; A: A; turn?: number }) {
  const { d } = useStore(), kept = !!d.want[x.id], b = bearing(A.at!, [x.idea!.lat, x.idea!.lon]), face = turn ?? A.here?.course, ref = useRef(b), a = b - (face ?? 0); ref.current += ((a - ref.current + 540) % 360) - 180;
  return <li className="tip" data-id={x.id}><button className="open" onClick={(e) => { if (x.idea) lift(x.idea.id, e.currentTarget); goTo(x.url); }}><Pic k={x.idea!.pic} zh={x.idea!.zh} /><span><b>{x.title}</b><em>{x.why}</em><small>{x.kind !== 'here' && <svg className="needle" viewBox="0 0 24 24" aria-hidden="true" style={{ transform: `rotate(${ref.current}deg)` }}><path d="M12 2l7 19-7-4.500L5 21z" fill="currentColor" /></svg>}{[(x.idea!.rough && x.away! < 40 ? (x.away! < 1.5 ? 'Close by' : `About ${Math.round(x.away!)} km`) : far(x.away!)) + (x.away! > 0.15 && face === undefined ? ` ${COMPASS[Math.round(b / 45) % 8]}` : ''), x.idea!.rough ? '' : foot(x.away!)].filter(Boolean).join(', ')}</small></span></button>
    <div>{x.kind === 'here' ? <button className="pill solid" onClick={() => { write((y) => { y.been[x.id] = A.t; }); react('been'); }}>We’re here</button> : <button className="round" aria-pressed={kept} aria-label={kept ? `Kept: ${x.title}` : `Keep ${x.title}`} onClick={() => { write((y) => { if (kept) delete y.want[x.id]; else y.want[x.id] = A.t; }); if (!kept) react('want'); }}><Icon k="heart" solid={kept} /></button>}<button className="link" onClick={() => NO(x.id, A.t)}>Not now</button></div></li>;
}
/** Things slide to their new places when the order changes, so you can see what moved. */
function List({ l, A, turn, cls }: { l: Tip[]; A: A; turn?: number; cls?: string }) {
  const u = useRef<HTMLUListElement>(null), was = useRef(new Map<string, number>());
  useLayoutEffect(() => { const n = new Map<string, number>(); u.current?.querySelectorAll<HTMLElement>('[data-id]').forEach((e) => { const k = e.dataset.id!, y = e.offsetTop, o = was.current.get(k); n.set(k, y); if (calm() || !was.current.size) return; if (o === undefined) e.animate([{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.9,.3,1)' }); else if (o !== y) e.animate([{ transform: `translateY(${o - y}px)` }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,.9,.3,1)' }); }); was.current = n; });
  return <ul className={cls} ref={u}>{l.map((x) => <Row key={x.id} x={x} A={A} turn={turn} />)}</ul>;
}
/** The one thing that matters this minute. */
export function First() { const A = useAround(), x = A.first[0]; return x ? <div className="around"><a className={`first ${x.kind}`} href={x.url}><b>{x.title}</b><span>{x.why}.</span></a></div> : null; }
/** What's close, kept fresh as you walk. */
export function Nearby() {
  const { d: { loc }, gps } = useStore(), A = useAround(), on = loc || !!A.here, there = A.city !== 'home' && A.city !== 'sky', l = A.near.slice(0, 2); if (!there) return null;
  return <section className="around">{on ? (l.length ? <><h2><i className="live" />{Math.min(...l.map((x) => x.away!)) < 3 ? 'Near you now' : 'Worth the ride today'}</h2><List l={l} A={A} /><a className="pill wide" href="#/around">Everything around you</a></> : <a className="pill wide" href="#/around">{A.at ? 'See what’s around you' : gps === 'denied' ? 'Location is off. See how to turn it on' : 'Finding you'}</a>) : <div className="ask"><h2>What’s near you?</h2><p>Let Detour use your location and it’ll suggest places as you wander. Your position stays on this phone.</p><button className="pill wide solid" onClick={() => locateMe(true)}>Use my location</button></div>}</section>;
}
const NEAR: [string, string][] = [['Coffee', '咖啡'], ['Noodles', '米线'], ['Local food', '云南菜'], ['Sights', '景点'], ['Tea', '茶馆'], ['Night market', '夜市'], ['Metro', '地铁站'], ['Convenience shop', '便利店']];
export function Around() {
  const { d: { loc }, gps } = useStore(), A = useAround(), on = loc || !!A.here, [turn, setTurn] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), close = A.near.slice().sort((a, b) => a.away! - b.away!).slice(0, 9), reach = Math.max(1, close.at(-1)?.away ?? 1), then = nextCity(A.T, A.t), c = A.at && cityNear(A.at);
  // The dial turns with the phone, once you allow it.
  const compass = async () => { type O = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> }; try { const q = (DeviceOrientationEvent as O).requestPermission; if (q && (await q.call(DeviceOrientationEvent)) !== 'granted') return; setTurn(0); } catch { /* no compass */ } };
  useEffect(() => { if (turn === null) return; const f = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => { const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : undefined); if (h != null) setTurn(h); }; addEventListener('deviceorientation', f); return () => removeEventListener('deviceorientation', f); }, [turn === null]);
  return <main className="page aroundp"><Head t="Around you" back={travel.from || '#/'} /><Buddy hold="compass" w={100}>{!on ? 'Let me see where we are and I’ll sniff out what’s close.' : 'I keep sniffing while you walk.'}</Buddy>
    {!on ? <div className="ask"><p className="lead">Detour can suggest places as you wander, and follow you on planes and trains. Your position stays on this phone.</p><button className="pill wide solid" onClick={() => locateMe(true)}>Use my location</button></div>
      : gps === 'denied' ? <p className="lead">Location is off for this app. On your iPhone: Settings, Privacy, Location Services, Safari Websites, While Using. Then come back.</p>
      : !A.at ? <p className="lead">Finding you. This is quicker outside.</p>
      : <>{!townAt(A.at) && <p className="lead"><i className="live" />{A.here!.pretend ? 'Pretending you’re near your hotel.' : `Your position from ${ago(A.t - A.here!.t)}, good to ${A.here!.acc < 1000 ? `${Math.max(5, Math.round(A.here!.acc / 5) * 5)} m` : `${Math.round(A.here!.acc / 1000)} km`}.`}</p>}
        <Real turn={turn ?? undefined} />
        {close.length > 0 && <h2>From your list</h2>}{close.length > 0 && <div className="dial" ref={box} role="group" aria-label="Nearby places by direction"><i /><i /><i /><b className="n" style={{ transform: `rotate(${-(turn ?? 0)}deg) translateY(-46cqw) rotate(${turn ?? 0}deg)` }}>N</b><span className="me" />{close.map((x) => { const a = ((bearing(A.at!, [x.idea!.lat, x.idea!.lon]) - (turn ?? 0)) * Math.PI) / 180, q = 13 + 28 * Math.min(1, Math.log1p(x.away! * 3) / Math.log1p(reach * 3)); return <a key={x.id} href={x.url} style={{ left: `${50 + Math.sin(a) * q}%`, top: `${50 - Math.cos(a) * q}%` }} aria-label={`${x.title}, ${far(x.away!)}`}><Pic k={x.idea!.pic} zh={x.idea!.zh} /></a>; })}</div>}
        {close.length > 0 && turn === null && <button className="link" onClick={() => void compass()}>Turn the dial with the phone</button>}
        {A.near.length ? <><h2>Worth the trip</h2><List cls="tips" l={A.near.slice(0, 12)} A={A} turn={turn ?? undefined} /></> : townAt(A.at) && !c ? null : <><h2>{c ? 'Nothing fits just now' : 'I don’t have a list for here'}</h2><p className="lead">{c ? 'It’s late, or something booked is coming up. Fair enough.' : `Detour’s own places cover Brisbane, greater Sydney, Kunming, Dali, Jinghong and Chengdu. Your map app below knows the rest.${then ? ` ${PLACE[then.city].name} is next.` : ''}`}</p>{then && <a className="pill wide" href={`#/ideas/${then.city}`}>Look at {PLACE[then.city].name}</a>}</>}
        <Else at={A.at} /></>}
    {loc && <button className="link" onClick={() => locateMe(false)}>Stop using my location</button>}
  </main>;
}
function Else({ at }: { at: [number, number] }) {
  const [app, setA] = useState<MapApp>(chosen);
  return <section className="more"><h2>Anything else nearby</h2><p className="lead">Opens your map app around where you’re standing. That tap is the only time your position leaves the phone.</p><div className="acts" role="group" aria-label="Which map app">{(['apple', 'google'] as const).map((x) => <button key={x} className="pill" aria-pressed={app === x} onClick={() => { setA(x); choose(x); }}>{x === 'apple' ? 'Apple Maps' : 'Google Maps'}</button>)}</div><div className="chips">{NEAR.map(([n, q]) => <a key={n} href={nearIn(app, q, n, at[0], at[1])} target="_blank" rel="noreferrer">{n}</a>)}</div></section>;
}

import { useEffect, useMemo, useRef, useState } from 'react';
import { Head, Pic, lift, travel, useNow } from './bits';
import { goTo, locateMe, react, useStore, write } from './store';
import { cityNear, far, foot, lead, near, type Tip } from '../lib/smart';
import { amapNear } from '../content/ideas';
import { cityAt, nextCity, today, tonight } from '../lib/trip';
import { PLACE } from '../content/lines';
import { bearing, type LL } from '../lib/geo';
import { ago, isRehearsing } from '../lib/clock';

const NO = (id: string, t: number) => write((x) => { (x.no ??= {})[id] = t; });
export function useAround() {
  const { trip, d, live, here: real } = useStore(), T = trip!, t = useNow(30000), city = cityAt(T, t), bed = tonight(T, t), sham = (__PV__ || isRehearsing()) && city !== 'home' && city !== 'sky', here = sham ? { lat: bed?.lat ?? PLACE[city].lat, lon: bed?.lon ?? PLACE[city].lon, t, acc: 20, pretend: true } : real && t - real.t < 2700000 ? real : undefined, tz = today(T, t)?.tz ?? T.tz, at: LL | undefined = here ? [here.lat, here.lon] : undefined, spot = at ? `${at[0].toFixed(3)},${at[1].toFixed(3)}` : '';
  return useMemo(() => { const n = at ? near(T, t, d, live, at, tz) : [], l = lead(T, t, d, live, at, city, tz); return { t, T, city, at, here, near: n, first: l.filter((x) => !d.no?.[x.id] || t - d.no[x.id] > 6 * 3600000) }; }, [spot, Math.floor(t / 60000), d, live, T, here?.t]);
}
const Row = ({ x, t }: { x: Tip; t: number }) => { const kept = !!useStore().d.want[x.id]; return <li className="tip"><button className="open" onClick={(e) => { if (x.idea) lift(x.idea.id, e.currentTarget); goTo(x.url); }}>{x.idea && <Pic k={x.idea.pic} zh={x.idea.zh} />}<span><b>{x.title}</b><em>{x.why}</em><small>{[far(x.away!), foot(x.away!)].filter(Boolean).join(', ')}</small></span></button>
  <div>{x.kind === 'here' ? <button className="pill" onClick={() => { write((y) => { y.been[x.id] = t; }); react('been'); }}>We’re here</button> : <button className="pill" aria-pressed={kept} onClick={() => { write((y) => { if (kept) delete y.want[x.id]; else y.want[x.id] = t; }); if (!kept) react('want'); }}>{kept ? 'Kept' : 'Keep'}</button>}<button className="link" onClick={() => NO(x.id, t)}>Not now</button></div></li>; };

/** On the front page: what matters this minute, and what's close. */
export function Card() {
  const { d: { loc }, gps } = useStore(), A = useAround(), on = loc || !!A.here, there = A.city !== 'home' && A.city !== 'sky', top = A.first[0], l = A.near.slice(0, 2); if (!there && !top) return null;
  return <section className="around">{top && <a className={`first ${top.kind}`} href={top.url}><b>{top.title}</b><span>{top.why}.</span></a>}
    {there && (on ? (l.length ? <><h2><i className="live" />Near you now</h2><ul>{l.map((x) => <Row key={x.id} x={x} t={A.t} />)}</ul><a className="pill wide" href="#/around">Everything around you</a></> : <a className="pill wide" href="#/around">{A.at ? 'See what’s around you' : gps === 'denied' ? 'Location is off. See how to turn it on' : 'Finding you'}</a>) : <div className="ask"><h2>What’s near you?</h2><p>Let Detour use your location and it’ll suggest places as you wander. Your position stays on this phone.</p><button className="pill wide solid" onClick={() => locateMe(true)}>Use my location</button></div>)}</section>;
}
const NEAR: [string, string][] = [['Coffee', '咖啡'], ['Noodles', '米线'], ['Local food', '云南菜'], ['Sights', '景点'], ['Tea', '茶馆'], ['Night market', '夜市'], ['Metro', '地铁站'], ['Convenience shop', '便利店']];
export function Around() {
  const { d: { loc }, gps } = useStore(), A = useAround(), on = loc || !!A.here, [turn, setTurn] = useState<number | null>(null), box = useRef<HTMLDivElement>(null), close = A.near.slice().sort((a, b) => a.away! - b.away!).slice(0, 9), reach = Math.max(1, close.at(-1)?.away ?? 1), then = nextCity(A.T, A.t), c = A.at && cityNear(A.at);
  // The dial turns with the phone, once you allow it.
  const compass = async () => { type O = typeof DeviceOrientationEvent & { requestPermission?: () => Promise<string> }; try { const q = (DeviceOrientationEvent as O).requestPermission; if (q && (await q.call(DeviceOrientationEvent)) !== 'granted') return; setTurn(0); } catch { /* no compass */ } };
  useEffect(() => { if (turn === null) return; const f = (e: DeviceOrientationEvent & { webkitCompassHeading?: number }) => { const h = e.webkitCompassHeading ?? (e.absolute && e.alpha != null ? 360 - e.alpha : undefined); if (h != null) setTurn(h); }; addEventListener('deviceorientation', f); return () => removeEventListener('deviceorientation', f); }, [turn === null]);
  return <main className="page aroundp"><Head t="Around you" back={travel.from || '#/'} />
    {!on ? <div className="ask"><p className="lead">Detour can suggest places as you wander, and follow you on planes and trains. Your position stays on this phone.</p><button className="pill wide solid" onClick={() => locateMe(true)}>Use my location</button></div>
      : gps === 'denied' ? <p className="lead">Location is off for this app. On your iPhone: Settings, Privacy, Location Services, Safari Websites, While Using. Then come back.</p>
      : !A.at ? <p className="lead">Finding you. This is quicker outside.</p>
      : <><p className="lead"><i className="live" />{A.here!.pretend ? 'Pretending you’re near your hotel.' : `Your position from ${ago(A.t - A.here!.t)}, good to ${A.here!.acc < 1000 ? `${Math.max(5, Math.round(A.here!.acc / 5) * 5)} m` : `${Math.round(A.here!.acc / 1000)} km`}.`}</p>
        {close.length > 0 && <div className="dial" ref={box} role="img" aria-label={`Nearby places by direction: ${close.map((x) => `${x.title}, ${far(x.away!)}`).join('; ')}`}><i /><i /><i /><b className="n" style={{ transform: `rotate(${-(turn ?? 0)}deg) translateY(-46cqw) rotate(${turn ?? 0}deg)` }}>N</b><span className="me" />{close.map((x) => { const a = ((bearing(A.at!, [x.idea!.lat, x.idea!.lon]) - (turn ?? 0)) * Math.PI) / 180, q = 13 + 28 * Math.min(1, Math.log1p(x.away! * 3) / Math.log1p(reach * 3)); return <a key={x.id} href={x.url} style={{ left: `${50 + Math.sin(a) * q}%`, top: `${50 - Math.cos(a) * q}%` }} aria-label={x.title}><Pic k={x.idea!.pic} zh={x.idea!.zh} /></a>; })}</div>}
        {close.length > 0 && turn === null && <button className="link" onClick={() => void compass()}>Turn the dial with the phone</button>}
        {A.near.length ? <><h2>Good right now</h2><ul className="tips">{A.near.slice(0, 12).map((x) => <Row key={x.id} x={x} t={A.t} />)}</ul></> : <><h2>{c ? 'Nothing fits just now' : 'Nothing from the list is close'}</h2><p className="lead">{c ? 'It’s late, or something booked is coming up. Fair enough.' : `The places in here are in Yunnan and Chengdu.${then ? ` ${PLACE[then.city].name} is next.` : ''}`}</p>{then && <a className="pill wide" href={`#/ideas/${then.city}`}>Look at {PLACE[then.city].name}</a>}</>}
        <section className="more"><h2>Anything else nearby</h2><p className="lead">Opens Amap around where you’re standing. That tap is the only time your position leaves the phone.</p><div className="chips">{NEAR.map(([n, q]) => <a key={n} href={amapNear(q, A.at![0], A.at![1])} target="_blank" rel="noreferrer">{n}</a>)}</div></section></>}
    {loc && <button className="link" onClick={() => locateMe(false)}>Stop using my location</button>}
  </main>;
}

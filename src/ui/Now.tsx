import { ShareBack } from './Share';
import { isZh } from '../i18n/tr';
import { useEffect, useMemo, useRef, useState } from 'react';
import { Deck, Driver, Fit, Icon, Pic, Wipe, calm, lift, useNow } from './bits';
import { goTo, react, useStore, write } from './store';
import { IDLE, PLACE, pick, type CityId } from '../content/lines';
import { IDEAS, idea, type Idea, type Mood } from '../content/ideas';
import { pic } from '../content/pics';
import { cityAt, leaving, nextCity, start, stays, today, tonight, unbooked, upcoming, type Item, type Trip } from '../lib/trip';
import { arrTime, depTime, keyOf, slip } from '../lib/flight';
import { ago, dateIn, dur, minsIn, niceDate, timeIn } from '../lib/clock';
import { km } from '../lib/geo';
import { sun } from '../lib/sun';
import { resting } from '../lib/rest';
import { First, Nearby } from './Around';
import { CanWe } from './Can';
import { Left } from './Checks';
import { Safe } from './Safe';
import { Remember } from './Remember';
import { Buddy, Doors } from './Buddy';
import { RightHere } from './Here';
import { Art } from './Stickers';

export const kindIcon = (i: Item) => (i.kind === 'flight' ? 'plane' : i.kind === 'train' ? 'train' : 'bed');
export const isNight = (c: CityId, t: number, tz: string) => { const s = sun(dateIn(t, tz), PLACE[c].lat, PLACE[c].lon); return t > s.set + 900000 || t < s.rise - 900000; };
/** How far, in a straight line, from where you sleep tonight. */
export function away(T: Trip, i: Idea, t: number) { const s = tonight(T, t) ?? stays(T).find((x) => x.city === i.city), h = s?.city === i.city ? s : stays(T).find((x) => x.city === i.city); if (!h?.lat || !h.lon) return ''; const d = km([h.lat, h.lon], [i.lat, i.lon]); return d < 1.2 ? 'Next to the hotel' : `${d < 10 ? Math.round(d) : Math.round(d / 5) * 5} km from the hotel`; }
let opened = '';

function Opening({ city }: { city: CityId }) {
  const [on, set] = useState(() => opened !== city && !calm()); useEffect(() => { opened = city; const i = setTimeout(() => set(false), 1750); return () => clearTimeout(i); }, []);
  const hz = PLACE[city].hz; return on ? <div className={`opening n${hz.length}`} aria-hidden="true"><b lang="zh">{hz}</b></div> : null;
}
function Slides({ list }: { list: string[] }) {
  const [n, set] = useState(0); useEffect(() => { if (list.length < 2 || calm()) return; const i = setInterval(() => { if (!resting()) set((x) => x + 1); }, 6500); return () => clearInterval(i); }, [list.join()]);
  return <div className="slides">{list.map((k, i) => <img key={k} src={pic(k)} alt="" className={i === n % list.length ? 'on' : ''} />)}</div>;
}
export const mood = (m: number): Mood[] => (m < 660 ? ['Outside', 'Slow', 'Eat', 'After dark'] : m < 840 ? ['Eat', 'Slow', 'Outside', 'After dark'] : m < 1080 ? ['Outside', 'Slow', 'Eat', 'After dark'] : ['After dark', 'Eat', 'Slow', 'Outside']);

export function Now() {
  const { trip, d, live } = useStore(), T = trip!, t = useNow(15000), hero = useRef<HTMLElement>(null), [drv, setD] = useState(false);
  const day = today(T, t), city = cityAt(T, t), p = PLACE[city], first = start(T.items[0]), before = t < first, tz = day?.tz ?? (before ? T.days[0].tz : undefined) ?? T.tz, night = isNight(city, t, tz), m = minsIn(t, tz), date = dateIn(t, tz);
  const nx = upcoming(T, t)[0], l = nx?.kind === 'flight' ? live[keyOf(nx)] : undefined, at = nx ? (nx.kind === 'flight' ? depTime(nx, l) ?? arrTime(nx, l) : start(nx)) : 0, bed = tonight(T, t), out = leaving(T, t), then = nextCity(T, t), gap = unbooked(T, t), s = sun(date, p.lat, p.lon), there = city !== 'home' && city !== 'sky';
  useEffect(() => { let r = 0; const f = () => { cancelAnimationFrame(r); r = requestAnimationFrame(() => hero.current?.style.setProperty('--y', String(Math.min(1, scrollY / innerHeight)))); }; addEventListener('scroll', f, { passive: true }); return () => { removeEventListener('scroll', f); cancelAnimationFrame(r); }; }, []);
  const say = useMemo(() => (d.ready.menu ? pick(IDLE[city]) : 'Tap me. I know where everything is.'), [city, !!d.ready.menu]);
  const days = Math.round((Date.parse(dateIn(first, tz)) - Date.parse(date)) / 86400000), title = before ? (days <= 0 ? 'Today' : days === 1 ? 'Tomorrow' : `${days} days`) : p.name;
  const light = s.rise > t ? `Sun’s up at ${timeIn(s.rise, tz)}` : s.set > t ? (s.set - t < 5 * 3600000 ? `Sunset ${timeIn(s.set, tz)}, ${s.set - t < 5400000 ? dur(s.set - t) : `${Math.round((s.set - t) / 3600000)} hours`} left` : `Sunset ${timeIn(s.set, tz)}`) : `Dark since ${timeIn(s.set, tz)}`;
  return <main className="now">
    <header className="hero" ref={hero}><Slides list={night ? p.night : p.day} /><Opening city={city} key={city} />
      <div className="top"><p className="clock"><b>{timeIn(t, tz)}</b><span>{niceDate(date)}</span></p><a className="gear" href="#/setup" aria-label="Setup"><Icon k="gear" /></a></div>
      <div className={`title t${p.hz.length}`}><Buddy w={138}>{say}</Buddy><b className={`hz n${p.hz.length}`} lang="zh" aria-hidden="true">{p.hz}</b>{isZh() && title === p.name ? <h1 className="hush">{title}</h1> : <Fit>{title}</Fit>}<p><span>{before ? (days > 1 ? 'until the first flight' : 'You’re off') : day?.title ?? ''}</span>{there && <span>{light}</span>}</p></div>
    </header>
    <div className="body">
      {there && m >= 1230 && !d.nights[date] && <a className="slab" href="#/night"><b>Put today in the book</b><span>One photo, one bite, one thing that made you laugh.</span></a>}
      <Safe quiet><ShareBack /></Safe>
      <Safe quiet><First /></Safe>
      <Safe quiet><RightHere /></Safe>
      {nx && nx.kind !== 'stay' && at - t > 30 * 3600000 && !before ? <a className="soon" href={`#/go/${nx.id}`}><Art k={nx.kind === 'flight' ? 'plane' : 'train'} size={42} rim /><span><b>{nx.from.name} to {nx.to.name}</b>{niceDate(nx.date).split(',')[0]} at {timeIn(at, nx.kind === 'flight' ? nx.from.tz : T.tz)}</span></a> : nx && nx.kind !== 'stay' && <a className="next" href={`#/go/${nx.id}`}><div className="when"><b>{timeIn(at, nx.kind === 'flight' ? (nx.dep || l?.out ? nx.from.tz : nx.to.tz) : T.tz)}</b><span>{at <= t ? 'Now' : at - t < 86400000 ? `in ${dur(at - t)}` : niceDate(nx.date)}</span></div>
        <div className="what"><Art k={nx.kind === 'flight' ? 'plane' : 'train'} size={42} rim /><b>{nx.kind === 'flight' && nx.whose ? (nx.dep ? 'Mum flies home' : 'Mum lands') : `${nx.from.name} to ${nx.to.name}`}</b><span>{nx.no ?? ''}{l ? <em className={slip(nx as never, l) >= 15 || l.cancelled ? 'bad' : ''}>{l.cancelled ? 'Cancelled' : slip(nx as never, l) >= 5 ? `${slip(nx as never, l)} min late` : l.status === 'Delayed' ? 'Delayed' : 'On time'}{l.gate ? `, gate ${l.gate}` : ''}</em> : nx.kind === 'flight' ? <em>Ticket time</em> : null}{l && <small>{l.mine ? 'your update' : t - l.fetched > 50 * 60000 || !navigator.onLine ? 'last known' : 'live'}, {ago(t - l.fetched)}</small>}</span></div></a>}
      <Doors />
      {gap && (before || Date.parse(gap.date) - t < 3 * 86400000) && <a className="slab" href={`#/go/${gap.id}`}><b>Train to {gap.to.name}, {niceDate(gap.date)}</b><span>Not booked yet. Add the times once you have the ticket.</span></a>}
      {before && <Safe quiet><Left /></Safe>}
      <Safe quiet><CanWe /></Safe>
      <Safe quiet><Nearby /></Safe>
      {there && <Safe quiet><Remember /></Safe>}
      {bed && <section className="tonight"><h2>{out && out.id !== bed.id ? 'New bed tonight' : 'Tonight'}</h2>{out && out.id !== bed.id && <p className="lead">Out of {out.title}{out.checkOut ? ` by ${out.checkOut}` : ''}. {bed.checkIn ? `Next one opens at ${bed.checkIn}.` : ''}</p>}
        <a href={`#/stay/${bed.id}`} className="hotel" onClick={(e) => lift(bed.id, e.currentTarget)}><Wipe><Pic k={bed.photo} zh={bed.zh} alt={bed.cap ?? 'The room'} /></Wipe><b>{bed.title}</b><span>{[bed.room, bed.food].filter(Boolean).join('. ')}</span></a>
        {bed.zh && <button className="pill wide" onClick={() => setD(true)}>Show the driver</button>}</section>}
      {before && then && <NextStop city={then.city} date={then.date} />}
    </div>
    {drv && bed && <Driver zh={bed.zh!} addr={bed.zhAddr} en={bed.title} close={() => setD(false)} />}
  </main>;
}

function NextStop({ city, date }: { city: CityId; date: string }) {
  const r = useRef<HTMLAnchorElement>(null), p = PLACE[city];
  useEffect(() => { let q = 0; const f = () => { cancelAnimationFrame(q); q = requestAnimationFrame(() => { const b = r.current?.getBoundingClientRect(); if (b) r.current!.style.setProperty('--x', String(Math.max(-0.2, Math.min(1.2, 1 - (b.top + b.height / 2) / innerHeight)))); }); }; f(); addEventListener('scroll', f, { passive: true }); return () => removeEventListener('scroll', f); }, []);
  return <a className="onward" ref={r} href={`#/ideas/${city}`} style={{ ['--f' as string]: p.field, ['--i' as string]: p.ink, ['--ph' as string]: `url(${pic(p.day[0])})` }}><div className="slide" lang="zh" aria-hidden="true">{p.hz}{p.hz}</div><p><b>Then {p.name}</b><span>{niceDate(date)}</span></p></a>;
}

const STOPS: [CityId, number, number, string, 'l' | 'r'][] = [['chengdu', 236, 48, '', 'l'], ['kunming', 208, 250, '', 'r'], ['dali', 84, 222, '', 'l'], ['banna', 112, 398, '', 'r']];
const LEGS: [CityId, CityId, number, string][] = [['chengdu', 'kunming', 26, 'plane'], ['kunming', 'dali', -18, 'train'], ['dali', 'banna', 26, 'plane'], ['banna', 'kunming', 22, 'train'], ['kunming', 'chengdu', 26, 'plane']];
/** The whole trip on one sheet, drawn as far as you've got. */
export function Journey({ T, t }: { T: Trip; t: number }) {
  const d = dateIn(t, T.tz), here = cityAt(T, t), P = Object.fromEntries(STOPS.map(([c, x, y]) => [c, [x, y]])) as Record<CityId, [number, number]>, box = useRef<HTMLElement>(null), [on, set] = useState(false);
  useEffect(() => { const o = new IntersectionObserver((e) => { if (e.some((x) => x.isIntersecting)) { set(true); o.disconnect(); } }, { threshold: 0.35 }); o.observe(box.current!); return () => o.disconnect(); }, []);
  const dd = (x: string) => +dateIn(Date.parse(x), T.tz).slice(8), span = (c: CityId) => `${T.cities.filter((x) => x.id === c).map((x) => (c === 'chengdu' ? `${dd(x.arrive)}` : `${dd(x.arrive)} to ${dd(x.leave)}`)).join(', ')} Jan`;
  return <section className={`journey ${on ? 'on' : ''}`} ref={box}><h2>The long way round</h2><svg viewBox="0 0 340 440" role="img" aria-label="Route: Chengdu, Kunming, Dali, Xishuangbanna, Kunming, Chengdu">
    {LEGS.map(([a, b, bend, k], i) => { const day = T.cities[i] ? dateIn(Date.parse(T.cities[i].arrive), T.tz) : '9999', [x1, y1] = P[a], [x2, y2] = P[b], L = Math.hypot(x2 - x1, y2 - y1), nx = -(y2 - y1) / L, ny = (x2 - x1) / L, q = `M${x1} ${y1} Q${(x1 + x2) / 2 + nx * bend * 1.6} ${(y1 + y2) / 2 + ny * bend * 1.6} ${x2} ${y2}`; return <g key={i} className={day <= d ? 'done' : ''}><path className="bed" d={q} strokeDasharray={k === 'train' ? '2 7' : undefined} />{day <= d && <path className="ink" d={q} pathLength={1} style={{ transitionDelay: `${i * 0.28}s` }} />}</g>; })}
    {STOPS.map(([c, x, y, , side]) => <a key={c} href={`#/ideas/${c}`} className={c === here ? 'here' : ''}><rect x={side === 'r' ? x - 24 : x - 130} y={y - 28} width="154" height="56" fill="#0000" />{c === here && <circle className="pulse" cx={x} cy={y} r="11" />}<circle cx={x} cy={y} r="7" /><text x={x + (side === 'r' ? 20 : -20)} y={y - 2} textAnchor={side === 'r' ? 'start' : 'end'}>{PLACE[c].name}</text><text className="sm" x={x + (side === 'r' ? 20 : -20)} y={y + 17} textAnchor={side === 'r' ? 'start' : 'end'}>{span(c)}</text></a>)}
  </svg></section>;
}
export { idea };

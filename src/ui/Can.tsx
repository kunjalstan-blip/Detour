import { useMemo, useState } from 'react';
import { useNow, Icon } from './bits';
import { buzz, say, setTrip, state, useStore, write } from './store';
import { can, city0, fits, joins, joinSay, room, swap, wxOn, wxWord, type Join, type Verdict } from '../lib/can';
import type { Idea } from '../content/ideas';
import { cityAt, today, tonight, type Trip } from '../lib/trip';
import { dateIn, dur, isRehearsing, minsIn, niceDate, timeIn } from '../lib/clock';
import type { LL } from '../lib/geo';
import { km } from '../lib/geo';
import { sun } from '../lib/sun';
import { useAround } from './Around';
/** Where to reckon from: the phone if it's in town, else where you sleep. */
function useFrom() { const { trip, here, d, live, wx } = useStore(), T = trip!, t = useNow(60000), city = cityAt(T, t), bed = tonight(T, t), b: LL | undefined = bed?.city === city && bed.lat && bed.lon ? [bed.lat, bed.lon] : undefined, home = b ?? city0(city), real = here && !isRehearsing() && t - here.t < 2700000 && km([here.lat, here.lon], home) < 90 ? ([here.lat, here.lon] as LL) : undefined, tz = today(T, t)?.tz ?? T.tz; return { T, t, city, bed: b, at: real ?? home, tz, d, live, wx, there: city !== 'home' && city !== 'sky' }; }
/** How long you have, and what fits in it. */
export function CanWe() {
  const skip = useAround().near.slice(0, 2).map((x) => x.id);
  const { T, t, city, bed, at, tz, d, live, wx, there } = useFrom(), [open, setO] = useState(false), m = minsIn(t, tz), key = `${Math.floor(t / 300000)}|${at.map((x) => x.toFixed(3))}`, f = useMemo(() => (there ? fits(T, t, d, live, at, city, tz, bed, 5) : undefined), [key, d, live, T, city]); if (!there || !f || m < 420 || m > 1290) return null;
  const r = room(T, t, live, tz), date = dateIn(t, tz), l = sun(date, at[0], at[1]), w = wxOn(wx, city, date), light = l.set - t, sw = swap(T, t, wx && Date.now() - wx.at < 30 * 3600000 ? wx : undefined, d.been, tz), no = d.no?.[`swap-${sw?.a}-${sw?.b}`]; if (r.ms < 20 * 60000) return null;
  const done = () => { const old = T.loose, x = sw!; void setTrip({ ...T, loose: { ...T.loose, [x.a]: T.loose![x.b], [x.b]: T.loose![x.a] } }); buzz(); say('Swapped. Tap to undo', 'undo:swap', 7000); undo = () => { void setTrip({ ...state().trip!, loose: old }); }; };
  return <section className="canwe"><h2>{r.timed ? `${loose(r.ms)} to play with` : light > 40 * 60000 ? `${loose(light)} of light left` : 'The evening’s yours'}</h2><p className="lead">{r.timed ? `That’s ${r.why}` : (() => { const m = T.items.find((i) => i.kind === 'flight' && i.whose && !i.dep && Date.parse(i.arr) > t && Date.parse(i.arr) - t < 10 * 3600000) as { arr: string } | undefined; return m ? `Mum lands at ${timeIn(Date.parse(m.arr), tz)}. Nothing else is booked today` : 'Nothing booked for the rest of today'; })()}{w ? `. Today: ${wxWord(w)}, ${w[4]}°.` : '.'}</p>
    {f.yes.length > 0 && <ul>{f.yes.filter((x) => !skip.includes(x.i.id) || d.want[x.i.id]).slice(0, 3).map((x) => <Fitting key={x.i.id} x={x} tz={tz} />)}{open && f.no && <Fitting x={f.no} tz={tz} />}</ul>}{f.no && !open && <button className="link" onClick={() => setO(true)}>What about {f.no.i.name}?</button>}
    {sw && !(no && t - no < 20 * 3600000) && <div className="swap"><b>{sw.say}</b><p>{sw.why}</p><div className="acts"><button className="pill solid" onClick={done}>Swap them</button><button className="pill" onClick={() => write((x) => { (x.no ??= {})[`swap-${sw.a}-${sw.b}`] = t; })}>Leave it</button></div></div>}</section>;
}
const loose = (ms: number) => { const m = Math.round(ms / 600000) * 10; return m < 60 ? `${m} minutes` : m >= 180 || m % 60 === 0 ? `${Math.round(m / 60)} hour${m >= 90 ? 's' : ''}` : `${Math.floor(m / 60)} h ${m % 60}`; };
let undo: (() => void) | undefined;
export const doUndo = () => { undo?.(); undo = undefined; };
function Fitting({ x: { i, v }, tz }: { x: { i: Idea; v: Verdict }; tz: string }) { return <li className={v.ok}><a href={`#/idea/${i.id}`}><Icon k={v.ok === 'no' ? 'x' : 'check'} /><b>{i.name}</b><span>{v.ok === 'no' ? v.say : `back by ${timeIn(Math.ceil(v.back / 600000) * 600000, tz)}${v.ok === 'tight' ? ', tight' : ''}`}</span></a></li>; }
/** On a place's own page: could you go now? Only asked when you're in the same town. */
export function CanIt({ i }: { i: Idea }) { const { T, t, city, bed, at, tz, d, live } = useFrom(), m = minsIn(t, tz); if (city !== i.city || d.been[i.id] || m < 360 || m > 1350) return null; const v = can(T, t, live, i, at, tz, bed); return <p className={`canit ${v.ok}`}><b>Can we, now?</b> {v.say}.</p>; }
const LegIcon = ({ j }: { j: Join }) => <Icon k={j.a.kind === 'flight' ? 'plane' : 'train'} />;
/** Each connection and the point where it breaks. */
export function Joins({ T, only }: { T: Trip; only?: string }) { const { live } = useStore(), t = useNow(60000), l = joins(T, live).filter((j) => (!only || j.a.id === only || j.b.id === only) && j.leave > t); if (!l.length) return null;
  return <section className="joins">{!only && <h2>If something runs late</h2>}{l.map((j) => { const s = joinSay(j), k = Math.max(0.03, Math.min(1, j.late / Math.max(1, j.latest))); return <a key={j.a.id} href={`#/go/${j.a.id}`} className={j.ok}><LegIcon j={j} /><div><b>{s.head}</b><span>{s.more}{only ? '' : ` ${niceDate(j.b.date).split(',')[0]}.`}</span><i aria-hidden="true"><em style={{ width: `${k * 100}%` }} /></i></div></a>; })}</section>; }
/** The same thing as a headline, when it matters today. */
export function joinTip(T: Trip, live: Parameters<typeof joins>[1], t: number) { const j = joins(T, live).find((x) => x.leave > t && x.leave - t < 30 * 3600000 && (x.late >= 20 * 60000 || x.ok === 'missed')); if (!j) return; const s = joinSay(j); return { id: `join-${j.a.id}`, kind: 'leave' as const, title: s.head, why: s.more.replace(/\.$/, ''), url: `#/go/${j.a.id}`, score: 99 }; }

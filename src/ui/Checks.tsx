import { useEffect, useState } from 'react';
import { Icon, useNow } from './bits';
import { goTo, locateMe, useStore, write } from './store';
import * as link from '../lib/link';
import { fetchAll, ready } from '../map/pack';
import { start } from '../lib/trip';
import { ago, isRehearsing } from '../lib/clock';
/** Go to a screen and stop at one part of it. */
export function goAt(u: string, sel: string) { if (location.hash !== u) goTo(u); let n = 0; const f = () => { const e = document.querySelector(sel); if (e) { const y = e.getBoundingClientRect().top + scrollY - 70; scrollTo({ top: y, behavior: 'smooth' }); } else if (n++ < 20) setTimeout(f, 120); }; setTimeout(f, 480); }
const DAY = 86400000;
export interface Check { id: string; name: string; ok: boolean; say: string; does?: string; act?: () => void }
/** Everything worth setting up once, and whether it's done. */
export function useChecks() {
  const { trip, d, net, seen } = useStore(), t = useNow(30000), [l, setL] = useState<link.Link>(), [maps, setMaps] = useState<boolean>(), [prog, setP] = useState<[number, number]>(), [err, setE] = useState(false), [known, setK] = useState(false);
  useEffect(() => { let on = true; const a = link.load().then((x) => { if (on) setL(x); }); void Promise.all([a, ready()]).then(([, b]) => { if (on) { setMaps(b); setK(true); } }); return () => { on = false; }; }, [net]);
  if (!trip) return { list: [] as Check[], left: 0, prog, known };
  const home = matchMedia('(display-mode: standalone)').matches || !!(navigator as { standalone?: boolean }).standalone, live = !!l?.copied && l.copied === link.sig(l, trip), late = live && seen > 0 && t - seen > 3 * 3600000, bell = !!l?.s && typeof Notification !== 'undefined' && Notification.permission === 'granted', begun = t > start(trip.items[0]), last = d.ready.backup;
  const get = async () => { setE(false); setP([0, 1]); try { await fetchAll((a, b) => setP([a, b])); setMaps(true); } catch { setE(true); } setP(undefined); };
  const list: Check[] = [
    { id: 'home', name: 'On your Home Screen', ok: home, say: home ? 'Yes' : 'Open it from there, not from Safari', does: 'How', act: () => goAt('#/setup', '.addhome') },
    { id: 'live', name: 'Live flights', ok: live && !late && (net === 'ok' || net === 'fail' || net === 'quiet'), say: !live ? (l?.copied ? 'Your code needs copying again' : 'Off') : late ? `Not checked since ${ago(t - seen)}` : seen ? `Checked ${ago(t - seen)}` : 'Waiting for the first answer', does: 'Fix', act: () => goAt('#/setup', '.livesetup') },
    { id: 'bell', name: 'Flight alerts', ok: bell, say: bell ? 'On' : 'Off, so changes only show in here', does: 'Turn on', act: () => goAt('#/setup', '.livesetup') },
    { id: 'loc', name: 'Your location', ok: !!d.loc, say: d.loc ? 'On while the app is open' : 'For planes, trains and what’s nearby', does: 'Turn on', act: () => locateMe(true) },
    { id: 'maps', name: 'Maps for no signal', ok: !!maps, say: prog ? `Getting ${prog[0]} of ${prog[1]}` : err ? 'Stopped partway. Try again' : maps ? 'Saved' : maps === undefined ? 'Checking' : 'About 38 MB. Use wifi', does: prog || maps === undefined ? undefined : 'Get', act: () => void get() },
    { id: 'cal', name: 'Reminders in Calendar', ok: !!d.ready.cal, say: d.ready.cal ? `Added ${ago(t - d.ready.cal)}` : 'They work with no signal', does: 'Add', act: () => goAt('#/setup', '.remind') },
    ...(begun ? [{ id: 'backup', name: 'A copy of the book', ok: !!last && t - last < 3 * DAY, say: last ? `Last one ${ago(t - last)}` : 'None yet', does: 'Save one', act: () => goAt('#/book', '.backup') }] : []),
  ];
  return { list, left: list.filter((x) => !x.ok).length, prog, known };
}
export function Checks() {
  const { list, left, known } = useChecks(); if (__PV__) return null;
  return <section className="checks"><h2>{!known ? 'Getting ready' : left ? `${left} thing${left > 1 ? 's' : ''} left to do` : 'All set'}</h2><ul>{list.map((x) => <li key={x.id} className={x.ok ? 'ok' : ''}><i aria-hidden="true">{x.ok ? <Icon k="check" /> : null}</i><p><b>{x.name}</b><span>{x.say}</span></p>{!x.ok && x.does && <button className="pill" onClick={x.act} aria-label={`${x.does}: ${x.name}`}>{x.does}</button>}</li>)}</ul></section>;
}
/** On the first screen, until there's nothing left. */
export function Left() { const { left, list, known } = useChecks(); if (__PV__ || !known || !left || isRehearsing()) return null; const n = list.filter((x) => !x.ok).map((x) => x.name.replace(/^On your /, '').toLowerCase()); return <a className="slab" href="#/setup"><b>{left} thing{left > 1 ? 's' : ''} to set up</b><span>{n.slice(0, 3).join(', ').replace(/^./, (c) => c.toUpperCase())}{n.length > 3 ? ' and more' : ''}.</span></a>; }
const PLACES: [string, string, string, string][] = [
  ['Fly over the plan', 'Booked, near the bottom', '#/booked', '.went'], ['The map of each day', 'Book, Where you went', '#/book', '.went'], ['Voice notes and moments', 'Book', '#/book', '.caught, .drop'], ['Videos you’ve made', 'Book', '#/book', '.vids, .duo'],
  ['Places near you', 'Now, or here', '#/around', '.aroundp'], ['Show a driver the address', 'Any hotel or place', '#/booked', '.row.stay'], ['If a flight runs late', 'Booked', '#/booked', '.joins'], ['Tonight’s question', 'Now, after 20:30', '#/night', '.night'],
];
export function Finder() { return <section className="finder"><h2>Where things are</h2><ul>{PLACES.map(([n, w, u, sel]) => <li key={n}><button onClick={() => goAt(u, sel)}><b>{n}</b><span>{w}</span></button></li>)}</ul><p className="note">The orange + catches a photo, a voice note or a few words, from any screen.</p></section>; }
export const did = (k: 'cal' | 'backup', t: number) => write((x) => { x.ready[k] = t; });

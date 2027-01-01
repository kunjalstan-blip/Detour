import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Mode, Sky as Scene, View } from '../sky/scene';
import { arrTime, type Live, type Where } from '../lib/flight';
import { along, km, length, type LL } from '../lib/geo';
import { best, carry, comingUp, seatSide, SIGHTS, type Seen } from '../lib/sights';
import { flyingOver } from '../lib/over';
import { ago, dur, now, timeIn } from '../lib/clock';
import type { Flight } from '../lib/trip';
import { useStore } from './store';
import { PLACE } from '../content/lines';

const able = (() => { let v: boolean | undefined; return () => (v ??= !!document.createElement('canvas').getContext('webgl2')); })();
/** Height in km. GPS when we have it, else a normal climb, cruise and descent. */
export const height = (w: Where, t: number) => { if (w.alt && w.source === 'GPS') return Math.max(0.2, w.alt * 0.0003048); if (w.phase !== 'air' || !w.off) return 0.2; const up = (t - w.off) / 1320000, dn = (w.left ?? 1e9) / 1560000; return Math.max(0.2, 10.9 * Math.min(1, Math.sin(Math.min(1, up) * 1.5708), Math.sin(Math.min(1, dn) * 1.5708))); };
const lookFor = (s: Seen, mine?: string) => `${s.inMin < 2 ? 'Now' : `In ${Math.round(s.inMin)} min`}, on ${mine === s.side ? 'your side' : `the ${s.side}`}`;

export function Sky({ f, l, w, r, children, chart }: { f: Flight; l?: Live; w: Where; r: LL[]; children: ReactNode; chart: ReactNode }) {
  const a = useRef<HTMLCanvasElement>(null), b = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), sc = useRef<Scene | null>(null), [ok, setOk] = useState(false), saver = !!useStore().d.saver, [show, setShow] = useState(!saver), [bad, setBad] = useState(() => !able()), seat = seatSide(f.seat), flying = w.phase === 'air', [mode, setM] = useState<Mode>(flying ? 'chase' : 'above'), [full, setF] = useState(false), t = now(), total = length(r), kmh = w.kmh && w.kmh > 120 ? w.kmh : flying ? 850 : 0;
  const path = useMemo(() => Array.from({ length: 121 }, (_, i) => along(r, i / 120).p), [r]), marks = useMemo(() => { const c = SIGHTS.filter((s) => path.some((p) => km(p, [s.lat, s.lon]) < 900)).sort((x, y) => Number(y.big) - Number(x.big)); return [{ n: f.to.name, lat: f.to.lat, lon: f.to.lon, big: true }, { n: f.from.name, lat: f.from.lat, lon: f.from.lon, big: true }, ...c.filter((s) => km([s.lat, s.lon], [f.to.lat, f.to.lon]) > 60 && km([s.lat, s.lon], [f.from.lat, f.from.lon]) > 60)]; }, [path]);
  const p = w.source === 'GPS' && w.fixAge ? carry(w.p, [f.to.lat, f.to.lon], kmh, Math.min(w.fixAge, 170000)) : w.p, view: View = { p, brg: w.brg, alt: height(w, t), kmh, t, route: path, f: w.f, marks, pop: PLACE.sky.pop.length === 7 ? PLACE.sky.pop : '#ff5a36' }, latest = useRef(view); latest.current = view;
  useEffect(() => { if (bad || !show) return; let dead = false; void import('../sky/scene').then(({ createSky }) => { if (dead || !a.current || !b.current) return; try { sc.current = createSky(a.current, b.current, latest.current, { still: matchMedia('(prefers-reduced-motion: reduce)').matches, onReady: () => !dead && setOk(true) }); sc.current.ready.catch(() => {}); sc.current.mode(mode, total * 1.25); } catch { setBad(true); } }).catch(() => setBad(true)); return () => { dead = true; sc.current?.destroy(); sc.current = null; }; }, [bad, show]);
  useEffect(() => { sc.current?.set(view); });
  const go = (m: Mode) => { setM(m); sc.current?.mode(m, total * 1.25); };
  useEffect(() => { if (flying && mode === 'above' && w.f < 0.02) go('chase'); }, [flying]);
  // Full screen keeps the phone awake for a few minutes after each touch. The screen is what uses the most battery.
  useEffect(() => { if (!full) return; document.documentElement.classList.add('skyfull'); let lock: { release(): Promise<void> } | undefined, gone = false, tired = 0; const sleep = () => { void lock?.release(); lock = undefined; }, ask = () => { clearTimeout(tired); tired = window.setTimeout(sleep, 4 * 60000); if (!document.hidden && !lock) (navigator as Navigator & { wakeLock?: { request(k: 'screen'): Promise<{ release(): Promise<void> }> } }).wakeLock?.request('screen').then((x) => { if (gone) void x.release(); else lock = x; }).catch(() => {}); }, seen = () => { if (document.hidden) lock = undefined; else ask(); }; ask(); document.addEventListener('visibilitychange', seen); addEventListener('pointerdown', ask); const k = (e: KeyboardEvent) => e.key === 'Escape' && setF(false); addEventListener('keydown', k); return () => { gone = true; clearTimeout(tired); removeEventListener('pointerdown', ask); document.documentElement.classList.remove('skyfull'); document.removeEventListener('visibilitychange', seen); removeEventListener('keydown', k); void lock?.release(); }; }, [full]);
  const over = useMemo(() => (flying ? flyingOver(w.p) : ''), [Math.floor(w.f * 400), flying]), next = useMemo(() => (flying && kmh ? best(comingUp(r, w.f, kmh)) : []), [Math.floor(w.f * 600), flying]), arr = w.eta ?? arrTime(f, l);
  if (bad) return <>{chart}{children}</>; if (!show) return <div className="sky">{chart}{children}<div className="views"><button onClick={() => { setOk(false); setShow(true); }}>Show the 3D view</button></div></div>;
  const win = mode === 'left' || mode === 'right';
  return <div className={`sky ${full ? 'full' : ''} ${ok ? 'on' : ''} ${win ? 'win' : ''}`} ref={box}>
    {!ok && chart}<canvas ref={a} className="gl" aria-hidden="true" /><canvas ref={b} className="gl top" role="img" aria-label={`The plane ${flying ? `over ${over}` : `at ${f.from.name}`}, seen from ${win ? 'a window seat' : 'outside'}`} />{win && <i className="frame" aria-hidden="true" />}
    {!full && children}
    {full && <div className="hud"><div className="row"><p><b>{f.no}</b> {f.from.name} to {f.to.name}</p><button className="x" onClick={() => setF(false)} aria-label="Close"><svg viewBox="0 0 24 24" width="22" aria-hidden="true"><path d="M5 5l14 14M19 5L5 19" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" /></svg></button></div>
      <div className="low">{next[0] && <p className="see"><b>{next[0].n[0].toUpperCase() + next[0].n.slice(1)}</b><span>{lookFor(next[0], seat)}{next[0].say ? `. ${next[0].say}` : ''}</span></p>}
        <p className="where">{flying ? <>{w.source === 'Estimated' ? 'Probably over' : 'Over'} <b>{over}</b></> : <b>{w.phase === 'landed' ? `Landed in ${f.to.name}` : f.from.name}</b>}</p>
        <dl>{flying && <><div><dt>Left</dt><dd>{w.source === 'Estimated' && '~'}{dur(w.left ?? 0)}</dd></div>{!w.kmh && <div><dt>To go</dt><dd>{Math.round(total * (1 - w.f)).toLocaleString()} km</dd></div>}</>}{w.kmh ? <div><dt>Speed</dt><dd>{Math.round(w.kmh)} km/h</dd></div> : null}{w.alt ? <div><dt>Height</dt><dd>{(Math.round(w.alt / 100) / 10).toFixed(1)}k ft</dd></div> : null}<div><dt>Lands</dt><dd>{timeIn(arr, f.to.tz)}</dd></div></dl>
        <p className="tell">{w.source && <span className={`src ${w.source}`}>{w.source === 'GPS' ? 'Live GPS' : 'Estimated, not GPS'}</span>} {w.source === 'GPS' ? (w.fixAge && w.fixAge > 90000 ? `Your real position, ${ago(w.fixAge)}` : 'Your real position') : w.source === 'Estimated' ? 'Hold the phone to a window for GPS' : ''}</p></div></div>}
    <div className="views" role="group" aria-label="View">{([['chase', 'Plane'], [seat ?? 'left', 'Window'], ['above', 'Route']] as [Mode, string][]).map(([m, n]) => <button key={n} aria-pressed={n === 'Window' ? win : mode === m} onClick={() => go(n === 'Window' && win ? (mode === 'left' ? 'right' : 'left') : m)}>{n === 'Window' && win ? (mode === 'left' ? 'Left window' : 'Right window') : n}</button>)}{!full && <button className="grow" onClick={() => setF(true)}>Full screen</button>}</div>
  </div>;
}
/** The next few things worth a glance outside. */
export function Outside({ f, w, r }: { f: Flight; w: Where; r: LL[] }) {
  const kmh = w.kmh && w.kmh > 120 ? w.kmh : 850, seat = seatSide(f.seat), l = useMemo(() => best(comingUp(r, w.f, kmh), 4), [Math.floor(w.f * 600)]); if (!l.length) return null;
  return <section className="outside"><h2>Out of the window</h2><ul>{l.map((s) => <li key={s.n} className={seat === s.side ? 'mine' : ''}><b>{s.n[0].toUpperCase() + s.n.slice(1)}</b><span>{lookFor(s, seat)}, {Math.max(5, Math.round(s.away / 5) * 5)} km off</span>{s.say && <em>{s.say}</em>}</li>)}</ul><p className="note">Worked out from your {w.source === 'GPS' ? 'GPS position' : 'estimated position'}. Clouds may have other ideas.</p></section>;
}

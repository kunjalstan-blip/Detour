import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon, Shot, useNow } from './bits';
import { Player } from './Film';
import { notesOf } from './Book';
import { useStore } from './store';
import { PLACE } from '../content/lines';
import { niceDate, now, isRehearsing } from '../lib/clock';
import type { Photo } from '../lib/photos';
import type { LL } from '../lib/geo';
import * as db from '../lib/db';
import { dayOf, tripOf, type Journey } from '../map/journey';
import { fetchAll, inBox, list, ready, area } from '../map/pack';
import type { MapFilm } from '../map/movie';
import { pic } from '../content/pics';
/** Every day that has somewhere to show. */
export function useJourneys(ph: Photo[]) { const { trip, d, live } = useStore(), T = trip!, t = useNow(300000), slot = Math.floor(t / 600000), notes = useMemo(() => notesOf(d), [d]); return useMemo(() => { const n = __PV__ ? Date.parse('2027-01-20') : now(); return { days: T.days.flatMap((x) => { const j = dayOf(T, notes, ph, x.date, n, live); return j && (j.halts.length > 1 || j.photos) ? [j] : []; }), trip: tripOf(T, notes, ph, n, live) }; }, [T, notes, ph, live, slot]); }
const clip = async (id: string) => { const b = __PV__ ? undefined : await db.get<Blob>('blobs', `o:${id}`), u = __PV__ ? __PV__.clips?.[id] : b && URL.createObjectURL(b); if (!u) return; const v = document.createElement('video'); v.muted = true; v.loop = true; v.playsInline = true; v.preload = 'auto'; v.src = u; v.load(); await new Promise<void>((r) => { const k = setTimeout(r, 6000); v.onloadeddata = () => { clearTimeout(k); r(); }; v.onerror = () => { clearTimeout(k); r(); }; }); return v; };
const tall = () => Math.round(Math.max(1920, Math.min(2420, (1080 * innerHeight) / innerWidth)) / 2) * 2;
/** Loads the map engine only when it's wanted, then plays the day. */
export function MapPlayer({ j, photos, close }: { j: Journey; photos: Photo[]; close: () => void }) {
  const { trip, d } = useStore(), T = trip!, [f, setF] = useState<MapFilm>(), [err, setE] = useState(''), [big, setB] = useState(''), city = T.days.find((x) => x.date === j.date)?.city ?? 'dali';
  useEffect(() => { let on = true, x: MapFilm | undefined; void import('../map/movie').then(async (m) => { x = m.mapFilm(j, { city: j.key === 'trip' ? 'dali' : city, tz: T.days.find((q) => q.date === j.date)?.tz ?? T.tz, caps: d.book?.cap, clip, tall: tall() }); await x.ready; if (on) setF(x); else x.destroy(); }).catch(() => setE(navigator.onLine ? 'The map couldn’t load. Try again in a moment.' : 'The map pictures aren’t on this phone yet. They need a connection once.')); return () => { on = false; x?.destroy(); }; }, [j.key]);
  if (err || !f) return <div className="film" role="dialog" aria-label="The map"><div className="ftop"><button className="x" onClick={close} aria-label="Close"><Icon k="x" /></button></div><p className="fmid">{err || 'Unfolding the map'}</p></div>;
  return <><Player T={T} d={d} photos={photos} make={() => f} map={f} name={j.date ? `detour-map-${j.date}` : 'detour-map'} close={close} onPick={setB} />{big && <Big id={big} l={j.halts.find((h) => h.photos.some((p) => p.id === big))?.photos ?? []} close={() => setB('')} />}</>;
}
/** The photos from one spot, full size. Swipe through them. */
function Big({ id, l, close }: { id: string; l: Photo[]; close: () => void }) { return <div className="bigp" role="dialog" aria-label="Photos from here" onClick={close}><button className="x" aria-label="Close"><Icon k="x" /></button><div>{[...l].sort((a, b) => Number(b.id === id) - Number(a.id === id)).map((p) => p.clip ? <Clip key={p.id} id={p.id} /> : <Shot key={p.id} id={p.id} />)}</div></div>; }
function Clip({ id }: { id: string }) { const [u, s] = useState(''); useEffect(() => { let x = ''; if (__PV__) s(__PV__.clips?.[id] ?? ''); else void db.get<Blob>('blobs', `o:${id}`).then((b) => { if (b) s((x = URL.createObjectURL(b))); }).catch(() => {}); return () => { if (x) URL.revokeObjectURL(x); }; }, [id]); return u ? <video src={u} controls playsInline onClick={(e) => e.stopPropagation()} /> : <Shot id={id} />; }
/** A quiet little map of the day: the satellite picture, cropped to the route. */
export function Mini({ j, w = 340, h = 430 }: { j: Journey; w?: number; h?: number }) {
  const c = useRef<HTMLCanvasElement>(null);
  useEffect(() => { let on = true; void (async () => { try { const seen = j.halts.filter((x) => !x.quiet).map((x) => x.p), pts = j.km > 150 && j.date && seen.length ? seen : [...j.halts.map((x) => x.p), ...j.ways.flatMap((x) => x.pts)], l = await list(), fit = Object.keys(l).filter((k) => pts.every((p) => inBox(l[k].box, p[0], p[1]))).sort((a, b) => l[a].box[2] - l[a].box[0] - (l[b].box[2] - l[b].box[0]))[0] ?? 'base', a = await area(fit), im = new Image(); im.src = a.img; await im.decode(); if (!on || !c.current) return; const g = c.current.getContext('2d')!, k = 2; c.current.width = w * k; c.current.height = h * k; const [W, S, E, N] = a.box, X = (p: LL) => ((p[1] - W) / (E - W)) * im.naturalWidth, Y = (p: LL) => ((N - p[0]) / (N - S)) * im.naturalHeight, xs = pts.map(X), ys = pts.map(Y), mx = (Math.max(...xs) + Math.min(...xs)) / 2, my = (Math.max(...ys) + Math.min(...ys)) / 2, z = Math.min((w * k * 0.7) / Math.max(Math.max(...xs) - Math.min(...xs), 260), (h * k * 0.56) / Math.max(Math.max(...ys) - Math.min(...ys), 320)), zz = Math.max(z, (w * k) / im.naturalWidth, (h * k) / im.naturalHeight), sw = (w * k) / zz, sh = (h * k) / zz, sx = Math.max(0, Math.min(im.naturalWidth - sw, mx - sw / 2)), sy = Math.max(0, Math.min(im.naturalHeight - sh, my - sh / 2)); g.filter = 'brightness(1.55) saturate(1.1)'; g.drawImage(im, sx, sy, sw, sh, 0, 0, w * k, h * k); g.filter = 'none'; const q = g.createLinearGradient(0, h * k * 0.5, 0, h * k); q.addColorStop(0, 'rgba(0,0,0,0)'); q.addColorStop(1, 'rgba(0,0,0,.72)'); g.fillStyle = q; g.fillRect(0, 0, w * k, h * k); const P = (p: LL): [number, number] => [(X(p) - sx) * zz, (Y(p) - sy) * zz]; g.lineCap = g.lineJoin = 'round'; for (const y of j.ways) { const line = (c2: string, lw: number, dash: number[]) => { g.setLineDash(dash); g.strokeStyle = c2; g.lineWidth = lw; g.beginPath(); y.pts.forEach((p, i) => { const [a2, b] = P(p); if (i) g.lineTo(a2, b); else g.moveTo(a2, b); }); g.stroke(); g.setLineDash([]); }; if (y.known) { line('#fff', 13, []); line('#ff5a36', 7, []); } else { line('#fff', 9, [1, 17]); line('#ff5a36', 5, [1, 17]); } } for (const x of j.halts) { const [a2, b] = P(x.p); g.fillStyle = '#fff'; g.beginPath(); g.arc(a2, b, x.quiet ? 7 : 12, 0, 7); g.fill(); if (!x.quiet) { g.fillStyle = '#ff5a36'; g.beginPath(); g.arc(a2, b, 7, 0, 7); g.fill(); } } } catch { /* the colour behind will do */ } })(); return () => { on = false; }; }, [j]);
  return <canvas ref={c} aria-hidden="true" />;
}
/** Where we went: one map per day, and one for the lot. */
export function Went({ photos }: { photos: Photo[] }) {
  const J = useJourneys(photos), { trip } = useStore(), [open, setO] = useState<Journey>(), [have, setH] = useState<boolean>(), [prog, setP] = useState<[number, number]>(), [err, setE] = useState(false), lost = photos.filter((p) => !p.out && p.lat === undefined && p.city !== 'home').length;
  useEffect(() => { if (__PV__) setH(true); else void ready().then(setH); }, []);
  const get = async () => { setE(false); setP([0, 1]); try { await fetchAll((a, b) => setP([a, b])); setH(true); } catch { setE(true); } setP(undefined); };
  return <section className="went"><h2>Where you went</h2>
    {have === false && <div className="ask"><p className="lead">The satellite maps are about 22 MB. Get them once on wifi, and they work with no signal after that.</p>{prog ? <progress max={prog[1]} value={prog[0]} /> : <button className="pill wide solid" onClick={() => void get()}>Get the maps</button>}{err && <p role="status">That stopped partway. Try again and it carries on from there.</p>}</div>}
    {J.days.length > 0 ? <div className="rail maps">{J.days.map((j) => <button key={j.key} onClick={() => setO(j)} aria-label={`Fly over ${niceDate(j.date!)}`} style={{ background: PLACE[trip!.days.find((x) => x.date === j.date)!.city].field }}><Mini j={j} /><b>{niceDate(j.date!).replace(',', '')}</b><span>{[j.km >= 1 && `${j.km < 10 ? j.km.toFixed(1) : Math.round(j.km)} km`, j.photos && `${j.photos} photo${j.photos > 1 ? 's' : ''}`].filter(Boolean).join(', ')}</span></button>)}</div> : <p className="lead">Add photos that have their location, and each day turns into a flight over the real landscape.</p>}
    {J.trip && J.days.length > 1 && <button className="pill wide" onClick={() => setO(J.trip)}>Fly over the whole trip</button>}
    {lost > 2 && <p className="note">{lost} photos came without a location, so they can’t be placed. When you pick photos, tap Options at the bottom and turn Location on.</p>}
    {open && <MapPlayer j={open} photos={photos} close={() => setO(undefined)} />}</section>;
}
/** Tonight's map, straight from the evening page. */
export function Tonight({ date, photos }: { date: string; photos: Photo[] }) { const J = useJourneys(photos), j = J.days.find((x) => x.date === date), [on, set] = useState(false); void pic; void isRehearsing; return j ? <><button className="pill solid" onClick={() => set(true)}>Fly over today</button>{on && <MapPlayer j={j} photos={photos} close={() => set(false)} />}</> : null; }

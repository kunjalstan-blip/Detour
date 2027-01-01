import { Joins } from './Can';
import { riding } from '../lib/ride';
import { nextLook, type Want } from '../../live/vari';
import { every } from '../../live/aero';
import { useEffect, useMemo, useState } from 'react';
import { geoAzimuthalEqualArea, geoPath, geoGraticule10 } from 'd3-geo';
import { Pal } from './Pal';
import { Back, Copy, Fit, Icon, Pic, lift, travel, useNow, useOnline } from './bits';
import { Files } from './Booked';
import { Outside, Sky } from './Sky';
import { goTo, lookAgain, moveFlight, react, setTrip, useFollow, useStore, write } from './store';
import { airTime, arrTime, depTime, keyOf, locate, route, slip, type Live, type Where } from '../lib/flight';
import { ago, dur, now, timeIn, zoned } from '../lib/clock';
import { along, km, length, project, type LL } from '../lib/geo';
import { countries, flyingOver } from '../lib/over';
import type { Flight, Train } from '../lib/trip';
import { IDLE, PLACE, pick } from '../content/lines';
import { IDEAS } from '../content/ideas';
import { nextCity } from '../lib/trip';

function RouteMap({ r, w, f }: { r: LL[]; w: Where; f: Flight }) {
  const W = 390, H = 460;
  const g = useMemo(() => {
    const pts = r.length > 2 ? r : Array.from({ length: 41 }, (_, i) => along(r, i / 40).p), line = { type: 'LineString' as const, coordinates: pts.map(([a, b]) => [b, a]) }, mid = along(r, 0.5).p;
    const pr = geoAzimuthalEqualArea().rotate([-mid[1], -mid[0]]).fitExtent([[78, 120], [W - 78, H - 196]], line as never), path = geoPath(pr);
    return { pr, land: countries.features.map((c) => path(c as never)).filter(Boolean).join(''), line: path(line as never) ?? '', grid: path(geoGraticule10()) ?? '' };
  }, [r]);
  const xy = (p: LL) => g.pr([p[1], p[0]]) as [number, number], me = xy(w.p), a = xy([f.from.lat, f.from.lon]), b = xy([f.to.lat, f.to.lon]), nx = xy(along(r, Math.min(1, w.f + 0.03)).p), ang = (Math.atan2(nx[1] - me[1], nx[0] - me[0]) * 180) / Math.PI;
  const lab = (p: [number, number], t: string, up: boolean) => <text x={Math.min(W - 40, Math.max(40, p[0]))} y={p[1] + (up ? -18 : 30)} textAnchor="middle" className="maplab">{t}</text>;
  return <svg className="map" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid slice" role="img" aria-label={`Map of the route from ${f.from.name} to ${f.to.name}`}>
    <rect width={W} height={H} fill="var(--sea)" /><path d={g.grid} fill="none" stroke="var(--ink)" strokeWidth=".6" opacity=".18" /><path d={g.land} fill="var(--land)" />
    <path d={g.line} fill="none" stroke="var(--ink)" strokeWidth="2.5" strokeLinecap="round" strokeDasharray="1 8" /><path d={g.line} fill="none" stroke="var(--pop)" strokeWidth="5" strokeLinecap="round" pathLength={1} strokeDasharray={`${w.f} 2`} opacity={w.f > 0.003 ? 1 : 0} />
    {[a, b].map((p, i) => <circle key={i} cx={p[0]} cy={p[1]} r="6" fill="var(--ink)" />)}{lab(a, f.from.name, a[1] < b[1])}{lab(b, f.to.name, b[1] < a[1])}
    <g className="glide" transform={`translate(${me[0]} ${me[1]})`}><circle r="22" className="ping" /><circle r="17" fill="var(--pop)" /><path d="M-8 -6L10 0L-8 6L-4.500 0Z" fill="var(--popink)" transform={`rotate(${ang})`} /></g>
  </svg>;
}

function Ready({ f, l }: { f: Flight; l?: Live }) {
  const { d } = useStore(), t = useNow(20000), at = d.ready[f.id], [cached, setC] = useState<boolean | null>(null), [busy, setB] = useState(false);
  const check = async () => { if (__PV__) { setC(true); return true; } try { const c = await caches.open((await caches.keys()).find((k) => k.startsWith('detour-')) ?? 'detour-none'); const ok = !!(await c.match('./')); setC(ok); return ok; } catch { setC(false); return false; } };
  useEffect(() => { void check(); }, []);
  const rows: [string, boolean, string][] = [['Flight details', true, l ? `saved ${ago(t - l.fetched)}` : 'ticket times'], ['Route and map', true, 'on your phone'],
    ['The app, photos and ideas', !!cached, cached === null ? 'checking' : cached ? 'on your phone' : 'not saved yet'], ['Takeoff time', !!d.took[f.id], d.took[f.id] ? 'you tapped it' : 'tap it when you lift off']];
  const good = !!cached, go = async () => { setB(true); await navigator.serviceWorker?.ready.catch(() => {}); if (await check()) { write((x) => { x.ready[f.id] = t; }); react('saved'); } setB(false); };
  // Ticks itself once the offline copy is there and the flight is close.
  useEffect(() => { const dep = depTime(f, l); if (cached && dep && dep - t < 5 * 3600000 && dep > t && !at) write((x) => { x.ready[f.id] = t; }); }, [cached]);
  return <section className={`ready ${good && at ? 'yes' : ''}`}><h2>{good && at ? 'Ready for takeoff' : 'Save it for the air'}</h2>{good && at ? <svg className="tick" viewBox="0 0 60 60" aria-hidden="true"><circle cx="30" cy="30" r="28" fill="var(--pop)" /><path d="M17 31l9 9 18-20" fill="none" stroke="var(--popink)" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" pathLength={1} /></svg> : null}
    <ul>{rows.map(([a, ok, n]) => <li key={a} className={ok ? 'ok' : ''}><b>{a}</b><span>{n}</span></li>)}</ul><button className="pill wide solid" onClick={go} disabled={busy}>{busy ? 'Saving' : at ? 'Check again' : 'Check it’s all saved'}</button></section>;
}

/** A delay or a gate, typed in by you. Kept on the phone, beside the ticket times. */
function Moved({ f, l, done }: { f: Flight; l?: Live; done: () => void }) {
  const tk = Date.parse(f.dep!), [dep, setDep] = useState(timeIn(depTime(f, l)!, f.from.tz)), [gate, setGate] = useState(l?.gate ?? '');
  const save = () => { let out = zoned(f.date, dep, f.from.tz); if (out < tk - 12 * 3600000) out += 86400000; moveFlight({ key: keyOf(f), fetched: now(), mine: true, out, in: Date.parse(f.arr) + out - tk, gate: gate.trim().toUpperCase() || undefined }, keyOf(f)); react('moved'); done(); };
  return <form className="form" onSubmit={(e) => { e.preventDefault(); save(); }}><div className="two"><label>Now leaves<input id="mdep" type="time" required value={dep} onChange={(e) => setDep(e.target.value)} /></label><label>Gate<input id="mgate" value={gate} onChange={(e) => setGate(e.target.value)} autoCapitalize="characters" /></label></div><button className="pill wide solid">Update the flight</button>{l && <button type="button" className="link" onClick={() => { moveFlight(null, keyOf(f)); done(); }}>Back to ticket times</button>}<p className="note">Reminders already in Calendar keep the old time. <a className="link" href="#/setup">Make a fresh set</a></p></form>;
}

/** Seconds first, then minutes: a position goes stale quickly at 850 km/h. */
const fresh = (ms: number) => (ms < 8000 ? 'just now' : ms < 90000 ? `${Math.round(ms / 5000) * 5} seconds ago` : ago(ms));
/** Plainly: what on this page is real, what's worked out, and how old it is. */
function Truth({ f, l, w, t, tapped }: { f: Flight; l?: Live; w: Where; t: number; tapped: boolean }) {
  const on = useOnline(), { gps } = useStore(), age = l ? t - l.fetched : 0, old = !!l && (!on || age > 50 * 60000), src = l?.src ?? 'FlightAware', fly = w.phase === 'air';
  const pos: [string, string, string] | null = !fly ? null : w.source === 'GPS' ? ['real', 'Live GPS', `Your real position, ${fresh(w.fixAge ?? 0)}.`] : ['guess', 'Estimated', `${gps === 'denied' ? 'Location is off for Detour.' : 'No GPS right now.'} Worked out from ${w.fixAge !== undefined ? `your last GPS fix, ${ago(w.fixAge)}` : l?.offAct ? `the actual takeoff, ${timeIn(l.offAct, f.from.tz)}` : tapped ? `when you tapped takeoff, ${timeIn(w.off ?? t, f.from.tz)}` : 'when you took off'}.${gps === 'denied' ? '' : ' A window helps.'}`];
  const tm: [string, string, string] = !l ? ['guess', 'Ticket times', 'Nothing live for this flight yet.'] : l.mine ? ['guess', 'Your update', `You typed these in ${ago(age)}.`] : old ? ['guess', 'Last known', `${src}, ${ago(age)}.${on ? '' : ' No signal, so they may have changed.'}`] : ['real', 'Live times', `${src}, ${ago(age)}.`];
  return <dl className="truth">{pos && <div className={pos[0]}><dt>{pos[1]}</dt><dd>{pos[2]}{w.source === 'Estimated' && gps !== 'denied' && <> <button className="link" onClick={lookAgain}>Try GPS now</button></>}</dd></div>}<div className={tm[0]}><dt>{tm[1]}</dt><dd>{tm[2]}</dd></div></dl>;
}

export function GoFlight({ f }: { f: Flight }) {
  const { trip, live, d, net, here } = useStore(), t = useNow(5000), [edit, setEdit] = useState(false), l = live[keyOf(f)], r = useMemo(() => route(f, l), [f, l?.route]);
  const dep = depTime(f, l), arr = arrTime(f, l), near = !f.whose && !!dep && t > dep - 20 * 60000 && t < arr + 90 * 60000;
  const w = locate(f, l, d.took[f.id], [near ? here : undefined, d.fixes[f.id]].filter((x) => !!x).sort((x, y) => y!.t - x!.t)[0], t, d.landed[f.id]), late = slip(f, l), total = length(r), flying = w.phase === 'air', about = w.source === 'Estimated';
  useFollow(near && w.phase !== 'landed' && 'sky');
  const over = useMemo(() => (flying ? flyingOver(w.p) : ''), [Math.floor(w.f * 400), flying]);
  const [line, setLine] = useState(() => pick(IDLE.sky));
  useEffect(() => { if (flying) { const i = setInterval(() => setLine(pick(IDLE.sky)), 45000); return () => clearInterval(i); } }, [flying]);
  const to = nextCity(trip!, Date.parse(f.arr) - 86400000)?.city, ahead = IDEAS.filter((i) => i.city === to && i.pic).slice(0, 8);
  const want: Want = { key: keyOf(f), no: f.no, on: f.date, from: f.from.code, to: f.to.code, dep: f.dep ? Date.parse(f.dep) : undefined, arr: Date.parse(f.arr), alert: !f.whose, tz: f.from.tz, tz2: f.to.tz };
  const next = l && !l.mine && net === 'ok' ? (l.src === 'VariFlight' ? nextLook(want, l, l.fetched) : l.fetched + every(want, l, t)) : 0, soon = next - t > 12 * 60000 && next - t < 20 * 3600000 ? next : 0;
  const status = l?.cancelled ? 'Cancelled' : l?.diverted ? l.status ?? 'Diverted' : w.phase === 'landed' ? 'Landed' : flying ? `${about ? 'About ' : ''}${dur(w.left ?? 0)} left` : w.phase === 'waiting' ? 'Due to have left' : w.phase === 'boarding' ? 'Boarding time' : late >= 5 ? `${late} min late` : l?.status === 'Delayed' ? 'Delayed' : l && (l.mine || !dep || dep - l.fetched < 86400000) ? 'On time' : 'Ticket times';
  return <main className="go air">
    <div className="mapbox"><Sky f={f} l={l} w={w} r={r} chart={<RouteMap r={r} w={w} f={f} />}><Back to={travel.from || '#/booked'} /><p className="no">{f.no}</p>
      <div className="big-status"><Fit max={92} cls={late >= 15 || l?.cancelled ? 'bad' : ''}>{status}</Fit>{w.source && <span className={`src ${w.source}`}>{w.source === 'GPS' ? 'Live GPS' : 'Estimated, not GPS'}</span>}</div></Sky></div>
    <div className="sheet">
      <Truth f={f} l={l} w={w} t={t} tapped={!!d.took[f.id] && !l?.offAct} />
      {flying && <><div className="bar"><i style={{ width: `${w.f * 100}%` }} /></div><p className="over">{about ? 'Probably over' : 'Over'} <b>{over}</b></p>
        <dl className="nums"><div><dt>Flown</dt><dd>{about && '~'}{Math.round(total * w.f).toLocaleString()} km</dd></div><div><dt>To go</dt><dd>{about && '~'}{Math.round(total * (1 - w.f)).toLocaleString()} km</dd></div><div><dt>Lands</dt><dd>{about && '~'}{timeIn(w.eta ?? arr, f.to.tz)}</dd></div>{w.kmh ? <div><dt>Speed</dt><dd>{Math.round(w.kmh)} km/h</dd></div> : null}{w.alt ? <div><dt>Height</dt><dd>{Math.round(w.alt / 100) * 100} ft</dd></div> : null}</dl></>}
      {flying && <Outside f={f} w={w} r={r} />}
      {!f.whose && (w.phase === 'waiting' || w.phase === 'boarding') && !l?.offAct && !d.took[f.id] && !l?.cancelled && <button className="pill wide solid" onClick={() => { write((x) => { x.took[f.id] = t; }); react('tookOff'); }}>We’ve taken off</button>}
      {!f.whose && flying && w.f > 0.8 && !l?.offAct && <button className="pill wide" onClick={() => { write((x) => { x.landed[f.id] = t; });}}>We’ve landed</button>}
      {!f.whose && d.took[f.id] && !l?.offAct && flying && about && w.fixAge === undefined && t - d.took[f.id] < 10 * 60000 && <button className="link" onClick={() => write((x) => { delete x.took[f.id]; delete x.fixes[f.id]; })}>Tapped takeoff by mistake? Undo</button>}
      <div className="legs"><div><span>{f.from.name}</span><b>{dep ? timeIn(dep, f.from.tz) : '—'}</b>{late >= 5 && f.dep && <s>{timeIn(Date.parse(f.dep), f.from.tz)}</s>}<em>{[l?.term ? `Terminal ${l.term}` : f.from.terminal, l?.gate && `Gate ${l.gate}`].filter(Boolean).join(', ') || 'Gate: see the airport boards'}</em></div>
        <div><span>{f.to.name}</span><b>{timeIn(arr, f.to.tz)}</b><em>{[l?.termTo ? `Terminal ${l.termTo}` : f.to.terminal, l?.gateTo && `Gate ${l.gateTo}`, l?.bag && `Belt ${l.bag}`].filter(Boolean).join(', ')}</em></div></div>
      {!f.whose && !l?.cancelled && <Joins T={trip!} only={f.id} />}
      {f.arrUnsure && !l && <p className="warn">{f.arrUnsure}</p>}
      {l?.inbound && !flying && w.phase !== 'landed' && <p className="inb"><Icon k="plane" /><span><b>Your plane {l.inbound.landed ? 'is here' : `is coming from ${l.inbound.from ?? 'elsewhere'}`}</b><br />{l.inbound.no}{l.inbound.eta && !l.inbound.landed ? `, due ${timeIn(l.inbound.eta, f.from.tz)}` : ''}</span></p>}
      <p className="fresh">{l ? (l.mine ? '' : `${l.aircraft ? `${l.aircraft}${l.reg ? `, ${l.reg}` : ''}.` : ''}${soon ? ` Next look about ${timeIn(soon, f.from.tz)}.` : ''}`) : net === 'off' ? <>Times from your ticket. <a className="link" href="#/setup">Turn on live flights</a></> : dep && dep - t > 46 * 3600000 ? `Times from your ticket. Live from two days before. ${dur(airTime(f, l))} in the air.` : dep ? `Times from your ticket. ${dur(airTime(f, l))} in the air.` : 'Times from the booking.'}</p>
      <div className="acts"><a className="pill" href={`https://www.flightaware.com/live/flight/${f.icao}`} target="_blank" rel="noreferrer">See it on FlightAware</a>{f.dep && <button className="pill" onClick={() => setEdit(!edit)}>It’s changed</button>}</div>
      {edit && <Moved f={f} l={l} done={() => setEdit(false)} />}
      {!f.whose && w.phase !== 'landed' && !flying && !!dep && dep - t < 30 * 3600000 && <Ready f={f} l={l} />}
      {!f.whose && (flying || w.phase === 'waiting') && ahead.length > 0 && <section className="cabin"><p className="chat"><Pal w={54} half wear="sky" /><span>{line}</span></p><h2>Waiting in {PLACE[ahead[0].city].name}</h2><div className="rail">{ahead.map((i) => <button key={i.id} onClick={(e) => { lift(i.id, e.currentTarget); goTo(`#/idea/${i.id}`); }}><Pic k={i.pic} zh={i.zh} /><b>{i.name}</b></button>)}</div></section>}
      {f.ref && <Copy l="Booking" v={f.ref} />}{f.seat && <Copy l="Seat" v={f.seat} />}{f.note && <p className="note">{f.note}</p>}
      <div className="acts"><Files id={f.id} /></div>
    </div>
  </main>;
}

export function GoTrain({ r }: { r: Train }) {
  const { trip, d, here, gps } = useStore(), t = useNow(5000), ride = riding(trip!, now(), {}, d, here), [on, setOn] = useState(!!d.loc && ride?.i.id === r.id), [no, setNo] = useState(r.no ?? ''), [dep, setDep] = useState(r.dep?.slice(11, 16) ?? ''), [arr, setArr] = useState(r.arr?.slice(11, 16) ?? ''), [seat, setSeat] = useState(r.seat ?? ''), [edit, setEdit] = useState(!r.booked);
  const line = r.line.map(([, a, b]) => [a, b] as LL), cur = on ? here : undefined;
  useFollow(on && 'rail');
  useEffect(() => { if (!on || !here) return; const o = d.track[r.id]?.at(-1); if (!o || here.t - o[2] > 60000) write((y) => { y.fixes[r.id] = here; (y.track[r.id] ??= []).push([Math.round(here.lat * 1e4) / 1e4, Math.round(here.lon * 1e4) / 1e4, here.t]); }); }, [on, here?.t]);
  const fix = cur ?? d.fixes[r.id], age = fix ? t - fix.t : 0, p = fix ? project(line, [fix.lat, fix.lon]) : null, onRoute = !!p && p.off < 40, stops = r.line.map(([n], i) => ({ n, f: project(line, line[i]).f })), next = onRoute ? stops.find((s) => s.f > p!.f + 0.004) : undefined;
  const save = () => { if (!/^\d\d:\d\d$/.test(dep)) return; void setTrip({ ...trip!, items: trip!.items.map((i) => (i.id === r.id ? { ...r, no: no.trim().toUpperCase() || undefined, dep: `${r.date}T${dep}:00+08:00`, arr: arr ? `${r.date}T${arr}:00+08:00` : undefined, seat: seat || undefined, booked: true } : i)) }); setEdit(false); };
  return <main className="go train"><div className="railtop"><Pic k={r.id === 't1' ? 'canola' : 'tea'} /><Back to={travel.from || '#/booked'} /><p className="no">{r.title}</p>
    <div className="big-status"><Fit max={92}>{String(!on ? (r.dep ? timeIn(Date.parse(r.dep), 'Asia/Shanghai') : 'Not booked yet') : !fix ? (gps === 'denied' ? 'Location is off' : 'Finding you') : age < 60000 ? `${Math.round(fix.kmh ?? 0)} km/h` : `Last seen ${ago(age)}`)}</Fit>{on && fix && <span className={`src ${age < 60000 ? 'GPS' : 'Estimated'}`}>{age < 60000 ? `Live GPS, ${fresh(age)}` : 'Not live. Waiting for GPS'}</span>}</div></div>
    <div className="sheet">
      <div className="track"><i className="rail-line" />{stops.map((s) => <div key={s.n} className={`stop ${onRoute && p!.f >= s.f ? 'past' : ''}`} style={{ top: `${s.f * 100}%` }}><b>{s.n}</b></div>)}{onRoute && <div className={`loco ${age > 60000 ? 'stale' : ''}`} style={{ top: `${p!.f * 100}%` }}><Pal w={54} half wear="sky" /></div>}</div>
      <button className="pill wide solid" onClick={() => setOn(!on)}>{on ? 'Stop following the train' : 'We’re on the train'}</button>
      <p className="how">{on && __PV__ && !fix ? 'This preview can’t read your location. The real app can.' : on && gps === 'denied' ? 'Allow location for this app in iPhone Settings, Privacy, Location Services.' : on && fix ? (onRoute ? `Your phone’s real position${next ? `. Next: ${next.n}, about ${Math.round(km([fix.lat, fix.lon], line[r.line.findIndex((x) => x[0] === next.n)]))} km in a straight line` : ''}.` : 'You’re not near this line right now, so I’m not guessing.') : 'Uses your phone’s GPS while this screen is open. Never estimated. The line is drawn by hand.'}</p>
      <p className="warn">Live train delays aren’t available: there’s no working public source for this line. <a href="https://www.12306.cn/en/index.html" target="_blank" rel="noreferrer">Check on 12306</a></p>
      {edit ? <form className="form" onSubmit={(e) => { e.preventDefault(); save(); }}><h2>{r.booked ? 'Edit train' : 'Add your train'}</h2>{!r.booked && <p className="note">{r.window}.</p>}<label>Train number<input id="tno" value={no} onChange={(e) => setNo(e.target.value)} placeholder="From your ticket" autoCapitalize="characters" /></label><div className="two"><label>Leaves<input id="tdep" type="time" required value={dep} onChange={(e) => setDep(e.target.value)} /></label><label>Arrives<input id="tarr" type="time" value={arr} onChange={(e) => setArr(e.target.value)} /></label></div><label>Seats<input id="tseat" value={seat} onChange={(e) => setSeat(e.target.value)} placeholder="Car and seats" /></label><button className="pill wide solid">Save train</button></form>
        : <><div className="legs"><div><span>{r.from.name}</span><b>{r.dep?.slice(11, 16)}</b></div><div><span>{r.to.name}</span><b>{r.arr?.slice(11, 16) ?? '—'}</b></div></div>{r.no && <Copy l="Train" v={r.no} />}{r.seat && <Copy l="Seats" v={r.seat} />}<div className="acts"><button className="pill" onClick={() => setEdit(true)}>Edit train</button><Files id={r.id} /></div></>}
    </div></main>;
}

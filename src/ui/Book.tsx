import { useEffect, useRef, useState } from 'react';
import { zipSync, unzipSync, strToU8, strFromU8 } from 'fflate';
import { Fit, Head, Icon, Mark, Pic, Shot, Wipe, useNow } from './bits';
import { buzz, react, set, setTrip, state, useStore, write, refresh, reminders, wake, goTo, type Diary, locateMe } from './store';
import * as link from '../lib/link';
import { plan } from '../lib/nudges';
import { IDEAS } from '../content/ideas';
import { PLACE } from '../content/lines';
import { isTrip, today } from '../lib/trip';
import { ago, dateIn, isRehearsing, jumpTo, niceDate, now, timeIn } from '../lib/clock';
import { importPhotos, type Photo } from '../lib/photos';
import * as db from '../lib/db';

export function usePhotos() { const [p, s] = useState<Photo[]>([]), load = () => db.all<Photo>('photos').then((x) => s(x.sort((a, b) => a.t - b.t))).catch(() => {}); useEffect(() => { void load(); }, []); return [p, load] as const; }
const best = (p: Photo[], n: number) => [...p].sort((a, b) => Number(!!b.star) - Number(!!a.star) || Math.min(b.sharp, 40) - Math.min(a.sharp, 40)).slice(0, n).sort((a, b) => a.t - b.t);

export function Book() {
  const { trip, d } = useStore(), [ph, load] = usePhotos(), [prog, setP] = useState<[number, number] | null>(null), [note, setN] = useState(''), [tray, setTray] = useState(false);
  const add = async (l: FileList | null) => { const f = [...(l ?? [])]; if (!f.length) return; setP([0, f.length]); const r = await importPhotos(f, trip!, (n) => setP([n, f.length])); setP(null); await load(); const c = (w: string) => r.skipped.filter((x) => x.why === w).length, b = r.added.filter((x) => x.out).length; setN([`${r.added.length} added`, b && `${b} left out as blurry or doubles`, c('not from the trip') && `${c('not from the trip')} not from the trip`, c('already here') && `${c('already here')} already here`, c('couldn’t be read') && `${c('couldn’t be read')} couldn’t be read`, c('phone storage is full') && 'your phone is full'].filter(Boolean).join(', ') + '.'); if (r.added.length) react('photos'); };
  const flip = async (p: Photo) => { await db.put('photos', { ...p, out: p.out ? undefined : 'you' }); buzz(); await load(); }, out = ph.filter((p) => p.out);
  const days = trip!.days.filter((x) => x.date >= trip!.photos.from && x.date <= trip!.photos.to && (ph.some((p) => p.date === x.date) || d.nights[x.date]));
  return <main className="page book"><Head t="The book" /><p className="lead">{days.length ? 'It writes itself. You just supply the days.' : 'Thirteen blank pages. Go and do something worth printing.'}</p>
    <label className="drop"><Icon k="camera" /><span><b>{prog ? `Sorting ${prog[0]} of ${prog[1]}` : 'Add photos'}</b><small>Pick loads. They’re sorted by day and place, and stay on this phone.</small></span><input type="file" accept="image/*" multiple disabled={!!prog} onChange={(e) => { void add(e.target.files); e.target.value = ''; }} /></label>
    <a className="drop alt" href="#/night"><Icon k="mic" /><span><b>Tonight’s page</b><small>One photo, one bite, one thing that made you laugh.</small></span></a>
    {note && <p className="lead" role="status">{note}</p>}
    <div className="contents">{trip!.days.filter((x) => x.date >= trip!.photos.from && x.date <= trip!.photos.to).map((x) => { const c = PLACE[x.city], has = days.includes(x), one = best(ph.filter((p) => p.date === x.date && !p.out), 1)[0]; return <button key={x.date} disabled={!has} aria-label={`${niceDate(x.date)}, ${x.title}`} style={{ background: c.field, color: c.ink }} onClick={() => document.getElementById(`d-${x.date}`)?.scrollIntoView({ behavior: 'smooth' })}>{one && <Shot id={one.id} />}<b>{+x.date.slice(8)}</b><span lang="zh">{c.hz}</span></button>; })}</div>
    {days.map((x, n0) => { const n = d.nights[x.date], good = ph.filter((p) => p.date === x.date && !p.out), hero = good.find((p) => p.id === n?.photo) ?? best(good, 1)[0], rest = best(good.filter((p) => p.id !== hero?.id), 5), c = PLACE[x.city], went = IDEAS.filter((i) => d.been[i.id] && dateIn(d.been[i.id], trip!.tz) === x.date), places = [...new Set(good.map((p) => p.place).filter(Boolean))];
      return <article key={x.date} id={`d-${x.date}`} className={`spread v${n0 % 3}`} style={{ ['--f' as string]: c.field, ['--i' as string]: c.ink, ['--p2' as string]: c.pop }}><Wipe cls="lead-shot">{hero ? <Shot id={hero.id} /> : <Pic zh={c.hz} />}</Wipe><b className="dn" aria-hidden="true">{+x.date.slice(8)}</b><Fit as="h2" max={72}>{x.title}</Fit><p className="meta">{niceDate(x.date)}{places.length ? `. ${places.join(', ')}` : ''}</p>
        {n?.funny && <blockquote>{n.funny}</blockquote>}{rest.length > 0 && <div className={`collage c${rest.length}`}>{rest.map((p) => <Shot key={p.id} id={p.id} />)}</div>}
        {n?.bite && <p className="bite"><b>Best bite</b>{n.bite}</p>}{went.length > 0 && <p className="bite"><b>Went to</b>{went.map((i) => i.name).join(', ')}</p>}{n?.voice && <Voice id={n.voice} />}</article>; })}
    {out.length > 0 && <section><button className="link" onClick={() => setTray(!tray)}>{tray ? 'Hide' : 'See'} {out.length} left out</button>{tray && <div className="tray">{out.map((p) => <button key={p.id} onClick={() => void flip(p)}><Shot id={p.id} /><span>{p.out === 'you' ? 'You removed it' : p.out === 'blurry' ? 'Blurry' : 'Double'}. Put back</span></button>)}</div>}</section>}
    <Backup />
  </main>;
}
function Voice({ id }: { id: string }) { const [u, s] = useState(''); useEffect(() => { let x = ''; void db.get<Blob>('blobs', id).then((b) => { if (b) s((x = URL.createObjectURL(b))); }).catch(() => {}); return () => URL.revokeObjectURL(x); }, [id]); return u ? <audio controls src={u} /> : null; }

function Backup() {
  const [busy, setB] = useState(''), last = useRef<HTMLParagraphElement>(null);
  const go = async (orig: boolean) => {
    setB('Packing');
    try {
      const { d, trip, live } = state(), files: Record<string, Uint8Array> = { 'detour.json': strToU8(JSON.stringify({ v: 1, at: now(), diary: d, trip, live, photos: await db.all('photos') })) };
      for (const k of (await db.keys('blobs')) as string[]) if (orig || !k.startsWith('o:')) files[`blobs/${k.replace(':', '_')}`] = new Uint8Array(await (await db.get<Blob>('blobs', k))!.arrayBuffer());
      const f = new File([zipSync(files, { level: 0 }) as BlobPart], `detour-backup-${dateIn(Date.now(), 'Asia/Shanghai')}.zip`, { type: 'application/zip' });
      if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }).catch(() => {}); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
      setB('');
    } catch { setB('That was too big to pack in one go. Try the smaller one.'); }
  };
  const back = async (f?: File) => { if (!f) return; try { const z = unzipSync(new Uint8Array(await f.arrayBuffer())), j = JSON.parse(strFromU8(z['detour.json'])) as { diary: Diary; trip: unknown; photos: Photo[] }; if (!isTrip(j.trip)) throw 0; for (const p of j.photos) await db.put('photos', p); for (const [k, v] of Object.entries(z)) if (k.startsWith('blobs/')) await db.put('blobs', new Blob([v as BlobPart], { type: k.includes('v_') ? 'audio/mp4' : 'image/jpeg' }), k.slice(6).replace('_', ':')); write((d) => Object.assign(d, j.diary)); await setTrip(j.trip); setB('Restored.'); } catch { setB('That isn’t a Detour backup.'); } };
  return <section className="backup"><h2>Keep a copy</h2><p>Everything lives only on this phone, so deleting the app deletes the book. Save a backup to Files every couple of days.</p><div className="acts"><button className="pill solid" onClick={() => void go(false)}>Quick backup</button><button className="pill" onClick={() => void go(true)}>With full-size photos</button><label className="pill">Restore<input type="file" accept=".zip,application/zip" onChange={(e) => void back(e.target.files?.[0])} /></label></div>{busy && <p ref={last} role="status">{busy}</p>}</section>;
}

export function Night() {
  const { d, trip } = useStore(), day0 = today(trip!), tz = day0?.tz ?? trip!.tz, h = +timeIn(now(), tz).slice(0, 2), date = h < 4 ? dateIn(now() - 5 * 3600000, tz) : dateIn(now(), tz), n = d.nights[date], [ph, load] = usePhotos(), [step, setStep] = useState(n ? 4 : 0), [bite, setBite] = useState(n?.bite ?? ''), [funny, setFunny] = useState(n?.funny ?? ''), [photo, setPhoto] = useState(n?.photo), [voice, setVoice] = useState(n?.voice), [rec, setRec] = useState<number | null>(null), [err, setErr] = useState(''), mr = useRef<MediaRecorder | null>(null), mine = ph.filter((p) => p.date === date && !p.out);
  useEffect(() => () => { if (mr.current?.state === 'recording') mr.current.stop(); }, []);
  const record = async () => {
    if (mr.current?.state === 'recording') { mr.current.stop(); return; }
    try { const st = await navigator.mediaDevices.getUserMedia({ audio: true }), ty = ['audio/mp4', 'audio/webm'].find((x) => MediaRecorder.isTypeSupported(x)), m = new MediaRecorder(st, ty ? { mimeType: ty } : undefined), bits: Blob[] = []; mr.current = m; let s = 10; setRec(s); const iv = setInterval(() => { setRec(--s); if (s <= 0 && m.state === 'recording') m.stop(); }, 1000);
      m.ondataavailable = (e) => bits.push(e.data); m.onstop = () => { clearInterval(iv); st.getTracks().forEach((x) => x.stop()); setRec(null); const id = `v:${date}`; void db.put('blobs', new Blob(bits, { type: m.mimeType }), id).then(() => setVoice(id)).catch(() => setErr('Couldn’t save that one.')); }; m.start(); } catch { setErr('The microphone is off for this app. You can skip this bit.'); }
  };
  const done = () => { write((x) => { x.nights[date] = { photo, bite: bite.trim() || undefined, funny: funny.trim() || undefined, voice, at: now() }; }); setStep(4); react('ritual'); };
  const addP = async (l: FileList | null) => { const r = await importPhotos([...(l ?? [])], trip!, () => {}); await load(); if (r.added[0]) setPhoto(r.added[0].id); else if (r.skipped[0]) setErr(`That photo is ${r.skipped[0].why}.`); };
  return <main className="night"><Head t={niceDate(date)} back="#/" />{step > 0 && step < 4 && <div className="dots" aria-label={`Step ${step} of 3`}>{[1, 2, 3].map((i) => <i key={i} className={i <= step ? 'on' : ''} />)}</div>}
    {step === 0 && <div className="mid"><Mark cls="big" /><Fit as="h2" max={84}>How was it?</Fit><p>A photo, a couple of lines, ten seconds of your voice. Skip any of them.</p><button className="pill wide solid" onClick={() => setStep(1)}>Start</button></div>}
    {step === 1 && <div className="mid"><h2>Photo of the day</h2>{mine.length ? <div className="pickp">{mine.map((p) => <button key={p.id} aria-pressed={photo === p.id} onClick={() => { setPhoto(p.id); buzz(); }}><Shot id={p.id} /></button>)}</div> : <p>No photos from today in here yet.</p>}<label className="pill">Add from Photos<input type="file" accept="image/*" multiple onChange={(e) => void addP(e.target.files)} /></label>{err && <p role="status">{err}</p>}<button className="pill wide solid" onClick={() => { setErr(''); setStep(2); }}>{photo ? 'That one' : 'Skip'}</button></div>}
    {step === 2 && <form className="mid" onSubmit={(e) => { e.preventDefault(); setStep(3); }}><h2>Two lines, for later</h2><label>Best bite<input id="bite" value={bite} onChange={(e) => setBite(e.target.value)} maxLength={90} /></label><label>Funniest moment<textarea id="funny" rows={3} value={funny} onChange={(e) => setFunny(e.target.value)} maxLength={180} /></label><button className="pill wide solid">Next</button></form>}
    {step === 3 && <div className="mid"><h2>Ten seconds, out loud</h2><p>What do you want to remember?</p><button className={`rec ${rec !== null ? 'live' : ''}`} onClick={() => void record()} aria-label={rec !== null ? 'Stop recording' : 'Record'}>{rec !== null ? rec : <Icon k="mic" />}</button>{voice && rec === null && <Voice id={voice} />}{err && <p role="status">{err}</p>}<button className="pill wide solid" disabled={rec !== null} onClick={done}>Put it in the book</button></div>}
    {step === 4 && <div className="mid"><Mark cls="big doze" /><Fit as="h2" max={84}>Goodnight</Fit><p>Today’s in the book.</p><div className="acts"><a className="pill solid" href="#/book">See the page</a><button className="pill" onClick={() => setStep(1)}>Change it</button></div></div>}</main>;
}

/** Four steps, once. Everything secret is made here on the phone or typed straight into GitHub. */
function LiveSetup() {
  const { trip, net, seen, live, test, timer } = useStore(), [l, setL] = useState<link.Link>(), [msg, setM] = useState(''), [open, setO] = useState(false), r = link.repo(), t = useNow(30000), sig = l && trip ? link.sig(l, trip) : '';
  useEffect(() => { void link.load().then(setL); void refresh(); }, []);
  const stale = !!l?.copied && l.copied !== sig, on = !!l?.copied && !stale;
  const start = async () => { setM(''); try { let x = await link.make(); x = await link.subscribe(x); setL(x); setO(true); if (!x.s) setM('Alerts are off, so changes will only show inside the app. To get alerts, open Detour from the Home Screen and allow notifications.'); } catch { setM('That didn’t work. Try again from the Home Screen app.'); } };
  const copy = async () => { try { await navigator.clipboard.writeText(link.code(l!, trip!, plan(trip!))); const x = { ...l!, copied: sig }; await link.save(x); setL(x); setM('Copied. Paste it into GitHub as TRIP.'); } catch { setM('Couldn’t copy. Try again.'); } };
  const state = { off: '', wait: 'Waiting for the first answer from GitHub. Run the job once (step 4 below).', ok: t - seen > 3 * 3600000 ? `GitHub hasn’t checked since ${ago(t - seen)}. Run the job again (step 4 below).` : `On. Last checked ${ago(t - seen)}. ${test ? `${test[2]} knows ${test[0] === test[1] ? (test[1] > 1 ? `all ${test[1]}` : 'your') : `${test[0]} of your ${test[1]}`} flights. ` : ''}Each one goes live about two days before it leaves.`, fail: `Can’t reach GitHub right now. Showing what’s saved${seen ? `, from ${ago(t - seen)}` : ''}.`, nokey: 'GitHub is connected but has no FlightAware key. Add AERO_KEY.', badkey: 'FlightAware refused the key. Copy it again and replace AERO_KEY.', spent: 'This month’s lookups are used up. Flights are back to ticket times, GPS and “It’s changed”.', quiet: `FlightAware isn’t answering right now. Showing what’s saved${seen ? `, from ${ago(t - seen)}` : ''}.`, wrong: 'GitHub has an older setup code. Copy the code again and replace TRIP.' }[net];
  return <section><h2>Live flights</h2><p>{on && state ? state : 'Real delays, gates and your incoming plane, with an alert when something changes. Your own GitHub repository does the looking up, and only this phone can read the answers.'}</p>
    {on && net === 'ok' && timer === false && <p className="warn">The pause has no timer yet. See the last step below.</p>}
    {stale && <p className="warn">Your flights or alerts changed since you copied the code. Copy it again and replace TRIP.</p>}
    {__PV__ ? <p className="note">Off in this preview.</p> : <>{!l || (!on && !open && !stale) ? <button className="pill wide solid" onClick={() => void start()}>Turn on live flights</button> : null}
      {l && (open || stale || !on || net !== 'ok' || timer === false || t - seen > 3 * 3600000) && <ol className="steps">
        <li><b>Copy your FlightAware key</b><span>It’s in the AeroAPI portal, under API Keys. No key there yet? Create one.</span><a className="pill" href="https://www.flightaware.com/aeroapi/portal/" target="_blank" rel="noreferrer">Open the portal</a></li>
        <li><b>Save it on GitHub as AERO_KEY</b><span>Paste the key as the secret. Not here: this app never needs it.</span>{r && <a className="pill" href={`https://github.com/${r}/settings/secrets/actions/new`} target="_blank" rel="noreferrer">Add a secret</a>}</li>
        <li><b>Save this phone’s code as TRIP</b><span>Your flight numbers and dates, and the key to read the answers. Treat it like a password.</span><div className="acts"><button className="pill solid" onClick={() => void copy()}>Copy the code</button>{r && <a className="pill" href={`https://github.com/${r}/settings/secrets/actions/new`} target="_blank" rel="noreferrer">Add a secret</a>}</div></li>
        <li><b>Run it once</b><span>Tap Run workflow, leave the box empty, and run. A test alert arrives in two or three minutes.</span>{r && <a className="pill" href={`https://github.com/${r}/actions/workflows/live.yml`} target="_blank" rel="noreferrer">Open the job</a>}</li>
        <li><b>Give it a pause</b><span>After the first run, open Environments, then pause. Tick Wait timer, type 30 and save. It then checks every half hour, and stays awake when a flight is close.</span>{r && <a className="pill" href={`https://github.com/${r}/settings/environments`} target="_blank" rel="noreferrer">Open Environments</a>}</li></ol>}
      {l && <div className="acts">{on && net === 'ok' && !open && <button className="pill" onClick={() => setO(true)}>Set up again</button>}{l.copied && <button className="pill" onClick={() => void refresh()}>Check now</button>}{!l.s && l.copied && <button className="pill" onClick={() => void start()}>Turn on alerts</button>}</div>}</>}
    {msg && <p className="note" role="status">{msg}</p>}</section>;
}

export function Setup() {
  const { trip, live, safe, d: { loc } } = useStore(), [msg, setM] = useState(''), home = matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone, d0 = trip!.days[0].date, d1 = trip!.days.at(-1)!.date, mid = trip!.days[Math.floor(trip!.days.length / 2)].date, [at, setAt] = useState(`${mid}T17:30`), [r, setR] = useState<ReturnType<typeof reminders>>();
  useEffect(() => { const x = reminders(); setR(x); if (!__PV__) void caches?.open('reminders').then((c) => c.put('./reminders.ics', new Response(x.text, { headers: { 'content-type': 'text/calendar; charset=utf-8' } }))).catch(() => {}); }, [trip, live]);
  const share = async () => { const f = new File([r!.text], 'detour-reminders.ics', { type: 'text/calendar' }); if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f] }).catch(() => {}); else { const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); } };
  const file = async (f?: File) => { try { const j = JSON.parse(await f!.text()); if (!isTrip(j)) throw 0; await setTrip(j); setM('Trip loaded.'); } catch { setM('That isn’t a Detour trip file.'); } };
  return <main className="page setup"><Head t="Setup" back="#/booked" />
    {!__PV__ && !home && <section><h2>Add it to your Home Screen</h2><p>In Safari, tap Share, then Add to Home Screen. Open it from there and load your trip file there too: Safari keeps the two apart.</p></section>}
    <LiveSetup />
    <section><h2>Reminders</h2><p>{r?.n.length ?? 0} of them, from now to the end of the trip. Five a day at most, none while you sleep. Your Calendar app shows them, so they work with no signal and this app closed.</p>{__PV__ ? <p className="note">Off in this preview.</p> : <><a className="pill wide solid" href="./reminders.ics">Add to Calendar</a><button className="pill wide" onClick={() => void share()}>Or save the file and open it</button></>}<p className="note">Choose a calendar only you can see. If that calendar syncs, these sync with it. They stay at the ticket times. If a flight moves, live flights will tell you; add a fresh set here if you want these to follow.</p></section>
    <section><h2>Trip file</h2><p>{trip?.title}. {trip?.items.length} bookings.</p><label className="pill">Load a new one<input type="file" accept=".json,application/json" onChange={(e) => void file(e.target.files?.[0])} /></label></section>
    <section><h2>What leaves this phone</h2><p>Photos, notes, hotels and bookings never do. If you turn on live flights, your flight numbers, dates and sleeping hours go into your own GitHub repository as a secret. FlightAware is asked about flight numbers and dates only. The app can contact GitHub and nothing else.</p></section>
    <section><h2>Your location</h2><p>{loc ? 'On. Detour follows you while it’s open: on planes and trains, and for what’s nearby. iPhones don’t let web apps do this once they’re closed.' : 'Turn it on for live position on planes and trains, and suggestions as you wander. It works in flight mode, best by a window.'} Your position stays on this phone.</p><div className="acts"><button className="pill" aria-pressed={!!loc} onClick={() => locateMe(!loc)}>{loc ? 'Turn it off' : 'Use my location'}</button>{loc && <a className="pill" href="#/around">Around you</a>}</div></section>
    <section><h2>Rehearse</h2><p>Jump to any moment and see the app as it will be then. Nothing is saved.</p><label>China time<input id="jump" type="datetime-local" value={at} min={`${d0}T00:00`} max={`${d1}T23:59`} onChange={(e) => setAt(e.target.value)} /></label><div className="acts"><button className="pill solid" onClick={() => { jumpTo(`${at}:00+08:00`); set({}); goTo('#/'); }}>Go there</button>{isRehearsing() && <button className="pill" onClick={() => void wake()}>Back to now</button>}</div></section>
    <section><h2>Photos</h2><p>The place photos are by people who shared them freely.</p><a className="pill" href="#/credits">Who took them</a></section>
    {!safe && <p className="warn">This browser isn’t letting the app save. Nothing you do here will be kept.</p>}{msg && <p className="lead" role="status">{msg}</p>}</main>;
}

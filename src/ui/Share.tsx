import { useEffect, useState } from 'react';
import { buzz, justLook, loadFile, shareAll, speak, step, stopSharing, useStore, write } from './store';
import * as link from '../lib/link';
import { isZh, type Lang } from '../i18n/tr';
import type { CityId } from '../content/lines';
import { ago, niceDate, now, timeIn } from '../lib/clock';
import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';

const HOME = () => `${location.origin}${location.pathname}`, MARK = 'detour1.';
/** A file through the share sheet, or saved if there isn't one. */
async function give(f: File) { if (navigator.canShare?.({ files: [f] })) { await navigator.share({ files: [f] }).catch(() => {}); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
/** A pasted trip is the same file, packed small, without the pictures. */
export const unpackText = (s: string) => { const i = s.indexOf(MARK); return i < 0 ? s : strFromU8(gunzipSync(link.un64(s.slice(i + MARK.length).replace(/[^\w-].*$/s, '')))); };
const packText = (x: link.Share) => MARK + link.b64(gzipSync(strToU8(JSON.stringify({ ...x, trip: { ...x.trip, pics: undefined } })), { level: 9 }));

/** English or Chinese. The names are written in their own language, whichever one is on. */
export function Lingo({ bare }: { bare?: boolean }) {
  const l: Lang = isZh() ? 'zh' : 'en', b = <div className="lingo" role="group" translate="no" aria-label="Language 语言">{([['en', 'English'], ['zh', '中文']] as const).map(([k, n]) => <button key={k} lang={k === 'zh' ? 'zh' : 'en'} aria-pressed={l === k} onClick={() => { if (l !== k) void speak(k); }}>{n}</button>)}</div>;
  return bare ? b : <section className="langs"><h2>Language</h2>{b}<p className="note">The whole app, the suggestions and the voice. What you’ve written yourself stays as you wrote it.</p></section>;
}
/** Choose a file, or paste what a friend sent. */
export function Bring({ done, label }: { done: (k: 'trip' | 'share' | 'words') => void; label: string }) {
  const [err, setErr] = useState(''), [box, setBox] = useState(false), take = async (s: string) => { setErr(''); try { done(await loadFile(unpackText(s))); } catch { setErr('That isn’t a Detour trip.'); } };
  return <div className="bring"><label className="pill solid wide">{label}<input type="file" accept=".json,.txt,application/json,text/plain" onChange={(e) => { const f = e.target.files?.[0]; if (f) void f.text().then(take); e.target.value = ''; }} /></label>
    {box ? <label>Paste it here<textarea id="paste" rows={3} onChange={(e) => { if (e.target.value.includes(MARK) || e.target.value.trim().endsWith('}')) void take(e.target.value); }} /></label> : <button className="link" onClick={() => { void (navigator.clipboard?.readText?.() ?? Promise.reject()).then((x) => (x.includes(MARK) ? take(x) : setBox(true))).catch(() => setBox(true)); }}>Paste a trip instead</button>}
    {err && <p role="status">{err}</p>}</div>;
}
const STAYS = 'Photos, videos, voice recordings and your location never leave your phone.';
/** One trip on two phones. Turn it on once, hand the file over once, and after that it looks after itself. */
export function ShareTrip() {
  const { trip, pair, pals, sync } = useStore(), T = trip!, t = now(), [l, setL] = useState<link.Link>(), [open, setO] = useState(false), [sure, setS] = useState(false), [msg, setM] = useState(''), r = link.repo(), n = Object.keys(pals).length;
  useEffect(() => { void link.load().then(setL); }, []);
  const file = async () => link.share(T, l, await shareAll()), text = `Detour: ${HOME()}`;
  const app = async () => { setM(''); if (navigator.share) { await navigator.share({ title: 'Detour', url: HOME() }).catch(() => {}); return; } try { await navigator.clipboard.writeText(text); setM('Link copied.'); } catch { setM(text); } };
  const send = async () => { setM(''); await give(new File([JSON.stringify(await file())], 'detour-trip-for-you.json', { type: 'application/json' })); };
  const copy = async () => { try { await navigator.clipboard.writeText(packText(await file())); setM('Copied, without the hotel pictures. Paste it into a message to your friend.'); buzz(); } catch { setM('Couldn’t copy. Send the file instead.'); } };
  const state = !pair ? '' : sync === 'busy' ? 'Catching up now.' : sync === 'fail' ? `Can’t reach the other phone’s notes right now. It tries again by itself.${pair.seen ? ` Last caught up ${ago(t - pair.seen)}.` : ''}` : pair.seen ? `Last caught up ${ago(t - pair.seen)}.` : 'Not caught up yet.';
  return <section className="sharetrip"><h2>Share with a friend</h2>
    {!pair ? <><p>One trip, both phones. Bookings with their references, seats and notes, train times, hearts, ticks, moments and evening words go across by themselves. {STAYS}</p><p className="note">Everything is locked on your phone first. It then waits on public relay servers, where it’s only scrambled text. Only someone with your trip file can open it.</p>
      <button className="pill wide solid" onClick={() => { void shareAll(); setO(true); }}>Share everything</button></>
    : <><p><b>{pair.send ? 'Sharing is on.' : 'You’re seeing your friend’s things.'}</b> {state} {n ? (n === 1 ? '1 other phone is connected.' : `${n} other phones are connected.`) : pair.send ? 'No other phone yet. Send the trip file below.' : ''}</p><p className="note">It goes across whenever Detour is open and has a connection. {STAYS}</p>
      <div className="acts">{!pair.send && <button className="pill solid" onClick={() => void shareAll()}>Share mine too</button>}<button className="pill" disabled={sync === 'busy'} onClick={() => void step(true)}>Catch up now</button>{!l?.guest && <button className="pill" onClick={() => setO(!open)}>{open ? 'Hide the steps' : 'Add a phone'}</button>}<button className="link" onClick={() => { if (sure) { setS(false); setO(false); void stopSharing(); } else setS(true); }}>{sure ? 'Yes, stop sharing' : 'Stop sharing'}</button></div>{sure && <p className="note">Nothing new goes across after this. What’s already on the other phone stays there.</p>}</>}
    {pair && (open || (!n && !l?.guest)) && <ol className="steps">
      <li><b>Send the app</b><span>On an iPhone they open the link in Safari, tap Share, then Add to Home Screen, and open Detour from there. Do this before China: GitHub can be slow or blocked there.</span><button className="pill solid" onClick={() => void app()}>Send the link</button></li>
      <li><b>Send the trip, once</b><span>In Detour they tap Open the trip file and choose it, or paste the text. {l?.copied ? 'Live flights come with it.' : 'Turn on live flights first if you want them to have those too.'} Send it only to them: it holds your bookings and the key to everything you share.</span><div className="acts"><button className="pill solid" onClick={() => void send()}>Send the trip file</button><button className="pill" onClick={() => void copy()}>Copy as text</button></div></li>
      {l?.copied && !l.guest && r && <li><b>Flight alerts on their phone, if they want them</b><span>In their Setup they tap Turn on alerts, then send you the code it makes. Save it on GitHub as FRIEND. For two phones, put both codes in, one per line.</span><a className="pill" href={`https://github.com/${r}/settings/secrets/actions/new`} target="_blank" rel="noreferrer">Add a secret</a></li>}</ol>}
    {msg && <p className="note" role="status">{msg}</p>}</section>;
}
/** The friend decides for themselves whether theirs goes back. Asked once. */
export function ShareBack() {
  const { pair } = useStore(); if (!pair || pair.send || pair.quiet) return null;
  return <section className="here shareback"><div className="ask"><h2>Share yours too?</h2><p>You can already see what your friend shares. If you say yes, your hearts, ticks, moments and evening words show on their phone as well, and so does any booking you change. {STAYS}</p><div className="acts"><button className="pill solid" onClick={() => void shareAll()}>Share mine too</button><button className="pill" onClick={() => void justLook()}>Only see theirs</button></div></div></section>;
}
/** What friends caught and wrote, newest first. */
export function FromFriends() {
  const { pals, trip, d } = useStore(), T = trip!, [all, setA] = useState(false);
  const l = Object.values(pals).flatMap((x) => [...(x.words ?? []).map((w) => ({ id: w.id, t: w.t, a: w.text || (w.voice ? 'A voice note, on their phone' : w.feel ?? ''), b: [niceDate(w.date), timeIn(w.t, T.tz), w.place].filter(Boolean).join(', '), w })), ...Object.entries(x.nights ?? {}).flatMap(([k, n]) => ([[n.a, n.q], [n.bite, 'Best bite'], [n.funny, 'Funniest moment']] as [string?, string?][]).filter(([a]) => a).map(([a, q], i) => ({ id: `${k}${i}${n.at}`, t: n.at, a: a!, b: [niceDate(k), q].filter(Boolean).join(', '), w: undefined })))]).sort((a, b) => b.t - a.t);
  if (!l.length) return null; const mine = (id: string) => d.moments?.some((m) => m.id === `p-${id}`);
  return <section className="caught friends"><h2>From your friend</h2><ul>{(all ? l : l.slice(0, 5)).map((x) => <li key={x.id}><div><b translate="no">{x.a}</b><small>{x.b}</small></div>{x.w?.text && (mine(x.id) ? <small>In your book</small> : <button className="link" onClick={() => { const w = x.w!; write((y) => { (y.moments ??= []).push({ id: `p-${w.id}`, t: w.t, date: w.date, city: w.city as CityId, text: w.text, feel: w.feel, place: w.place }); }); buzz(); }}>Add to my book</button>)}</li>)}</ul>{l.length > 5 && <button className="link" onClick={() => setA(!all)}>{all ? 'Show fewer' : `Show all ${l.length}`}</button>}</section>;
}
/** A friend's heart or tick on a place. */
export const useTheirs = (id: string) => { const { pals } = useStore(), l = Object.values(pals); return { want: l.some((x) => x.want?.[id]), been: l.some((x) => x.been?.[id]) }; };
/** On the friend's phone, in place of the whole GitHub setup. */
export function GuestLive({ state }: { state: string }) {
  const { trip } = useStore(), [l, setL] = useState<link.Link>(), [msg, setM] = useState(''); useEffect(() => { void link.load().then(setL); }, []);
  const on = async () => { setM(''); try { const x = await link.subscribe(l!); setL(x); if (!x.s) setM('Alerts are off, so changes will only show inside the app. To get alerts, open Detour from the Home Screen and allow notifications.'); } catch { setM('That didn’t work. Try again from the Home Screen app.'); } };
  const send = async () => { const c = link.guestCode(l!, trip!); if (navigator.share) { await navigator.share({ text: c }).catch(() => {}); return; } try { await navigator.clipboard.writeText(c); setM('Copied. Send it to your friend.'); } catch { setM('Couldn’t copy. Try again.'); } };
  return <section className="livesetup"><h2>Live flights</h2><p>{state || 'These come from your friend’s setup, so there’s nothing to do here.'}</p>
    {l && (l.s ? <><p>Alerts are ready on this phone. Send this code to your friend, who adds it once. A test alert tells you it worked.</p><button className="pill wide solid" onClick={() => void send()}>Send the code</button></> : <><p>Want to hear about delays and gates, and get suggestions when Detour is closed?</p><button className="pill wide solid" onClick={() => void on()}>Turn on alerts</button></>)}
    {msg && <p className="note" role="status">{msg}</p>}</section>;
}

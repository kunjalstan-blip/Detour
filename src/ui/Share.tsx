import { useEffect, useState } from 'react';
import { buzz, loadFile, speak, useStore } from './store';
import * as link from '../lib/link';
import { isZh, type Lang } from '../i18n/tr';
import { lastDay, start, type Item } from '../lib/trip';
import { dateIn, niceDate, now } from '../lib/clock';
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
const nameOf = (i: Item) => (i.kind === 'flight' ? `${i.no}, ${i.title}` : i.kind === 'train' ? `Train, ${i.title}` : i.title);

/** Hands the trip to another phone. Each phone then keeps its own photos, notes and hearts. */
export function ShareTrip() {
  const { trip } = useStore(), T = trip!, [l, setL] = useState<link.Link>(), [open, setO] = useState(false), all = T.items.filter((i) => (i.kind === 'stay' ? Date.parse(lastDay(i)) : start(i)) > now() - 86400000), [off, setOff] = useState<string[]>([]), [refs, setR] = useState(false), [notes, setN] = useState(false), [msg, setM] = useState(''), r = link.repo();
  useEffect(() => { void link.load().then(setL); }, []);
  const make = () => link.share(T, l, { ids: all.filter((i) => !off.includes(i.id)).map((i) => i.id), refs, notes }), text = `Detour: ${HOME()}`;
  const app = async () => { setM(''); if (navigator.share) { await navigator.share({ title: 'Detour', url: HOME() }).catch(() => {}); return; } try { await navigator.clipboard.writeText(text); setM('Link copied.'); } catch { setM(text); } };
  const copy = async () => { try { await navigator.clipboard.writeText(packText(make())); setM('Copied, without the hotel pictures. Paste it into a message to your friend.'); buzz(); } catch { setM('Couldn’t copy. Send the file instead.'); } };
  if (l?.guest) return null;
  return <section className="sharetrip"><h2>Share with a friend</h2><p>Your friend gets the same app with this trip already in it. Their photos, notes and hearts stay on their phone, and yours stay on yours.</p>
    {!open ? <button className="pill wide solid" onClick={() => setO(true)}>Set up a friend’s phone</button> : <ol className="steps">
      <li><b>Send the app</b><span>On an iPhone they open the link in Safari, tap Share, then Add to Home Screen, and open Detour from there. Do this before China: GitHub can be slow or blocked there.</span><button className="pill solid" onClick={() => void app()}>Send the link</button></li>
      <li><b>Send the trip</b><span>Untick anything that isn’t theirs.</span><ul className="ticks">{all.map((i) => <li key={i.id}><label><input type="checkbox" checked={!off.includes(i.id)} onChange={() => setOff((x) => (x.includes(i.id) ? x.filter((y) => y !== i.id) : [...x, i.id]))} /><span><b>{nameOf(i)}</b><small>{i.kind !== 'stay' && i.dep ? niceDate(dateIn(Date.parse(i.dep), i.from.tz)) : niceDate(i.date)}</small></span></label></li>)}
        <li><label><input type="checkbox" checked={refs} onChange={() => setR(!refs)} /><span><b>Booking references and seats</b><small>Off unless you tick it</small></span></label></li><li><label><input type="checkbox" checked={notes} onChange={() => setN(!notes)} /><span><b>My notes on the bookings</b><small>Off unless you tick it</small></span></label></li></ul>
        <div className="acts"><button className="pill solid" onClick={() => void give(new File([JSON.stringify(make())], 'detour-trip-for-you.json', { type: 'application/json' }))}>Send the trip file</button><button className="pill" onClick={() => void copy()}>Copy as text</button></div><span>In Detour they tap Open the trip file and choose it, or paste the text. {l?.copied ? 'Live flights come with it.' : 'Turn on live flights first if you want them to have those too.'} Send it only to them: anyone with it can see these bookings.</span></li>
      {l?.copied && r && <li><b>Alerts on their phone, if they want them</b><span>In their Setup they tap Turn on alerts, then send you the code it makes. Save it on GitHub as FRIEND. For two phones, put both codes in, one per line.</span><a className="pill" href={`https://github.com/${r}/settings/secrets/actions/new`} target="_blank" rel="noreferrer">Add a secret</a></li>}</ol>}
    {msg && <p className="note" role="status">{msg}</p>}</section>;
}
/** On the friend's phone, in place of the whole GitHub setup. */
export function GuestLive({ state }: { state: string }) {
  const { trip } = useStore(), [l, setL] = useState<link.Link>(), [msg, setM] = useState(''); useEffect(() => { void link.load().then(setL); }, []);
  const on = async () => { setM(''); try { const x = await link.subscribe(l!); setL(x); if (!x.s) setM('Alerts are off, so changes will only show inside the app. To get alerts, open Detour from the Home Screen and allow notifications.'); } catch { setM('That didn’t work. Try again from the Home Screen app.'); } };
  const send = async () => { const c = link.guestCode(l!, trip!); if (navigator.share) { await navigator.share({ text: c }).catch(() => {}); return; } try { await navigator.clipboard.writeText(c); setM('Copied. Send it to your friend.'); } catch { setM('Couldn’t copy. Try again.'); } };
  return <section className="livesetup"><h2>Live flights</h2><p>{state || 'These come from your friend’s setup, so there’s nothing to do here.'}</p>
    {l && (l.s ? <><p>Alerts are ready on this phone. Send this code to your friend, who adds it once. A test alert tells you it worked.</p><button className="pill wide solid" onClick={() => void send()}>Send the code</button></> : <><p>Want to hear about delays and gates, and get suggestions when Detour is closed?</p><button className="pill wide solid" onClick={() => void on()}>Turn on alerts</button></>)}
    {msg && <p className="note" role="status">{msg}</p>}</section>;
}

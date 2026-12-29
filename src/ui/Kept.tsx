import { useEffect, useMemo, useRef, useState } from 'react';
import { Icon } from './bits';
import { buzz, say, useStore, write } from './store';
import { notesOf } from './Book';
import type { Moment } from '../book/pages';
import * as db from '../lib/db';
import { dateIn, niceDate, now, timeIn } from '../lib/clock';
import { cityAt } from '../lib/trip';
/** One voice at a time, wherever it's pressed. */
let playing: HTMLAudioElement | undefined;
export function Play({ id, label = 'Play' }: { id: string; label?: string }) {
  const [on, set] = useState(false), a = useRef<HTMLAudioElement | null>(null), u = useRef(''); useEffect(() => () => { a.current?.pause(); if (u.current) URL.revokeObjectURL(u.current); }, []);
  const go = async () => { if (on) { a.current?.pause(); return; } playing?.pause(); if (!a.current) { const b = await db.get<Blob>('blobs', id).catch(() => undefined); if (!b) { say('That recording isn’t on this phone.'); return; } u.current = URL.createObjectURL(b); const x = new Audio(u.current); x.onpause = x.onended = () => set(false); a.current = x; } playing = a.current; a.current.currentTime = 0; try { await a.current.play(); set(true); } catch { say('That one wouldn’t play. Tap it again.'); } };
  return <button type="button" className="play" aria-pressed={on} onClick={() => void go()}><svg viewBox="0 0 24 24" aria-hidden="true">{on ? <path d="M7 5h3.500v14H7zM13.500 5H17v14h-3.500z" fill="currentColor" /> : <path d="M8 5l11 7-11 7z" fill="currentColor" />}</svg>{on ? 'Stop' : label}</button>;
}
/** Everything you caught with the + button, and every voice, in one place. */
export function Caught() {
  const { d, trip } = useStore(), T = trip!, notes = useMemo(() => notesOf(d), [d]), [loose, setL] = useState<string[]>([]), [all, setAll] = useState(false), ms = [...(notes.moments ?? [])].sort((a, b) => b.t - a.t), nights = Object.entries(notes.nights).filter(([, n]) => n.voice), used = new Set([...ms.map((m) => m.voice), ...nights.map(([, n]) => n.voice)]);
  // Recordings made while rehearsing aren't attached to anything. They're offered back instead of vanishing.
  const look = () => { if (!__PV__) void db.keys('blobs').then((k) => setL((k as string[]).filter((x) => x.startsWith('v:') && !used.has(x)))).catch(() => {}); }; useEffect(look, [d]);
  if (!ms.length && !nights.length && !loose.length) return <section className="caught nokept"><h2>Moments and voices</h2><p className="lead">None yet. Tap the orange + on any screen for a photo, a voice note or a few words, and they’ll wait for you here.</p></section>; const show = all ? ms : ms.slice(0, 4);
  const keep = (k: string) => { const t = now(), m: Moment = { id: Math.random().toString(36).slice(2, 9), t, date: dateIn(t, T.tz), city: cityAt(T, t), voice: k }; write((x) => { (x.moments ??= []).push(m); }); buzz(); say('Kept. It’s in the book.'); };
  return <section className="caught"><h2>Moments and voices</h2><ul>
    {loose.map((k) => <li key={k}><div><b>Recorded while peeking ahead</b><small>Not in the book unless you keep it</small></div><div className="acts"><Play id={k} /><button className="pill" onClick={() => keep(k)}>Keep it</button><button className="link" onClick={() => { void db.del('blobs', k).then(look); }}>Delete</button></div></li>)}
    {nights.map(([k, n]) => <li key={k}><div><b>{niceDate(k)}, out loud</b><small>From the evening</small></div><Play id={n.voice!} /></li>)}
    {show.map((m) => <li key={m.id}><div><b>{m.text || (m.voice ? 'A voice note' : m.feel || 'A photo')}</b><small>{[niceDate(m.date), timeIn(m.t, T.tz), m.place].filter(Boolean).join(', ')}</small></div>{m.voice && !__PV__ && <Play id={m.voice} />}{d.moments?.some((x) => x.id === m.id) && <button className="link" onClick={() => { write((x) => { x.moments = x.moments!.filter((q) => q.id !== m.id); }); if (m.voice) void db.del('blobs', m.voice); }}>Delete</button>}</li>)}</ul>
    {ms.length > 4 && <button className="link" onClick={() => setAll(!all)}>{all ? 'Show fewer' : `Show all ${ms.length}`}</button>}</section>;
}
const NAMES = (k: string) => { const d = /(\d{4}-\d\d-\d\d)/.exec(k)?.[1]; return `${k.includes('plan') ? 'Plan' : k.includes('map') ? 'Map' : 'Film'}${d ? `, ${niceDate(d)}` : ' of the whole trip'}`; };
/** Finished videos stay here too, in case the share sheet was closed too soon. The three newest are kept. */
export async function keepVideo(f: File) { try { await db.put('blobs', f, `f:${Date.now()}:${f.name}`); const l = ((await db.keys('blobs')) as string[]).filter((k) => k.startsWith('f:')).sort(); for (const k of l.slice(0, -3)) await db.del('blobs', k); dispatchEvent(new Event('videos')); return true; } catch { return false; } }
export async function handOver(f: File) { if (navigator.canShare?.({ files: [f] })) { try { await navigator.share({ files: [f] }); return true; } catch { return false; } } const a = document.createElement('a'); a.href = URL.createObjectURL(f); a.download = f.name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); return true; }
export function Videos() {
  const [l, set] = useState<{ k: string; f: File }[]>([]); useEffect(() => { if (__PV__) return; const go = () => void (async () => { const k = ((await db.keys('blobs')) as string[]).filter((x) => x.startsWith('f:')).sort().reverse(), o = []; for (const x of k) { const b = await db.get<Blob>('blobs', x), n = x.split(':').slice(2).join(':'); if (b) o.push({ k: x, f: new File([b], n, { type: b.type }) }); } set(o); })().catch(() => {}); go(); addEventListener('videos', go); return () => removeEventListener('videos', go); }, []);
  if (!l.length) return null; return <section className="caught vids"><h2>Your videos</h2><p className="lead">In the menu that opens, choose Save Video to put it in Photos.</p><ul>{l.map(({ k, f }) => <li key={k}><div><b>{NAMES(f.name)}</b><small>{Math.max(1, Math.round(f.size / 1e6))} MB</small></div><button className="play" onClick={() => void handOver(f)}><Icon k="camera" />Save</button><button className="link" onClick={() => { void db.del('blobs', k).then(() => dispatchEvent(new Event('videos'))); }}>Delete</button></li>)}</ul></section>;
}

import { useSyncExternalStore } from 'react';
import * as db from '../lib/db';
import { isTrip, type Trip } from '../lib/trip';
import type { Live, Fix } from '../lib/flight';
import { calendar, plan } from '../lib/nudges';
import { ownPics } from '../content/pics';
import * as link from '../lib/link';
import { now, isRehearsing, jumpTo } from '../lib/clock';
import { LIVE, REACT, pick } from '../content/lines';

export interface Night { photo?: string; bite?: string; funny?: string; voice?: string; at: number }
/** The diary. Every field is kept for the photo book, whatever the app shows today. */
export interface Diary {
  /** Places kept for later, and places you went. */
  want: Record<string, number>; been: Record<string, number>;
  nights: Record<string, Night>;
  took: Record<string, number>; landed: Record<string, number>; ready: Record<string, number>;
  fixes: Record<string, Fix>; track: Record<string, [number, number, number][]>;
}
const empty = (): Diary => ({ want: {}, been: {}, nights: {}, took: {}, landed: {}, ready: {}, fixes: {}, track: {} });
/** Where live flights stand. `off` until set up; `wait` until the first answer arrives. */
export type Net = 'quiet' | 'off' | 'wait' | 'ok' | 'fail' | 'nokey' | 'badkey' | 'spent' | 'wrong';
interface S { ready: boolean; trip: Trip | null; d: Diary; live: Record<string, Live>; net: Net; seen: number; test?: [number, number]; toast: { text: string; id: number } | null; safe: boolean }
let s: S = { ready: false, trip: null, d: empty(), live: {}, net: 'off', seen: 0, toast: null, safe: true };
const subs = new Set<() => void>();
export const set = (p: Partial<S>) => { s = { ...s, ...p }; subs.forEach((f) => f()); };
export const state = () => s;
/** Leave a rehearsal: go back to exactly what was saved. */
export async function wake() { jumpTo(null); if (new URLSearchParams(location.search).has('at')) { location.replace(location.pathname); return; } const d = await db.get<Diary>('kv', 'diary').catch(() => undefined); set({ d: { ...empty(), ...d } }); goTo('#/'); }
/** Move between screens. */
export const goTo = (u: string) => { if (import.meta.env.VITE_PREVIEW) dispatchEvent(new CustomEvent('goto', { detail: u })); else location.hash = u; };
export const useStore = () => useSyncExternalStore((f) => { subs.add(f); return () => subs.delete(f); }, () => s);

/** A rehearsal never touches the real trip: nothing is saved and nothing is sent. */
const save = (k: string, v: unknown) => isRehearsing() ? Promise.resolve() : db.put('kv', v, k).catch(() => set({ safe: false }));
let timer = 0;
/** Change the diary. Saved to the phone within a moment. */
export function write(f: (d: Diary) => void) {
  const d = structuredClone(s.d); f(d); set({ d });
  clearTimeout(timer); timer = window.setTimeout(() => save('diary', s.d), 120);
}
addEventListener('pagehide', () => { if (s.ready) void save('diary', s.d); });

let tid = 0;
export const say = (text: string) => { const id = ++tid; set({ toast: { text, id } }); setTimeout(() => { if (s.toast?.id === id) set({ toast: null }); }, 2600); };
export function react(k: keyof typeof REACT) { say(pick(REACT[k])); buzz(); }
/** iPhones only give web apps a tick through a real switch; elsewhere, vibrate. */
export function buzz() { try { if (navigator.vibrate) { navigator.vibrate(12); return; } document.getElementById('tick')?.click(); } catch { /* no haptics here */ } }

export async function setTrip(t: Trip) { ownPics(t.pics); set({ trip: t }); await save('trip', t); await pack(); }
/** The words for alerts, kept where the service worker can find them. */
const pack = () => s.trip && save('pack', { lines: LIVE, names: Object.fromEntries(s.trip.items.flatMap((i) => (i.kind === 'flight' ? [[`${i.icao}|${i.date}`, { no: i.no, u: `#/go/${i.id}` }]] : []))) });
/** A flight moved: you say so, and everything that depends on it follows. Kept beside the ticket times, which stay as they were. */
export function moveFlight(l: Live | null, key: string) { const live = { ...s.live }; if (l) live[key] = l; else delete live[key]; set({ live }); void save('live', { live, seen: s.seen }); }
/** Reminders still to come, as a calendar file built here on the phone. */
export const reminders = () => { const n = plan(s.trip!, now(), s.live); return { n, text: calendar(n, now()) }; };
const merge = (rows: Live[]) => { const live = { ...s.live }; for (const l of rows) if ((live[l.key]?.fetched ?? 0) <= l.fetched) live[l.key] = l; return live; };
let busy = false;
/** Fetch the latest from your repository. Quietly keeps what it has if it can't. */
export async function refresh() {
  if (__PV__ || busy || !s.trip || isRehearsing()) return; const l = await link.load(); if (!l?.copied) return set({ net: 'off' });
  busy = true;
  try { const r = await link.pull(l); if (r === 'none') set({ net: 'wait' }); else if (r === 'wrong') set({ net: 'wrong' }); else { const live = merge(Object.values(r.live)), seen = r.at ?? now(); set({ live, seen, net: r.err === 'fail' ? 'quiet' : (r.err as Net) ?? 'ok', test: r.test }); await save('live', { live, seen }); } } catch { set({ net: 'fail' }); }
  busy = false;
}
/** An alert may have brought newer times than the web did. */
const reread = async () => { const o = await db.get<{ live: Record<string, Live> }>('kv', 'live').catch(() => undefined); if (o && !isRehearsing()) set({ live: merge(Object.values(o.live)) }); };
export async function boot(pv?: Preview | null) {
  try {
    const [trip, diary, live] = await Promise.all([db.get<Trip>('kv', 'trip'), db.get<Diary>('kv', 'diary'), db.get<{ live: Record<string, Live>; seen?: number }>('kv', 'live')]);
    set({ trip: isTrip(trip) ? trip : null, d: { ...empty(), ...diary }, live: live?.live ?? {}, seen: live?.seen ?? 0 });
    void navigator.storage?.persist?.();
  } catch { set({ safe: false }); }
  if (!s.trip && isTrip(pv?.trip)) set({ trip: pv.trip });
  if (pv) { jumpTo(pv.at); s.d.took[pv.took[0]] = Date.parse(pv.took[1]); }
  ownPics(s.trip?.pics); set({ ready: true });
  if (pv) return;
  void pack(); void refresh();
  const look = () => { if (document.visibilityState === 'visible') void reread().then(refresh); };
  document.addEventListener('visibilitychange', look); addEventListener('online', look); setInterval(look, 4 * 60000);
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.go) goTo(e.data.go); void reread(); });
}

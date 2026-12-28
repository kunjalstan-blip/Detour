import { useSyncExternalStore } from 'react';
import * as db from '../lib/db';
import { isTrip, type Trip } from '../lib/trip';
import type { Live, Fix } from '../lib/flight';
import { calendar, plan } from '../lib/nudges';
import { ownPics } from '../content/pics';
import { now, isRehearsing, jumpTo } from '../lib/clock';
import { REACT, pick } from '../content/lines';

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
interface S { ready: boolean; trip: Trip | null; d: Diary; live: Record<string, Live>; toast: { text: string; id: number } | null; safe: boolean }
let s: S = { ready: false, trip: null, d: empty(), live: {}, toast: null, safe: true };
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

export async function setTrip(t: Trip) { ownPics(t.pics); set({ trip: t }); await save('trip', t); }
/** A flight moved: you say so, and everything that depends on it follows. Kept beside the ticket times, which stay as they were. */
export function moveFlight(l: Live | null, key: string) { const live = { ...s.live }; if (l) live[key] = l; else delete live[key]; set({ live }); void save('live', { live }); }
/** Reminders still to come, as a calendar file built here on the phone. */
export const reminders = () => { const n = plan(s.trip!, now(), s.live); return { n, text: calendar(n, now()) }; };
export async function boot(pv?: Preview | null) {
  try {
    const [trip, diary, live] = await Promise.all([db.get<Trip>('kv', 'trip'), db.get<Diary>('kv', 'diary'), db.get<{ live: Record<string, Live> }>('kv', 'live')]);
    set({ trip: isTrip(trip) ? trip : null, d: { ...empty(), ...diary }, live: live?.live ?? {} });
    void navigator.storage?.persist?.();
  } catch { set({ safe: false }); }
  if (!s.trip && isTrip(pv?.trip)) set({ trip: pv.trip });
  if (pv) { jumpTo(pv.at); s.d.took[pv.took[0]] = Date.parse(pv.took[1]); }
  ownPics(s.trip?.pics); set({ ready: true });
}

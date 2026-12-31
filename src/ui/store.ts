import { useSyncExternalStore } from 'react';
import * as db from '../lib/db';
import { follow as followFlights, isTrip, span, type Flight, type Trip } from '../lib/trip';
import { riding, tookOff, touched } from '../lib/ride';
import type { Live, Fix } from '../lib/flight';
import { calendar, plan } from '../lib/nudges';
import { ownPics } from '../content/pics';
import * as link from '../lib/link';
import type { Forecast } from '../lib/can';
import { now, isRehearsing, jumpTo } from '../lib/clock';
import { LIVE, REACT, pick } from '../content/lines';
import { learn, type Learnt } from '../lib/detours';
import { dateIn } from '../lib/clock';
import { km } from '../lib/geo';
import { clearPractice, type Photo } from '../lib/photos';
import type { Moment, Notes } from '../book/pages';

export interface Night { /** The evening's one question, and the answer. */ q?: string; a?: string; photo?: string; bite?: string; funny?: string; voice?: string; at: number }
/** The diary. Every field is kept for the photo book, whatever the app shows today. */
export interface Diary {
  /** Places kept for later, and places you went. */
  want: Record<string, number>; been: Record<string, number>;
  nights: Record<string, Night>;
  took: Record<string, number>; landed: Record<string, number>; ready: Record<string, number>;
  fixes: Record<string, Fix>; track: Record<string, [number, number, number][]>;
  /** Suggestions waved away, and when. Location switched on. How many hellos today. */
  no?: Record<string, number>; loc?: boolean; moments?: Moment[]; book?: Notes['book']; hello?: { day: string; ids: string[] };
  /** Where the phone was while the app was open, by day. Kept only here, for the map of each day. */ trail?: Record<string, [number, number, number][]>; learn?: Learnt;
}
const empty = (): Diary => ({ want: {}, been: {}, nights: {}, took: {}, landed: {}, ready: {}, fixes: {}, track: {} });
/** Where live flights stand. `off` until set up; `wait` until the first answer arrives. */
export type Net = 'quiet' | 'off' | 'wait' | 'ok' | 'fail' | 'nokey' | 'badkey' | 'spent' | 'wrong';
interface S { ready: boolean; trip: Trip | null; d: Diary; live: Record<string, Live>; net: Net; seen: number; /** Where the phone is, while the app is open. */ here?: Fix & { pretend?: boolean }; gps?: 'on' | 'denied' | 'lost'; test?: [number, number, string]; timer?: boolean; wx?: Forecast; toast: { text: string; id: number; u?: string } | null; safe: boolean }
let s: S = { ready: false, trip: null, d: empty(), live: {}, net: 'off', seen: 0, toast: null, safe: true };
const subs = new Set<() => void>();
export const set = (p: Partial<S>) => { s = { ...s, ...p }; if (p.live) followFlights(s.live); subs.forEach((f) => f()); };
export const state = () => s;
/** Leave a rehearsal: go back to exactly what was saved. */
export async function wake() { jumpTo(null); if (new URLSearchParams(location.search).has('at')) { location.replace(location.pathname); return; } const [d, t, l] = await Promise.all([db.get<Diary>('kv', 'diary'), db.get<Trip>('kv', 'trip'), db.get<{ live: Record<string, Live> }>('kv', 'live')]).catch(() => [undefined, undefined, undefined] as const); set({ d: { ...empty(), ...d }, ...(isTrip(t) ? { trip: t } : {}), live: l?.live ?? {} }); goTo('#/'); }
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
/** Wipe everything made in the app: photos, videos, notes, voices, hearts and ticks. Bookings, tickets, live flights and maps stay. */
export async function startFresh() {
  if (isRehearsing()) jumpTo(null); clearTimeout(timer); const cal = s.d.ready.cal, d: Diary = { ...empty(), ready: cal ? { cal } : {} }; set({ d }); await db.put('kv', d, 'diary'); await db.clear('photos'); await db.clear('log');
  for (const k of (await db.keys('blobs')) as string[]) if (!k.startsWith('a:')) await db.del('blobs', k);
  try { localStorage.removeItem('maps'); } catch { /* fine */ } location.hash = '#/'; location.reload();
}
addEventListener('pagehide', () => { if (s.ready) void save('diary', s.d); });

let watch = 0;
/** Follow the phone while the app is on screen. A web app can't do this once it's closed. */
function follow() {
  const want = !!s.d.loc && !document.hidden && !__PV__ && !isRehearsing() && !!navigator.geolocation; if (want === !!watch) return;
  if (!want) { navigator.geolocation.clearWatch(watch); watch = 0; return; }
  watch = navigator.geolocation.watchPosition((p) => {
    const c = p.coords, t = p.timestamp || Date.now(), fix: Fix = { lat: c.latitude, lon: c.longitude, t, acc: c.accuracy, kmh: c.speed != null && c.speed >= 0 ? c.speed * 3.6 : undefined, alt: c.altitude != null ? c.altitude * 3.28084 : undefined, course: c.heading != null && !Number.isNaN(c.heading) && (c.speed ?? 0) > 0.6 ? c.heading : undefined }; set({ here: fix, gps: 'on' });
    if (s.trip && c.accuracy < 90 && (fix.kmh ?? 0) < 200) { const day = dateIn(t, s.trip.days.find((x) => x.date === dateIn(t, x.tz ?? s.trip!.tz))?.tz ?? s.trip.tz), l = s.d.trail?.[day]?.at(-1); if (s.trip.days.some((x) => x.date === day) && (!l || km([l[0], l[1]], [fix.lat, fix.lon]) > 0.06 || t - l[2] > 6 * 60000)) write((y) => { ((y.trail ??= {})[day] ??= []).push([Math.round(fix.lat * 1e5) / 1e5, Math.round(fix.lon * 1e5) / 1e5, t]); }); }
    // In the air, whatever screen you're on, the flight keeps its position.
    const f = (fix.kmh ?? 0) > 200 ? s.trip?.items.find((i) => i.kind === 'flight' && !i.whose && i.dep && t > Date.parse(i.dep) - 1200000 && t < Date.parse(i.arr) + 10800000) : undefined, old = f && s.d.fixes[f.id]; if (f && (!old || t - old.t > 60000)) write((y) => { y.fixes[f.id] = fix; if (!y.took[f.id]) { const o = tookOff(f as Flight, fix); if (o) y.took[f.id] = o; } (y.track[f.id] ??= []).push([Math.round(fix.lat * 1e4) / 1e4, Math.round(fix.lon * 1e4) / 1e4, t]); });
    const T = s.trip; if (T) {
      // Down at the other end: the flight closes itself.
      const g = T.items.find((i): i is Flight => i.kind === 'flight' && !i.whose && !!i.dep && !s.d.landed[i.id] && !!s.d.took[i.id] && t > s.d.took[i.id] + 1500000 && touched(i, fix)); if (g) write((y) => { y.landed[g.id] = t; });
      // On the line and moving like a train: the train page picks it up.
      const r = riding(T, t, s.live, s.d, fix); if (r?.i.kind === 'train' && r.by === 'gps') { const id = r.i.id, o = s.d.track[id]?.at(-1); if (!o || t - o[2] > 45000) write((y) => { y.fixes[id] = fix; (y.track[id] ??= []).push([Math.round(fix.lat * 1e4) / 1e4, Math.round(fix.lon * 1e4) / 1e4, t]); }); }
    }
  }, (e) => set({ gps: e.code === 1 ? 'denied' : 'lost' }), { enableHighAccuracy: true, maximumAge: 4000, timeout: 40000 });
}
document.addEventListener('visibilitychange', follow);
export function locateMe(on: boolean) { write((x) => { x.loc = on; }); if (!on) set({ here: undefined, gps: undefined }); follow(); }

/** After photos arrive: what did you linger over? */
export async function relearn() { if (!s.trip || __PV__) return; try { const p = await db.all<Photo>('photos'), l = learn(s.trip, s.d, p); write((x) => { x.learn = l; }); } catch { /* next time */ } }
let tid = 0;
export const say = (text: string, u?: string, ms = 2600) => { const id = ++tid; set({ toast: { text, id, u } }); setTimeout(() => { if (s.toast?.id === id) set({ toast: null }); }, ms); };
export function react(k: keyof typeof REACT) { say(pick(REACT[k])); buzz(); }
/** iPhones only give web apps a tick through a real switch; elsewhere, vibrate. */
export function buzz() { try { if (navigator.vibrate) { navigator.vibrate(12); return; } document.getElementById('tick')?.click(); } catch { /* no haptics here */ } }

export async function setTrip(t: Trip) { ownPics(t.pics); set({ trip: t }); await save('trip', t); await pack(); }
/** The words for alerts, kept where the service worker can find them. */
const pack = () => s.trip && save('pack', { lines: LIVE, names: Object.fromEntries(s.trip.items.flatMap((i) => (i.kind === 'flight' ? [[`${i.icao}|${i.date}`, { no: i.no, u: `#/go/${i.id}` }]] : []))) });
/** A flight moved: you say so, and everything that depends on it follows. Kept beside the ticket times, which stay as they were. */
export function moveFlight(l: Live | null, key: string) { const live = { ...s.live }; if (l) live[key] = l; else delete live[key]; set({ live }); void save('live', { live, seen: s.seen, wx: s.wx }); }
/** Reminders still to come, as a calendar file built here on the phone. */
export const reminders = () => { const n = plan(s.trip!, now(), s.live); return { n, text: calendar(n, now()) }; };
const merge = (rows: Live[]) => { const live = { ...s.live }; for (const l of rows) if ((live[l.key]?.fetched ?? 0) <= l.fetched) live[l.key] = l; return live; };
let busy = false;
/** Fetch the latest from your repository. Quietly keeps what it has if it can't. */
export async function refresh() {
  if (__PV__ || busy || !s.trip || isRehearsing()) return; const l = await link.load(); if (!l?.copied) return set({ net: 'off' });
  busy = true;
  try { const r = await link.pull(l); if (r === 'none') set({ net: 'wait' }); else if (r === 'wrong') set({ net: 'wrong' }); else { const live = merge(Object.values(r.live)), seen = r.at ?? now(); set({ live, seen, net: r.err === 'fail' ? 'quiet' : (r.err as Net) ?? 'ok', test: r.test, timer: r.timer, wx: r.wx ?? s.wx }); await save('live', { live, seen, wx: s.wx }); } } catch { set({ net: 'fail' }); }
  busy = false;
}
/** An alert may have brought newer times than the web did. */
const reread = async () => { const o = await db.get<{ live: Record<string, Live> }>('kv', 'live').catch(() => undefined); if (o && !isRehearsing()) set({ live: merge(Object.values(o.live)) }); };
export async function boot(pv?: Preview | null) {
  try {
    const [trip, diary, live] = await Promise.all([db.get<Trip>('kv', 'trip'), db.get<Diary>('kv', 'diary'), db.get<{ live: Record<string, Live>; seen?: number; wx?: Forecast }>('kv', 'live')]);
    set({ trip: isTrip(trip) ? trip : null, d: { ...empty(), ...diary }, live: live?.live ?? {}, seen: live?.seen ?? 0, wx: live?.wx });
    void navigator.storage?.persist?.();
  } catch { set({ safe: false }); }
  if (!s.trip && isTrip(pv?.trip)) set({ trip: pv.trip });
  if (pv) { set({ wx: pv.wx ? { at: Date.parse(pv.at), c: pv.wx } : undefined }); jumpTo(pv.at); for (const [k, v] of pv.took) s.d.took[k] = Date.parse(v); }
  if (!pv && s.trip && Date.now() > Date.parse(`${span(s.trip)[0]}T00:00:00+10:00`)) await clearPractice().catch(() => {});
  ownPics(s.trip?.pics); set({ ready: true });
  if (pv) return;
  void pack(); void refresh(); follow();
  const look = () => { if (document.visibilityState === 'visible') void reread().then(refresh); };
  document.addEventListener('visibilitychange', look); addEventListener('online', look); setInterval(look, 4 * 60000);
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.go) goTo(e.data.go); void reread(); });
}

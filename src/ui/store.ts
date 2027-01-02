import { useSyncExternalStore } from 'react';
import * as db from '../lib/db';
import { follow as followFlights, isTrip, span, type Flight, type Trip } from '../lib/trip';
import { riding, touched } from '../lib/ride';
import { follower, type Need } from '../lib/follow';
import { idle } from '../lib/rest';
import { tripWords } from '../i18n/names';
import { add as addWords, isZh, type Lang } from '../i18n/tr';
import { useEffect } from 'react';
import { airborne, depTime, keyOf, liftoff, type Live, type Fix } from '../lib/flight';
import { calendar, plan } from '../lib/nudges';
import { ownPics } from '../content/pics';
import * as link from '../lib/link';
import { blend, fresh, stamp, type Doc, type Pair, type Pals } from '../lib/pair';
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
  no?: Record<string, number>; loc?: boolean; /** Extra battery saving: no 3D, and half as many looks at the GPS. */ saver?: boolean; lang?: 'en' | 'zh'; moments?: Moment[]; book?: Notes['book']; hello?: { day: string; ids: string[] };
  /** Where the phone was while the app was open, by day. Kept only here, for the map of each day. */ trail?: Record<string, [number, number, number][]>; learn?: Learnt;
}
const empty = (): Diary => ({ want: {}, been: {}, nights: {}, took: {}, landed: {}, ready: {}, fixes: {}, track: {} });
/** Where live flights stand. `off` until set up; `wait` until the first answer arrives. */
export type Net = 'quiet' | 'off' | 'wait' | 'ok' | 'fail' | 'nokey' | 'badkey' | 'spent' | 'wrong';
interface S { ready: boolean; trip: Trip | null; d: Diary; live: Record<string, Live>; net: Net; seen: number; /** Where the phone is, while the app is open. */ here?: Fix & { pretend?: boolean }; gps?: 'on' | 'denied' | 'lost'; test?: [number, number, string]; timer?: boolean; wx?: Forecast; toast: { text: string; id: number; u?: string } | null; safe: boolean; /** The other phones on this trip, and how this one keeps up with them. */ pair?: Pair; pals: Pals; sync?: 'busy' | 'ok' | 'fail' }
let s: S = { ready: false, trip: null, d: empty(), live: {}, net: 'off', seen: 0, toast: null, safe: true, pals: {} };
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
/** Takeoffs, landings and last positions, kept twice. This copy is written on the spot, so a page the iPhone shuts a moment later still knows it's in the air. */
const mirror = (d: Diary) => { if (isRehearsing() || __PV__) return; try { const x = JSON.stringify({ took: d.took, landed: d.landed, fixes: d.fixes }); if (x !== localStorage.getItem('flights')) localStorage.setItem('flights', x); } catch { /* the other copy will do */ } };
const mirrored = (d: Diary): Diary => { try { const m = JSON.parse(localStorage.getItem('flights') ?? '{}') as Partial<Diary>; return { ...d, took: { ...m.took, ...d.took }, landed: { ...m.landed, ...d.landed }, fixes: Object.fromEntries(Object.keys({ ...m.fixes, ...d.fixes }).map((k) => [k, [m.fixes?.[k], d.fixes[k]].filter((x): x is Fix => !!x).sort((a, b) => b.t - a.t)[0]])) }; } catch { return d; } };
/** Change the diary. Saved to the phone within a moment. */
export function write(f: (d: Diary) => void) {
  const d = structuredClone(s.d); f(d); set({ d }); mirror(d);
  clearTimeout(timer); timer = window.setTimeout(() => save('diary', s.d), 120); soon();
}
/** Wipe everything made in the app: photos, videos, notes, voices, hearts and ticks. Bookings, tickets, live flights and maps stay. */
export async function startFresh() {
  if (isRehearsing()) jumpTo(null); clearTimeout(timer); const cal = s.d.ready.cal, d: Diary = { ...empty(), ready: cal ? { cal } : {} }; set({ d }); mirror(d); await db.put('kv', d, 'diary'); await db.clear('photos'); await db.clear('log');
  for (const k of (await db.keys('blobs')) as string[]) if (!k.startsWith('a:')) await db.del('blobs', k);
  try { localStorage.removeItem('maps'); } catch { /* fine */ } location.hash = '#/'; location.reload();
}
addEventListener('pagehide', () => { if (s.ready) void save('diary', s.d); });

/** What to do with each position. */
function found(p: GeolocationPosition) {
    const c = p.coords, t = p.timestamp || Date.now(), fix: Fix = { lat: c.latitude, lon: c.longitude, t, acc: c.accuracy, kmh: c.speed != null && c.speed >= 0 ? c.speed * 3.6 : undefined, alt: c.altitude != null ? c.altitude * 3.28084 : undefined, course: c.heading != null && !Number.isNaN(c.heading) && (c.speed ?? 0) > 0.6 ? c.heading : undefined }; set({ here: fix, gps: 'on' });
    if (s.trip && c.accuracy < 90 && (fix.kmh ?? 0) < 200) { const day = dateIn(t, s.trip.days.find((x) => x.date === dateIn(t, x.tz ?? s.trip!.tz))?.tz ?? s.trip.tz), l = s.d.trail?.[day]?.at(-1); if (s.trip.days.some((x) => x.date === day) && (!l || km([l[0], l[1]], [fix.lat, fix.lon]) > 0.06 || t - l[2] > 6 * 60000)) write((y) => { ((y.trail ??= {})[day] ??= []).push([Math.round(fix.lat * 1e5) / 1e5, Math.round(fix.lon * 1e5) / 1e5, t]); }); }
    // In the air, whatever screen you're on, the flight keeps its position, and knows that it took off.
    const f = s.trip?.items.find((i): i is Flight => i.kind === 'flight' && !i.whose && !!i.dep && !s.d.landed[i.id] && t > Date.parse(i.dep) - 1800000 && t < Date.parse(i.arr) + 6 * 3600000 && airborne(i, fix, s.live[keyOf(i)])), old = f && s.d.fixes[f.id];
    if (f && (!old || t - old.t > 40000 || !s.d.took[f.id])) write((y) => { y.fixes[f.id] = fix; y.took[f.id] ??= liftoff(f, fix, s.live[keyOf(f)]); const l = (y.track[f.id] ??= []); if (t - (l.at(-1)?.[2] ?? 0) > 55000) l.push([Math.round(fix.lat * 1e4) / 1e4, Math.round(fix.lon * 1e4) / 1e4, t]); });
    const T = s.trip; if (T) {
      // Down at the other end: the flight closes itself.
      const g = T.items.find((i): i is Flight => i.kind === 'flight' && !i.whose && !!i.dep && !s.d.landed[i.id] && t > (s.d.took[i.id] ?? Date.parse(i.dep) + 1500000) + 1500000 && t < Date.parse(i.arr) + 6 * 3600000 && touched(i, fix)); if (g) write((y) => { y.landed[g.id] = t; });
      // On the line and moving like a train: the train page picks it up.
      const r = riding(T, t, s.live, s.d, fix); if (r?.i.kind === 'train' && r.by === 'gps') { const id = r.i.id, o = s.d.track[id]?.at(-1); if (!o || t - o[2] > 45000) write((y) => { y.fixes[id] = fix; (y.track[id] ??= []).push([Math.round(fix.lat * 1e4) / 1e4, Math.round(fix.lon * 1e4) / 1e4, t]); }); }
    }
}
const gps = follower({ hit: found, fail: (e) => { if (e.code === 1) set({ gps: 'denied' }); else if (s.gps !== 'denied') set({ gps: 'lost' }); }, idle, saver: () => !!s.d.saver });
/** Follow the phone while the app is on screen. A web app can't do this once it's closed. */
function follow() { if ((!!s.d.loc || gps.asked()) && !document.hidden && !__PV__ && !isRehearsing() && !!navigator.geolocation) { if (gps.running()) gps.now(); else gps.start(); } else gps.stop(); }
/** While this is on screen, how closely to follow. */
export function useFollow(n: Need | false | undefined) { useEffect(() => { if (!n) return; const off = gps.want(n); follow(); return () => { off(); follow(); }; }, [n]); }
/** Look again now. */
export const lookAgain = () => gps.now(true);
addEventListener('lookagain', lookAgain);
document.addEventListener('visibilitychange', follow);
export function locateMe(on: boolean) { write((x) => { x.loc = on; }); if (!on) set({ here: undefined, gps: undefined }); follow(); }

/** After photos arrive: what did you linger over? */
export async function relearn() { if (!s.trip || __PV__) return; try { const p = await db.all<Photo>('photos'), l = learn(s.trip, s.d, p); write((x) => { x.learn = l; }); } catch { /* next time */ } }
let tid = 0;
export const say = (text: string, u?: string, ms = 2600) => { const id = ++tid; set({ toast: { text, id, u } }); setTimeout(() => { if (s.toast?.id === id) set({ toast: null }); }, ms); };
export function react(k: keyof typeof REACT) { say(pick(REACT[k])); buzz(); }
/** iPhones only give web apps a tick through a real switch; elsewhere, vibrate. */
export function buzz() { try { if (navigator.vibrate) { navigator.vibrate(12); return; } document.getElementById('tick')?.click(); } catch { /* no haptics here */ } }

/** Any file Detour makes: a trip, a trip from a friend, or the Chinese words for the one you have. Says what it was. */
export async function loadFile(text: string): Promise<'trip' | 'share' | 'words'> {
  const j = JSON.parse(text) as unknown;
  if (link.isShare(j) && isTrip(j.trip)) { await link.join(j); const first = !s.trip, had = s.pair;
    // The same trip again: the newest version of each booking stays. A first trip is simply taken.
    await keepTrip(first ? j.trip : { ...blend({ ...j.trip, items: j.trip.items }, { trip: s.trip! } as unknown as Doc).trip, pics: j.trip.pics ?? s.trip!.pics });
    if (j.pair && had?.k !== j.pair) { await savePair({ ...fresh(false, j.pair), ...(had ? { me: had.me } : {}) }); set({ pals: {} }); await save('pals', {}); }
    void refresh(); void step(true); return 'share'; }
  if (isTrip(j)) { await setTrip({ ...j, tr: j.tr ?? s.trip?.tr }); return 'trip'; }
  const w = (j as { detour?: string; tr?: Record<string, string> } | null); if (w?.detour === 'words' && w.tr && s.trip) { await setTrip({ ...s.trip, tr: { ...s.trip.tr, ...w.tr } }); return 'words'; }
  throw new Error('not one of ours');
}
/** Changing language starts the app again, in that language. */
export async function speak(l: Lang) { try { localStorage.setItem('lang', l); } catch { /* until next time */ } if (s.ready && !isRehearsing()) { const d = { ...s.d, lang: l }; set({ d }); await save('diary', d); } location.reload(); }
export async function setTrip(t: Trip) { await keepTrip(stamp(s.trip, t, now())); soon(); }
async function keepTrip(t: Trip) { ownPics(t.pics); addWords(tripWords(t)); set({ trip: t }); await save('trip', t); await pack(); }
/** The words for alerts, kept where the service worker can find them. */
const pack = () => s.trip && save('pack', { lines: LIVE, names: Object.fromEntries(s.trip.items.flatMap((i) => (i.kind === 'flight' ? [[`${i.icao}|${i.date}`, { no: i.no, u: `#/go/${i.id}` }]] : []))) });
/** A flight moved: you say so, and everything that depends on it follows. Kept beside the ticket times, which stay as they were. */
export function moveFlight(l: Live | null, key: string) { const live = { ...s.live }; if (l) live[key] = l; else delete live[key]; set({ live }); void save('live', { live, seen: s.seen, wx: s.wx }); soon(); }
/** Reminders still to come, as a calendar file built here on the phone. */
export const reminders = () => { const n = plan(s.trip!, now(), s.live); return { n, text: calendar(n, now()) }; };
const merge = (rows: Live[]) => { const live = { ...s.live }; for (const l of rows) if ((live[l.key]?.fetched ?? 0) <= l.fetched) live[l.key] = l; return live; };
// ---- Two phones, one trip ----
const savePair = async (p?: Pair) => { set({ pair: p }); if (p) await save('pair', p); else await db.del('kv', 'pair').catch(() => {}); };
/** Everything you've made that isn't a photo, a recording or a place you've been standing. */
function doc(): Doc {
  const T = s.trip! as Trip & { lu?: number }, d = s.d;
  return { v: 1, at: Date.now(), trip: { items: T.items, loose: T.loose, tr: T.tr, lu: T.lu }, want: d.want, been: d.been, live: Object.values(s.live).filter((l) => l.mine),
    words: (d.moments ?? []).filter((m) => !m.id.startsWith('p-') && (m.text || m.feel || m.voice)).slice(-300).map((m) => ({ id: m.id, t: m.t, date: m.date, city: m.city, text: m.text, feel: m.feel, place: m.place, ...(m.voice ? { voice: 1 as const } : {}) })),
    nights: Object.fromEntries(Object.entries(d.nights).map(([k, n]) => [k, { q: n.q, a: n.a, bite: n.bite, funny: n.funny, at: n.at }]).filter(([, n]) => { const x = n as Doc['nights'][string]; return x.a || x.bite || x.funny; })) };
}
const sigOf = (x: Doc) => { const t = JSON.stringify({ ...x, at: 0 }); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return `${t.length}.${h}`; };
let tried = 0, due = 0, going = false, again = false;
/** Something changed here, so the others should hear. Waits a moment in case more follows. */
const soon = () => { if (!s.pair?.send || isRehearsing() || __PV__) return; clearTimeout(due); due = window.setTimeout(() => void step(), 4000); };
/** Leave our note if it's new or getting old, and collect theirs. Photos stay out of it altogether. */
export async function step(loud = false): Promise<void> {
  const p = s.pair; if (!p || !s.trip || __PV__ || isRehearsing()) return; if (going) { again = true; return; }
  going = true; tried = Date.now(); set({ sync: 'busy' });
  try {
    const { visit } = await import('../lib/relay'), mine = doc(), sig = sigOf(mine), send = p.send && (p.sig !== sig || Date.now() - (p.sent ?? 0) > 20 * 3600000), r = await visit(p, send ? mine : undefined);
    if (s.pair?.k !== p.k) return;
    await hear(r.docs); const ok = send && r.kept > 0; await savePair({ ...s.pair, ...(ok ? { sent: Date.now(), sig } : {}), ...(r.heard ? { seen: Date.now() } : {}) }); set({ sync: r.heard && (!send || ok) ? 'ok' : 'fail' });
  } catch { set({ sync: 'fail' }); if (loud) say('Couldn’t reach the other phone’s notes. Detour tries again by itself.'); } finally { going = false; if (again) { again = false; soon(); } }
}
/** Take in what the others wrote, and say so if there's something new. */
async function hear(docs: Pals) {
  const was = s.pals, pals = { ...was }; let n = 0, moved = ''; for (const [id, x] of Object.entries(docs)) {
    const o = was[id]; if (o && x.at <= o.at) continue; pals[id] = x;
    const keys = (q?: Record<string, unknown>) => Object.keys(q ?? {}), add = (a: string[], b: string[]) => a.filter((k) => !b.includes(k)).length; n += add(keys(x.want), keys(o?.want)) + add(keys(x.been), keys(o?.been)) + add((x.words ?? []).map((w) => w.id), (o?.words ?? []).map((w) => w.id)) + add(keys(x.nights), keys(o?.nights));
    const b = blend(s.trip!, x); if (b.trip !== s.trip) await keepTrip(b.trip); if (b.changed.length) moved = b.trip.items.find((i) => i.id === b.changed[0])?.title ?? moved;
    const mv = (x.live ?? []).filter((l) => l?.key && l.mine && (s.live[l.key]?.fetched ?? 0) < l.fetched); if (mv.length) { const live = merge(mv); set({ live }); await save('live', { live, seen: s.seen, wx: s.wx }); moved ||= 'a flight'; }
  }
  if (pals !== was && Object.keys(docs).some((k) => pals[k] !== was[k])) { set({ pals }); await save('pals', pals); if (moved) say(`Your friend changed ${moved}.`, undefined, 4200); else if (n) say(n === 1 ? '1 new thing from your friend.' : `${n} new things from your friend.`, undefined, 3600); }
}
/** Only reading, and don't ask again. */
export const justLook = () => savePair({ ...s.pair!, quiet: true });
/** Start sharing from this phone. Gives back the key that goes in the trip file. */
export async function shareAll(): Promise<string> { const p = { ...(s.pair ?? fresh(true)), send: true }; await savePair(p); void step(true); return p.k; }
/** Stop: leave a blank note in place of ours, then forget the key. */
export async function stopSharing() { const p = s.pair; if (!p) return; clearTimeout(due); await savePair(undefined); set({ pals: {}, sync: undefined }); await save('pals', {}); if (p.send) try { const { visit } = await import('../lib/relay'); await visit(p, { v: 1, at: Date.now() + 1000, want: {}, been: {}, words: [], nights: {}, live: [] }); } catch { /* it only held locked text */ } }
/** Something from a friend goes into my own book too. */
export const pals = () => Object.values(s.pals);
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
    if (isTrip(trip)) addWords(tripWords(trip));
    set({ trip: isTrip(trip) ? trip : null, d: __PV__ ? { ...empty(), ...diary } : mirrored({ ...empty(), ...diary }), live: live?.live ?? {}, seen: live?.seen ?? 0, wx: live?.wx });
    const [pair, pals] = await Promise.all([db.get<Pair>('kv', 'pair'), db.get<Pals>('kv', 'pals')]); set({ pair, pals: pals ?? {} });
    void navigator.storage?.persist?.();
  } catch { set({ safe: false }); }
  if (!s.trip && isTrip(pv?.trip)) set({ trip: pv.trip });
  if (pv) { set({ wx: pv.wx ? { at: Date.parse(pv.at), c: pv.wx } : undefined }); jumpTo(pv.at); for (const [k, v] of pv.took) s.d.took[k] = Date.parse(v); }
  if (!pv && s.trip && Date.now() > Date.parse(`${span(s.trip)[0]}T00:00:00+10:00`)) await clearPractice().catch(() => {});
  ownPics(s.trip?.pics); set({ ready: true });
  if (pv) return;
  void pack(); void refresh(); follow(); void step();
  setInterval(() => { if (!document.hidden && navigator.onLine && Date.now() - tried > (idle() > 60000 ? 10 : 2) * 60000) void step(); }, 30000);
  const look = () => { if (document.visibilityState === 'visible') { void reread().then(refresh); if (Date.now() - tried > 20000) void step(); } };
  document.addEventListener('visibilitychange', look); addEventListener('online', look);
  // The answers change every half hour, so there's no point asking much more often, except close to a flight.
  let asked = Date.now(); setInterval(() => { const t = now(), close = s.trip?.items.some((i) => i.kind === 'flight' && !!i.dep && Math.abs((depTime(i, s.live[keyOf(i)]) ?? 0) - t) < 4 * 3600000); if (navigator.onLine && Date.now() - asked >= (close ? 4 : 12) * 60000 - 5000) { asked = Date.now(); look(); } }, 4 * 60000);
  navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.go) goTo(e.data.go); void reread(); });
}

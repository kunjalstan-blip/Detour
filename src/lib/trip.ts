import type { CityId } from '../content/lines';
import { dateIn, now } from './clock';

export interface Port { code: string; name: string; lat: number; lon: number; tz: string; terminal?: string }
export interface Base { id: string; date: string; title: string; note?: string; whose?: 'mum' }
export interface Flight extends Base { kind: 'flight'; no: string; icao: string; from: Port; to: Port; dep?: string; arr: string; arrUnsure?: string; ref?: string; seat?: string; track?: boolean; /** Minutes before departure to set off, when 3 hours isn't enough. */ lead?: number }
export interface Train extends Base { kind: 'train'; no?: string; from: Port; to: Port; dep?: string; arr?: string; booked: boolean; window?: string; seat?: string; ref?: string; line: [string, number, number][] }
export interface Stay extends Base { kind: 'stay'; nights: number; city: CityId; address?: string; zh?: string; zhAddr?: string; phone?: string; ref?: string; booked: string; lat?: number; lon?: number; photo?: string; cap?: string; room?: string; food?: string; checkIn?: string; checkOut?: string; cancel?: string; perks?: string[] }
export type Item = Flight | Train | Stay;
export interface Trip {
  v: 1; title: string; tz: string;
  mum: { from: string; to: string }; photos: { from: string; to: string };
  sleep: { from: string; to: string }; wake: Record<string, string>; bed: Record<string, string>;
  days: { date: string; city: CityId; title: string; tz?: string }[];
  cities: { id: CityId; name: string; arrive: string; leave: string }[];
  places: { name: string; city: CityId; lat: number; lon: number; km: number }[];
  /** Places you've loosely thought of for a day. No times, no order. */
  loose?: Record<string, string[]>;
  /** Private pictures, as data. */
  pics?: Record<string, string>;
  items: Item[];
  /** Your own words in Chinese: day titles, notes, what's good about a hotel. Kept with the trip, never in the app's code. */
  tr?: Record<string, string>;
}
export const isTrip = (x: unknown): x is Trip => !!x && typeof x === 'object' && (x as Trip).v === 1 && Array.isArray((x as Trip).items) && Array.isArray((x as Trip).days);

/** First and last day of the whole trip, flights at both ends included. Photos from any of them belong in the book. */
export const span = (t: Trip): [string, string] => { const d = [...t.days.map((x) => x.date), t.photos.from, t.photos.to].sort(); return [d[0], d.at(-1)!]; };
export const day = (t: Trip, date: string) => t.days.find((d) => d.date === date);
export function today(t: Trip, at = now()) {
  // The day in the zone you're actually in on that day.
  for (const d of t.days) if (dateIn(at, d.tz ?? t.tz) === d.date) return d;
  return undefined;
}
export const start = (i: Item) => (i.kind === 'stay' ? Date.parse(`${i.date}T${i.checkIn ?? '15:00'}:00+08:00`) : Date.parse(i.dep ?? i.arr ?? i.date + 'T12:00+08:00'));
export const withMum = (t: Trip, at = now()) => at >= Date.parse(t.mum.from) && at <= Date.parse(t.mum.to);
/** What the live flights say, so the places on the trip start and end when the planes really do. */
type Moved = { out?: number; outAct?: number; offAct?: number; in?: number; inAct?: number; onAct?: number; cancelled?: boolean };
let moved: Record<string, Moved> = {};
export const follow = (l: Record<string, Moved>) => { moved = l; };
/** When you're really in each place: the plan, shifted by the flight in and the flight out. A cancelled flight keeps you where you were for a day. */
function windows(t: Trip) {
  const fl = t.items.filter((i): i is Flight => i.kind === 'flight' && !i.whose && !!i.dep), M = 60000, DAY = 20 * 60 * M;
  return t.cities.map((c) => { const a = Date.parse(c.arrive), b = Date.parse(c.leave), by = fl.find((f) => Math.abs(Date.parse(f.arr) - a) <= 60 * M), off = fl.find((f) => { const d = Date.parse(f.dep!) - b; return d > -30 * M && d < 180 * M; }), li = by && moved[`${by.icao}|${by.date}`], lo = off && moved[`${off.icao}|${off.date}`], land = li?.onAct ?? li?.inAct ?? li?.in, go = lo?.outAct ?? lo?.out;
    return { id: c.id, a0: a, late: !!li?.cancelled || (!!land && land - Date.parse(by!.arr) >= 20 * M), a: li?.cancelled ? a + DAY : land ?? a, b: lo?.cancelled ? b + DAY : go ? b + go - Date.parse(off!.dep!) : b }; });
}
export const cityAt = (t: Trip, at = now()): CityId => { const w = windows(t), hit = w.find((c) => at >= c.a && at < c.b); if (hit) return hit.id; const day = today(t, at)?.city ?? 'home'; return w.some((c) => at < c.a && (at >= c.a0 || (c.late && c.id === day && c.a - at < 72000000))) ? 'sky' : day; };
export const myFlights = (t: Trip) => t.items.filter((i): i is Flight => i.kind === 'flight');
export const trains = (t: Trip) => t.items.filter((i): i is Train => i.kind === 'train');
export const upcoming = (t: Trip, at = now()) => t.items.filter((i) => i.kind !== 'stay' && start(i) > at - 15 * 60000 && !(i.kind === 'train' && !i.dep)).sort((a, b) => start(a) - start(b));
const plus = (d: string, n: number) => new Date(Date.parse(d + 'T00:00Z') + n * 86400000).toISOString().slice(0, 10);
export const stays = (t: Trip) => t.items.filter((i): i is Stay => i.kind === 'stay').sort((a, b) => a.date.localeCompare(b.date));
export const lastDay = (s: Stay) => plus(s.date, s.nights);
/** Where you sleep tonight. Before 5 in the morning, tonight is still last night. */
export function tonight(t: Trip, at = now()) { const d = dateIn(at - 5 * 3600000, t.tz); return stays(t).find((s) => s.date <= d && d < lastDay(s)); }
/** The hotel you're leaving today, if it's a moving day and still morning. */
export function leaving(t: Trip, at = now()) { const d = dateIn(at, t.tz); return stays(t).find((s) => lastDay(s) === d && at < Date.parse(`${d}T12:30:00+08:00`)); }
/** The next different place on the trip. */
export function nextCity(t: Trip, at = now()) { const here = cityAt(t, at), w = windows(t), c = t.cities.find((x, i) => w[i].a > at && x.id !== here); return c && { city: c.id, date: dateIn(Date.parse(c.arrive), t.tz) }; }
/** A train you still need to buy, if it's the next thing or sooner. */
export const unbooked = (t: Trip, at = now()) => trains(t).find((r) => !r.dep && r.date >= dateIn(at, t.tz));

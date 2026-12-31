// "Can we?" Works out what still fits: time, light, distance, bookings, connections and weather, all on the phone.
import { IDEAS, idea, type Idea } from '../content/ideas';
import { PLACE, type CityId } from '../content/lines';
import { dateIn, dur, minsIn, timeIn, zoned } from './clock';
import { arrTime, depTime, keyOf, type Live } from './flight';
import { km, type LL } from './geo';
import { due, HOURS, near, when, type Taste } from './smart';
import { sun } from './sun';
import { myFlights, trains, type Flight, type Train, type Trip } from './trip';
const MIN = 60000, H = 60 * MIN;
/** Rough minutes by foot or car. Straight lines run short, and lakes and mountains get in the way. */
export const ride = (a: number) => (a < 1.2 ? a * 17 : 10 + Math.min(a, 25) * 2.2 + Math.max(0, a - 25));
/** Estimates shouldn't pretend to be minutes-exact. */
const near10 = (t: number) => Math.ceil(t / 600000) * 600000, about = (ms: number) => { const m = Math.round(ms / MIN / 10) * 10; return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };
/** Minutes a place wants, from its own notes where they say. */
export function stay(i: Idea): number {
  const s = (i.time ?? '').toLowerCase(), h = /(\d+(?:\.\d+)?)(?: to (\d+(?:\.\d+)?))? hour/.exec(s), m = /(\d+) min/.exec(s);
  return s.includes('hour and a half') ? 90 : s.includes('half an hour') ? 30 : s.includes('few hours') ? 150 : m ? +m[1] + 15 : h ? ((+h[1] + +(h[2] ?? h[1])) / 2) * 60 : i.far ? 150 : i.mood === 'Eat' ? 50 : 60;
}
/** Places that are still worth it at nine at night. */
export const LATE = new Set(['oldtown', 'greenlake', 'panda']);
export interface Verdict { ok: 'yes' | 'tight' | 'no'; say: string; back: number }
export interface Room { /** When you'd want to be back. */ till: number; ms: number; why: string; timed: boolean }
/** How long you have, and what ends it. */
export function room(T: Trip, t: number, live: Record<string, Live>, tz = T.tz): Room {
  const n = due(T, t, live), date = dateIn(t - 4 * H, tz), night = zoned(date, '23:00', tz); if (n && n.go < night) return { till: n.go, ms: Math.max(0, n.go - t), why: `before you set off for ${n.i.kind === 'flight' ? n.name : 'the train'} at ${timeIn(n.at, n.i.from.tz)}`, timed: true };
  return { till: night, ms: Math.max(0, night - t), why: 'before it gets properly late', timed: false };
}
export function can(T: Trip, t: number, live: Record<string, Live>, i: Idea, at: LL, tz = T.tz, bed?: LL): Verdict {
  const r = room(T, t, live, tz), out = ride(km(at, [i.lat, i.lon])), s = stay(i), there = t + out * MIN, back = there + (s + ride(km([i.lat, i.lon], bed ?? at))) * MIN, date = dateIn(there, tz), l = sun(date, i.lat, i.lon), h = HOURS[i.id], m = minsIn(there, tz), dow = new Date(`${date}T12:00:00Z`).getUTCDay(), w = when(i), spare = r.till - back, on = `about ${about(back - t)} there and back`;
  if (h?.[2].includes(dow)) return { ok: 'no', say: 'Closed today', back }; if (h && m + 30 > h[1]) return { ok: 'no', say: `It would be closing as you got there, around ${timeIn(there, tz)}`, back };
  if (spare < -10 * MIN) return { ok: 'no', say: r.timed ? `It needs ${on}. You have ${dur(r.ms)} ${r.why}` : `It needs ${on}, and the day’s nearly done`, back };
  if (h && m < h[0] - 45) return { ok: 'no', say: `It opens at ${String(Math.floor(h[0] / 60)).padStart(2, '0')}:${String(h[0] % 60).padStart(2, '0')}`, back };
  if (!h && i.mood === 'Slow' && w !== 'dark' && !LATE.has(i.id) && m >= 1200) return { ok: 'no', say: 'Probably shut by the time you’d get there', back };
  if (w === 'dark' && there < l.set - 20 * MIN) return { ok: 'tight', say: `You could, but it’s better after dark. Sunset is ${timeIn(l.set, tz)}`, back };
  if (w !== 'dark' && i.mood === 'Outside' && there > l.set - 25 * MIN) return { ok: 'no', say: `You’d get there around ${timeIn(there, tz)}, and the light goes at ${timeIn(l.set, tz)}`, back };
  if (spare < 35 * MIN && r.timed) return { ok: 'tight', say: `Just. Back around ${timeIn(near10(back), tz)}, with ${about(Math.max(0, spare))} to spare`, back };
  if (w !== 'dark' && i.mood === 'Outside' && there + s * MIN > l.set + 30 * MIN) return { ok: 'tight', say: `Yes, but the light goes at ${timeIn(l.set, tz)}`, back };
  return { ok: 'yes', say: `Yes. ${on[0].toUpperCase()}${on.slice(1)}, so back around ${timeIn(near10(back), tz)}`, back };
}
/** A few that fit and one that doesn't, from what you kept, had in mind, or are near. */
export function fits(T: Trip, t: number, d: Taste, live: Record<string, Live>, at: LL, city: CityId, tz = T.tz, bed?: LL, max = 3): { yes: { i: Idea; v: Verdict }[]; no?: { i: Idea; v: Verdict } } {
  const loose = T.loose?.[dateIn(t, tz)] ?? [], rank = new Map(near(T, t, d, live, at, tz, 90).map((x, n) => [x.id, n])), want = (i: Idea) => (d.want[i.id] ? 40 : 0) + (loose.includes(i.id) ? 30 : 0) - (rank.get(i.id) ?? 25), l = IDEAS.filter((i) => i.city === city && !d.been[i.id]).map((i) => ({ i, v: can(T, t, live, i, at, tz, bed) }));
  const meal = (x: { i: Idea; v: Verdict }) => { if (x.i.mood !== 'Eat') return true; const m = minsIn(x.v.back - (stay(x.i) + ride(km([x.i.lat, x.i.lon], bed ?? at))) * MIN, tz); return (m > 650 && m < 830) || (!/lunch/i.test(x.i.name) && m > 1030 && m < 1250); }, yes = l.filter((x) => x.v.ok !== 'no' && meal(x)).sort((a, b) => want(b.i) - want(a.i)), no = l.filter((x) => x.v.ok === 'no' && (d.want[x.i.id] || loose.includes(x.i.id))).sort((a, b) => want(b.i) - want(a.i))[0]; return { yes: yes.slice(0, max), no };
}

type Leg = Flight | Train;
export interface Join { a: Leg; b: Leg; land: number; leave: number; /** Minutes to allow between them. */ need: number; what: string; /** How much later than now-expected the first can run. */ slack: number; /** ...and against the ticket. */ latest: number; ok: 'fine' | 'tight' | 'missed'; late: number }
/** Every place where one thing being late could break the next. */
export function joins(T: Trip, live: Record<string, Live>): Join[] {
  const l = [...myFlights(T).filter((f) => !f.whose && f.dep), ...trains(T).filter((r) => r.dep && r.arr)] as Leg[], dep = (x: Leg) => (x.kind === 'flight' ? depTime(x, live[keyOf(x)])! : Date.parse(x.dep!)), arr = (x: Leg) => (x.kind === 'flight' ? arrTime(x, live[keyOf(x)]) : Date.parse(x.arr!)), out: Join[] = []; l.sort((a, b) => Date.parse(a.dep!) - Date.parse(b.dep!));
  for (const [k, a] of l.entries()) { const b = l[k + 1]; if (!b) break; const planned = Date.parse(b.dep!) - Date.parse(a.arr!); if (planned < 0 || planned > 14 * H) continue;
    const gap = km([a.to.lat, a.to.lon], [b.from.lat, b.from.lon]), other = gap > 6, abroad = a.kind === 'flight' && a.from.tz !== a.to.tz && !(a.from.tz.startsWith('Australia') && a.to.tz.startsWith('Australia')), out2 = b.kind === 'flight' && b.from.tz !== b.to.tz && !b.from.tz.startsWith('Australia');
    const need = other ? 30 + ride(gap) + (out2 ? 120 : 75) : (abroad ? 75 : 30) + (b.kind === 'flight' ? 45 : 25), land = arr(a), leave = dep(b), slack = leave - land - need * MIN;
    out.push({ a, b, land, leave, need, slack, latest: leave - need * MIN - Date.parse(a.arr!), late: land - Date.parse(a.arr!), ok: slack < 0 ? 'missed' : slack < 30 * MIN ? 'tight' : 'fine', what: other ? 'changing airports and checking in' : abroad ? 'passports, bags and checking in again' : 'getting off and checking in' }); }
  return out;
}
const name = (x: Leg) => (x.kind === 'flight' ? x.no : 'the train'), Name = (x: Leg) => name(x)[0].toUpperCase() + name(x).slice(1);
export const round = (ms: number) => { const m = Math.round(ms / MIN / 5) * 5; return m < 60 ? `${m} minutes` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60}` : ''}`; };
/** One plain sentence about a connection, right now. */
export function joinSay(j: Join): { head: string; more: string } {
  const to = `the ${timeIn(j.leave, j.b.from.tz)} to ${j.b.to.name}`, moved = Math.abs(j.late) >= 15 * MIN, more = `Allowing ${round(j.need * MIN)} for ${j.what}.`;
  if (j.ok === 'missed') return { head: `${Name(j.a)} is running ${round(j.late)} late. ${to[0].toUpperCase()}${to.slice(1)} looks out of reach`, more: `${more} Talk to the airline before you land if you can.` };
  if (j.ok === 'tight') return { head: moved ? `${Name(j.a)} is ${round(j.late)} late. You can still make ${to}, but only just` : `${to[0].toUpperCase()}${to.slice(1)} is a tight one`, more: `${more} ${round(j.slack)} to spare.` };
  return { head: moved ? `${Name(j.a)} is ${j.late > 0 ? `${round(j.late)} late` : `${round(-j.late)} early`}. You still make ${to}` : `${Name(j.a)} can land up to ${round(j.latest)} late and you still make ${to}`, more: `${more}${moved ? ` ${round(j.slack)} to spare.` : ''}` };
}

/** One city, one day: date, weather code, chance of rain %, cloud %, high, low, wind km/h. */
export type Wx = [string, number, number, number, number, number, number];
export interface Forecast { at: number; c: Partial<Record<CityId, Wx[]>>; /** The next few hours, from this one: chance of rain %, weather code. */ h?: Partial<Record<CityId | 'sydney' | 'brisbane', [number, number][]>>; /** When those hours were asked for. */ ha?: number }
/** Rain at this hour, from the hour-by-hour forecast. Undefined when that's too old to trust. `dry` is when it starts, if it isn't raining yet. */
export function rainNow(f: Forecast | undefined, k: CityId | 'sydney' | 'brisbane', t: number): { now: boolean; dry?: number } | undefined { const l = f?.h?.[k], a = f?.ha ?? f?.at ?? 0; if (!l || t < a - H || t - a > 5 * H) return; const h0 = Math.floor(a / H), i = Math.max(0, Math.floor(t / H) - h0), w = l.findIndex(([p, c], n) => n >= i && p >= 55 && c >= 51); return w < 0 ? { now: false } : w - i < 2 ? { now: true } : { now: false, dry: (h0 + w) * H }; }
export const wxOn = (f: Forecast | undefined, c: CityId, date: string) => f?.c[c]?.find((x) => x[0] === date);
export const wet = (w: Wx) => (w[2] >= 55 && w[1] >= 51) || w[1] >= 61;
/** 0 is grim, 1 is a clear still day. */
export const fair = (w: Wx) => Math.max(0, Math.min(1, 1 - (w[3] / 100) * 0.45 - (w[2] / 100) * 0.45 - Math.max(0, w[6] - 25) / 60 - (w[1] >= 61 ? 0.2 : 0)));
export const wxWord = (w: Wx) => (w[1] >= 95 ? 'storms about' : w[1] >= 71 && w[1] <= 77 ? 'snow' : wet(w) ? 'rain' : w[2] >= 40 ? 'maybe a shower' : w[1] === 45 || w[1] === 48 ? 'fog early' : w[3] < 30 ? 'clear' : w[3] < 65 ? 'some cloud' : 'cloudy');
/** How much each place needs a good sky. */
const SKY: Record<string, number> = { cangshan: 3, boat: 2.4, corridor: 2, ideal: 2, stone: 2, wenbi: 1.5, putuo: 1.3, dam: 1.3, jinuo: 1.5, shuanglang: 1.2, cruise: 1, pagodas: 1, garden: 1, tea: 1, xizhou: 0.4, oldtown: 0.4 };
const need = (l: string[]) => l.reduce((s, x) => Math.max(s, SKY[x] ?? 0.1), 0);
export interface Swap { a: string; b: string; say: string; why: string }
/** Two days in the same town whose skies would suit each other's plans better. */
export function swap(T: Trip, t: number, f: Forecast | undefined, been: Record<string, number>, tz = T.tz): Swap | undefined {
  if (!f) return; const now = dateIn(t, tz), from = minsIn(t, tz) > 690 ? 1 : 0, days = T.days.filter((x) => x.date >= now && T.loose?.[x.date]?.length).slice(from && T.days.some((x) => x.date === now) ? 1 : 0, 4), left = (x: string) => (T.loose?.[x] ?? []).filter((i) => !been[i]); let best: Swap | undefined, top = 0.45;
  for (const [i, a] of days.entries()) for (const b of days.slice(i + 1, i + 3)) { if (a.city !== b.city) continue; const wa = wxOn(f, a.city, a.date), wb = wxOn(f, b.city, b.date); if (!wa || !wb) continue; const na = need(left(a.date)), nb = need(left(b.date)), gain = (na - nb) * (fair(wb) - fair(wa)); if (gain <= top) continue; top = gain;
    const big = (x: string) => idea([...left(x)].sort((p, q) => (SKY[q] ?? 0) - (SKY[p] ?? 0))[0])?.name ?? 'the plan', day = (x: string) => (x === now ? 'today' : Date.parse(x) - Date.parse(now) === 864e5 ? 'tomorrow' : new Date(`${x}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', timeZone: 'UTC' })), good = fair(wa) > fair(wb) ? [a, wa, b, wb] as const : [b, wb, a, wa] as const, sun1 = na > nb ? a : b; const g = day(good[0].date), h = day(good[2].date);
    best = { a: a.date, b: b.date, say: `${wxWord(good[1])[0].toUpperCase()}${wxWord(good[1]).slice(1)} ${g}, ${wxWord(good[3])} ${h}`, why: `${big(sun1.date)} would be better ${g}. Swap the ideas for the two days?` }; }
  return best;
}
export const city0 = (c: CityId): LL => [PLACE[c].lat, PLACE[c].lon];

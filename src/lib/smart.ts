// Detour's instincts. Plain rules on the phone: where you are, the time, the light, what's booked, and what you've kept or waved away.
import { IDEAS, type Idea, type Mood } from '../content/ideas';
import { PLACE, type CityId } from '../content/lines';
import { dateIn, dur, minsIn, timeIn } from './clock';
import { depTime, keyOf, type Fix, type Live } from './flight';
import { km, type LL } from './geo';
import { sun } from './sun';
import { myFlights, stays, tonight, trains, type Flight, type Stay, type Trip } from './trip';
export interface Taste { want: Record<string, number>; been: Record<string, number>; no?: Record<string, number>; learn?: { like: Partial<Record<Mood, number>>; best: Partial<Record<Mood, { id: string; ms: number }>> }; nights: Record<string, unknown>; landed: Record<string, number> }
export interface Tip { id: string; kind: 'place' | 'here' | 'leave' | 'driver' | 'light' | 'night'; title: string; why: string; url: string; idea?: Idea; away?: number; score: number }
const MIN = 60000, H = 60 * MIN;
/** Only hours the plan states. [opens, closes, days shut (0 is Sunday)] in minutes. */
export const HOURS: Record<string, [number, number, number[]]> = { museum: [540, 1020, [1]], market: [1080, 1440, []], renmin: [1140, 1440, []], cruise: [1140, 1320, []] };
type When = 'morning' | 'late' | 'dark' | '';
export const when = (i: Idea): When => { const s = i.light ?? ''; return i.mood === 'After dark' || /dark|night/i.test(s) ? 'dark' : /sun|afternoon|sunset/i.test(s) ? 'late' : /morning|early/i.test(s) ? 'morning' : ''; };
/** Said in a sentence. */
export const farAway = (d: number) => (d < 0.04 ? 'right here' : `${far(d)} away`);
export const far = (d: number) => (d < 0.04 ? 'Right here' : d < 0.995 ? `${Math.round(d * 100) * 10} m` : `${d < 10 ? Math.round(d * 10) / 10 : Math.round(d)} km`);
/** Straight lines run short in a real street, so walking times allow a third more. */
export const foot = (d: number) => (d < 2.2 ? `${Math.max(2, Math.round((d * 1.35) / 4.7 * 60))} min walk` : '');
/** The next thing with a time on it, and how long until you'd set off. */
export function due(T: Trip, t: number, live: Record<string, Live>) {
  const l = [...myFlights(T).filter((f) => !f.whose && f.dep && !live[keyOf(f)]?.cancelled).map((f) => ({ i: f as Flight, at: depTime(f, live[keyOf(f)])!, lead: f.lead ?? 180, name: f.no })), ...trains(T).filter((r) => r.dep).map((r) => ({ i: r, at: Date.parse(r.dep!), lead: 90, name: 'the train' }))].filter((x) => x.at > t).sort((a, b) => a.at - b.at)[0];
  return l ? { ...l, go: l.at - l.lead * MIN } : undefined;
}
export function taste(d: Taste): Record<Mood, number> { const o = { Outside: 0, Eat: 0, Slow: 0, 'After dark': 0 }; for (const i of IDEAS) { if (d.want[i.id]) o[i.mood] += 2; if (d.been[i.id]) o[i.mood] += 2; if (d.no?.[i.id]) o[i.mood] -= 1; } for (const [m, v] of Object.entries(d.learn?.like ?? {})) o[m as Mood] += v; for (const k in o) o[k as Mood] = Math.max(-6, Math.min(8, o[k as Mood])); return o; }
/** Near places worth knowing about right now, best first, each with its reason. */
export function near(T: Trip, t: number, d: Taste, live: Record<string, Live>, at: LL, tz = T.tz, reach = 60): Tip[] {
  const m = minsIn(t, tz), date = dateIn(t, tz), dow = new Date(`${date}T12:00:00Z`).getUTCDay(), s = sun(date, at[0], at[1]), toDark = s.set - t, up = t > s.rise && t < s.set, like = taste(d), n = due(T, t, live), room = n ? (n.go - t) / MIN : 1e9, loose = T.loose?.[date] ?? [], out: Tip[] = [];
  const meal = (m > 420 && m < 570) || (m > 680 && m < 830) || (m > 1050 && m < 1230);
  for (const i of IDEAS) {
    const a = km(at, [i.lat, i.lon]); if (a > reach || d.been[i.id] || (d.no?.[i.id] && dateIn(d.no[i.id], tz) === date)) continue;
    const ride = a < 1.2 ? a * 17 : 10 + a * 2.2, stay = i.far ? 150 : i.mood === 'Eat' ? 50 : 60; if (ride * 2 + stay > room) continue;
    const h = HOURS[i.id]; if (h && (h[2].includes(dow) || m + ride < h[0] - 45 || m + ride + 45 > h[1])) continue;
    const w = when(i), there = t + ride * MIN; let sc = 46 - (a < 1 ? a * 8 : 8 + Math.log2(a) * 7.5), why = '';
    if (w === 'dark') { if (there < s.set - 20 * MIN) continue; sc += 16; why = 'Best after dark, so now'; }
    else if (w === 'late') { if (there > s.set + 10 * MIN) sc -= 26; else if (toDark < 150 * MIN && up) { sc += 24; why = `Sun’s down at ${timeIn(s.set, tz)}, and this is where to be`; } }
    else if (w === 'morning') { if (m < 690 && m > 330) { sc += 18; why = 'Best in the morning, and it is one'; } else sc -= 8; }
    else if (i.mood === 'Outside' && (!up || there > s.set - 40 * MIN)) sc -= 30;
    if (i.mood === 'Eat') { if (meal) { sc += 15; why ||= m < 600 ? 'Breakfast, sorted' : m < 900 ? 'About lunchtime' : 'About dinnertime'; } else sc -= 14; }
    if (m < 390 || m > 1395) sc -= 30;
    if (d.want[i.id]) { sc += 16; why = why ? `You kept this. ${why}` : 'You kept this one'; } else if (loose.includes(i.id)) { sc += 13; why ||= 'You had this in mind for today'; }
    sc += like[i.mood]; const b = d.learn?.best[i.mood]; if (!why && b && (d.learn?.like[i.mood] ?? 0) >= 2 && b.id !== i.id && b.ms > 25 * MIN) why = `You stayed ${Math.round(b.ms / MIN / 5) * 5} minutes at ${IDEAS.find((x) => x.id === b.id)?.name}, so maybe this`; if (!why && like[i.mood] >= 4) why = `You keep choosing ${({ Outside: 'the outdoors', Eat: 'food', Slow: 'the slow ones', 'After dark': 'nights out' } as const)[i.mood]}`;
    if (!why) why = a < 0.6 && !i.rough ? 'You’re practically there' : i.hook.replace(/\.$/, '');
    out.push({ id: i.id, kind: a < 0.16 && !i.rough ? 'here' : 'place', title: i.name, why, url: `#/idea/${i.id}`, idea: i, away: a, score: sc });
  }
  return out.sort((a, b) => b.score - a.score);
}
/** The one or two things worth saying first. Bookings and beds beat sightseeing. */
export function lead(T: Trip, t: number, d: Taste, live: Record<string, Live>, at: LL | undefined, city: CityId, tz = T.tz): Tip[] {
  const out: Tip[] = [], m = minsIn(t, tz), date = dateIn(t, tz), n = due(T, t, live), bed = tonight(T, t) as Stay | undefined, there = city !== 'home' && city !== 'sky';
  if (n && n.go - t < 100 * MIN && n.at > t) { const mins = Math.round((n.go - t) / MIN); out.push({ id: `go-${n.i.id}`, kind: 'leave', title: mins > 5 ? `Think about leaving in ${dur(n.go - t)}` : mins > -25 ? 'Time to head off' : `${n.name[0].toUpperCase()}${n.name.slice(1)} leaves in ${dur(n.at - t)}`, why: `${n.name[0].toUpperCase()}${n.name.slice(1)} from ${n.i.from.name} at ${timeIn(n.at, n.i.from.tz)}${at ? `. You’re ${far(km(at, [n.i.from.lat, n.i.from.lon])).toLowerCase()}` : ''}`, url: `#/go/${n.i.id}`, score: 100 }); }
  const up = myFlights(T).find((f) => { const l = live[keyOf(f)], a = depTime(f, l); return !f.whose && !!a && t > a + 10 * MIN && t < (l?.in ?? Date.parse(f.arr)) && !d.landed[f.id] && !l?.cancelled; }); if (up) out.push({ id: `air-${up.id}`, kind: 'here', title: `In the air on ${up.no}`, why: 'Your live position, the view from your window and what’s coming up below', url: `#/go/${up.id}`, score: 98 });
  const just = myFlights(T).find((f) => !f.whose && !live[keyOf(f)]?.cancelled && (() => { const l = live[keyOf(f)], a = d.landed[f.id] ?? l?.onAct ?? l?.in ?? Date.parse(f.arr); return t > a && t < a + 2 * H; })());
  if (just && bed && (there || !at) && (!at || km(at, [just.to.lat, just.to.lon]) < 30) && (!bed.lat || !bed.lon || km([bed.lat, bed.lon], [just.to.lat, just.to.lon]) < 150)) out.push({ id: `bed-${bed.id}`, kind: 'driver', title: `Next stop, ${bed.title}`, why: bed.checkIn ? `Rooms open at ${bed.checkIn}. The address is ready to show the driver` : 'The address is ready to show the driver', url: `#/stay/${bed.id}`, score: 92 });
  else if (bed?.lat && bed.lon && at && there && (m > 1310 || m < 150)) { const a = km(at, [bed.lat, bed.lon]); if (a > 1.2 && a < 80) out.push({ id: `home-${bed.id}`, kind: 'driver', title: 'Ready for bed?', why: `${bed.title} is ${farAway(a)}. The address is ready to show the driver`, url: `#/stay/${bed.id}`, score: 88 }); }
  if (there) { const p: LL = at ?? [PLACE[city].lat, PLACE[city].lon], s = sun(date, p[0], p[1]), left = s.set - t, room = n ? n.go - t : 1e12; if (left > 25 * MIN && left < 110 * MIN && room > left + 20 * MIN) { const o = near(T, t, d, live, p, tz, 25).find((x) => x.idea && when(x.idea) === 'late'); if (o) out.push({ ...o, id: `sun-${o.id}`, kind: 'light', title: `Sunset in ${dur(left)}`, why: `${o.title} would be a good place for it${at ? `. ${far(o.away!)}` : ''}`, score: 80 }); } }
  return out.sort((a, b) => b.score - a.score);
}
export const cityNear = (p: LL): CityId | undefined => (['kunming', 'dali', 'banna', 'chengdu'] as CityId[]).map((c) => [c, km(p, [PLACE[c].lat, PLACE[c].lon])] as const).filter((x) => x[1] < 90).sort((a, b) => a[1] - b[1])[0]?.[0];
export type { Fix };

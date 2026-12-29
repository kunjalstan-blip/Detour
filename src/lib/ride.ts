// Are you on a plane or a train right now? GPS decides when there is one; otherwise the clock does.
import { arrTime, depTime, keyOf, type Fix, type Live } from './flight';
import { km, project, type LL } from './geo';
import { dateIn } from './clock';
import { myFlights, trains, type Flight, type Train, type Trip } from './trip';
const MIN = 60000;
/** Rides whose page has already opened by itself since the app was last picked up. */
export const shown = new Set<string>();
export interface Ride { i: Flight | Train; /** "gps" is certain, "time" is the timetable's word for it. */ by: 'gps' | 'time' }
type Seen = { landed: Record<string, number>; took: Record<string, number> };
export function riding(T: Trip, t: number, live: Record<string, Live>, d: Seen, fix?: Fix): Ride | undefined {
  const here = fix && t - fix.t < 5 * MIN && fix.acc < 5000 ? fix : undefined, v = here?.kmh ?? 0;
  for (const f of myFlights(T)) { if (f.whose || !f.dep || d.landed[f.id]) continue; const l = live[keyOf(f)], dep = depTime(f, l)!, arr = arrTime(f, l); if (l?.cancelled || l?.onAct || l?.inAct) continue; if (v > 200 && t > dep - 30 * MIN && t < arr + 180 * MIN) return { i: f, by: 'gps' }; if (t > dep - 45 * MIN && t < arr + 10 * MIN) return { i: f, by: 'time' }; }
  for (const r of trains(T)) { if (here && v > 70 && dateIn(t, T.tz) === r.date && project(r.line.map(([, a, b]) => [a, b] as LL), [here.lat, here.lon]).off < 14) return { i: r, by: 'gps' }; if (r.dep) { const a = Date.parse(r.dep), b = r.arr ? Date.parse(r.arr) : a + 240 * MIN; if (t > a - 5 * MIN && t < b + 5 * MIN) return { i: r, by: 'time' }; } }
}
/** Taken off, going by speed. Works back to roughly when the wheels left the ground. */
export const tookOff = (f: Flight, fix: Fix) => (fix.kmh ?? 0) > 250 ? Math.round(fix.t - (km([f.from.lat, f.from.lon], [fix.lat, fix.lon]) / 720) * 3600000 - 4 * MIN) : undefined;
/** On the ground at the other end, going by speed and place. */
export const touched = (f: Flight, fix: Fix) => (fix.kmh ?? 999) < 90 && fix.acc < 500 && km([f.to.lat, f.to.lon], [fix.lat, fix.lon]) < 9;

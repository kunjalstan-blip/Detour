// What's out of the window, from data on the phone: towns, seas and a few things worth looking up for.
import towns from '../content/towns.json';
import { type LL, along, bearing, between, km, length, project } from './geo';
export interface Sight { n: string; lat: number; lon: number; big: boolean; say?: string }
const EXTRA: [string, number, number, string][] = [
  ['the Great Barrier Reef', -16.6, 146.2, 'Pale turquoise patches in the dark blue'], ['the Gulf of Carpentaria', -14.5, 139.2, 'Shallow sea, 600 km across'], ['Cape York', -10.7, 142.53, 'The top of Australia'], ['the Barrier Range', -31.5, 141.5, 'Red outback'], ['the Warrumbungles', -31.3, 149, 'Old volcano cores'],
  ['Mount Mayon', 13.26, 123.69, 'A near-perfect volcano cone'], ['Hainan', 19.2, 109.7, 'China’s tropical island'], ['Mount Emei', 29.52, 103.33, 'One of China’s sacred mountains'], ['Gongga Shan', 29.6, 101.88, '7,500 metres, and snow all year'], ['Jade Dragon Snow Mountain', 27.1, 100.18, 'Snow above Lijiang'], ['the Cangshan range', 25.65, 100.1, 'The wall behind Dali'], ['Erhai', 25.8, 100.2, 'Dali’s long blue lake'], ['Dianchi', 24.8, 102.67, 'Kunming’s lake'], ['the Mekong', 22.3, 100.9, 'On its way to Laos'], ['Banda Sea', -5.2, 127.5, 'More than 7 km deep in places'], ['New Guinea', -4.3, 138.5, 'Glaciers on the high peaks'],
];
export const SIGHTS: Sight[] = [...(towns as [string, number, number, number][]).map(([n, lat, lon, k]) => ({ n, lat, lon, big: k > 700 })), ...EXTRA.map(([n, lat, lon, say]) => ({ n, lat, lon, big: true, say }))];
export type Side = 'left' | 'right';
export interface Seen extends Sight { side: Side; away: number; inMin: number }
/** Coming up in the next while, and which side to look. */
export function comingUp(r: LL[], f: number, kmh: number, reach = 170, ahead = 75): Seen[] {
  const tot = length(r), out: Seen[] = [], here = along(r, f).p, span = Math.min(1, f + ((kmh / 60) * ahead) / tot);
  const leg: LL[] = Array.from({ length: 13 }, (_, i) => along(r, f + ((span - f) * i) / 12).p); if (km(leg[0], leg[12]) < 5) return [];
  for (const s of SIGHTS) { const p: LL = [s.lat, s.lon]; if (km(here, p) > (kmh / 60) * ahead + reach) continue; const j = project(leg, p); if (j.off > reach || (j.f <= 0.001 && j.off > 1 && km(here, p) > j.off + 1)) continue; if (j.f >= 0.999) continue; const a = along(leg, j.f), turn = ((bearing(a.p, p) - a.brg + 540) % 360) - 180; if (Math.abs(turn) > 112) continue; out.push({ ...s, side: turn < 0 ? 'left' : 'right', away: j.off, inMin: (j.f * length(leg)) / (kmh / 60) }); }
  return out.sort((a, b) => a.inMin - b.inMin);
}
/** The most interesting few, not simply the nearest. */
export const best = (l: Seen[], n = 3) => { const v = (s: Seen) => (s.say ? 30 : 0) + (s.big ? 14 : 0) - s.away / 8 - s.inMin / 4; return [...l].sort((a, b) => v(b) - v(a)).slice(0, n).sort((a, b) => a.inMin - b.inMin); };
/** Seat letters nearest a window. Middle ones could be either, so they stay unknown. */
export const seatSide = (seat?: string): Side | undefined => { const c = /([A-K])\s*$/i.exec(seat ?? '')?.[1]?.toUpperCase(); return !c ? undefined : c <= 'C' ? 'left' : c >= 'F' ? 'right' : undefined; };
/** Between GPS fixes, carry on the way the plane was going. */
export const carry = (p: LL, to: LL, kmh: number, ms: number): LL => { const d = km(p, to), go = (kmh * ms) / 3600000; return d < 1 ? p : between(p, to, Math.min(1, go / d)); };

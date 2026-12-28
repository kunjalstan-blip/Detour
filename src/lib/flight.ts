import type { Flight } from './trip';
import { type LL, along, km, project } from './geo';

/** What FlightAware or VariFlight says for one flight (all times epoch ms). Every field can be missing. */
export interface Live {
  /** Typed in by you, rather than looked up. */
  mine?: boolean; src?: 'FlightAware' | 'VariFlight'; key: string; fetched: number; status?: string; cancelled?: boolean; diverted?: boolean;
  out?: number; outSched?: number; outAct?: number; off?: number; offAct?: number; on?: number; onAct?: number; in?: number; inSched?: number; inAct?: number;
  gate?: string; term?: string; gateTo?: string; termTo?: string; bag?: string; aircraft?: string; reg?: string;
  inbound?: { no?: string; from?: string; to?: string; status?: string; eta?: number; landed?: boolean; seen?: number };
  route?: LL[]; pos?: { lat: number; lon: number; t: number; kmh?: number; alt?: number };
}
export interface Fix { lat: number; lon: number; t: number; acc: number; kmh?: number; alt?: number; course?: number }
export const keyOf = (f: Flight) => `${f.icao}|${f.date}`;

export const route = (f: Flight, l?: Live): LL[] => {
  const ends: [LL, LL] = [[f.from.lat, f.from.lon], [f.to.lat, f.to.lon]];
  const r = l?.route?.filter((p) => km(p, ends[0]) > 25 && km(p, ends[1]) > 25);
  return r?.length ? [ends[0], ...r, ends[1]] : ends;
};
export const depTime = (f: Flight, l?: Live) => l?.outAct ?? l?.out ?? (f.dep ? Date.parse(f.dep) : undefined);
export const arrTime = (f: Flight, l?: Live) => l?.inAct ?? l?.in ?? Date.parse(f.arr);
/** Minutes the departure has moved from the ticket. */
export const slip = (f: Flight, l?: Live) => { const d = depTime(f, l); return d && f.dep ? Math.round((d - Date.parse(f.dep)) / 60000) : 0; };

/** Runway to runway. Uses the live plan if we have one, else the ticket minus taxi time. */
export function airTime(f: Flight, l?: Live) {
  if (l?.off && l?.on && l.on > l.off) return l.on - l.off;
  const d = f.dep ? Date.parse(f.dep) : 0, a = Date.parse(f.arr);
  return d ? Math.max(25 * 60000, a - d - 25 * 60000) : 0;
}
export type Phase = 'before' | 'boarding' | 'waiting' | 'air' | 'landed';
export interface Where { phase: Phase; source: 'GPS' | 'Estimated' | 'Live' | null; f: number; p: LL; brg: number; left?: number; eta?: number; kmh?: number; alt?: number; off?: number; fixAge?: number }

/**
 * Where the plane is. GPS wins whenever there's a recent believable fix.
 * Otherwise: time since the ACTUAL takeoff along the planned route, and it says so.
 */
export function locate(f: Flight, l: Live | undefined, took: number | undefined, fix: Fix | undefined, t: number, landedTap?: number): Where {
  const r = route(f, l), start = { p: r[0], brg: along(r, 0.001).brg };
  const dep = depTime(f, l), air = airTime(f, l), off = l?.offAct ?? took;
  const landed = l?.onAct ?? l?.inAct ?? landedTap;
  if (landed && t >= landed) return { phase: 'landed', source: null, f: 1, ...along(r, 1), off };
  if (!off) {
    const moving = fix && t - fix.t < 180000 && (fix.kmh ?? 0) > 250 && project(r, [fix.lat, fix.lon]).off < 700;
    if (moving) return gps(r, fix!, t, undefined, air);
    if (!dep) return { phase: 'before', source: null, f: 0, ...start };
    if (t < dep - 45 * 60000) return { phase: 'before', source: null, f: 0, ...start, eta: arrTime(f, l) };
    return { phase: t < dep ? 'boarding' : 'waiting', source: null, f: 0, ...start, eta: arrTime(f, l) };
  }
  if (fix && t - fix.t < 180000 && fix.acc < 20000 && fix.t >= off - 60000 && project(r, [fix.lat, fix.lon]).off < 700) return gps(r, fix, t, off, air);
  // Estimate. If GPS gave us a position earlier in this flight, carry on from there.
  const on = l?.on && l?.offAct ? l.on : off + air;
  let fr: number;
  if (fix && fix.t > off && project(r, [fix.lat, fix.lon]).off < 700 && fix.t < t) {
    const f0 = project(r, [fix.lat, fix.lon]).f, end = Math.max(on, fix.t + (1 - f0) * air * 0.9);
    fr = f0 + (1 - f0) * Math.min(1, (t - fix.t) / Math.max(1, end - fix.t));
  } else fr = ease((t - off) / Math.max(1, on - off));
  fr = Math.min(0.995, Math.max(0.002, fr));
  return { phase: 'air', source: 'Estimated', f: fr, ...along(r, fr), left: Math.max(0, on - t), eta: on, off, fixAge: fix && fix.t > off ? t - fix.t : undefined };
}
function gps(r: LL[], fix: Fix, t: number, off: number | undefined, air: number): Where {
  const { f } = project(r, [fix.lat, fix.lon]);
  const left = fix.kmh && fix.kmh > 300 ? ((1 - f) * r.slice(1).reduce((s, p, i) => s + km(r[i], p), 0) * 3600000) / fix.kmh + 6 * 60000 : (1 - f) * air;
  return { phase: 'air', source: 'GPS', fixAge: Math.max(0, t - fix.t), f, p: [fix.lat, fix.lon], brg: along(r, f).brg, left, eta: t + left, kmh: fix.kmh, alt: fix.alt, off };
}
/** Slower at both ends, steady in the middle: climb and descent. */
function ease(x: number) { const v = Math.max(0, Math.min(1, x)); const a = 0.06; const area = 1 - a; return v < a ? (v * v) / (2 * a) / area : v > 1 - a ? 1 - ((1 - v) * (1 - v)) / (2 * a) / area : (v - a / 2) / area; }

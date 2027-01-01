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

/** In the air, going by the phone alone: fast, or already a long way along the route. */
export function airborne(f: Flight, fix: Fix, l?: Live): boolean {
  const dep = depTime(f, l), v = fix.kmh, at: LL = [fix.lat, fix.lon]; if (!dep || fix.acc > 20000 || fix.t < Math.min(dep, Date.parse(f.dep ?? '') || dep) - 30 * 60000 || fix.t > arrTime(f, l) + 4 * 3600000) return false;
  const r = route(f, l); if (project(r, at).off > 700) return false; if ((v ?? 0) > 250) return true;
  return (v === undefined || v > 150) && km(at, r[0]) > 90 && km(at, r[r.length - 1]) > 25 && fix.t > dep;
}
/** Roughly when the wheels left the ground, worked back from how far it has come. */
export const liftoff = (f: Flight, fix: Fix, l?: Live) => Math.round(Math.max((f.dep ? Date.parse(f.dep) : 0) - 20 * 60000, Math.min(fix.t - 60000, fix.t - (km([f.from.lat, f.from.lon], [fix.lat, fix.lon]) / 720) * 3600000 - 4 * 60000)));

/**
 * Where the plane is. GPS wins whenever there's a recent believable fix.
 * Otherwise: on from the last fix, or time since the ACTUAL takeoff, along the planned route. And it says so.
 * One believable fix in the air settles it: from then on the flight never goes back to waiting at the gate.
 */
export function locate(f: Flight, l: Live | undefined, took: number | undefined, fix: Fix | undefined, t: number, landedTap?: number): Where {
  const r = route(f, l), start = { p: r[0], brg: along(r, 0.001).brg };
  const dep = depTime(f, l), air = airTime(f, l), up = fix && fix.t <= t + 60000 && airborne(f, fix, l) ? fix : undefined, off = l?.offAct ?? took ?? (up && liftoff(f, up, l));
  const landed = l?.onAct ?? l?.inAct ?? landedTap;
  if (landed && t >= landed) return { phase: 'landed', source: null, f: 1, ...along(r, 1), off };
  if (!off) {
    if (!dep) return { phase: 'before', source: null, f: 0, ...start };
    if (t < dep - 45 * 60000) return { phase: 'before', source: null, f: 0, ...start, eta: arrTime(f, l) };
    return { phase: t < dep ? 'boarding' : 'waiting', source: null, f: 0, ...start, eta: arrTime(f, l) };
  }
  const good = fix && fix.acc < 20000 && fix.t >= off - 60000 && fix.t <= t + 60000 && project(r, [fix.lat, fix.lon]).off < 700 ? fix : undefined;
  if (good && t - good.t < 180000) return gps(r, good, t, off, air);
  // Estimate. If GPS gave us a position earlier in this flight, carry on from there at the same pace.
  const plan = l?.on && l?.offAct ? l.on : undefined, age = good ? Math.max(0, t - good.t) : undefined;
  let fr: number, on: number;
  if (good) { const g = gps(r, good, good.t, off, air); on = plan && l!.fetched > good.t ? plan : g.eta!; fr = g.f + (1 - g.f) * Math.min(1, age! / Math.max(1, on - good.t)); }
  else { on = plan ?? off + air; fr = ease((t - off) / Math.max(1, on - off)); }
  fr = Math.min(0.995, Math.max(0.002, fr));
  return { phase: 'air', source: 'Estimated', f: fr, ...along(r, fr), left: Math.max(0, on - t), eta: on, off, fixAge: age };
}
function gps(r: LL[], fix: Fix, t: number, off: number | undefined, air: number): Where {
  const { f } = project(r, [fix.lat, fix.lon]), togo = (1 - f) * r.slice(1).reduce((s, p, i) => s + km(r[i], p), 0);
  // Climbing and slowing down say little about the rest of the way, so only a cruising speed counts.
  const left = Math.max(60000, Math.min(air * 1.3, (togo / ((fix.kmh ?? 0) > 620 ? fix.kmh! : 760)) * 3600000 + (togo > 60 ? 8 : 5) * 60000) - (t - fix.t));
  return { phase: 'air', source: 'GPS', fixAge: Math.max(0, t - fix.t), f, p: [fix.lat, fix.lon], brg: along(r, f).brg, left, eta: t + left, kmh: fix.kmh, alt: fix.alt, off };
}
/** Slower at both ends, steady in the middle: climb and descent. */
function ease(x: number) { const v = Math.max(0, Math.min(1, x)); const a = 0.06; const area = 1 - a; return v < a ? (v * v) / (2 * a) / area : v > 1 - a ? 1 - ((1 - v) * (1 - v)) / (2 * a) / area : (v - a / 2) / area; }

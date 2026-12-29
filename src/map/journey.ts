// Turns a day's evidence into a route. What's known is drawn on the ground; what's guessed is drawn as a hop.
import { idea } from '../content/ideas';
import { PLACE } from '../content/lines';
import { dateIn } from '../lib/clock';
import { km, length, type LL } from '../lib/geo';
import { choose, type Notes } from '../book/pages';
import { events, stops, story, type Stop } from '../lib/detours';
import type { Photo } from '../lib/photos';
import { SIGHTS } from '../lib/sights';
import { stays, trains, myFlights, type Trip } from '../lib/trip';
import { depTime, arrTime, keyOf, type Live } from '../lib/flight';
export type By = 'foot' | 'hop' | 'train' | 'plane';
export interface Halt { p: LL; t: number; to: number; name: string; photos: Photo[]; say?: string; detour?: boolean; quiet?: boolean; big?: boolean }
export interface Way { by: By; pts: LL[]; km: number; known: boolean; /** When it really left and landed, if that's known. */ t0?: number; t1?: number }
export interface Journey { key: string; date?: string; title: string; sub: string; halts: Halt[]; ways: Way[]; km: number; photos: number; guessed: boolean; unplaced: number; names: { n: string; p: LL; big: boolean }[] }
/** A curve through points, so nothing turns a sharp corner. */
export function smooth(p: LL[], per = 10): LL[] { if (p.length < 3) return p; const o: LL[] = []; for (let i = 0; i < p.length - 1; i++) { const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)]; for (let k = 0; k < per; k++) { const t = k / per, t2 = t * t, t3 = t2 * t, f = (j: 0 | 1) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t2 + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t3); o.push([f(0), f(1)]); } } o.push(p.at(-1)!); return o; }
/** Fewer points where the line is nearly straight. */
export function thin(p: LL[], tol: number): LL[] { if (p.length < 3) return p; const keep = new Uint8Array(p.length); keep[0] = keep[p.length - 1] = 1; const st: [number, number][] = [[0, p.length - 1]], c = Math.cos((p[0][0] * Math.PI) / 180); while (st.length) { const [a, b] = st.pop()!, ax = p[a][1] * c, ay = p[a][0], dx = p[b][1] * c - ax, dy = p[b][0] - ay, l = Math.hypot(dx, dy) || 1e-9; let m = 0, at = 0; for (let i = a + 1; i < b; i++) { const q = Math.abs((p[i][1] * c - ax) * dy - (p[i][0] - ay) * dx) / l; if (q > m) { m = q; at = i; } } if (m * 111 > tol) { keep[at] = 1; st.push([a, at], [at, b]); } } return p.filter((_, i) => keep[i]); }
const nice = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
function link(a: Halt, b: Halt, trail: [number, number, number][], legs: { by: By; a: LL; b: LL; pts: LL[]; t0: number; t1: number }[]): Way {
  const leg = legs.find((l) => km(l.a, a.p) < 12 && km(l.b, b.p) < 12) ?? legs.find((l) => km(l.a, a.p) < 70 && km(l.b, b.p) < 70 && km(l.a, l.b) > 60 && l.t1 >= a.t - 36e5 && l.t0 <= b.t + 864e5); if (leg) { const pts = smooth([a.p, ...leg.pts.filter((q) => km(q, a.p) > 6 && km(q, b.p) > 6), b.p], 14); return { by: leg.by, pts, km: length(pts), known: true, t0: leg.t0, t1: leg.t1 }; }
  const t = trail.filter((x) => x[2] > a.to - 6e5 && x[2] < b.t + 6e5).map((x) => [x[0], x[1]] as LL), d = km(a.p, b.p); let gap = 0; const all: LL[] = [a.p, ...t, b.p]; for (let i = 1; i < all.length; i++) gap = Math.max(gap, km(all[i - 1], all[i]));
  if (t.length >= 3 && gap < Math.max(1.2, d * 0.35)) { const pts = smooth(thin(all, 0.03), 4); return { by: 'foot', pts, km: length(pts), known: true }; } return { by: d < 0.25 ? 'foot' : 'hop', pts: [a.p, b.p], km: d, known: d < 0.25 };
}
const legsOf = (T: Trip, live: Record<string, Live>, day?: string) => [...myFlights(T).filter((f) => !f.whose && f.dep).map((f) => { const l = live[keyOf(f)]; return { by: 'plane' as By, a: [f.from.lat, f.from.lon] as LL, b: [f.to.lat, f.to.lon] as LL, an: f.from.name, bn: f.to.name, pts: [] as LL[], t0: depTime(f, l)!, t1: arrTime(f, l), date: f.date }; }), ...trains(T).filter((r) => r.dep).map((r) => ({ by: 'train' as By, a: [r.from.lat, r.from.lon] as LL, b: [r.to.lat, r.to.lon] as LL, an: r.from.name, bn: r.to.name, pts: r.line.slice(1, -1).map(([, x, y]) => [x, y] as LL), t0: Date.parse(r.dep!), t1: Date.parse(r.arr ?? r.dep!) + (r.arr ? 0 : 72e5), date: r.date }))].filter((l) => !day || l.date === day || dateIn(l.t1, T.tz) === day);
const inChina = (p: LL) => p[0] > 20 && p[0] < 32 && p[1] > 97 && p[1] < 106;
/** One day. Undefined when there's nothing to show on a map yet. */
export function dayOf(T: Trip, d: Notes, all: Photo[], date: string, now: number, live: Record<string, Live> = {}): Journey | undefined {
  const day = T.days.find((x) => x.date === date); if (!day) return; const ph = all.filter((p) => p.date === date && !p.out), ev = events(d, ph, date), st = stops(T, ev, day.city), sy = story(T, d, ph, date), top = sy.detour, trail = d.trail?.[date] ?? [];
  let h: Halt[] = st.map((s: Stop) => ({ p: s.p, t: s.from, to: s.to, name: s.kind === 'place' && /^\d+ km|somewhere/.test(s.name) ? '' : s.name, photos: s.photos, detour: !!top && s.from === top.from, quiet: s.kind !== 'place' && !s.photos.length }));
  for (const [id, t] of Object.entries(d.been)) { const i = idea(id); if (!i || dateIn(t, T.tz) !== date || h.some((x) => km(x.p, [i.lat, i.lon]) < 1.2)) continue; h.push({ p: [i.lat, i.lon], t, to: t, name: i.name, photos: [] }); }
  const legs = legsOf(T, live, date).filter((l) => l.t0 < now); for (const l of legs) for (const [p, t, n] of [[l.a, l.t0, l.an], [l.b, l.t1, l.bn]] as [LL, number, string][]) if (dateIn(t, T.tz) === date && !h.some((x) => km(x.p, p) < 2.5 && Math.abs(x.t - t) < 72e5)) h.push({ p, t, to: t, name: `${n} ${l.by === 'plane' ? 'airport' : 'station'}`, photos: [], quiet: true });
  if (!h.length) return; h.sort((a, b) => a.t - b.t); const seen = h.filter((x) => !x.quiet); if (!seen.length && !trail.length) return;
  h = h.filter((x, i) => !(i && x.quiet && h[i - 1].quiet && km(h[i - 1].p, x.p) < 3)); // landing and leaving from the same airport is one stop
  // Mornings start, and evenings end, where you slept. That comes from the booking, so it's only added when it's close by.
  const beds = stays(T).filter((s) => s.lat && s.lon), at = (x: string) => beds.find((s) => { const end = new Date(Date.parse(`${s.date}T00:00Z`) + s.nights * 864e5).toISOString().slice(0, 10); return s.date <= x && x < end; }), prev = at(new Date(Date.parse(`${date}T00:00Z`) - 864e5).toISOString().slice(0, 10)), tonight = at(date), near = (s: typeof prev, x: Halt) => s && km([s.lat!, s.lon!], x.p) < 90 && km([s.lat!, s.lon!], x.p) > 0.4;
  if (near(prev, h[0])) h.unshift({ p: [prev!.lat!, prev!.lon!], t: h[0].t - 27e5, to: h[0].t - 27e5, name: prev!.title, photos: [], quiet: true }); if (near(tonight, h.at(-1)!) && now > h.at(-1)!.to + 9e5) h.push({ p: [tonight!.lat!, tonight!.lon!], t: h.at(-1)!.to + 27e5, to: h.at(-1)!.to + 27e5, name: tonight!.title, photos: [], quiet: true });
  // Far-off legs (Australia, or the sea between) are the plane view's job.
  const home = seen.length ? inChina(seen[0].p) : inChina(h[0].p); h = h.filter((x) => inChina(x.p) === home && (home || km(x.p, h[0].p) < 60)); if (!h.length) return;
  const loose = ph.filter((p) => p.lat === undefined && !h.some((x) => x.photos.includes(p))); for (const p of loose) { const n = [...h].filter((x) => !x.quiet).sort((a, b) => Math.abs(a.t - p.t) - Math.abs(b.t - p.t))[0]; if (n && Math.min(Math.abs(n.t - p.t), Math.abs(n.to - p.t)) < 27e5) n.photos.push(p); }
  for (const m of (d.moments ?? []).filter((x) => x.date === date && x.text)) { const n = [...h].filter((x) => !x.quiet).sort((a, b) => Math.min(Math.abs(a.t - m.t), Math.abs(a.to - m.t)) - Math.min(Math.abs(b.t - m.t), Math.abs(b.to - m.t)))[0]; if (n && !n.say && Math.min(Math.abs(n.t - m.t), Math.abs(n.to - m.t)) < 54e5) n.say = m.text; }
  return finish(T, h, trail, legs, { key: date, date, title: day.title, sub: nice(date), unplaced: loose.length });
}
function finish(T: Trip, h: Halt[], trail: [number, number, number][], legs: Parameters<typeof link>[3], o: Pick<Journey, 'key' | 'date' | 'title' | 'sub' | 'unplaced'>, max = 15): Journey {
  const names = [...T.places.filter((x) => x.km < 20 || x.name === 'Erhai').map((x) => ({ n: x.name, p: [x.lat, x.lon] as LL, big: x.name === 'Erhai' })), ...SIGHTS.filter((s) => s.big && inChina([s.lat, s.lon])).map((s) => ({ n: s.n.replace(/^the (.)/, (_, c: string) => c.toUpperCase()), p: [s.lat, s.lon] as LL, big: true })).filter((s) => !T.places.some((x) => x.name === s.n))];
  // Everyone gets a photo before anyone gets four.
  const n = h.reduce((s, x) => s + x.photos.length, 0); let left = max; const want = h.map((x) => x.photos.length), take = h.map(() => 0); while (left > 0 && want.some((w, i) => take[i] < Math.min(w, h[i].detour ? 5 : 4))) for (let i = 0; i < h.length && left > 0; i++) if (take[i] < Math.min(want[i], h[i].detour ? 5 : 4)) { take[i]++; left--; }
  h = h.map((x, i) => ({ ...x, photos: choose(x.photos, take[i]) })); void T; const ways = h.slice(1).map((b, i) => link(h[i], b, trail, legs)); return { ...o, names, halts: h, ways, km: ways.reduce((s, w) => s + w.km, 0), photos: n, guessed: ways.some((w) => !w.known) };
}
/** The whole trip, city by city, from high up. */
export function tripOf(T: Trip, d: Notes, all: Photo[], now: number, live: Record<string, Live> = {}): Journey | undefined {
  const ph = all.filter((p) => !p.out), legs = legsOf(T, live).filter((l) => l.t0 < now), h: Halt[] = [], used = new Set<string>();
  for (const c of T.cities) { const a = Date.parse(c.arrive), b = Date.parse(c.leave); if (a > now) break; const p = ph.filter((x) => x.t >= a - 432e5 && x.t < b && x.city === c.id && !used.has(x.id)); p.forEach((x) => used.add(x.id)); h.push({ p: [PLACE[c.id].lat, PLACE[c.id].lon], t: a, to: b, name: PLACE[c.id].name, photos: p, big: true }); } if (h.length < 2 && !ph.length) return; const first = legs.find((l) => inChina(l.a) && l.t1 < Date.parse(T.cities[0].arrive) + 36e5); if (first) h.unshift({ p: first.a, t: first.t0, to: first.t0, name: first.an, photos: [], quiet: true, big: true }); if (!h.length) return;
  const j = finish(T, h, [], legs, { key: 'trip', title: d.book?.title?.trim() || 'The long way round', sub: 'The whole way', unplaced: 0 }, 16); j.ways.forEach((w, i) => { if (w.by === 'hop') { const a = h[i].name, b = h[i + 1].name, rail = trains(T).find((r) => a.startsWith(r.from.name.split(' ')[0]) && b.startsWith(r.to.name.split(' ')[0])); if (rail) { w.by = 'train'; w.pts = smooth([w.pts[0], ...rail.line.slice(1, -1).map(([, x, y]) => [x, y] as LL), w.pts[1]], 14); w.km = length(w.pts); w.known = true; } } }); j.km = j.ways.reduce((s, w) => s + w.km, 0); j.guessed = j.ways.some((w) => !w.known); return j;
}

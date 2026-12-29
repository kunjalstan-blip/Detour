// The plan against what actually happened. Reads photo times and places, never guesses, and says "somewhere" when it doesn't know.
import { IDEAS, idea, type Idea, type Mood } from '../content/ideas';
import type { CityId } from '../content/lines';
import { dateIn, minsIn, timeIn, zoned } from './clock';
import { bearing, km, type LL } from './geo';
import type { Photo } from './photos';
import { stay } from './can';
import { stays, type Trip } from './trip';
const MIN = 60000;
export interface Ev { t: number; p?: LL; photo?: Photo; walk?: boolean }
export interface Stop { p: LL; from: number; to: number; photos: Photo[]; kind: 'place' | 'bed' | 'way'; name: string; idea?: Idea }
export interface Story { date: string; plan: { i: Idea; done: boolean }[]; stops: Stop[]; /** The biggest thing nobody planned. */ detour?: Stop; gap?: { from: number; to: number; near?: string }; ask: string; kind: 'detour' | 'gap' | 'missed' | 'open' }
type Source = { been: Record<string, number>; trail?: Record<string, [number, number, number][]>; moments?: { t: number; date: string; lat?: number; lon?: number }[] };
const WAY = ['north', 'north-east', 'east', 'south-east', 'south', 'south-west', 'west', 'north-west'];
export const long = (ms: number) => { const m = Math.max(5, Math.round(ms / MIN / 5) * 5); return m < 60 ? `${m} minutes` : m < 90 ? 'an hour' + (m >= 70 ? ` and ${m - 60}` : '') : `${Math.floor(m / 60)}${m % 60 >= 25 ? '½' : ''} hours`; };
/** Everything with a time from one day, in order. */
export function events(d: Source, photos: Photo[], date: string): Ev[] {
  return [...photos.filter((x) => x.date === date && x.out !== 'you').map((x) => ({ t: x.t, p: x.lat !== undefined && x.lon !== undefined ? ([x.lat, x.lon] as LL) : undefined, photo: x })), ...(d.trail?.[date] ?? []).map(([a, b, t]) => ({ t, p: [a, b] as LL, walk: true })), ...(d.moments ?? []).filter((m) => m.date === date).map((m) => ({ t: m.t, p: m.lat !== undefined && m.lon !== undefined ? ([m.lat, m.lon] as LL) : undefined }))].sort((a, b) => a.t - b.t);
}
const reach = (i: Idea) => (i.far || i.mood === 'Outside' ? 1.6 : 0.8);
/** Ideas named after something you do, not somewhere you are. */
const DOING = new Set(['corridor', 'boat', 'indigo', 'wenbi', 'duck', 'cruise', 'silver', 'baba', 'hotpot', 'noodles', 'jinuo', 'tea', 'riverside', 'villages']);
function label(T: Trip, p: LL, city: CityId): Pick<Stop, 'name' | 'kind' | 'idea'> {
  const i = IDEAS.map((x) => ({ x, d: km(p, [x.lat, x.lon]) })).filter((x) => x.d <= reach(x.x)).sort((a, b) => a.d - b.d)[0]; const bed = stays(T).find((s) => s.lat && s.lon && km(p, [s.lat, s.lon]) < 0.35); if (bed && !(i && i.d < 0.1)) return { kind: 'bed', name: bed.title };
  const port = T.items.flatMap((x) => (x.kind === 'stay' ? [] : [x.from, x.to])).find((x) => km(p, [x.lat, x.lon]) < 1.8); if (port && !(i && i.d < 0.5)) return { kind: 'way', name: port.name };
  const n = T.places.map((x) => ({ x, d: km(p, [x.lat, x.lon]) })).filter((x) => x.d <= Math.min(x.x.km, 2.5)).sort((a, b) => a.d - b.d)[0]; if (i) return { kind: 'place', name: DOING.has(i.x.id) && n ? n.x.name : i.x.name, idea: i.x }; if (n) return { kind: 'place', name: n.x.name };
  const near = [...IDEAS.filter((x) => x.city === city).map((x) => ({ n: x.name, p: [x.lat, x.lon] as LL }))].sort((a, b) => km(p, a.p) - km(p, b.p))[0], d = near ? km(p, near.p) : 99; return { kind: 'place', name: near && d < 60 ? `${d < 10 ? Math.round(d) : Math.round(d / 5) * 5} km ${WAY[Math.round(bearing(near.p, p) / 45) % 8]} of ${near.n}` : 'somewhere new' };
}
/** Places you stayed put, from where the photos bunch together. */
export function stops(T: Trip, ev: Ev[], city: CityId): Stop[] {
  const raw: { p: LL; n: number; from: number; to: number; photos: Photo[] }[] = [];
  for (const e of ev) { if (!e.p) { const c = raw.at(-1); if (c && e.photo && e.t - c.to < 25 * MIN) { c.photos.push(e.photo); c.to = e.t; } continue; } const c = raw.at(-1); if (c && km(c.p, e.p) < 0.5) { c.p = [(c.p[0] * c.n + e.p[0]) / (c.n + 1), (c.p[1] * c.n + e.p[1]) / (c.n + 1)]; c.n++; c.to = e.t; if (e.photo) c.photos.push(e.photo); } else raw.push({ p: e.p, n: 1, from: e.t, to: e.t, photos: e.photo ? [e.photo] : [] }); }
  const out: Stop[] = []; for (const r of raw) { if (!r.photos.length && r.to - r.from < 24 * MIN) continue; // walking through isn't stopping
    const l = label(T, r.p, city), o = out.at(-1); if (o && o.name === l.name) { o.to = r.to; o.photos.push(...r.photos); } else out.push({ ...l, p: r.p, from: r.from, to: r.to, photos: r.photos }); } return out;
}
export function story(T: Trip, d: Source, photos: Photo[], date: string): Story {
  const day = T.days.find((x) => x.date === date), city = day?.city ?? 'home', tz = day?.tz ?? T.tz, ev = events(d, photos, date), st = stops(T, ev, city), went = (i: Idea) => (d.been[i.id] && dateIn(d.been[i.id], tz) === date) || st.some((s) => s.idea?.id === i.id || km(s.p, [i.lat, i.lon]) < reach(i)), plan = (T.loose?.[date] ?? []).flatMap((x) => { const i = idea(x); return i ? [{ i, done: !!went(i) }] : []; });
  const size = (s: Stop) => (s.to - s.from) / MIN + s.photos.length * 4, off = st.filter((s) => s.kind === 'place' && !plan.some((x) => x.i.id === s.idea?.id || km(s.p, [x.i.lat, x.i.lon]) < reach(x.i)) && (s.to - s.from >= 20 * MIN || s.photos.length >= 4)).sort((a, b) => size(b) - size(a))[0], missed = plan.filter((x) => !x.done).sort((a, b) => Number(b.i.mood === 'Outside') - Number(a.i.mood === 'Outside')), pics = ev.filter((e) => e.photo).length;
  const legs = T.items.flatMap((i) => (i.kind !== 'stay' && !i.whose && (i.dep || i.arr) ? [[Date.parse(i.dep ?? i.arr!) - 60 * MIN, Date.parse(i.arr ?? i.dep!) + 30 * MIN]] : [])), a0 = zoned(date, '08:00', tz), b0 = zoned(date, '21:30', tz), marks = ev.filter((e) => e.photo || !e.walk); let gap: Story['gap'];
  for (let i = 1; i < marks.length; i++) { const from = marks[i - 1].t, to = marks[i].t; if (to - from < 75 * MIN || to - from < (gap ? gap.to - gap.from : 0) || from < a0 || to > b0 || legs.some(([x, y]) => from < y && to > x)) continue; const p = marks[i - 1].p; gap = { from, to, near: p && label(T, p, city).name }; }
  const h = (t: number) => timeIn(t, tz), m0 = missed[0]?.i.name, base = { date, plan, stops: st, detour: off, gap };
  if (off) { const where = off.idea ? `at ${off.name}` : off.name === 'somewhere new' ? 'somewhere new' : /km/.test(off.name) ? `about ${off.name}` : `in ${off.name}`, spent = off.to - off.from >= 20 * MIN ? `spent ${long(off.to - off.from)} ${where}` : `took ${off.photos.length} photos ${where}`; return { ...base, kind: 'detour', ask: m0 ? `You meant to do ${m0}. You ${spent} instead. What happened?` : `Nobody planned it, but you ${spent}. What was it?` }; }
  if (gap && pics > 2) return { ...base, kind: 'gap', ask: `No photos from ${h(gap.from)} to ${h(gap.to)}${gap.near ? `, after ${gap.near}` : ''}. What happened?` };
  if (m0 && st.some((s) => s.kind === 'place')) return { ...base, kind: 'missed', ask: `${m0} didn’t happen. What did?` };
  return { ...base, kind: 'open', ask: 'What happened today that no photo shows?' };
}
/** The one worth ending on. */
export const biggest = (l: Story[]) => l.filter((s) => s.detour).sort((a, b) => b.detour!.to - b.detour!.from + b.detour!.photos.length * 4 * MIN - (a.detour!.to - a.detour!.from) - a.detour!.photos.length * 4 * MIN)[0];
export interface Learnt { n: number; like: Partial<Record<Mood, number>>; best: Partial<Record<Mood, { id: string; ms: number }>> }
/** What you linger over, compared with how long such places usually take. Needs a few stops before it says anything. */
export function learn(T: Trip, d: Source, photos: Photo[]): Learnt {
  const by: Partial<Record<Mood, number[]>> = {}, best: Learnt['best'] = {}; let n = 0, sum = 0;
  for (const x of T.days) for (const s of stops(T, events(d, photos, x.date), x.city)) { if (!s.idea || s.photos.length < 2) continue; const k = Math.min(2.5, (s.to - s.from) / MIN / stay(s.idea)); (by[s.idea.mood] ??= []).push(k); n++; sum += k; const b = best[s.idea.mood]; if (!b || s.to - s.from > b.ms) best[s.idea.mood] = { id: s.idea.id, ms: s.to - s.from }; }
  const like: Learnt['like'] = {}; if (n >= 4) { const mean = sum / n || 1; for (const [m, l] of Object.entries(by) as [Mood, number[]][]) if (l.length >= 2) like[m] = Math.max(-5, Math.min(8, Math.round(((l.reduce((a, b) => a + b) / l.length - mean) / mean) * 9))); } return { n, like, best };
}
export { minsIn };

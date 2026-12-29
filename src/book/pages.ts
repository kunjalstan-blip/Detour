// Turns a diary and a pile of photos into a book. Pure: no drawing, no guessing, only what really happened.
import { IDEAS, type Idea } from '../content/ideas';
import { PLACE, type CityId } from '../content/lines';
import { dateIn } from '../lib/clock';
import { km } from '../lib/geo';
import type { Photo } from '../lib/photos';
import { myFlights, trains, type Trip } from '../lib/trip';
import { biggest, story, type Story } from '../lib/detours';
export interface Moment { id: string; t: number; date: string; city: CityId; text?: string; feel?: string; place?: string; lat?: number; lon?: number; voice?: string; photo?: string }
export interface Notes { nights: Record<string, { photo?: string; bite?: string; funny?: string; voice?: string; q?: string; a?: string }>; trail?: Record<string, [number, number, number][]>; been: Record<string, number>; moments?: Moment[]; book?: { title?: string; v?: Record<string, number>; cap?: Record<string, string> }; landed?: Record<string, number> }
export type Kind = 'cover' | 'title' | 'map' | 'city' | 'day' | 'story' | 'photos' | 'scraps' | 'stamps' | 'numbers' | 'end' | 'blank';
export interface Page { key: string; k: Kind; city: CityId; v: number; photos: Photo[]; date?: string; title?: string; sub?: string; quote?: string; bite?: string; moments?: Moment[]; stamps?: { i: Idea; t: number }[]; stats?: [string, string][]; story?: Story; caps: Record<string, string>; n: number }
const nice = (d: string) => new Date(`${d}T12:00:00Z`).toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
/** Best first: ones you starred, then sharp ones, spread through the day rather than five of the same view. */
export function choose(p: Photo[], max: number): Photo[] {
  const l = p.filter((x) => !x.out).sort((a, b) => Number(!!b.star) - Number(!!a.star) || Math.min(b.sharp, 40) - Math.min(a.sharp, 40)), out: Photo[] = [];
  for (const gap of [40, 12, 3, 0]) for (const x of l) { if (out.length >= max) break; if (!out.includes(x) && out.every((o) => Math.abs(o.t - x.t) >= gap * 60000)) out.push(x); }
  return out.sort((a, b) => a.t - b.t);
}
/** Group photos so shapes sit well together: mostly threes, fours and twos, never one lonely leftover. */
export function group(p: Photo[]): Photo[][] {
  const out: Photo[][] = []; let l = [...p]; const pat = [3, 2, 4, 1]; let i = 0;
  while (l.length) { let n = Math.min(pat[i++ % 4], l.length); if (l.length - n === 1 && l.length <= 4) n = l.length; out.push(l.slice(0, n)); l = l.slice(n); }
  return out;
}
export function build(T: Trip, d: Notes, all: Photo[], t = Date.now()): Page[] {
  const vs = d.book?.v ?? {}, caps = d.book?.cap ?? {}, out: Page[] = [], add = (p: Partial<Page> & { key: string; k: Kind }) => { out.push({ city: 'home', photos: [], caps, n: 0, ...p, v: vs[p.key] ?? p.v ?? 0 }); };
  const ph = all.filter((p) => !p.out), days = T.days, on = (x: string) => ph.filter((p) => p.date === x), ms = d.moments ?? [], full = days.filter((x) => on(x.date).length || d.nights[x.date] || ms.some((m) => m.date === x.date));
  const year = T.days[0].date.slice(0, 4), star = choose(ph, 1)[0], title = d.book?.title?.trim() || 'The long way round';
  add({ key: 'cover', k: 'cover', title, sub: `Yunnan and Chengdu, January ${year}`, photos: star ? [star] : [], city: star?.city ?? 'dali' });
  add({ key: 'title', k: 'title', title, sub: `Yunnan and Chengdu, January ${year}` });
  add({ key: 'map', k: 'map', title: 'How we got there' });
  const pre = ms.filter((m) => m.date < T.days[0].date).sort((a, b) => a.t - b.t); for (let i = 0; i < pre.length; i += 4) add({ key: `pre-${i}`, k: 'scraps', city: 'home', sub: 'Before we left', moments: pre.slice(i, i + 4), photos: ph.filter((q) => pre.slice(i, i + 4).some((z) => z.photo === q.id)) });
  let was = '' as CityId | '';
  let nth = 0, sheet = 0;
  for (const x of full) {
    const p = on(x.date), n = d.nights[x.date], m = ms.filter((q) => q.date === x.date).sort((a, b) => a.t - b.t);
    if (x.city !== was && x.city !== 'home' && x.city !== 'sky') { const visit = out.filter((q) => q.k === 'city' && q.city === x.city).length; add({ key: `city-${x.city}-${visit}`, k: 'city', city: x.city, title: PLACE[x.city].name, sub: visit ? 'Back again' : '' }); } was = x.city;
    const hero = p.find((q) => q.id === n?.photo) ?? choose(p, 1)[0], rest = choose(p.filter((q) => q.id !== hero?.id), 18);
    add({ key: `day-${x.date}`, k: 'day', city: x.city, date: x.date, title: x.title, sub: nice(x.date), v: nth++, photos: hero ? [hero] : [] });
    const sy = story(T, d, all, x.date); if (sy.detour || n?.a) add({ key: `st-${x.date}`, k: 'story', city: x.city, date: x.date, sub: nice(x.date), story: sy, quote: n?.a, title: n?.q ?? sy.ask, photos: sy.detour?.photos[0] ? [choose(sy.detour.photos, 1)[0] ?? sy.detour.photos[0]] : [] });
    const g = group(rest), words = !!(n?.funny || n?.bite || m.length), at = Math.ceil(g.length / 2);
    g.forEach((q, i) => { if (words && i === at) scraps(); add({ key: `ph-${x.date}-${i}`, k: 'photos', city: x.city, date: x.date, photos: q, v: [0, 1, 0, 2, 1][sheet++ % 5] }); }); if (words && at >= g.length) scraps();
    function scraps() { for (let i = 0, j = 0; i === 0 || i < m.length; i += 4, j++) add({ key: `sc-${x.date}-${j}`, k: 'scraps', city: x.city, date: x.date, sub: nice(x.date), quote: j ? undefined : n?.funny, bite: j ? undefined : n?.bite, moments: m.slice(i, i + 4), photos: ph.filter((q) => m.slice(i, i + 4).some((z) => z.photo === q.id)) }); }
  }
  const been = Object.entries(d.been).map(([id, t]) => ({ i: IDEAS.find((q) => q.id === id)!, t })).filter((q) => q.i).sort((a, b) => a.t - b.t);
  for (let i = 0; i < been.length; i += 9) add({ key: `stamps-${i}`, k: 'stamps', city: 'home', title: i ? '' : 'Places that stamped us', stamps: been.slice(i, i + 9) });
  const st = numbers(T, d, ph, t); if (ph.length || been.length) add({ key: 'numbers', k: 'numbers', city: 'sky', title: 'In numbers', stats: st });
  add({ key: 'end', k: 'end', title: 'Same time next year?', city: 'home', photos: ph.length ? [ph.at(-1)!] : [] });
  return out.map((p, i) => ({ ...p, n: i }));
}
/** Printers want pages in fours, so a printed copy gets a page or two to write on. */
export function forPrint(p: Page[]): Page[] { const out = [...p]; while (out.length % 4) out.splice(out.length - 1, 0, { key: `blank-${out.length}`, k: 'blank', city: 'home', photos: [], caps: {}, v: 0, n: out.length }); return out; }
/** Only things we can count. */
export function numbers(T: Trip, d: Notes, ph: Photo[], t = Date.now()): [string, string][] {
  const fl = myFlights(T).filter((f) => !f.whose && Date.parse(f.arr) < t), air = fl.reduce((s, f) => s + km([f.from.lat, f.from.lon], [f.to.lat, f.to.lon]), 0), rail = trains(T).filter((r) => Date.parse(r.arr ?? `${r.date}T23:00:00+08:00`) < t).reduce((s, r) => s + r.line.slice(1).reduce((q, p, i) => q + km([r.line[i][1], r.line[i][2]], [p[1], p[2]]), 0), 0), days = new Set(ph.map((p) => p.date)).size, by: Record<string, number> = {};
  for (const p of ph) if (p.place) by[p.place] = (by[p.place] ?? 0) + 1; const top = Object.entries(by).sort((a, b) => b[1] - a[1])[0], early = [...ph].filter((p) => p.hm >= '04:00').sort((a, b) => a.hm.localeCompare(b.hm))[0], late = [...ph].sort((a, b) => ((b.hm < '04:00' ? '3' : '') + b.hm).localeCompare((a.hm < '04:00' ? '3' : '') + a.hm))[0], voices = Object.values(d.nights).filter((n) => n.voice).length + (d.moments ?? []).filter((m) => m.voice).length;
  return ([[Math.round(air).toLocaleString('en-GB'), 'km in the air'], [Math.round(rail).toLocaleString('en-GB'), 'km by train'], [String(ph.length), ph.length === 1 ? 'photo kept' : 'photos kept'], [String(Object.keys(d.been).length), Object.keys(d.been).length === 1 ? 'place ticked off' : 'places ticked off'], days ? [String(days), days === 1 ? 'day with proof' : 'days with proof'] : null, top && top[1] > 2 && top[1] < ph.length ? [String(top[1]), `photos of ${top[0]}`] : null, early ? [early.hm, 'earliest photo'] : null, late && late !== early ? [late.hm, 'latest photo'] : null, d.moments?.length ? [String(d.moments.length), d.moments.length === 1 ? 'moment caught' : 'moments caught'] : null, voices ? [String(voices), voices === 1 ? 'voice saved' : 'voices saved'] : null].filter(Boolean) as [string, string][]).filter((x) => x[0] !== '0').slice(0, 8);
}
/** Every day's story, and the biggest departure from the plan. */
export const topDetour = (T: Trip, d: Notes, ph: Photo[]) => biggest(T.days.map((x) => story(T, d, ph, x.date)));
export { dateIn };

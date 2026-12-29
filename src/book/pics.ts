// Photos for painting: quick copies for the screen, originals for the printer.
import * as db from '../lib/db';
import type { Photo } from '../lib/photos';
import { pic } from '../content/pics';
import { PLACE, type CityId } from '../content/lines';
import type { Trip } from '../lib/trip';
import type { LL } from '../lib/geo';
import type { Img } from './paint';
const kept = new Map<string, Img>(), going = new Map<string, Promise<Img | undefined>>();
const decode = async (b: Blob | string) => { const u = typeof b === 'string' ? b : URL.createObjectURL(b); try { const i = new Image(); i.src = u; await i.decode(); return i as unknown as Img; } finally { if (typeof b !== 'string') setTimeout(() => URL.revokeObjectURL(u), 4000); } };
export const have = (id: string) => kept.get(id);
export function load(id: string): Promise<Img | undefined> {
  const k = kept.get(id); if (k) return Promise.resolve(k); const g = going.get(id); if (g) return g;
  const p = (async () => { try { const b = id.startsWith('pic:') ? pic(id.slice(4)) : __PV__ ? pic(id) : await db.get<Blob>('blobs', `t:${id}`); if (!b) return; const i = await decode(b); kept.set(id, i); if (kept.size > 90) kept.delete(kept.keys().next().value!); return i; } catch { return; } finally { going.delete(id); } })(); going.set(id, p); return p;
}
/** The untouched original, for printing. Falls back to the quick copy. */
export async function original(id: string): Promise<Img | undefined> { try { const b = __PV__ ? undefined : await db.get<Blob>('blobs', `o:${id}`); if (b && !b.type.startsWith('video/') && !/quicktime|mp4/.test(b.type)) return await decode(b); } catch { /* use the copy */ } return load(id); }
/** Photos in the diary, or sample ones in the preview. */
export async function allPhotos(T: Trip): Promise<Photo[]> {
  if (__PV__) return Promise.all(__PV__.photos.map(async (x, n) => { const i = (await load(x.pic))!; return { id: x.pic, name: x.pic, t: Date.parse(`${x.date}T${x.hm}:00+08:00`), date: x.date, hm: x.hm, city: T.days.find((d) => d.date === x.date)?.city ?? 'home', place: x.place || undefined, w: i.width, h: i.height, sharp: 10 + (n % 5), hash: '', size: 1, timeFrom: 'photo' as const, lat: x.lat, lon: x.lon, clip: x.clip }; }));
  return db.all<Photo>('photos').then((x) => x.sort((a, b) => a.t - b.t));
}
export const fonts = () => Promise.all([document.fonts.load('400 40px Hand'), document.fonts.load('800 40px Archivo'), document.fonts.load('400 40px Huangyou', '昆明大理西双版纳成都天空出发')]).catch(() => {});
export function wayOf(T: Trip) { const seen = new Set<CityId>(), stops: { n: string; p: LL; c: CityId }[] = [], legs: { a: LL; b: LL; rail: boolean }[] = [], at = (c: CityId): LL => [PLACE[c].lat, PLACE[c].lon]; T.cities.forEach((c, i) => { if (!seen.has(c.id)) { seen.add(c.id); stops.push({ n: PLACE[c.id].name, p: at(c.id), c: c.id }); } const n = T.cities[i + 1]; if (n) legs.push({ a: at(c.id), b: at(n.id), rail: T.items.some((x) => x.kind === 'train' && Date.parse(`${x.date}T12:00:00+08:00`) > Date.parse(c.leave) - 864e5 && Date.parse(`${x.date}T12:00:00+08:00`) < Date.parse(n.arrive) + 432e5 && (x.arr ?? x.date) >= c.leave.slice(0, 10)) }); }); if (!seen.has('chengdu')) return { stops, legs }; const f = T.cities[0]; if (f.id === 'kunming') legs.unshift({ a: at('chengdu'), b: at('kunming'), rail: false }); return { stops, legs }; }

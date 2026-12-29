import exifr from 'exifr/dist/lite.esm.mjs';
import * as db from './db';
import type { Trip } from './trip';
import type { CityId } from '../content/lines';
import { dateIn, timeIn } from './clock';
import { km } from './geo';
import { shotInfo, still } from './clip';

export interface Photo { id: string; name: string; t: number; date: string; hm: string; city: CityId; place?: string; lat?: number; lon?: number; w: number; h: number; sharp: number; hash: string; size: number; out?: 'blurry' | 'duplicate' | 'you'; star?: boolean; timeFrom: 'photo' | 'file'; /** Seconds, if it's a video. */ clip?: number }
const uid = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);

export function hamming(a: string, b: string) { let n = 0; for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++; return n; }

/** Difference hash (64 bits) and Laplacian variance, from a small grey copy. */
export function measure(px: Uint8ClampedArray, w: number, h: number) {
  const g = new Float32Array(w * h);
  for (let i = 0; i < g.length; i++) g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
  let s = 0, s2 = 0, n = 0, m = 0;
  for (let y = 1; y < h - 1; y++) for (let x = 1; x < w - 1; x++) {
    const i = y * w + x, l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - w] - g[i + w];
    s += l; s2 += l * l; n++;
  }
  for (const v of g) m += v;
  m /= g.length; let c = 0; for (const v of g) c += (v - m) ** 2; c /= g.length;
  const lap = s2 / n - (s / n) ** 2;
  let hash = '';
  const at = (cx: number, cy: number) => { let t = 0, k = 0; const x0 = Math.floor((cx * w) / 9), x1 = Math.max(x0 + 1, Math.floor(((cx + 1) * w) / 9)), y0 = Math.floor((cy * h) / 8), y1 = Math.max(y0 + 1, Math.floor(((cy + 1) * h) / 8)); for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) { t += g[y * w + x]; k++; } return t / k; };
  for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) hash += at(x, y) > at(x + 1, y) ? '1' : '0';
  // Relative to contrast, so a foggy lake isn't called blurry just for being pale.
  return { sharp: Math.round((lap / Math.max(60, c)) * 1000) / 10, hash };
}
export const BLURRY = 1.2;

async function draw(file: Blob, max: number): Promise<{ c: HTMLCanvasElement; w: number; h: number }> {
  const url = URL.createObjectURL(file);
  try {
    const im = new Image(); im.src = url; await im.decode();
    const w = im.naturalWidth, h = im.naturalHeight, k = Math.min(1, max / Math.max(w, h));
    const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k));
    c.getContext('2d')!.drawImage(im, 0, 0, c.width, c.height);
    return { c, w, h };
  } finally { URL.revokeObjectURL(url); }
}
const toBlob = (c: HTMLCanvasElement, q = 0.82) => new Promise<Blob>((r, j) => c.toBlob((b) => (b ? r(b) : j(new Error('encode'))), 'image/jpeg', q));

function locateDay(t: Trip, date: string, lat?: number, lon?: number) {
  let place: string | undefined, city: CityId | undefined;
  if (lat !== undefined && lon !== undefined) {
    const p = t.places.map((x) => ({ x, d: km([x.lat, x.lon], [lat, lon]) })).filter((y) => y.d <= y.x.km).sort((a, b) => a.d / a.x.km - b.d / b.x.km)[0];
    if (p) { place = p.x.name; city = p.x.city; }
  }
  // No location in the photo: the day still says which town, but never guess the spot.
  return { place, city: city ?? t.days.find((d) => d.date === date)?.city ?? 'home' };
}

export interface Imported { added: Photo[]; skipped: { name: string; why: string }[] }
export async function importPhotos(files: File[], t: Trip, tick: (n: number) => void): Promise<Imported> {
  const have = await db.all<Photo>('photos'), out: Imported = { added: [], skipped: [] };
  let i = 0;
  for (const f of files) {
    tick(i++);
    try {
      if (f.type.startsWith('video/') || /\.(mov|mp4|m4v)$/i.test(f.name)) { await addClip(f, t, have, out); continue; }
      const ex = await exifr.parse(f, { exif: true, gps: true, reviveValues: false }).catch(() => undefined) as (Record<string, string> & { latitude?: number; longitude?: number }) | undefined;
      const gps = Number.isFinite(ex?.latitude) && Number.isFinite(ex?.longitude) ? { latitude: ex!.latitude!, longitude: ex!.longitude! } : undefined;
      const m = /^(\d{4}):(\d\d):(\d\d) (\d\d):(\d\d):(\d\d)/.exec(ex?.DateTimeOriginal ?? ex?.CreateDate ?? '');
      let date: string, hm: string, ts: number;
      if (m) { date = `${m[1]}-${m[2]}-${m[3]}`; hm = `${m[4]}:${m[5]}`; ts = Date.parse(`${date}T${hm}:${m[6]}${ex?.OffsetTimeOriginal ?? '+08:00'}`); }
      else { ts = f.lastModified; date = dateIn(ts, t.tz); hm = new Date(ts + 8 * 3600000).toISOString().slice(11, 16); }
      if (date < t.photos.from || date > t.photos.to) { out.skipped.push({ name: f.name, why: 'not from the trip' }); continue; }
      if (have.some((p) => p.name === f.name && p.size === f.size && p.date === date)) { out.skipped.push({ name: f.name, why: 'already here' }); continue; }
      const small = await draw(f, 256), ctx = small.c.getContext('2d')!, q = measure(ctx.getImageData(0, 0, small.c.width, small.c.height).data, small.c.width, small.c.height);
      const thumb = await toBlob((await draw(f, 1100)).c);
      const p: Photo = { id: uid(), name: f.name, t: ts, date, hm, ...locateDay(t, date, gps?.latitude, gps?.longitude), lat: gps?.latitude, lon: gps?.longitude, w: small.w, h: small.h, ...q, size: f.size, timeFrom: m ? 'photo' : 'file' };
      if (q.sharp < BLURRY) p.out = 'blurry';
      const twin = have.find((x) => !x.out && !x.clip && Math.abs(x.t - ts) < 10 * 60000 && hamming(x.hash, q.hash) <= 7);
      if (twin && !p.out) { const loser = q.sharp > twin.sharp * 1.05 && !twin.star ? twin : p; loser.out = 'duplicate'; if (loser === twin) await db.put('photos', twin); }
      await db.put('blobs', f, `o:${p.id}`); // the original, untouched, for 300 dpi printing later
      await db.put('blobs', thumb, `t:${p.id}`);
      await db.put('photos', p); have.push(p); out.added.push(p);
    } catch (e) { out.skipped.push({ name: f.name, why: (e as Error)?.name === 'QuotaExceededError' ? 'phone storage is full' : 'couldn’t be read' }); }
  }
  tick(files.length);
  return out;
}
async function addClip(f: File, t: Trip, have: Photo[], out: Imported) {
  const i = await shotInfo(f).catch(() => ({}) as Awaited<ReturnType<typeof shotInfo>>), ts = i.t ?? f.lastModified, date = i.date ?? dateIn(ts, t.tz), hm = i.hm ?? timeIn(ts, t.tz);
  if (date < t.photos.from || date > t.photos.to) { out.skipped.push({ name: f.name, why: 'not from the trip' }); return; } if (have.some((p) => p.name === f.name && p.size === f.size && p.date === date)) { out.skipped.push({ name: f.name, why: 'already here' }); return; }
  const s = await still(f, 1100), sm = document.createElement('canvas'); sm.width = 128; sm.height = Math.max(8, Math.round((128 * s.h) / s.w)); const g = sm.getContext('2d')!; g.drawImage(s.c, 0, 0, sm.width, sm.height); const q = measure(g.getImageData(0, 0, sm.width, sm.height).data, sm.width, sm.height);
  const p: Photo = { id: uid(), name: f.name, t: ts, date, hm, ...locateDay(t, date, i.lat, i.lon), lat: i.lat, lon: i.lon, w: s.w, h: s.h, ...q, size: f.size, timeFrom: i.t ? 'photo' : 'file', clip: Math.max(1, Math.round(i.dur ?? s.dur ?? 1)) };
  await db.put('blobs', f, `o:${p.id}`); await db.put('blobs', await toBlob(s.c), `t:${p.id}`); await db.put('photos', p); have.push(p); out.added.push(p);
}
const urls = new Map<string, string>();
export async function photoUrl(id: string) {
  const u = urls.get(id); if (u) return u;
  const b = await db.get<Blob>('blobs', `t:${id}`); if (!b) return '';
  const n = URL.createObjectURL(b); urls.set(id, n); return n;
}

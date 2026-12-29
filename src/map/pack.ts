// The map pictures: satellite photographs and mountain heights, kept on the phone once fetched.
import { unzlibSync } from 'fflate';
export type Box = [w: number, s: number, e: number, n: number];
export interface Info { box: Box; px: [number, number]; h: [number, number]; range: [number, number] }
export interface Area extends Info { id: string; img: string; z: Float32Array }
const BASE = './maps/', CACHE = 'maps-1', LS = { list: undefined as Promise<Record<string, Info>> | undefined }, got = new Map<string, Promise<Area>>();
async function grab(f: string): Promise<Response> {
  const u = BASE + f; try { const c = await caches.open(CACHE), h = await c.match(u); if (h) return h; const r = await fetch(u); if (!r.ok) throw new Error(`${r.status}`); await c.put(u, r.clone()).catch(() => {}); return r; } catch (e) { if (e instanceof Error && /^\d+$/.test(e.message)) throw e; const r = await fetch(u); if (!r.ok) throw new Error(`${r.status}`); return r; }
}
/** The list is asked for fresh, so new maps are noticed; the kept one does when there's no connection. */
async function fresh(): Promise<Response> { const u = `${BASE}maps.json`, kept = await caches.open(CACHE).then((c) => c.match(u)).catch(() => undefined); try { const r = await fetch(u, { cache: 'no-cache', signal: AbortSignal.timeout(kept ? 1500 : 9000) }); if (!r.ok) throw new Error('no'); await caches.open(CACHE).then((c) => c.put(u, r.clone())).catch(() => {}); return r; } catch { return kept ?? grab('maps.json'); } }
export const list = () => (LS.list ??= fresh().then((r) => r.json() as Promise<Record<string, Info>>).catch((e) => { LS.list = undefined; throw e; }));
/** Heights are stored as half-metres, each the change from its neighbour, high and low bytes apart so they squeeze small. */
export function heights(b: Uint8Array, w: number, h: number): Float32Array { const u = unzlibSync(b), n = w * h, o = new Float32Array(n); for (let y = 0; y < h; y++) { let v = 0; for (let x = 0; x < w; x++) { const i = y * w + x; v = ((v + u[i] + (u[n + i] << 8)) << 16) >> 16; o[i] = v / 2; } } return o; }
export function area(id: string): Promise<Area> {
  const g = got.get(id); if (g) return g; const p = (async () => { const l = (await list())[id]; if (!l) throw new Error('no such map'); const [i, h] = await Promise.all([grab(`${id}.webp`).then((r) => r.blob()), grab(`${id}.hgt`).then((r) => r.arrayBuffer())]); return { ...l, id, img: URL.createObjectURL(i), z: heights(new Uint8Array(h), l.h[0], l.h[1]) }; })(); got.set(id, p); p.catch(() => got.delete(id)); return p;
}
export const inBox = (b: Box, la: number, lo: number, m = 0) => lo > b[0] + m && lo < b[2] - m && la > b[1] + m && la < b[3] - m;
/** Height in metres, smoothly between samples. */
export function heightAt(a: Area, la: number, lo: number): number { const [w, s, e, n] = a.box, [W, H] = a.h, x = Math.max(0, Math.min(W - 1.001, ((lo - w) / (e - w)) * W - 0.5)), y = Math.max(0, Math.min(H - 1.001, ((n - la) / (n - s)) * H - 0.5)), i = Math.floor(x), j = Math.floor(y), u = x - i, v = y - j, k = j * W + i, z = a.z; return (z[k] * (1 - u) + z[k + 1] * u) * (1 - v) + (z[k + W] * (1 - u) + z[k + W + 1] * u) * v; }
/** Fetch every map for later, one at a time, while there's a connection. Says how it's going. */
export async function fetchAll(tick: (done: number, of: number) => void): Promise<void> { const l = Object.keys(await list()); let n = 0; tick(0, l.length); for (const id of l) { await grab(`${id}.webp`).then((r) => r.blob()); await grab(`${id}.hgt`).then((r) => r.blob()); tick(++n, l.length); } }
export async function ready(): Promise<boolean> { try { const c = await caches.open(CACHE), l = Object.keys(await list()); for (const id of l) if (!(await c.match(`${BASE}${id}.webp`)) || !(await c.match(`${BASE}${id}.hgt`))) return false; return true; } catch { return false; } }

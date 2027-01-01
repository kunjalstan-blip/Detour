// Where the phone is, without leaving the GPS running. It looks, gets a good answer, switches the GPS off, and looks again when it's worth it.
import { km } from './geo';
/** Why anyone wants to know. Walking is the only one that keeps the GPS on. */
export type Need = 'walk' | 'rail' | 'sky' | 'near' | 'rest';
const ORDER: Need[] = ['walk', 'rail', 'sky', 'near', 'rest'], S = 1000;
/** Seconds to wait before the next look. `still`: looks in a row that found you in the same place. `miss`: looks in a row that found nothing. */
export function gap(n: Need, o: { still: number; miss: number; idle: number; saver?: boolean }): number {
  if (n === 'walk' && o.still < 8) return 0;
  const at = (l: number[], i: number) => l[Math.min(i, l.length - 1)];
  const s = o.miss ? at(n === 'rest' ? [240, 600] : [45, 90, 180, 300], o.miss - 1) : n === 'walk' ? 25 : n === 'rail' ? 20 : n === 'sky' ? 60 : n === 'near' ? Math.max(at([12, 20, 40, 75, 120, 180], o.still), o.idle > 120 * S ? 60 : 0) : 300;
  return s * (o.saver ? 2 : 1);
}
/** Longest to leave the GPS on for one look, and how good an answer has to be to stop early. */
const LOOK: Record<Need, [number, number]> = { walk: [1e9, 0], rail: [14 * S, 60], sky: [25 * S, 400], near: [14 * S, 25], rest: [12 * S, 80] };
export interface Opt { hit: (p: GeolocationPosition) => void; fail: (e: GeolocationPositionError) => void; idle: () => number; saver: () => boolean }
/** GPS seconds used since the app opened, and how many looks. Shown nowhere; for testing. */
export const used = { on: 0, looks: 0 };
export function follower(o: Opt) {
  const needs = new Map<symbol, Need>(); let run = false, id = 0, off = 0, next = 0, t0 = 0, still = 0, miss = 0, last: [number, number] | undefined, got = false, lastAt = 0, looked: Need = 'rest';
  const need = (): Need => ORDER.find((x) => [...needs.values()].includes(x)) ?? 'rest';
  const stop = () => { if (id) { navigator.geolocation.clearWatch(id); used.on += Date.now() - t0; } id = 0; clearTimeout(off); };
  const done = () => { stop(); if (!run) return; clearTimeout(next); if (!got) { miss++; o.fail({ code: 3 } as GeolocationPositionError); } const g = gap(need(), { still, miss, idle: o.idle(), saver: o.saver() }); next = window.setTimeout(look, Math.max(g, 1) * S); };
  function look() {
    clearTimeout(next); if (!run || id) return; const w = (looked = need()), n = w === 'walk' && still >= 8 ? 'near' : w, [max, good] = LOOK[n]; got = false; t0 = Date.now(); used.looks++; let best = 1e9, moved = false;
    id = navigator.geolocation.watchPosition((p) => {
      if (n === 'walk' && got && Date.now() - lastAt < 2000) return;
      const c = p.coords, here: [number, number] = [c.latitude, c.longitude]; if (!got) { got = true; miss = 0; } lastAt = Date.now(); o.hit(p); best = Math.min(best, c.accuracy);
      const far = last ? km(last, here) * 1000 : 1e9; if (far > Math.max(20, Math.min(60, c.accuracy))) { last = here; moved = true; still = 0; }
      if (n === 'walk') { if (!moved && Date.now() - t0 > 30 * S) { still++; t0 += 30 * S; used.on += 30 * S; if (still >= 8) done(); } else if (moved) { moved = false; used.on += Date.now() - t0; t0 = Date.now(); } return; }
      if (c.accuracy <= good && (n !== 'sky' || c.speed != null) && (n !== 'rail' || c.speed != null)) { if (!moved) still++; done(); }
    }, (e) => { o.fail(e); if (e.code === 1) { stop(); miss = 9; clearTimeout(next); } }, { enableHighAccuracy: true, maximumAge: 4000, timeout: 30000 });
    if (n !== 'walk') off = window.setTimeout(() => { if (got && !moved) still++; done(); }, max);
  }
  return {
    /** Ask for more or less of it. Returns how to stop asking. */
    want(n: Need) { const k = Symbol(), was = need(); needs.set(k, n); if (run && ORDER.indexOf(need()) < ORDER.indexOf(was)) { if (id && ORDER.indexOf(looked) > ORDER.indexOf(need())) stop(); still = 0; miss = 0; look(); } return () => { needs.delete(k); if (run && looked === 'walk' && need() !== 'walk') done(); }; },
    asked: () => needs.size > 0 && ORDER.indexOf(need()) < 3,
    start() { if (run) return; run = true; still = 0; miss = 0; look(); },
    stop() { run = false; stop(); clearTimeout(next); },
    /** Look right now, if it hasn't just. */
    now(force = false) { if (run && !id && (force || Date.now() - lastAt > 15 * S)) { still = 0; miss = 0; look(); } },
    running: () => run,
  };
}

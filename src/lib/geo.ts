export type LL = [lat: number, lon: number];
const R = 6371, rad = Math.PI / 180;
export function km(a: LL, b: LL) {
  const s = Math.sin(((b[0] - a[0]) * rad) / 2) ** 2 + Math.cos(a[0] * rad) * Math.cos(b[0] * rad) * Math.sin(((b[1] - a[1]) * rad) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}
export function between(a: LL, b: LL, f: number): LL {
  const d = km(a, b) / R;
  if (d < 1e-6) return a;
  const A = Math.sin((1 - f) * d) / Math.sin(d), B = Math.sin(f * d) / Math.sin(d);
  const v = (p: LL) => [Math.cos(p[0] * rad) * Math.cos(p[1] * rad), Math.cos(p[0] * rad) * Math.sin(p[1] * rad), Math.sin(p[0] * rad)];
  const [p, q] = [v(a), v(b)], [x, y, z] = [0, 1, 2].map((i) => A * p[i] + B * q[i]);
  return [Math.atan2(z, Math.hypot(x, y)) / rad, Math.atan2(y, x) / rad];
}
export function bearing(a: LL, b: LL) {
  const y = Math.sin((b[1] - a[1]) * rad) * Math.cos(b[0] * rad);
  const x = Math.cos(a[0] * rad) * Math.sin(b[0] * rad) - Math.sin(a[0] * rad) * Math.cos(b[0] * rad) * Math.cos((b[1] - a[1]) * rad);
  return (Math.atan2(y, x) / rad + 360) % 360;
}
export const length = (r: LL[]) => r.slice(1).reduce((s, p, i) => s + km(r[i], p), 0);
export function along(r: LL[], f: number): { p: LL; brg: number } {
  let left = Math.max(0, Math.min(1, f)) * length(r);
  for (let i = 1; i < r.length; i++) {
    const d = km(r[i - 1], r[i]);
    if (left <= d || i === r.length - 1) { const g = d ? Math.min(1, left / d) : 0; return { p: between(r[i - 1], r[i], g), brg: bearing(between(r[i - 1], r[i], Math.max(0, g - 0.02)), between(r[i - 1], r[i], Math.min(1, g + 0.02))) }; }
    left -= d;
  }
  return { p: r[0], brg: 0 };
}
/** Closest point on a route: how far along (0..1) and how far off it (km). */
export function project(r: LL[], p: LL) {
  let best = { f: 0, off: Infinity }, run = 0; const tot = length(r) || 1;
  for (let i = 1; i < r.length; i++) {
    const d = km(r[i - 1], r[i]), n = Math.max(8, Math.min(200, Math.ceil(d / 10)));
    for (let k = 0; k <= n; k++) { const off = km(between(r[i - 1], r[i], k / n), p); if (off < best.off) best = { f: (run + (d * k) / n) / tot, off }; }
    run += d;
  }
  return best;
}

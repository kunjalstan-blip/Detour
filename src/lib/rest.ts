// Saving battery: after a little while untouched, everything that moves for fun stops, and the clock ticks slower.
let last = Date.now(), on = false; const subs = new Set<(r: boolean) => void>();
const put = (r: boolean) => { if (r === on) return; on = r; document.documentElement.classList.toggle('rest', r); subs.forEach((f) => f(r)); };
/** Untouched for this long, ms. */
export const idle = () => Date.now() - last;
export const resting = () => on;
export const onRest = (f: (r: boolean) => void) => { subs.add(f); return () => { subs.delete(f); }; };
if (typeof document !== 'undefined') {
  const hit = () => { last = Date.now(); put(false); };
  for (const e of ['pointerdown', 'keydown', 'scroll', 'wheel', 'touchstart']) addEventListener(e, hit, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) hit(); });
  setInterval(() => { if (!document.hidden && idle() > 20000) put(true); }, 5000);
}

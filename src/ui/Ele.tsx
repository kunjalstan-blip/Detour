import { useEffect, useRef } from 'react';
import { elephant } from '../book/art';
import type { CityId } from '../content/lines';
import { calm } from './bits';
/** The elephant, on its own small canvas. It wears something from wherever you are. */
export function Ele({ w = 110, wear, walk, col = '#fff', eye = '#000', left, cls = '' }: { w?: number; wear?: CityId; walk?: boolean; col?: string; eye?: string; left?: boolean; cls?: string }) {
  const c = useRef<HTMLCanvasElement>(null), h = w * 1.02;
  useEffect(() => { const g = c.current!.getContext('2d')!, k = Math.min(3, devicePixelRatio || 1); c.current!.width = w * 1.3 * k; c.current!.height = h * k; let raf = 0, last = 0; const draw = (t: number) => { if (walk && !calm()) raf = requestAnimationFrame(draw); if (t - last < 50 && last) return; last = t; const st = getComputedStyle(c.current!), v = (x: string) => (x.startsWith('--') ? st.getPropertyValue(x).trim() || '#fff' : x); g.setTransform(k, 0, 0, k, 0, 0); g.clearRect(0, 0, w * 1.3, h); elephant(g, w * (left ? 0.72 : 0.58), h - 2, w, v(col), walk ? (t / 900) % 1 : 0.16, wear, v(eye), left); }; draw(1); return () => cancelAnimationFrame(raf); }, [w, wear, walk, col, eye, left]);
  return <canvas ref={c} className={`ele ${cls}`} style={{ width: w * 1.3, height: h }} aria-hidden="true" />;
}
/** Now and then it wanders across. Tap it and it waves its ears about something. */
export function Wander({ wear, say }: { wear?: CityId; say: () => void }) { return <button className="wander" onClick={say} aria-label="Say hello to Detour"><Ele w={92} wear={wear} walk /></button>; }

// React's own element maker, with one stop on the way: text and labels are put into the chosen language.
import { Fragment, jsx as one, jsxs as many } from 'react/jsx-runtime';
import { isZh, tr } from './tr';
export { Fragment };
export type { JSX } from 'react/jsx-runtime';
const LABELS = ['aria-label', 'placeholder', 'title', 'alt'] as const;
const word = (x: unknown): x is string | number => typeof x === 'string' || typeof x === 'number', gone = (x: unknown) => x === null || x === undefined || typeof x === 'boolean';
const flat = (x: unknown): unknown => (Array.isArray(x) && x.length > 0 && x.every((y) => word(y) || gone(y) || (Array.isArray(y) && word(flat(y)))) ? x.map((y) => (gone(y) ? '' : flat(y))).join('') : x);
/** Neighbouring bits of text are read as one sentence. Every child keeps its place, so nothing on screen loses its state. */
function kids(c: unknown): unknown {
  if (word(c)) return typeof c === 'string' ? tr(c) : c; if (!Array.isArray(c)) return c;
  const o = c.map(flat); for (let i = 0; i < o.length; i++) { if (!word(o[i])) continue; let j = i, s = ''; const at: number[] = []; while (j < o.length && (word(o[j]) || gone(o[j]))) { if (word(o[j])) { s += o[j]; at.push(j); } j++; } for (const k of at) o[k] = ''; o[at[0]] = tr(s); i = j; }
  return o;
}
type P = Record<string, unknown> & { children?: unknown };
function fix(t: unknown, p: P): P {
  if (!isZh() || !p || (typeof t !== 'string' && t !== Fragment) || t === 'style' || p.lang === 'zh' || p.translate === 'no') return p;
  const q: P = 'children' in p ? { ...p, children: kids(p.children) } : { ...p }; for (const k of LABELS) if (typeof q[k] === 'string') q[k] = tr(q[k]); return q;
}
export const jsx = ((t, p, k) => one(t, fix(t, p as P) as never, k)) as typeof one;
export const jsxs = ((t, p, k) => many(t, fix(t, p as P) as never, k)) as typeof many;

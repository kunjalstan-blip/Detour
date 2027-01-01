import { IDEAS } from '../content/ideas';
import { tr } from './tr';
/** Places already know their own names. */
export const names = () => Object.fromEntries(IDEAS.filter((i) => /[\u4e00-\u9fff]/.test(i.zh)).map((i) => [i.name, i.zh]));
/** The trip's own Chinese: each hotel's name, and any words that came with the file. */
export const tripWords = (t?: { tr?: Record<string, string>; items: { kind: string; title: string; zh?: string }[] } | null) => t ? { ...Object.fromEntries(t.items.filter((i) => i.kind === 'stay' && i.zh).map((i) => [i.title, i.zh!])), ...t.tr } : undefined;
/** Maps, films and book pages are drawn, not written, so their words are changed as they're drawn. */
export function onCanvas() { const P = CanvasRenderingContext2D.prototype, { fillText, strokeText, measureText } = P; P.fillText = function (s, ...a) { fillText.call(this, tr(String(s)), ...a); }; P.strokeText = function (s, ...a) { strokeText.call(this, tr(String(s)), ...a); }; P.measureText = function (s) { return measureText.call(this, tr(String(s))); }; }

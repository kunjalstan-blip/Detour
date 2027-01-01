// One clock for the whole app, so any moment of the trip can be rehearsed with ?at=
import { isZh } from '../i18n/tr';
let shift = 0;
try {
  const at = new URLSearchParams((globalThis as unknown as { location: { search: string } }).location.search).get('at');
  if (at) shift = Date.parse(at.replace(' ', '+')) - Date.now();
} catch { /* not in a page */ }
export const now = () => Date.now() + shift;
export const jumpTo = (iso: string | null) => { shift = iso ? Date.parse(iso) - Date.now() : 0; };
export const isRehearsing = () => shift !== 0;

const fmt = new Map<string, Intl.DateTimeFormat>();
function parts(t: number, tz: string) {
  let f = fmt.get(tz);
  if (!f) fmt.set(tz, (f = new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })));
  const o: Record<string, string> = {};
  for (const p of f.formatToParts(t)) o[p.type] = p.value;
  return o;
}
export const dateIn = (t: number, tz: string) => { const p = parts(t, tz); return `${p.year}-${p.month}-${p.day}`; };
export const timeIn = (t: number, tz: string) => { const p = parts(t, tz); return `${p.hour}:${p.minute}`; };
export const minsIn = (t: number, tz: string) => { const p = parts(t, tz); return +p.hour * 60 + +p.minute; };
/** Local wall time in a zone -> epoch ms. */
export function zoned(date: string, hm: string, tz: string): number {
  const guess = Date.parse(`${date}T${hm}:00Z`);
  const p = parts(guess, tz);
  const seen = Date.parse(`${p.year}-${p.month}-${p.day}T${p.hour}:${p.minute}:00Z`);
  return guess - (seen - guess);
}
export const niceDate = (d: string) => isZh() ? `周${'日一二三四五六'[new Date(d + 'T12:00:00Z').getUTCDay()]} ${+d.slice(5, 7)}月${+d.slice(8, 10)}日` : new Date(d + 'T12:00:00Z').toLocaleDateString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
export function ago(ms: number) {
  const m = Math.max(0, Math.round(ms / 60000));
  if (isZh()) return m < 1 ? '刚刚' : m < 60 ? `${m} 分钟前` : m < 48 * 60 ? `${Math.floor(m / 60)} 小时${m % 60 ? ` ${m % 60} 分` : ''}前` : `${Math.round(m / 1440)} 天前`;
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.floor(m / 60);
  return h < 48 ? `${h} h ${m % 60 ? `${m % 60} min ` : ''}ago` : `${Math.round(h / 24)} days ago`;
}
export const dur = (ms: number) => { const m = Math.max(0, Math.round(ms / 60000)); if (isZh()) return m < 60 ? `${m} 分钟` : `${Math.floor(m / 60)} 小时${m % 60 ? ` ${m % 60} 分` : ''}`; return m < 60 ? `${m} min` : `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')} m`; };

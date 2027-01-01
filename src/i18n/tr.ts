// English is the app's own language. In Chinese, everything about to be shown goes through here on its way to the screen.
type Pat = [RegExp, string]; export type Lang = 'en' | 'zh';
let on = false, dict = new Map<string, string>(), low = new Map<string, string>(), pats: Pat[] = [], memo = new Map<string, string>();
/** Strings that had no Chinese, for the tests. */
export const missed = new Set<string>();
export const isZh = () => on;
export const saved = (): Lang | undefined => { try { const l = localStorage.getItem('lang'); return l === 'zh' || l === 'en' ? l : undefined; } catch { return undefined; } };
/** The language chosen here, or else the phone's own. */
export const lang = (): Lang => saved() ?? (typeof navigator !== 'undefined' && /^zh/i.test(navigator.language) ? 'zh' : 'en');
const esc = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
/** Lines of `English => 中文`. `{0}` stands for anything and may move. */
export function learn(text: string) { for (const l of text.split('\n')) { const i = l.indexOf(' => '); if (i > 0) put(l.slice(0, i).trim(), l.slice(i + 4).trim()); } pats.sort((a, b) => b[0].source.replaceAll('(.+?)', '').length - a[0].source.replaceAll('(.+?)', '').length); memo.clear(); }
function put(en: string, zh: string) {
  if (!/\{\d\}/.test(en)) { dict.set(en, zh); low.set(en.toLowerCase(), zh); return; }
  const order: string[] = []; const re = esc(en).replace(/\\\{(\d)\\\}/g, (_, n: string) => { order.push(n); return '(.+?)'; });
  pats.push([new RegExp(`^${re}$`), zh.replace(/\{(\d)\}/g, (_, n: string) => `{${order.indexOf(n)}}`)]);
}
export function add(o?: Record<string, string>) { if (!o) return; for (const [a, b] of Object.entries(o)) { dict.set(a, b); low.set(a.toLowerCase(), b); } memo.clear(); }
export function start(text: string) { on = true; learn(text); }
/** For tests only. */
export const stop = () => { on = false; dict = new Map(); low = new Map(); pats = []; memo.clear(); missed.clear(); };
const LATIN = /[A-Za-z]{2,}/, UNIT = /^[~\d.,\s]+(km|km\/h|kg|MB|GB|°)?$/, MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'], DAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const DATE = /^(?:(Sun|Mon|Tue|Wed|Thu|Fri|Sat)[a-z]*,? )?(\d{1,2}) (Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*$/;
const one = (s: string): string | undefined => dict.get(s) ?? low.get(s.toLowerCase()) ?? (s.endsWith('.') ? full(dict.get(s.slice(0, -1)) ?? low.get(s.slice(0, -1).toLowerCase())) : dict.get(`${s}.`)?.replace(/。$/, ''));
const full = (s?: string) => (s === undefined ? s : /[。！？]$/.test(s) ? s : `${s}。`);
/** No stray English words left in it. Names and flight numbers are fine. */
const clean = (s: string) => !/(^|[^A-Za-z.])(?!km\b|min\b)[a-z]{3,}/.test(s);
function whole(s: string, deep: number): string | undefined {
  const d = one(s); if (d !== undefined) return d; if (deep > 4) return; if (UNIT.test(s)) return s;
  const q = DATE.exec(s); if (q) return `${q[1] ? `周${'日一二三四五六'[DAYS.indexOf(q[1])]} ` : ''}${MON.indexOf(q[3]) + 1}月${q[2]}日`;
  const u = /^(\d+) h(?: (\d+)(?: m| min)?)?$/.exec(s); if (u) return `${u[1]} 小时${u[2] && +u[2] ? ` ${+u[2]} 分` : ''}`;
  const v = /^in (\d.*)$/.exec(s); if (v) return `${go(v[1], deep + 1)}后`;
  for (const [re, zh] of pats) { const m = re.exec(s); if (!m || (s.endsWith('.') && !/[.!?] /.test(s) && m[m.length - 1].endsWith('.'))) continue; const r = zh.replace(/\{(\d)\}/g, (_, n: string) => go(m[+n + 1], deep + 1)); if (clean(r)) return r; }
  if (s.endsWith('.') && !/[.!?] /.test(s)) return full(whole(s.slice(0, -1), deep + 1));
  return undefined;
}
function go(s: string, deep = 0): string {
  if (!LATIN.test(s)) return s; const t = s.trim(), a = s.slice(0, s.indexOf(t)), z = s.slice(s.indexOf(t) + t.length);
  const w = whole(t, deep); if (w !== undefined) return keep(a) + w + keep(z);
  // Several sentences, or a list: piece by piece.
  const sen = t.split(/(?<=[.!?。])\s+/); if (sen.length > 1) return keep(a) + sen.map((x) => go(x, deep + 1)).join('') + keep(z);
  const dot = /[.]$/.test(t), com = t.replace(/[.]$/, '').split(', '); if (com.length > 1) { const p = com.map((x) => whole(x, deep + 1) ?? (LATIN.test(x) ? undefined : x)); if (p.filter((x) => x !== undefined).length >= Math.ceil(com.length / 2)) return keep(a) + p.map((x, i) => x ?? com[i]).join('，') + (dot ? '。' : '') + keep(z); }
  if (deep === 0) missed.add(t); return s;
}
/** Chinese doesn't put spaces between words, but a number or a bold bit still likes one. */
const keep = (x: string) => (x ? ' ' : '');
export function tr(s: string): string { if (!on || !s) return s; const m = memo.get(s); if (m !== undefined) return m; const r = go(s); if (memo.size > 5000) memo.clear(); memo.set(s, r); return r; }

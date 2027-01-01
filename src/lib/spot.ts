// Real places around you, to the metre. The list ships with the app, so looking around sends nothing anywhere.
// Map data (c) OpenStreetMap contributors, ODbL.
import { isZh } from '../i18n/tr';
import { minsIn, dateIn } from './clock';
import { bearing, type LL } from './geo';
import { sun } from './sun';
export type Cat = 'coffee' | 'eat' | 'sweet' | 'drink' | 'see' | 'view' | 'temple' | 'green' | 'market' | 'water' | 'tea' | 'books' | 'art' | 'metro' | 'ferry' | 'wc' | 'help' | 'shop';
export interface Spot { id: string; at: LL; c: Cat; n: string; zh?: string; h?: string; q?: string }
export interface Near { s: Spot; /** Metres. */ d: number; /** Degrees from north. */ b: number; open?: boolean; note: string; score: number }
export type Town = 'brisbane' | 'sydney' | 'kunming' | 'dali' | 'banna' | 'chengdu';
const BOX: Record<Town, [number, number, number, number]> = { brisbane: [-27.75, 152.8, -27.2, 153.3], sydney: [-34.2, 150.25, -33.5, 151.4], kunming: [24.75, 102.55, 25.2, 103.45], dali: [25.5, 99.95, 26.05, 100.4], banna: [21.75, 100.5, 22.15, 101.35], chengdu: [30.25, 103.85, 30.8, 104.55] };
export const townAt = (p: LL): Town | undefined => (Object.keys(BOX) as Town[]).find((k) => { const [s, w, n, e] = BOX[k]; return p[0] >= s && p[0] <= n && p[1] >= w && p[1] <= e; });
export const zoneOf = (k: Town) => (k === 'brisbane' ? 'Australia/Brisbane' : k === 'sydney' ? 'Australia/Sydney' : 'Asia/Shanghai');
interface File { k: Cat[]; p: [number, number, number, string, string?, string?, string?][] }
export const unpack = (j: File): Spot[] => j.p.map(([a, b, c, n, zh, h, q]) => ({ id: `${a},${b},${c}`, at: [a / 1e5, b / 1e5], c: j.k[c], n: isZh() && zh ? zh : n, zh: isZh() ? undefined : zh || undefined, h: h || undefined, q: q || undefined }));
const got = new Map<Town, Promise<Spot[]>>();
export const spots = (k: Town, get: (u: string) => Promise<Response | undefined> = fetch): Promise<Spot[]> => { let p = got.get(k); if (!p) { p = get(`./near/${k}.json`).then(async (r) => { if (!r?.ok) throw new Error('no list'); return unpack((await r.json()) as File); }); p.catch(() => got.delete(k)); got.set(k, p); } return p; };
/** Close enough for a walk, and quick for thousands of places. */
export function metres(a: LL, b: LL) { const y = (b[0] - a[0]) * 111195, x = (b[1] - a[1]) * 111195 * Math.cos((a[0] * Math.PI) / 180); return Math.hypot(x, y); }
/** Never finer than the phone's own accuracy. */
export const say = (d: number, acc = 10) => (d < Math.max(12, Math.min(40, acc * 0.8)) ? 'Right here' : d < 100 ? `${Math.round(d / 5) * 5} m` : d < 995 ? `${Math.round(d / 10) * 10} m` : `${(d / 1000).toFixed(1)} km`);
export const walk = (d: number) => Math.max(1, Math.round((d * 1.3) / 78));

const DAYS = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'], mm = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; }, hhmm = (m: number) => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
/** Opening hours as people write them on the map. Undefined when it isn't plain enough to be sure. */
export function hours(h: string | undefined, dow: number, m: number): { open: boolean; until?: string; from?: string } | undefined {
  if (!h) return; if (/^24\/7$/.test(h.trim())) return { open: true };
  const week: ([number, number][] | undefined)[] = Array(7).fill(undefined);
  for (const raw of h.split(/;|\|\|/)) {
    const r = raw.replace(/"[^"]*"/g, '').trim(); if (!r) continue; if (/^(PH|SH)\b/.test(r) && !/^(PH|SH),/.test(r)) continue;
    const g = /^((?:(?:Mo|Tu|We|Th|Fr|Sa|Su|PH|SH)(?:\s*-\s*(?:Mo|Tu|We|Th|Fr|Sa|Su))?\s*,?\s*)*)(.*)$/.exec(r); if (!g) return;
    const on = new Set<number>(), D = g[1].trim(), T = g[2].trim(); if (!D) for (let i = 0; i < 7; i++) on.add(i);
    for (const p of D.split(',').map((x) => x.trim()).filter(Boolean)) { const [a, b] = p.split('-').map((x) => DAYS.indexOf(x.trim())); if (a < 0) continue; if (b === undefined) on.add(a); else for (let i = a; ; i = (i + 1) % 7) { on.add(i); if (i === b) break; } }
    let span: [number, number][]; if (/^(off|closed)$/i.test(T)) span = []; else { span = []; for (const p of T.split(',').map((x) => x.trim()).filter(Boolean)) { const q = /^(\d{1,2}:\d\d)\s*-\s*(\d{1,2}:\d\d)\+?$/.exec(p); if (!q) return; const a = mm(q[1]); let b = mm(q[2]); if (b <= a) b += 1440; span.push([a, b]); } if (!span.length) return; }
    on.forEach((d) => { week[d] = span; });
  }
  if (week.every((x) => x === undefined)) return; const now = week[dow] ?? [], last = week[(dow + 6) % 7] ?? [], hit = now.find(([a, b]) => m >= a && m < b) ?? last.map(([a, b]) => [a - 1440, b - 1440] as [number, number]).find(([a, b]) => m >= a && m < b);
  if (hit) return hit[1] - hit[0] >= 1439 ? { open: true } : { open: true, until: hhmm(hit[1]) }; const next = now.filter(([a]) => a > m).sort((a, b) => a[0] - b[0])[0]; return { open: false, from: next && hhmm(next[0]) };
}
export const WORD: Record<Cat, string> = { coffee: 'Coffee', eat: 'Food', sweet: 'Something sweet', drink: 'Drinks', see: 'Worth a look', view: 'A view', temple: 'Temple', green: 'Park', market: 'Shops and stalls', water: 'By the water', tea: 'Tea', books: 'Books', art: 'Art', metro: 'Metro', ferry: 'Ferry', wc: 'Toilets', help: 'Pharmacy', shop: 'Shop' };
export const GROUPS: [string, Cat[] | undefined][] = [['Right now', undefined], ['Food', ['eat', 'sweet']], ['Coffee', ['coffee', 'tea']], ['See', ['see', 'view', 'temple', 'art', 'water', 'books']], ['Green', ['green', 'water']], ['Drinks', ['drink']], ['Shops', ['market', 'shop', 'books']], ['Metro', ['metro', 'ferry']], ['Toilets', ['wc']], ['Pharmacy', ['help']]];
/** How much each kind of place is wanted at this hour. */
function want(c: Cat, m: number, toSet: number, up: boolean, rain: boolean): number {
  const eat = m > 675 && m < 850 ? 44 : m > 1035 && m < 1290 ? 44 : m > 390 && m < 600 ? 20 : 12;
  switch (c) {
    case 'coffee': return m < 390 || m > 1080 ? 0 : m < 660 ? 42 : m > 840 ? 32 : 22; case 'tea': return m > 780 && m < 1140 ? 30 : 10; case 'eat': return eat; case 'sweet': return m > 840 && m < 1320 ? 26 : m < 630 ? 24 : 12;
    case 'drink': return m > 1140 || m < 90 ? 34 : m > 1020 ? 20 : 0; case 'see': return m > 540 && m < 1050 ? 38 : 8; case 'temple': return m > 480 && m < 1050 ? 22 : 0; case 'books': return m > 600 && m < 1260 ? 16 : 0; case 'market': return m > 600 && m < 1320 ? 22 : 0; case 'art': return up ? 12 : 2;
    case 'view': return (toSet > 0 && toSet < 100 ? 50 : up ? 30 : 6) - (rain ? 34 : 0); case 'green': return (up ? 24 : 0) - (rain ? 30 : 0); case 'water': return (toSet > 0 && toSet < 100 ? 42 : up ? 28 : 4) - (rain ? 34 : 0); default: return 0;
  }
}
/** The same everywhere, so it only comes up if you ask for its kind. */
const CHAIN = /starbucks|mcdonald|\bkfc\b|subway|hungry jack|burger king|domino|pizza hut|gloria jean|7-eleven|oporto|red rooster|guzman|grill'd|nando|zambrero|costa coffee|luckin|cotti|mixue|dico'?s|wallace|华莱士|the coffee club|muffin break|donut king|michel's|boost juice|gong cha|chatime|coco fresh|sharetea|krispy|baskin|zarraffa|jamaica blue|soul origin|星巴克|麦当劳|肯德基|必胜客|瑞幸|蜜雪|德克士|汉堡王|沃尔玛/i, AWAY = /pizza|burger|hot ?dog|fish|chips|western|american|italian|international|steak|sandwich|kebab|french|german|mexican/i;
/** What's around this exact spot, best first. Shut places are left out when their hours are known. */
export function around(l: Spot[], at: LL, t: number, tz: string, o: { cats?: Cat[]; reach?: number; rain?: boolean; max?: number } = {}): Near[] {
  const m = minsIn(t, tz), date = dateIn(t, tz), dow = new Date(`${date}T12:00:00Z`).getUTCDay(), s = sun(date, at[0], at[1]), up = t > s.rise && t < s.set, toSet = (s.set - t) / 60000, reach = o.reach ?? 1200, dy = reach / 111195, out: Near[] = [];
  for (const x of l) {
    if (Math.abs(x.at[0] - at[0]) > dy) continue; if (o.cats && !o.cats.includes(x.c)) continue; const d = metres(at, x.at); if (d > reach) continue;
    const w = o.cats ? 30 : want(x.c, m, toSet, up, !!o.rain); if (w <= 0) continue;
    const h = hours(x.h, dow, m + d / 78), kind = [x.q ? x.q[0].toUpperCase() + x.q.slice(1) : WORD[x.c]]; if (h && !h.open && !o.cats) continue;
    const dull = o.cats ? 0 : (x.q === 'church' ? 14 : 0) + (CHAIN.test(`${x.n} ${x.zh ?? ''}`) ? 30 : 0) + (tz === 'Asia/Shanghai' && x.c === 'eat' && AWAY.test(`${x.n} ${x.q ?? ''}`) ? 26 : 0);
    const light = (x.c === 'view' || x.c === 'water') && toSet > 0 && toSet < 100 ? `Sunset in ${Math.round(toSet / 5) * 5} min` : '';
    out.push({ s: x, d, b: bearing(at, x.at), open: h?.open, note: [...kind, light || (h ? (h.open ? (h.until ? `open until ${h.until}` : 'always open') : h.from ? `opens at ${h.from}` : 'shut today') : '')].filter(Boolean).join(', '), score: w - dull - (o.cats ? d / 8 : d < 60 ? 0 : (d - 60) / (26 * Math.max(1, reach / 1200))) + (h?.open ? 7 : h ? -25 : 0) + (x.zh || !/[\u4e00-\u9fff]/.test(x.n) ? 3 : 0) });
  }
  out.sort((a, b) => b.score - a.score); if (o.cats) return out.slice(0, o.max ?? 14);
  // A mix, not five cafes in a row.
  const n = new Map<Cat, number>(), pick: Near[] = []; for (const x of out) { if (x.score < -8) break; const k = n.get(x.s.c) ?? 0; if (k >= (x.s.c === out[0].s.c ? 3 : 2)) continue; n.set(x.s.c, k + 1); pick.push(x); if (pick.length >= (o.max ?? 8)) break; } return pick;
}
/** The best within a walk. In a quiet spot it looks further out, until there's something to say. */
export function best(l: Spot[], at: LL, t: number, tz: string, o: { rain?: boolean; most: number }): { l: Near[]; reach: number } { let r = { l: [] as Near[], reach: 0 }; for (const reach of [1200, 2500, 6000, 15000]) { if (reach > 1200 && reach > o.most) break; r = { l: around(l, at, t, tz, { rain: o.rain, reach: Math.min(reach, o.most) }), reach }; if (r.l.length >= 4) break; } return r; }
/** Where you're standing, in words: the nearest thing with a name. */
export function standing(l: Spot[], at: LL): { n: string; d: number } | undefined { let best: { n: string; d: number } | undefined, top = 260; for (const x of l) { if (!x.n || Math.abs(x.at[0] - at[0]) > 0.0024) continue; const d = metres(at, x.at), k = ['see', 'view', 'temple', 'green', 'market', 'metro', 'ferry', 'water'].includes(x.c) ? 0.6 : 1.4, q = d * k; if (q < top) { top = q; best = { n: x.c === 'metro' ? `${x.n} metro` : x.n, d }; } } return best; }

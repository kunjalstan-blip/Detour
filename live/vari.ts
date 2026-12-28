// VariFlight's Aviation service -> the small shape the app uses. Signing up is free and gives 100 lookups, so each one is planned.
import type { Live } from '../src/lib/flight';
/** One flight to watch. `alert` is off for flights you're only meeting. `on` is the local date it leaves. */
export interface Want { key: string; no: string; on: string; from: string; to: string; dep?: number; arr: number; alert: boolean; tz: string; tz2: string }
type VF = Record<string, any>;
const M = 60000, H = 60 * M, CHINA = 'Asia/Shanghai';

/** "2027-01-09 13:50:00" on a clock in `tz`. Blank and zero dates mean "not known". */
export function epoch(s: unknown, tz: string): number | undefined {
  const m = /^(\d{4})-(\d\d)-(\d\d)[ T](\d\d):(\d\d)(?::(\d\d))?/.exec(String(s ?? '')); if (!m || +m[1] < 2000) return;
  const want = Date.UTC(+m[1], +m[2] - 1, +m[3], +m[4], +m[5], +(m[6] ?? 0));
  const shown = (t: number) => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(t).map((x) => [x.type, +x.value])); return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second); };
  let t = want; for (let i = 0; i < 2; i++) t += want - shown(t); return t;
}
const plan = (f: VF, a: 'Dep' | 'Arr') => f[`FFlight${a}timePlanDate`] || f[`Flight${a}timePlanDate`];
/** The docs don't say whose clock is used, so check both ends against the ticket: each airport's own, unless Beijing time fits clearly better. */
export function clocks(f: VF, w: Want): [string, string] {
  const off = (a: string, b: string) => { const d = epoch(plan(f, 'Dep'), a), r = epoch(plan(f, 'Arr'), b); return (w.dep && d ? Math.abs(d - w.dep) : 0) + (r ? Math.abs(r - w.arr) : 0); };
  return off(CHINA, CHINA) + H < off(w.tz, w.tz2) ? [CHINA, CHINA] : [w.tz, w.tz2];
}
/** The same number can fly two legs a day: match the airports, then the closest time. */
export function choose(list: VF[], w: Want): VF | undefined {
  const aim = w.dep ?? w.arr, at = (f: VF) => { const [a, b] = clocks(f, w); return (w.dep ? epoch(plan(f, 'Dep'), a) : epoch(plan(f, 'Arr'), b)) ?? 0; };
  return list.filter((f) => f?.FlightDepcode === w.from && f?.FlightArrcode === w.to && Math.abs(at(f) - aim) < 14 * H).sort((a, b) => Math.abs(at(a) - aim) - Math.abs(at(b) - aim))[0];
}
/** It answers in Chinese unless told otherwise, and there's no way to tell it. */
export function state(s: unknown): string {
  const x = String(s ?? '');
  return /取消|cancel/i.test(x) ? 'Cancelled' : /备降|^div/i.test(x) ? 'Diverted' : /返航|^ret/i.test(x) ? 'Turned back' : /到达|arrived|^arrival/i.test(x) ? 'Landed' : /延误|delay/i.test(x) ? 'Delayed' : /起飞|depart|climb|cruis|descend|circl|arriving/i.test(x) ? 'In the air' : 'Scheduled';
}
export function shape(f: VF, w: Want, now: number): Live {
  const [a, b] = clocks(f, w), st = state(f.FlightState), d = (k: string) => epoch(f[k], a), r = (k: string) => epoch(f[k], b), s = (k: string) => (String(f[k] ?? '').trim() || undefined), term = (k: string) => s(k)?.replace(/^T(?=\d)/i, '');
  const odd = st === 'Diverted' || st === 'Turned back', outSched = epoch(plan(f, 'Dep'), a), inSched = epoch(plan(f, 'Arr'), b), planned = d('FlightDeptimePlanDate') ?? outSched;
  const offAct = d('FlightDeptimeDate'), outAct = d('FlightOutgateTime'), onAct = odd ? undefined : r('FlightArrtimeDate'), inAct = odd ? undefined : r('FlightIngateTime');
  let est = d('FlightDeptimeReadyDate') ?? planned;
  if (st === 'Delayed' && est && planned && est <= planned) est = Math.max(est, d('VeryZhunReadyDeptimeDate') ?? 0);
  const out = outAct ?? (offAct && Math.abs((est ?? 0) - offAct) > H ? offAct : est);
  let land = r('FlightArrtimeReadyDate'); // sometimes left at the old time when the departure has already moved
  if (!land || (out && outSched && inSched && land < out + (inSched - outSched) * 0.6)) land = inSched && out && outSched ? inSched + out - outSched : inSched;
  return { key: w.key, src: 'VariFlight', fetched: now, status: st, cancelled: st === 'Cancelled', diverted: odd, outSched, out, outAct, off: offAct, offAct, on: onAct ?? land, onAct, inSched, in: inAct ?? onAct ?? land, inAct,
    gate: s('BoardGate'), term: term('FlightHTerminal'), termTo: term('FlightTerminal'), bag: s('BaggageID'), aircraft: s('generic') ?? s('ftype'), reg: s('AircraftNumber') };
}
/** The answer is a sentence with a Python dictionary printed after it: "Flight details: {'code': 200, 'data': [...]}". Reads that, or plain JSON. Undefined if it's only words. */
export function read(text: string): any {
  let i = text.search(/[{[]/); if (i < 0) return; try { return JSON.parse(text.slice(i)); } catch { /* not JSON */ }
  const s = text, ws = () => { while (/\s/.test(s[i] ?? '')) i++; }, bad = () => { throw new Error(`unreadable at ${i}`); };
  const str = () => { const q = s[i++]; let o = ''; for (; i < s.length && s[i] !== q; i++) { if (s[i] !== '\\') { o += s[i]; continue; } const e = s[++i], n = { x: 2, u: 4, U: 8 }[e]; if (n) { o += String.fromCodePoint(parseInt(s.slice(i + 1, i + 1 + n), 16)); i += n; } else o += ({ n: '\n', t: '\t', r: '\r' } as Record<string, string>)[e] ?? e; } if (s[i++] !== q) bad(); return o; };
  const val = (): any => {
    ws(); const c = s[i];
    if (c === "'" || c === '"') return str();
    if (c === '{') { const o: VF = {}; i++; for (ws(); s[i] !== '}'; ws()) { const k = String(val()); ws(); if (s[i++] !== ':') bad(); o[k] = val(); ws(); if (s[i] === ',') i++; else if (s[i] !== '}') bad(); } i++; return o; }
    if (c === '[' || c === '(') { const end = c === '[' ? ']' : ')', o: any[] = []; i++; for (ws(); s[i] !== end; ws()) { o.push(val()); ws(); if (s[i] === ',') i++; else if (s[i] !== end) bad(); } i++; return o; }
    const w = /^[\w.+-]+/.exec(s.slice(i, i + 40))?.[0]; if (!w) return bad(); i += w.length;
    return w === 'None' || w === 'null' ? null : /^true$/i.test(w) ? true : /^false$/i.test(w) ? false : Number.isNaN(Number(w)) ? bad() : Number(w);
  };
  try { return val(); } catch { return; }
}
const rows = (j: any): VF[] => (Array.isArray(j) ? j : Array.isArray(j?.data) ? j.data : j?.data?.FlightNo ? [j.data] : j?.FlightNo ? [j] : []);
export class Vari {
  /** Lookups paid for. Failed ones are free. */
  calls = 0;
  constructor(private key: string, private f: typeof fetch = fetch, private base = 'https://ai.variflight.com/servers/aviation/mcp') {}
  private async rpc(method: string, params?: unknown): Promise<any> {
    const r = await this.f(this.base, { method: 'POST', headers: { 'content-type': 'application/json', accept: 'application/json, text/event-stream', 'x-api-key': this.key }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, ...(params ? { params } : {}) }), signal: AbortSignal.timeout(45000) });
    const text = await r.text(); if (!r.ok) throw new Error(`VariFlight ${r.status}`);
    const j = JSON.parse(text.trimStart().startsWith('{') ? text : text.split('\n').filter((x) => x.startsWith('data:')).at(-1)!.slice(5));
    if (j.error) throw new Error(`VariFlight ${j.error.code ?? ''} ${j.error.message ?? ''}`); return j.result;
  }
  /** Free: does the key work? */
  async ok() { await this.rpc('tools/list'); }
  /** Ask about a busy flight that has nothing to do with the trip, to tell "not listed yet" from "can't read the answer". Costs one lookup. Returns only its shape. */
  async probe(date: string): Promise<{ readable: boolean; says: string }> {
    const r = await this.rpc('tools/call', { name: 'searchFlightsByNumber', arguments: { fnum: 'MU5101', date } }), text = String(r?.content?.[0]?.text ?? ''); this.calls++;
    const j = read(text); if (!j) return { readable: false, says: `words: ${text.replace(/\s+/g, ' ').slice(0, 160)}` };
    const list = rows(j), f = list[0]; if (!f) return { readable: false, says: `no rows; ${JSON.stringify(j).slice(0, 160)}` };
    return { readable: !!(f.FlightDepcode && f.FlightArrcode && epoch(plan(f, 'Dep'), CHINA)), says: `${list.length} rows; ${JSON.stringify(f).slice(0, 3500)}` };
  }
  async flight(w: Want, now: number): Promise<Live | undefined> {
    const r = await this.rpc('tools/call', { name: 'searchFlightsByNumber', arguments: { fnum: w.no, date: w.on, dep: w.from, arr: w.to } }), text = String(r?.content?.[0]?.text ?? '');
    if (r?.isError || /^Error/.test(text)) throw new Error(`VariFlight ${text.slice(0, 200)}`);
    this.calls++;
    const j = read(text); if (!j) return; // "nothing found", in words
    if (j.code && Number(j.code) !== 200 && /balance|credit|quota|余额|不足/i.test(String(j.message))) throw new Error('VariFlight balance');
    const f = choose(rows(j), w);
    return f && shape(f, w, now);
  }
}
/** When to look, in minutes from departure (yours) or landing (flights you're meeting). */
const MINE = [-1200, -480, -240, -150, -105, -65, -30, 25], MEET = [-360, -180, -90, -30, 10];
/** Lookups kept back for each flight still to come, so one bad delay can't use up the rest. */
export const keep = (w: Want) => (w.alert ? 9 : 4);
/** Time of the next look, or Infinity when there's nothing left to learn. `last` is the last time we asked, found or not. */
export function nextLook(w: Want, l: Live | undefined, last = 0): number {
  const arr = l?.in ?? w.arr, dep = l?.out ?? w.dep ?? arr - 3 * H;
  if (l?.inAct || l?.onAct || l?.cancelled) return Infinity;
  const p = (w.alert ? [...MINE.map((m) => dep + m * M), arr + 8 * M] : MEET.map((m) => arr + m * M)).find((x) => x > last && !(l?.offAct && x < l.offAct));
  // Overdue to leave, with no news: keep asking rather than wait for the landing.
  if (l && !l.offAct && w.alert && last >= dep + 25 * M && last < dep + 6 * H) return last + 25 * M;
  if (p) return last ? Math.max(p, last + 25 * M) : p; // a departure that keeps sliding shouldn't mean asking every few minutes
  return l && last < arr + 70 * M ? last + 30 * M : Infinity;
}

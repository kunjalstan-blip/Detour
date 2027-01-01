// What's worth buzzing a phone about. Pure, so it can be tested minute by minute.
import type { Live } from '../src/lib/flight';
import type { Forecast } from '../src/lib/can';
import type { Want } from './vari';
export interface Quiet { sleep: { from: string; to: string }; wake: Record<string, string>; bed: Record<string, string> }
/** The setup code: everything the job is told. Flight numbers and dates, never names, bookings or hotels. */
export interface Code { v: 2; k: string; f: Want[]; q: Quiet; /** Reminders already in Calendar, per day. */ r: Record<string, number>; s: { endpoint: string; keys: { p256dh: string; auth: string } } | null; p: { pub: string; priv: string } | null }
export interface State { /** Friends' phones that have had their test alert, and ones that stopped listening. */ met?: string[]; gone?: string[]; /** Weather for the four towns. */ wx?: Forecast; /** VariFlight's answers have been checked against a flight that isn't yours: which version of the check. */ probed?: number; live: Record<string, Live>; count: Record<string, number>; /** Suggestions already sent, by day and slot, and when the last one went. */ nudged?: Record<string, number>; told: Record<string, { out?: number; gate?: string; cancelled?: boolean; held?: boolean }>; /** When each flight was last asked about, found or not: FlightAware, then VariFlight. */ tried?: Record<string, number>; tried2?: Record<string, number>; /** FlightAware had nothing last time. */ miss?: Record<string, boolean>; /** First-run check: flights known, of flights tried, and by whom. */ test?: [number, number, string]; /** False when the pause between checks has no timer. */ timer?: boolean; hello?: string; at?: number; err?: string }
export const fresh = (): State => ({ live: {}, count: {}, told: {} });
export interface Msg { k: 'delay' | 'earlier' | 'gate' | 'cancelled' | 'held' | 'now'; f: string; m?: number; t?: number; tz?: string; g?: string }
const CAP = 5, MIN = 60000, hm = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };
export function local(t: number, tz: string) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' }).formatToParts(t).map((x) => [x.type, x.value]));
  return { day: `${p.year}-${p.month}-${p.day}`, m: +p.hour * 60 + +p.minute };
}
export const awake = (q: Quiet, t: number, tz: string) => { const l = local(t, tz); return l.m >= hm(q.wake[l.day] ?? q.sleep.to) && l.m < hm(q.bed[l.day] ?? q.sleep.from); };

export function decide(c: Code, s: State, now: number): Msg[] {
  const out: Msg[] = [];
  /** Five a day including the ones in Calendar. A cancellation always gets through. */
  const room = (tz: string, urgent: boolean, always = false) => { const d = local(now, tz).day, used = (s.count[d] ?? 0) + (c.r[d] ?? 0); if (!always && (used >= CAP || (!awake(c.q, now, tz) && !urgent))) return false; s.count[d] = (s.count[d] ?? 0) + 1; return true; };
  for (const w of c.f) {
    const l = s.live[w.key]; if (!l || !w.alert) continue;
    const t = (s.told[w.key] ??= {}), base = t.out ?? w.dep, left = (l.out ?? 0) - now, near = left < 5 * 3600000 && !l.outAct;
    if (l.cancelled) { if (!t.cancelled && (near || awake(c.q, now, w.tz))) { t.cancelled = true; room(w.tz, near, true); out.push({ k: 'cancelled', f: w.key }); } continue; }
    if (base && l.out && left < 26 * 3600000 && !l.offAct && Math.abs(l.out - base) >= 15 * MIN && room(w.tz, near)) { const m = Math.round((l.out - base) / MIN); t.out = l.out; (s.nudged ??= {})[`told ${w.key}`] = now; out.push({ k: m > 0 ? 'delay' : 'earlier', f: w.key, m: Math.abs(m), t: l.out, tz: w.tz }); }
    else if (l.status === 'Delayed' && near && !t.held && !t.out && base && l.out && Math.abs(l.out - base) < 15 * MIN && room(w.tz, near)) { t.held = true; out.push({ k: 'held', f: w.key }); }
    if (l.gate && near && l.gate !== t.gate && (t.gate || left < 3 * 3600000) && room(w.tz, near)) { t.gate = l.gate; out.push({ k: 'gate', f: w.key, g: l.gate }); }
  }
  return out;
}

/** Around lunch, and as the evening starts: the gaps between the Calendar reminders. [from, until] in minutes after midnight. */
const SLOTS: [string, number, number][] = [['noon', 760, 870], ['eve', 1110, 1230]], CN = 'Asia/Shanghai', H = 60 * MIN;
/** Times to wake the phone so it can suggest something. This job doesn't know what: it only knows the flights. Everything hangs off their live times, not the ticket. */
export function wakeups(c: Code, s: State, now: number): Msg[] {
  const mine = c.f.filter((w) => w.alert && w.dep && !s.live[w.key]?.cancelled), down = (w: Want) => { const l = s.live[w.key]; return l?.onAct ?? l?.inAct ?? (l?.in ?? w.arr) + 10 * MIN; }, dep = (w: Want) => s.live[w.key]?.outAct ?? s.live[w.key]?.out ?? w.dep!, sent = (s.nudged ??= {});
  const go = (id: string, tz: string, f = '', spare = 0): Msg[] => { const { day } = local(now, tz), used = (s.count[day] ?? 0) + (c.r[day] ?? 0); if (sent[id] || used + spare >= CAP || !awake(c.q, now, tz)) return []; sent[id] = sent.last = now; s.count[day] = (s.count[day] ?? 0) + 1; return [{ k: 'now', f }]; };
  // A flight has moved, so the "time to go" in Calendar is wrong. Say it at the right time instead. Not when it's a change of planes.
  for (const w of mine) { const l = s.live[w.key], d = dep(w), lead = (w.tz === CN && w.tz2 !== CN ? 265 : 195) * MIN; if (l && !l.outAct && !l.offAct && Math.abs(d - w.dep!) >= 20 * MIN && now >= d - lead && now < d - lead + 70 * MIN && (sent[`told ${w.key}`] ?? 0) < Math.min(d, w.dep!) - lead - 30 * MIN && !c.f.some((o) => o.alert && o.to === w.from && w.dep! > o.arr && w.dep! - o.arr < 8 * H)) { const m = go(`go ${w.key}`, w.tz, w.key); if (m.length) return m; } }
  const last = mine.filter((w) => down(w) <= now).sort((a, b) => b.arr - a.arr)[0], next = mine.filter((w) => down(w) > now).map(dep).sort((a, b) => a - b)[0]; const Z = last?.tz2 ?? ''; if (Z !== CN && Z !== 'Australia/Sydney') return [];
  // Someone to meet: two and a half hours before they really land.
  const meet = c.f.filter((w) => !w.alert).sort((a, b) => a.arr - b.arr)[0], in2 = meet && !s.live[meet.key]?.cancelled ? s.live[meet.key]?.in ?? meet.arr : 0, left = in2 - now; if (left > 25 * MIN && left < 150 * MIN) { const m = go(`meet ${meet.key}`, CN, meet.key); if (m.length) return m; }
  if (next && next - now < 5 * H) return []; const { day, m } = local(now, Z); if (now - (sent.last ?? 0) < 100 * MIN) return [];
  // Keep one back for a flight still to go today, for the time to set off if it has moved, and for whoever's landing.
  const spare = (next && (local(next, Z).day === day || (next - now < 14 * H && mine.some((w) => dep(w) === next && Math.abs(next - w.dep!) >= 20 * MIN))) ? 1 : 0) + (left > 0 && !sent[`meet ${meet?.key}`] && local(in2, Z).day === day ? 1 : 0);
  if (now - down(last) < 100 * MIN && !sent[`down ${last.key}`]) return go(`down ${last.key}`, Z, last.key, next && local(next, Z).day === day ? 1 : 0);
  const slot = SLOTS.find(([k, a, b]) => m >= a && m < b && !sent[`${day} ${k}`]); return slot ? go(`${day} ${slot[0]}`, Z, '', spare) : [];
}

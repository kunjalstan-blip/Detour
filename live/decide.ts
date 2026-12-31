// What's worth buzzing a phone about. Pure, so it can be tested minute by minute.
import type { Live } from '../src/lib/flight';
import type { Forecast } from '../src/lib/can';
import type { Want } from './vari';
export interface Quiet { sleep: { from: string; to: string }; wake: Record<string, string>; bed: Record<string, string> }
/** The setup code: everything the job is told. Flight numbers and dates, never names, bookings or hotels. */
export interface Code { v: 2; k: string; f: Want[]; q: Quiet; /** Reminders already in Calendar, per day. */ r: Record<string, number>; s: { endpoint: string; keys: { p256dh: string; auth: string } } | null; p: { pub: string; priv: string } | null }
export interface State { /** Weather for the four towns. */ wx?: Forecast; /** VariFlight's answers have been checked against a flight that isn't yours: which version of the check. */ probed?: number; live: Record<string, Live>; count: Record<string, number>; /** Suggestions already sent, by day and slot, and when the last one went. */ nudged?: Record<string, number>; told: Record<string, { out?: number; gate?: string; cancelled?: boolean; held?: boolean }>; /** When each flight was last asked about, found or not: FlightAware, then VariFlight. */ tried?: Record<string, number>; tried2?: Record<string, number>; /** FlightAware had nothing last time. */ miss?: Record<string, boolean>; /** First-run check: flights known, of flights tried, and by whom. */ test?: [number, number, string]; /** False when the pause between checks has no timer. */ timer?: boolean; hello?: string; at?: number; err?: string }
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
    if (base && l.out && left < 26 * 3600000 && !l.offAct && Math.abs(l.out - base) >= 15 * MIN && room(w.tz, near)) { const m = Math.round((l.out - base) / MIN); t.out = l.out; out.push({ k: m > 0 ? 'delay' : 'earlier', f: w.key, m: Math.abs(m), t: l.out, tz: w.tz }); }
    else if (l.status === 'Delayed' && near && !t.held && !t.out && base && l.out && Math.abs(l.out - base) < 15 * MIN && room(w.tz, near)) { t.held = true; out.push({ k: 'held', f: w.key }); }
    if (l.gate && near && l.gate !== t.gate && (t.gate || left < 3 * 3600000) && room(w.tz, near)) { t.gate = l.gate; out.push({ k: 'gate', f: w.key, g: l.gate }); }
  }
  return out;
}

/** Around lunch, and as the evening starts: the gaps between the Calendar reminders. Minutes after midnight. */
const SLOTS: [string, number][] = [['noon', 760], ['eve', 1110]], CN = 'Asia/Shanghai';
/** Times to wake the phone so it can suggest something. This job doesn't know what: it only knows the flights, so it stays quiet outside China, asleep, or with a flight still ahead that day. */
export function wakeups(c: Code, s: State, now: number): Msg[] {
  const mine = c.f.filter((w) => w.alert && w.dep && !s.live[w.key]?.cancelled), down = (w: Want) => { const l = s.live[w.key]; return l?.onAct ?? l?.inAct ?? (l?.in ?? w.arr) + 10 * MIN; };
  const last = mine.filter((w) => down(w) <= now).sort((a, b) => b.arr - a.arr)[0], next = mine.filter((w) => down(w) > now).map((w) => s.live[w.key]?.out ?? w.dep!).sort((a, b) => a - b)[0]; if (last?.tz2 !== CN) return [];
  const { day, m } = local(now, CN); if (next && (local(next, CN).day === day || next - now < 5 * 3600000)) return [];
  const sent = (s.nudged ??= {}), used = (s.count[day] ?? 0) + (c.r[day] ?? 0); if (used >= CAP || !awake(c.q, now, CN) || now - (sent.last ?? 0) < 100 * MIN) return [];
  const go = (id: string): Msg[] => { sent[id] = sent.last = now; s.count[day] = (s.count[day] ?? 0) + 1; return [{ k: 'now', f: id.startsWith('down') ? last.key : '' }]; };
  if (now - down(last) < 100 * MIN && !sent[`down ${last.key}`]) return go(`down ${last.key}`);
  const slot = SLOTS.find(([k, from]) => m >= from && m < from + 90 && !sent[`${day} ${k}`]); return slot ? go(`${day} ${slot[0]}`) : [];
}

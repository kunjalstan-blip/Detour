import { NUDGE, fill, pick, type NudgeKind } from '../content/lines';
import { dateIn, minsIn, zoned } from './clock';
import { type Trip, myFlights, trains, stays, lastDay } from './trip';
import { idea } from '../content/ideas';
import { tr } from '../i18n/tr';

/** `at` is when to say it; `f`/`off` tie it to a flight. */
export interface Nudge { id: string; at: number; f?: string; off?: number; kind: NudgeKind; body: string; day: string; tz: string; rank: number; url: string }
const MIN = 60000, CAP = 5;
const hm = (s: string) => { const [h, m] = s.split(':').map(Number); return h * 60 + m; };

export const quiet = (t: Trip, day: string) => ({ from: hm(t.bed[day] ?? t.sleep.from), to: hm(t.wake[day] ?? t.sleep.to) });
export function awake(t: Trip, at: number, tz: string) { const q = quiet(t, dateIn(at, tz)), m = minsIn(at, tz); return m >= q.to && m < q.from; }

export function plan(t: Trip, skipBefore = 0, moved: Record<string, { out?: number }> = {}): Nudge[] {
  const out: Nudge[] = []; let seed = 7;
  const say = (k: NudgeKind, v: Record<string, string>) => fill(pick(NUDGE[k], seed++), v);
  for (const d of t.days) {
    const tz = d.tz ?? t.tz, c: Nudge[] = [];
    const add = (kind: NudgeKind, at: number, rank: number, v: Record<string, string> = {}, x: Partial<Nudge> = {}) => c.push({ id: `${d.date}-${kind}-${c.length}`, at, kind, rank, day: d.date, tz, body: tr(say(kind, v)), url: '#/', ...x });
    for (const f of myFlights(t)) {
      if (f.date !== d.date || !f.dep || f.whose) continue;
      const key = `${f.icao}|${f.date}`, dep = moved[key]?.out ?? Date.parse(f.dep);
      add(f.lead ? 'leave' : 'flight180', dep - (f.lead ?? 180) * MIN, 1, { no: f.no, from: f.from.name }, { f: key, off: -(f.lead ?? 180), url: `#/go/${f.id}` });
      add('flight60', dep - 60 * MIN, 0, { no: f.no }, { f: key, off: -60, url: `#/go/${f.id}` });
    }
    for (const r of trains(t)) if (r.date === d.date && r.dep) {
      add('train90', Date.parse(r.dep) - 90 * MIN, 0, {}, { url: `#/go/${r.id}` });
      add('train30', Date.parse(r.dep) - 30 * MIN, 1, {}, { url: `#/go/${r.id}` });
    }
    if (d.city !== 'home' && d.city !== 'sky') {
      const busy = (at: number) => [...myFlights(t).filter((f) => !f.whose), ...trains(t)].some((x) => x.dep && at > Date.parse(x.dep) - 180 * MIN && at < Date.parse(x.arr ?? x.dep) + 60 * MIN);
      const late = (x: { light?: string }) => /afternoon|sun |sunset|golden|dark|night/i.test(x.light ?? ''), rails = trains(t).some((r) => r.date === d.date && !r.dep), gone = myFlights(t).some((f) => f.dep && f.date === d.date && Date.parse(f.dep) < zoned(d.date, '09:20', tz)), soon = (at: number) => myFlights(t).some((f) => f.dep && !f.whose && at > Date.parse(f.dep) - 360 * MIN && at < Date.parse(f.arr));
      const maybe = (t.loose?.[d.date] ?? []).map(idea).filter((x) => !!x), slots: [string, typeof maybe][] = [['10:20', maybe.filter((x) => !late(x) || x.id === 'dam')], ['16:40', rails ? [] : maybe.filter(late)]];
      let last = '';
      for (const [hm2, l] of slots) { const at = zoned(d.date, hm2, tz), i = l.find((x) => x.id !== last); if (i && !busy(at)) { last = i.id; add('idea', at, 5, { what: i.name }, { url: `#/idea/${i.id}` }); } }
      const out2 = stays(t).find((x) => lastDay(x) === d.date), to = stays(t).find((x) => x.date === d.date);
      if (out2 && to && !gone) add('move', zoned(d.date, '09:20', tz), 3, { from: out2.title, to: to.title }, { url: `#/stay/${to.id}` });
      if (!soon(zoned(d.date, '21:15', tz))) add('ritual', zoned(d.date, '21:15', tz), 2, {}, { url: '#/night' });
    }
    for (const x of stays(t)) if (x.cancel && dateIn(Date.parse(x.cancel), tz) === d.date) add('cancel', zoned(d.date, '12:10', tz), 2, { what: x.title }, { url: `#/stay/${x.id}` });
    // Awake only, nothing within 20 minutes of something more important, five at most.
    // Flight days keep two of the five free, for delays and gates.
    const keep: Nudge[] = [], cap = c.some((n) => n.f) ? CAP - 2 : CAP;
    for (const n of c.sort((a, b) => a.rank - b.rank || a.at - b.at)) {
      if (keep.length >= cap) break;
      if (!awake(t, n.at, tz) || n.at < skipBefore) continue;
      if (keep.some((k) => Math.abs(k.at - n.at) < 20 * MIN)) continue;
      keep.push(n);
    }
    out.push(...keep.sort((a, b) => a.at - b.at).map((n, i) => ({ ...n, id: `${d.date}-${i}-${n.kind}` })));
  }
  return out;
}

const two = (n: number) => String(n).padStart(2, '0');
const utc = (t: number) => { const d = new Date(t); return `${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}T${two(d.getUTCHours())}${two(d.getUTCMinutes())}00Z`; };
const esc = (s: string) => s.replace(/[\\;,]/g, (c) => `\\${c}`).replace(/\n/g, '\\n');
/** Lines of a calendar file may be 75 bytes at most; longer ones continue after a space. */
const fold = (l: string) => { const e = new TextEncoder(); let out = '', n = 0; for (const c of l) { const b = e.encode(c).length; if (n + b > 73) { out += '\r\n '; n = 1; } out += c; n += b; } return out; };
/** The reminders as a calendar file, made on the phone. Calendar does the alerting, so it works with the app closed and no signal. */
export const calendar = (n: Nudge[], at: number) => ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Detour//EN', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Detour',
  ...n.flatMap((x) => ['BEGIN:VEVENT', `UID:${x.id}@detour`, `DTSTAMP:${utc(at)}`, `SEQUENCE:${Math.floor(at / 60000) % 1e8}`, `DTSTART:${utc(x.at)}`, `DTEND:${utc(x.at + 5 * MIN)}`, `SUMMARY:${esc(x.body)}`, 'TRANSP:TRANSPARENT', 'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(x.body)}`, 'TRIGGER:PT0S', 'END:VALARM', 'END:VEVENT']), 'END:VCALENDAR'].map(fold).join('\r\n') + '\r\n';

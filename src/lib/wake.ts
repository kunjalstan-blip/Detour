// What Detour says when it's closed. The flight job only says "now"; the phone picks the words from what it already knows.
import { IDLE, NOW, PLACE, fill, pick } from '../content/lines';
import { LATE, fits, joins, joinSay, swap, wet, wxOn, type Forecast } from './can';
import { dateIn, minsIn, timeIn, zoned } from './clock';
import { arrTime, keyOf, type Live } from './flight';
import { km, type LL } from './geo';
import { plan } from './nudges';
import { HOURS, lead, near, when, type Taste } from './smart';
import { cityAt, myFlights, stays, tonight, trains, type Trip } from './trip';
const MIN = 60000, H = 60 * MIN;
export interface Told { id: string; body: string; url: string }
export interface Mind extends Taste { trail?: Record<string, [number, number, number][]> }
/** One suggestion for this moment. `said` is what it has suggested before, so it doesn't repeat itself. Always has something to say, because an iPhone expects every alert to show. */
export function suggest(T: Trip, t: number, d: Mind, live: Record<string, Live>, wx?: Forecast, said: Record<string, number> = {}): Told {
  const tz = T.tz, date = dateIn(t, tz), m = minsIn(t, tz), city = cityAt(T, t), bed = tonight(T, t), seed = Math.floor(t / 864e5) + (m > 900 ? 2 : 0), end = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`);
  // Someone to meet comes first.
  const mum = myFlights(T).find((f) => { const a = arrTime(f, live[keyOf(f)]); return f.whose && a > t && a - t < 3 * H && Math.abs(Date.parse(f.arr) - Date.parse(T.mum.from)) < 3 * H; });
  if (mum) return { id: `meet-${mum.id}`, url: `#/go/${mum.id}`, body: `Mum lands at ${timeIn(arrTime(mum, live[keyOf(mum)]), mum.to.tz)}. Worth thinking about the airport.` };
  const first = lead(T, t, d, live, undefined, city, tz).find((x) => x.kind === 'leave' || x.kind === 'driver'); if (first) return { id: first.id, url: first.url, body: end(`${first.title}. ${first.why}`) };
  // A train day: nobody knows quite where you are, so just have the next bed ready.
  const to = stays(T).find((s) => s.date === date), rail = trains(T).find((r) => r.date === date), hm = rail?.dep ? [] : (rail?.window?.match(/\d\d:\d\d/g) ?? ['12:00', '18:00']), set0 = rail && (rail.dep ? Date.parse(rail.dep) : zoned(date, hm[0]!, tz)) - 90 * MIN, off = rail && (rail.dep ? Date.parse(rail.arr ?? rail.dep) + 45 * MIN : zoned(date, hm.at(-1)!, tz) + 3.5 * H);
  if (set0 && off && to && t > set0 && t < off) return { id: `bed-${to.id}`, url: `#/stay/${to.id}`, body: `Tonight’s bed is ${to.title}. The address is ready to show the driver.` };
  if (m >= 1050) { const s = swap(T, t, wx && t - wx.at < 30 * H ? wx : undefined, d.been, tz), id = s && `swap-${s.a}-${s.b}`; if (s && id && !said[id] && !d.no?.[id]) return { id, url: '#/', body: `${s.say}. ${s.why}` }; }
  if (city !== 'home' && city !== 'sky') {
    const l = d.trail?.[date]?.at(-1), here = l && t - l[2] < 90 * MIN ? ([l[0], l[1]] as LL) : undefined, mid: LL = [PLACE[city].lat, PLACE[city].lon], b = bed?.lat && bed.lon && km([bed.lat, bed.lon], mid) < 45 ? ([bed.lat, bed.lon] as LL) : undefined, at = here ?? b ?? mid;
    const cal = new Set(plan(T).filter((n) => n.day === date).map((n) => n.url.split('/').pop())), rain = (() => { const w = wxOn(wx, city, date); return !!w && wet(w); })(), tips = near(T, t, d, live, at, tz, 90);
    const ok = fits(T, t, d, live, at, city, tz, b, 20).yes.filter(({ i, v }) => !cal.has(i.id) && !(m < 930 && /dinner/i.test(i.hook)) && !(rain && i.mood === 'Outside') && !(d.no?.[i.id] && dateIn(d.no[i.id], tz) === date) && tips.some((x) => x.id === i.id && x.score > 10) && !(m > 1035 && i.mood === 'Slow' && !HOURS[i.id] && !LATE.has(i.id) && when(i) !== 'dark') && !(set0 && t < set0 && v.back > set0));
    // Something new first. After two days, a good one can come round again.
    const o = ok.find(({ i }) => !said[i.id]) ?? ok.find(({ i }) => t - said[i.id]! > 40 * H);
    if (o) { const x = tips.find((q) => q.id === o.i.id)!, why = /^(About|You had this|You’re practically)/.test(x.why) ? o.i.hook : x.why === 'You kept this one' ? `You kept this one. ${o.i.hook}` : x.why; return { id: o.i.id, url: `#/idea/${o.i.id}`, body: fill(pick(NOW, seed), { what: o.i.name, why: end(why) }) }; }
  }
  return { id: '', url: '#/', body: pick(IDLE[city], seed) };
}
/** After a delay: does the next thing still work? Empty when nothing follows. */
export function knockOn(T: Trip, live: Record<string, Live>, key: string): string { const j = joins(T, live).find((x) => x.a.kind === 'flight' && keyOf(x.a) === key); return j && Math.abs(j.late) >= 15 * MIN ? ` ${joinSay(j).head.split('. ').slice(1).join('. ')}.` : ''; }

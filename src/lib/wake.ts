// What Detour says when it's closed. The flight job only says "now"; the phone picks the words from what it already knows.
import { IDLE, NOW, PLACE, fill, pick, type CityId } from '../content/lines';
import { LATE, fits, joins, rainNow, ride, joinSay, swap, wet, wxOn, type Forecast } from './can';
import { dateIn, minsIn, timeIn, zoned } from './clock';
import { arrTime, depTime, keyOf, type Live } from './flight';
import { km, type LL } from './geo';
import { plan } from './nudges';
import { HOURS, lead, near, when, type Taste } from './smart';
import { around, townAt, say as metresSay, zoneOf, type Spot } from './spot';
import { cityAt, follow, myFlights, stays, tonight, trains, type Trip } from './trip';
const MIN = 60000, H = 60 * MIN, tens = (x: number) => Math.floor(x / 600000) * 600000;
export interface Told { id: string; body: string; url: string }
/** Whether one of my own flights is up right now, going by live times. */
const inAir = (T: Trip, live: Record<string, Live>, t: number) => myFlights(T).some((f) => { const l = live[keyOf(f)]; return !!f.dep && !l?.cancelled && t > (l?.out ?? Date.parse(f.dep)) && t < (l?.in ?? Date.parse(f.arr)); });
/** The last exact position, if it's recent enough to be worth something. */
export function lastFix(d: Mind, t: number): { at: LL; t: number } | undefined { const l = Object.values(d.trail ?? {}).map((x) => x.at(-1)).filter((x) => !!x && x[2] <= t && t - x[2] < 50 * MIN).sort((a, b) => b![2] - a![2])[0]; return l && { at: [l[0], l[1]], t: l[2] }; }
export interface Mind extends Taste { trail?: Record<string, [number, number, number][]> }
/** One suggestion for this moment. `said` is what it has suggested before, so it doesn't repeat itself. Always has something to say, because an iPhone expects every alert to show. */
export function suggest(T: Trip, t: number, d: Mind, live: Record<string, Live>, wx?: Forecast, said: Record<string, number> = {}, list: Spot[] = []): Told {
  follow(live); const tz = T.tz, date = dateIn(t, tz), m = minsIn(t, tz), city = cityAt(T, t), bed = tonight(T, t), seed = Math.floor(t / 864e5) + (m > 900 ? 2 : 0), end = (s: string) => (/[.?!]$/.test(s) ? s : `${s}.`);
  // Someone to meet comes first.
  const mum = myFlights(T).find((f) => { const a = arrTime(f, live[keyOf(f)]); return f.whose && a > t && a - t < 3 * H && Math.abs(Date.parse(f.arr) - Date.parse(T.mum.from)) < 3 * H; });
  if (mum) { const a = arrTime(mum, live[keyOf(mum)]), late = Math.round((a - Date.parse(mum.arr)) / MIN), out = tens(a - ride(bed?.lat && bed.lon ? km([bed.lat, bed.lon], [mum.to.lat, mum.to.lon]) : 25) * MIN); return { id: `meet-${mum.id}`, url: `#/go/${mum.id}`, body: `Mum lands at ${timeIn(a, mum.to.tz)}${late >= 15 ? `, ${late} minutes late` : late <= -10 ? `, ${-late} minutes early` : ''}. ${out - t > 10 * MIN ? `Setting off around ${timeIn(out, mum.to.tz)} would do it.` : 'About time to set off.'}` }; }
  const first = lead(T, t, d, live, undefined, city, tz).find((x) => x.kind === 'leave' || x.kind === 'driver'); if (first) return { id: first.id, url: first.url, body: end(`${first.title}. ${first.why}`) };
  // The phone was open a little while ago, so this can be about the very street you were in.
  const fix = lastFix(d, t), town = fix && townAt(fix.at), kept = Object.keys(d.want).length > 0 && city !== 'home' && city !== 'sky';
  if (fix && town && list.length && (!kept || seed % 2 === 0)) { const z = zoneOf(town), o = around(list, fix.at, t, z, { reach: 900, rain: rainNow(wx, town as CityId, t)?.now }).find((x) => x.s.n && !['metro', 'wc', 'help', 'shop'].includes(x.s.c) && !said[x.s.id] && x.score > 12); if (o) return { id: o.s.id, url: '#/around', body: `${o.s.n} is ${o.d < 25 ? 'right by' : `${metresSay(o.d)} from`} where I last saw you${t - fix.t > 20 * MIN ? ` at ${timeIn(fix.t, z)}` : ''}. ${o.note}.` }; }
  // A train day: nobody knows quite where you are, so just have the next bed ready.
  const to = stays(T).find((s) => s.date === date), rail = trains(T).find((r) => r.date === date), hm = rail?.dep ? [] : (rail?.window?.match(/\d\d:\d\d/g) ?? ['12:00', '18:00']), set0 = rail && (rail.dep ? Date.parse(rail.dep) : zoned(date, hm[0]!, tz)) - 90 * MIN, off = rail && (rail.dep ? Date.parse(rail.arr ?? rail.dep) + 45 * MIN : zoned(date, hm.at(-1)!, tz) + 3.5 * H);
  if (set0 && off && to && t > set0 && t < off) return { id: `bed-${to.id}`, url: `#/stay/${to.id}`, body: `Tonight’s bed is ${to.title}. The address is ready to show the driver.` };
  if (m >= 1050) { const s = swap(T, t, wx && t - wx.at < 30 * H ? wx : undefined, d.been, tz), id = s && `swap-${s.a}-${s.b}`; if (s && id && !said[id] && !d.no?.[id]) return { id, url: '#/', body: `${s.say}. ${s.why}` }; }
  if (city !== 'home' && city !== 'sky') {
    const l = d.trail?.[date]?.at(-1), here = l && t - l[2] < 90 * MIN ? ([l[0], l[1]] as LL) : undefined, mid: LL = [PLACE[city].lat, PLACE[city].lon], b = bed?.lat && bed.lon && km([bed.lat, bed.lon], mid) < 45 ? ([bed.lat, bed.lon] as LL) : undefined, at = here ?? b ?? mid;
    const cal = new Set(plan(T).filter((n) => n.day === date).map((n) => n.url.split('/').pop())), day = wxOn(wx, city, date), wetDay = !!day && wet(day), hr = rainNow(wx, city, t), rain = hr ? hr.now : wetDay, dry = hr?.dry && wetDay ? ` Dry until about ${timeIn(hr.dry, tz)}.` : '', tips = near(T, t, d, live, at, tz, 90);
    const ok = fits(T, t, d, live, at, city, tz, b, 20).yes.filter(({ i, v }) => !cal.has(i.id) && !(m < 930 && /dinner/i.test(i.hook)) && !(rain && i.mood === 'Outside') && !(d.no?.[i.id] && dateIn(d.no[i.id], tz) === date) && tips.some((x) => x.id === i.id && x.score > 10) && !(m > 1035 && i.mood === 'Slow' && !HOURS[i.id] && !LATE.has(i.id) && when(i) !== 'dark') && !(set0 && t < set0 && v.back > set0));
    // Something new first. After two days, a good one can come round again.
    const o = ok.find(({ i }) => !said[i.id]) ?? ok.find(({ i }) => t - said[i.id]! > 40 * H);
    if (o) { const x = tips.find((q) => q.id === o.i.id)!, why = /^(About|You had this|You’re practically)/.test(x.why) ? o.i.hook : x.why === 'You kept this one' ? `You kept this one. ${o.i.hook}` : x.why; return { id: o.i.id, url: `#/idea/${o.i.id}`, body: fill(pick(NOW, seed), { what: o.i.name, why: end(why) }) + (o.i.mood === 'Outside' ? dry : '') }; }
  }
  const wait = city === 'sky' ? myFlights(T).filter((f) => !f.whose && !live[keyOf(f)]?.cancelled && (depTime(f, live[keyOf(f)]) ?? 0) > t && (depTime(f, live[keyOf(f)]) ?? 0) < t + 14 * H).sort((a, b) => Date.parse(a.arr) - Date.parse(b.arr))[0] : undefined;
  if (wait) return { id: '', url: `#/go/${wait.id}`, body: `${wait.no} goes at ${timeIn(depTime(wait, live[keyOf(wait)])!, wait.from.tz)}. Plenty of time to find something to eat.` };
  // On the ground at home, or between flights, with no recent idea where: one look is all it takes.
  if (T.days.some((x) => x.date === date) && (city === 'home' || (city === 'sky' && !inAir(T, live, t)))) { const syd = rainNow(wx, 'sydney', t), h = minsIn(t, 'Australia/Sydney'), w = h < 660 ? ['Coffee? One look and I’ll find a good one a short walk from you.', 'Open me for a second and I’ll find what’s good right where you are.'] : h < 870 ? ['Lunch? One look and I’ll find what’s close, to the metre.', 'Open me for a second and I’ll find lunch right where you are.'] : h < 1050 ? ['Open me for a second and I’ll find what’s good right where you are.', 'Something good is probably round the corner. One look and I’ll tell you what.'] : ['Dinner? One look and I’ll find what’s close, to the metre.', 'Out tonight? Open me for a second and I’ll find somewhere near you.']; return { id: '', url: '#/around', body: `${syd?.now ? 'Rain about. ' : ''}${pick(w, Math.floor(t / 864e5))}${syd?.dry ? ` Dry until about ${timeIn(syd.dry, 'Australia/Sydney')}.` : ''}` }; }
  return { id: '', url: '#/', body: pick(IDLE[city], seed) };
}
/** After a flight moves: does the next thing still work, when to set off now, and what the extra time is good for. */
export function onward(T: Trip, t: number, d: Mind, live: Record<string, Live>, key: string, wx?: Forecast): string {
  follow(live); const knock = knockOn(T, live, key), f = myFlights(T).find((x) => keyOf(x) === key); if (!f?.dep || f.whose) return knock;
  const dep = depTime(f, live[key])!, was = Date.parse(f.dep), lead0 = (f.lead ?? 180) * MIN, go = tens(dep - lead0), old = was - lead0;
  // Already on the way, changing planes, or too far off to matter: leave it at the news.
  if (t > old || go - t > 24 * H || myFlights(T).some((o) => !o.whose && o.to.code === f.from.code && was > Date.parse(o.arr) && was - Date.parse(o.arr) < 8 * H)) return knock;
  if (go - t < 10 * MIN) return `${knock} Time to head off.`;
  const other = dateIn(go, f.from.tz) !== dateIn(t, f.from.tz), from = other ? zoned(dateIn(go, f.from.tz), '09:00', f.from.tz) : t, city = cityAt(T, t), bed = tonight(T, t - 12 * H) ?? tonight(T, t), mid: LL = city === 'home' || city === 'sky' ? [0, 0] : [PLACE[city].lat, PLACE[city].lon], b = bed?.lat && bed.lon && km([bed.lat, bed.lon], mid) < 45 ? ([bed.lat, bed.lon] as LL) : undefined, day = wxOn(wx, city, dateIn(from, T.tz)), rain = !!day && wet(day);
  // Only something the delay has made room for.
  const extra = dep - was >= 40 * MIN && mid[0] && !/out of reach/.test(knock) && go > from && minsIn(from, T.tz) > 420 ? fits(T, from, d, live, b ?? mid, city, T.tz, b, 20).yes.find(({ i, v }) => v.ok === 'yes' && v.back > old && !(rain && i.mood === 'Outside')) : undefined;
  return `${knock} Set off around ${timeIn(go, f.from.tz)}${other ? ' tomorrow' : ''}${extra ? `, so there’s time for ${extra.i.name} first` : ''}.`;
}
/** Does the next thing still work? Empty when nothing follows. */
export function knockOn(T: Trip, live: Record<string, Live>, key: string): string { const j = joins(T, live).find((x) => x.a.kind === 'flight' && keyOf(x.a) === key); return j && Math.abs(j.late) >= 15 * MIN ? ` ${joinSay(j).head.split('. ').slice(1).join('. ')}.` : ''; }

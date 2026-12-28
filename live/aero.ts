// FlightAware AeroAPI (Personal plan) -> the small shape the app uses.
import type { Live } from '../src/lib/flight';
import type { Want } from './vari';
type AF = Record<string, any>;
/** FlightAware uses the three-letter airline codes, which the phone keeps in the flight's key. */
const icao = (w: Want) => w.key.split('|')[0];
const ms = (s?: string | null) => (s ? Date.parse(s) : undefined);
const iso = (t: number) => new Date(t).toISOString().slice(0, 19) + 'Z';

/** The same number can fly two legs a day (8L9618 does Nanchang–Dali, then Dali–Jinghong): match the leg, then the closest time. */
export function choose(list: AF[], w: Want): AF | undefined {
  const aim = w.dep ?? w.arr, at = (f: AF) => (w.dep ? ms(f.scheduled_out) ?? ms(f.scheduled_off) : ms(f.scheduled_in) ?? ms(f.scheduled_on)) ?? 0;
  return list.filter((f) => f.origin?.code_iata === w.from && f.destination?.code_iata === w.to && Math.abs(at(f) - aim) < 14 * 3600000).sort((a, b) => Math.abs(at(a) - aim) - Math.abs(at(b) - aim))[0];
}
export function shape(f: AF, w: Want, now: number): Live {
  const p = f.last_position;
  return {
    key: w.key, src: 'FlightAware', fetched: now, status: f.cancelled ? 'Cancelled' : f.diverted ? 'Diverted' : f.actual_on || f.actual_in ? 'Landed' : f.actual_off ? 'In the air' : 'Scheduled', cancelled: !!f.cancelled, diverted: !!f.diverted,
    outSched: ms(f.scheduled_out), out: ms(f.actual_out) ?? ms(f.estimated_out) ?? ms(f.scheduled_out), outAct: ms(f.actual_out),
    off: ms(f.actual_off) ?? ms(f.estimated_off) ?? ms(f.scheduled_off), offAct: ms(f.actual_off),
    on: ms(f.actual_on) ?? ms(f.estimated_on) ?? ms(f.scheduled_on), onAct: ms(f.actual_on),
    inSched: ms(f.scheduled_in), in: ms(f.actual_in) ?? ms(f.estimated_in) ?? ms(f.scheduled_in), inAct: ms(f.actual_in),
    gate: f.gate_origin ?? undefined, term: f.terminal_origin ?? undefined, gateTo: f.gate_destination ?? undefined, termTo: f.terminal_destination ?? undefined, bag: f.baggage_claim ?? undefined,
    aircraft: f.aircraft_type ?? undefined, reg: f.registration ?? undefined,
    pos: p?.latitude ? { lat: p.latitude, lon: p.longitude, t: ms(p.timestamp) ?? now, kmh: p.groundspeed ? Math.round(p.groundspeed * 1.852) : undefined, alt: p.altitude ? p.altitude * 100 : undefined } : undefined,
  };
}
export class Aero {
  calls = 0;
  constructor(private key: string, private f: typeof fetch = fetch, private base = 'https://aeroapi.flightaware.com/aeroapi', private wait = 61000) {}
  private async get(path: string): Promise<AF> {
    this.calls++;
    let r = await this.f(this.base + path, { headers: { 'x-apikey': this.key, accept: 'application/json' } });
    if (r.status === 429) { await new Promise((k) => setTimeout(k, this.wait)); this.calls++; r = await this.f(this.base + path, { headers: { 'x-apikey': this.key, accept: 'application/json' } }); }
    if (!r.ok) throw new Error(`AeroAPI ${r.status}`);
    return r.json() as Promise<AF>;
  }
  /** Does the key work? Asks about the account, not a flight. */
  async ok() { this.calls--; await this.get('/account/usage'); }
  /** Has it seen this flight on this route lately? Works weeks ahead, when the flight itself isn't listed yet. */
  async knows(w: Want) { return ((await this.get(`/flights/${icao(w)}?ident_type=designator&max_pages=1`)).flights ?? []).some((f: AF) => f.origin?.code_iata === w.from && f.destination?.code_iata === w.to); }
  async flight(w: Want, prev: Live | undefined, now: number): Promise<Live | undefined> {
    const aim = w.dep ?? w.arr - 4 * 3600000;
    const start = Math.max(now - 9 * 86400000, aim - 14 * 3600000), end = Math.min(now + 47 * 3600000, aim + 20 * 3600000);
    if (end <= start) return;
    const f = choose((await this.get(`/flights/${icao(w)}?ident_type=designator&start=${iso(start)}&end=${iso(end)}&max_pages=1`)).flights ?? [], w);
    if (!f) return;
    const l = shape(f, w, now); l.route = prev?.route; l.inbound = prev?.inbound;
    const toGo = (l.out ?? aim) - now;
    if (toGo < 5 * 3600000 && !l.offAct && f.inbound_fa_flight_id && !prev?.inbound?.landed && now - (prev?.inbound?.seen ?? 0) > 19 * 60000) {
      const i = (await this.get(`/flights/${encodeURIComponent(f.inbound_fa_flight_id)}?max_pages=1`).catch(() => ({}) as AF)).flights?.[0];
      if (i) l.inbound = { no: i.ident_iata ?? i.ident, from: i.origin?.city ?? i.origin?.code_iata, to: i.destination?.city, status: i.status, eta: ms(i.actual_in) ?? ms(i.estimated_in) ?? ms(i.scheduled_in), landed: !!(i.actual_on || i.actual_in), seen: now };
    }
    if (toGo < 4 * 3600000 && !l.route) {
      const r = await this.get(`/flights/${encodeURIComponent(f.fa_flight_id)}/route`).catch(() => ({}) as AF);
      const pts = (r.fixes ?? []).filter((x: AF) => x.latitude != null).map((x: AF) => [x.latitude, x.longitude] as [number, number]);
      if (pts.length > 2) l.route = pts;
    }
    return l;
  }
}
/** How often to look, by how close it is. Keeps the whole trip inside the free allowance. */
export function every(w: Want, l: Live | undefined, now: number): number {
  const M = 60000, H = 60 * M, dep = l?.out ?? w.dep ?? w.arr - 4 * H, arr = l?.in ?? w.arr;
  if (l?.inAct || (l?.onAct && now > l.onAct + H) || l?.cancelled) return Infinity;
  if (now > arr + 6 * H) return Infinity;
  if (dep - now > (w.alert ? 46 : 8) * H) return Infinity;
  if (dep - now > 24 * H) return 6 * H;
  if (dep - now > 6 * H) return 120 * M;
  if (dep - now > 3 * H) return 30 * M;
  if (now < dep + 40 * M && !l?.offAct) return 10 * M;
  if (arr - now > 90 * M) return 60 * M;
  return 15 * M;
}

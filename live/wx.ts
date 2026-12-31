// The forecast for the four towns, from Open-Meteo: free, no key, and asked only about towns, never about you.
import type { Forecast, Wx } from '../src/lib/can';
const AT = { kunming: [25.0, 102.71], dali: [25.69, 100.16], banna: [22.01, 100.8], chengdu: [30.65, 104.07] } as const;
export async function forecast(now: number, f: typeof fetch = fetch, base = 'https://api.open-meteo.com/v1/forecast'): Promise<Forecast> {
  const c = Object.values(AT), r = await f(`${base}?latitude=${c.map((x) => x[0]).join()}&longitude=${c.map((x) => x[1]).join()}&daily=weather_code,precipitation_probability_max,cloud_cover_mean,temperature_2m_max,temperature_2m_min,wind_speed_10m_max&timezone=Asia%2FShanghai&forecast_days=14`, { signal: AbortSignal.timeout(30000) });
  if (!r.ok) throw new Error(`forecast ${r.status}`); const j = (await r.json()) as { daily: Record<string, (number | null)[]> & { time: string[] } }[], out: Forecast = { at: now, c: {} };
  Object.keys(AT).forEach((k, i) => { const d = j[i].daily; out.c[k as keyof typeof AT] = d.time.map((x, n) => [x, d.weather_code[n] ?? 3, d.precipitation_probability_max[n] ?? 0, d.cloud_cover_mean[n] ?? 50, Math.round(d.temperature_2m_max[n] ?? 0), Math.round(d.temperature_2m_min[n] ?? 0), Math.round(d.wind_speed_10m_max[n] ?? 0)] as Wx); });
  return out;
}
/** The next twelve hours, in the same towns and the two at home. Asked about towns, never about you. */
const HOURLY = { ...AT, sydney: [-33.87, 151.21], brisbane: [-27.47, 153.03] } as const;
export async function hours(f: typeof fetch = fetch, base = 'https://api.open-meteo.com/v1/forecast'): Promise<Forecast['h']> {
  const c = Object.values(HOURLY), r = await f(`${base}?latitude=${c.map((x) => x[0]).join()}&longitude=${c.map((x) => x[1]).join()}&hourly=precipitation_probability,weather_code&timezone=Asia%2FShanghai&forecast_hours=12`, { signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Error(`forecast ${r.status}`); const j = (await r.json()) as { hourly: { precipitation_probability: (number | null)[]; weather_code: (number | null)[] } }[];
  return Object.fromEntries(Object.keys(HOURLY).map((k, i) => [k, j[i].hourly.weather_code.map((x, n) => [j[i].hourly.precipitation_probability[n] ?? 0, x ?? 3])])) as Forecast['h'];
}

// Sunrise and sunset worked out on the phone, so they're right without signal. (NOAA's short method, good to a minute or two.)
const rad = Math.PI / 180;
export function sun(date: string, lat: number, lon: number): { rise: number; set: number } {
  const noon = Date.parse(`${date}T12:00:00Z`) - lon * 240000, d = noon / 86400000 + 2440587.5 - 2451545;
  const g = (357.529 + 0.98560028 * d) * rad, q = 280.459 + 0.98564736 * d, L = (q + 1.915 * Math.sin(g) + 0.02 * Math.sin(2 * g)) * rad, e = 23.439 * rad;
  const dec = Math.asin(Math.sin(e) * Math.sin(L)), ra = Math.atan2(Math.cos(e) * Math.sin(L), Math.cos(L)) / rad;
  let eot = (q - ra) % 360; if (eot > 180) eot -= 360; if (eot < -180) eot += 360;
  const h = Math.acos(Math.max(-1, Math.min(1, (Math.sin(-0.833 * rad) - Math.sin(lat * rad) * Math.sin(dec)) / (Math.cos(lat * rad) * Math.cos(dec))))) / rad;
  const mid = noon - eot * 240000; return { rise: mid - h * 240000, set: mid + h * 240000 };
}

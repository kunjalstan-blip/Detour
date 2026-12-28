// "What are we flying over", answered from data on the phone.
import { feature } from 'topojson-client';
import { geoContains } from 'd3-geo';
import world from 'world-atlas/countries-110m.json';
import type { LL } from './geo';
import { km } from './geo';
const land = feature(world as never, (world as never as { objects: { countries: never } }).objects.countries) as unknown as GeoJSON.FeatureCollection<GeoJSON.Geometry, { name: string }>;
export const countries = land;

const SEAS: [string, number, number, number, number][] = [ // name, south, north, west, east
  ['the Gulf of Tonkin', 17, 21.8, 105.6, 110], ['the South China Sea', 3, 23, 107, 120.5], ['the Sulu Sea', 5.5, 12, 118, 123], ['the Celebes Sea', 0.5, 6.5, 118, 125.5],
  ['the Molucca Sea', -2, 3, 124, 127.8], ['the Banda Sea', -8, -3, 122, 132], ['the Ceram Sea', -3.5, -1, 126, 132], ['the Arafura Sea', -11.5, -5, 130, 141.5], ['the Timor Sea', -15, -8.5, 122, 131],
  ['the Gulf of Carpentaria', -17.8, -11, 135.4, 142], ['the Coral Sea', -25, -9, 142, 165], ['the Bismarck Sea', -5.5, -1.5, 141, 153], ['the Solomon Sea', -11.5, -5, 146, 157], ['the Tasman Sea', -45, -28, 149, 170], ['the Philippine Sea', 3, 30, 124, 145], ['the Pacific Ocean', -60, 60, 125, 180],
];
const SPOTS: [string, number, number][] = [
  ['Chengdu', 30.66, 104.07], ['Chongqing', 29.56, 106.55], ['Guiyang', 26.65, 106.63], ['Nanning', 22.82, 108.37], ['Haikou', 20.04, 110.34], ['Guilin', 25.27, 110.29], ['Zhanjiang', 21.27, 110.36], ['Guangzhou', 23.13, 113.26], ['Hong Kong', 22.3, 114.17],
  ['Kunming', 25.04, 102.71], ['Dali', 25.6, 100.25], ['Jinghong', 22.0, 100.79], ['Pu’er', 22.83, 100.97], ['Leshan', 29.55, 103.77], ['Xichang', 27.9, 102.26], ['Zhaotong', 27.34, 103.72], ['Yibin', 28.77, 104.62], ['Lincang', 23.88, 100.09],
  ['Manila', 14.6, 120.98], ['Puerto Princesa', 9.74, 118.74], ['Cebu', 10.32, 123.9], ['Zamboanga', 6.92, 122.08], ['Davao', 7.07, 125.61], ['Kota Kinabalu', 5.98, 116.07], ['Manado', 1.47, 124.84], ['Ambon', -3.7, 128.18], ['Sorong', -0.88, 131.25], ['Makassar', -5.15, 119.43],
  ['Darwin', -12.46, 130.84], ['Merauke', -8.49, 140.4], ['Cape York', -10.69, 142.53], ['Weipa', -12.63, 141.88], ['Cairns', -16.92, 145.77], ['Mount Isa', -20.73, 139.49], ['Longreach', -23.44, 144.25], ['Charleville', -26.4, 146.24], ['Roma', -26.57, 148.79], ['Bourke', -30.09, 145.94], ['Dubbo', -32.24, 148.6], ['Tamworth', -31.09, 150.93], ['Alice Springs', -23.7, 133.88],
  ['Brisbane', -27.47, 153.03], ['the Gold Coast', -28.02, 153.4], ['Byron Bay', -28.64, 153.61], ['Coffs Harbour', -30.3, 153.11], ['Port Macquarie', -31.43, 152.91], ['Newcastle', -32.93, 151.78], ['Sydney', -33.87, 151.21],
];
const NICK: Record<string, string> = { China: 'China', Vietnam: 'Vietnam', Philippines: 'the Philippines', Indonesia: 'Indonesia', Australia: 'Australia', Malaysia: 'Malaysia', 'Papua New Guinea': 'Papua New Guinea', Laos: 'Laos' };
export function flyingOver(p: LL): string {
  const near = SPOTS.map(([n, a, b]) => [n, km([a, b], p)] as const).sort((x, y) => x[1] - y[1])[0];
  const c = land.features.find((f) => geoContains(f as never, [p[1], p[0]]));
  const base = c ? (NICK[c.properties.name] ?? c.properties.name) : (SEAS.find(([, s, n, w, e]) => p[0] >= s && p[0] <= n && p[1] >= w && p[1] <= e)?.[0] ?? 'open water');
  return near[1] < 45 ? near[0] : near[1] < 220 && c ? `${base}, near ${near[0]}` : base;
}

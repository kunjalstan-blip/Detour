import type { Idea } from '../content/ideas';
/** Links into the phone's own map apps. They search by name near a spot, because pins given as raw coordinates can land a few streets off in China. */
const HZ: Record<string, string> = { kunming: '昆明', dali: '大理', banna: '西双版纳', chengdu: '成都' }, e = encodeURIComponent;
/** Plain names where the longer search was written for a different app. */
const PLAIN: Record<string, string> = { noodles: '建新园', silver: '银饰', jd: '昆明京东MALL', hotpot: '小龙翻大江火锅' };
export type MapApp = 'apple' | 'google';
export const apple = (q: string, lat?: number, lon?: number) => `https://maps.apple.com/?q=${e(q)}${lat !== undefined && lon !== undefined ? `&sll=${lat.toFixed(5)},${lon.toFixed(5)}` : ''}`;
export const google = (q: string) => `https://www.google.com/maps/search/?api=1&query=${e(q)}`;
export const ideaIn = (app: MapApp, i: Idea) => { const q = PLAIN[i.id] ?? i.q; return app === 'apple' ? apple(q, i.lat, i.lon) : google(`${q} ${HZ[i.city] ?? ''}`.trim()); };
/** Whatever's near a spot. Opening it is what shares the spot. */
export const nearIn = (app: MapApp, zh: string, en: string, lat: number, lon: number) => (app === 'apple' ? apple(zh, lat, lon) : `https://www.google.com/maps/search/${e(en)}/@${lat.toFixed(5)},${lon.toFixed(5)},16z`);
export const chosen = (): MapApp => { try { return localStorage.getItem('maps') === 'google' ? 'google' : 'apple'; } catch { return 'apple'; } };
export const choose = (a: MapApp) => { try { localStorage.setItem('maps', a); } catch { /* fine */ } };

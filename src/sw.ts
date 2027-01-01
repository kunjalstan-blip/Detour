/// <reference lib="webworker" />
// Keeps a copy of the whole app on the phone, so it opens without signal. It holds no trip data.
import { suggest, onward, lastFix, type Mind } from './lib/wake';
import { spots, townAt } from './lib/spot';
import { isTrip, type Trip } from './lib/trip';
import type { Live } from './lib/flight';
import { add, isZh, start, stop, tr } from './i18n/tr';
import { names, tripWords } from './i18n/names';
import ZH from './i18n/zh';
import type { Forecast } from './lib/can';
declare const self: ServiceWorkerGlobalScope; declare const __FILES__: string[]; declare const __V__: string;
const C = `detour-${__V__}`;
self.addEventListener('install', (e) => e.waitUntil(caches.open(C).then((c) => c.addAll(__FILES__.map((f) => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((k) => Promise.all(k.filter((x) => x.startsWith('detour-') && x !== C).map((x) => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url), r = e.request;
  if (r.method !== 'GET' || !u.href.startsWith(self.registration.scope)) return;
  // The reminders file is made by the app and only ever exists here, on the phone.
  if (u.pathname.endsWith('/reminders.ics')) return e.respondWith(caches.open('reminders').then(async (c) => (await c.match('./reminders.ics')) ?? new Response('Open Detour and make the reminders first.', { status: 404 })));
  e.respondWith(caches.open(C).then(async (c) => (await c.match(r.mode === 'navigate' ? './' : r, { ignoreSearch: true })) ?? fetch(r)));
});

// An alert about a flight, or a nudge to suggest something. It arrives encrypted and brings the new times with it, so the app is up to date even if the web isn't reachable.
interface Pack { lines: Record<string, string[]>; names: Record<string, { no: string; u: string }> }
type Row = Live; interface Kept { live: Record<string, Row>; seen?: number; wx?: Forecast }
const kv = <T,>(mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest | void) => new Promise<T | undefined>((res) => { const r = indexedDB.open('detour'); r.onerror = () => res(undefined); r.onsuccess = () => { try { const t = r.result.transaction('kv', mode), q = f(t.objectStore('kv')); t.oncomplete = () => { res(q ? q.result as T : undefined); r.result.close(); }; t.onerror = t.onabort = () => res(undefined); } catch { res(undefined); } }; });
const whole = (d?: Mind): Mind => ({ ...d, want: d?.want ?? {}, been: d?.been ?? {}, nights: d?.nights ?? {}, landed: d?.landed ?? {} });
/** In the language the app was last set to. */
async function speak() { const [d, T] = await Promise.all([kv<{ lang?: string }>('readonly', (s) => s.get('diary')), kv<Trip>('readonly', (s) => s.get('trip'))]); if (d?.lang === 'zh') { if (!isZh()) { start(ZH); add(names()); } add(tripWords(T)); } else if (isZh()) stop(); }
/** The app is closed and it's a good moment: look at the day and suggest one thing. Everything it reads is already on the phone. */
async function think(at: number | undefined, o: Kept, wx?: Forecast) {
  const t = at ?? Date.now(); let x = { id: '', url: '#/', body: 'I had a thought about today. Come and see.' };
  try { const [T, d, said] = await Promise.all([kv<Trip>('readonly', (s) => s.get('trip')), kv<Mind>('readonly', (s) => s.get('diary')), kv<Record<string, number>>('readonly', (s) => s.get('said'))]);
    if (isTrip(T)) { const w = whole(d), fix = lastFix(w, t), town = fix && townAt(fix.at), list = town ? await spots(town, async (u) => (await (await caches.open(C)).match(u)) ?? fetch(u)).catch(() => []) : []; x = suggest(T, t, w, o.live, (wx?.ha ?? wx?.at ?? 0) > (o.wx?.ha ?? o.wx?.at ?? 0) ? wx : o.wx, at ? {} : said, list); if (!at && x.id) await kv('readwrite', (s) => { s.put({ ...said, [x.id]: t }, 'said'); }); } } catch { /* say something anyway */ }
  await self.registration.showNotification('Detour', { body: tr(x.body), icon: './icon-192.png', tag: 'now', data: { u: x.url } });
}
self.addEventListener('push', (e) => e.waitUntil((async () => {
  let m: { k?: string; f?: string; m?: number; g?: string; t?: number; tz?: string; e?: string; l?: Row; wx?: Forecast; /** A trial: pretend it's this moment, and remember nothing. */ at?: number } = {}; try { m = e.data!.json(); } catch { /* empty */ }
  const o = (await kv<Kept>('readonly', (s) => s.get('live'))) ?? { live: {} };
  if (m.l?.key && (o.live[m.l.key]?.fetched ?? 0) <= m.l.fetched) { o.live[m.l.key] = m.l; await kv('readwrite', (s) => { s.put(o, 'live'); }); }
  await speak();
  if (m.k === 'now') { await think(m.at, o, m.wx); return; }
  const p = await kv<Pack>('readonly', (s) => s.get('pack')), f = p?.names[m.f ?? ''], v: Record<string, unknown> = { no: f?.no ?? 'Your flight', m: m.m, g: m.g, t: m.t ? new Intl.DateTimeFormat('en-GB', { timeZone: m.tz ?? 'Asia/Shanghai', hour: '2-digit', minute: '2-digit' }).format(m.t) : '' };
  const l = m.e ? ['Alerts work, but live flights don’t yet. Open Setup to see why.'] : p?.lines[m.k ?? ''] ?? ['A flight changed. Have a look.'];
  let more = ''; if (m.k === 'delay' || m.k === 'earlier') try { const [T, d] = await Promise.all([kv<Trip>('readonly', (s) => s.get('trip')), kv<Mind>('readonly', (s) => s.get('diary'))]); if (isTrip(T)) more = onward(T, m.at ?? Date.now(), whole(d), o.live, m.f ?? '', o.wx); } catch { /* the alert matters more */ }
  await self.registration.showNotification('Detour', { body: tr(l[Math.floor(Math.random() * l.length)].replace(/\{(\w+)\}/g, (_, k) => String(v[k] ?? '')).replace(/(\d+) (extra minutes|minutes later)/, (x, n: string, w: string) => (+n < 90 ? x : `${Math.floor(+n / 60)} h${+n % 60 ? ` ${+n % 60} min` : ''} ${w === 'minutes later' ? 'later' : 'extra'}`)) + more), icon: './icon-192.png', tag: `${m.k}-${m.f ?? ''}`, data: { u: m.e ? '#/setup' : f?.u ?? '#/' } });
  for (const w of await self.clients.matchAll({ type: 'window' })) w.postMessage('live');
})()));
self.addEventListener('notificationclick', (e) => { e.notification.close(); const u = `${self.registration.scope}${e.notification.data?.u ?? ''}`; e.waitUntil(self.clients.matchAll({ type: 'window' }).then(async (w) => { if (w[0]) { await w[0].focus(); w[0].postMessage({ go: e.notification.data?.u }); return; } await self.clients.openWindow(u); })); });

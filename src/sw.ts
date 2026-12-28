/// <reference lib="webworker" />
// Keeps a copy of the whole app on the phone, so it opens without signal. It holds no trip data.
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

// The link to your own GitHub repository, which looks flights up. The phone makes the keys; only the phone can read the answers.
import * as db from './db';
import { myFlights, type Item, type Trip } from './trip';
import { keyOf, type Live } from './flight';
import type { Nudge } from './nudges';
import type { Code, State } from '../../live/decide';

export interface Link { k: string; p: { pub: string; priv: string }; s: Code['s']; copied?: string; /** This phone reads the answers of a friend's setup. It can't change it. */ guest?: true }
export const b64 = (b: ArrayBuffer | Uint8Array) => btoa(String.fromCharCode(...new Uint8Array(b as ArrayBuffer))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const un64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
/** Where this copy is hosted. Works for any fork: owner.github.io/repo. */
export const repo = () => { const h = location.hostname, r = location.pathname.split('/')[1]; return h.endsWith('.github.io') && r ? `${h.slice(0, -10)}/${r}` : ''; };
export const load = () => db.get<Link>('kv', 'link').catch(() => undefined);
export const save = (l: Link) => db.put('kv', l, 'link');
export async function make(): Promise<Link> {
  const old = await load(); if (old) return old;
  const v = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']) as CryptoKeyPair;
  const l: Link = { k: b64(crypto.getRandomValues(new Uint8Array(32))), p: { pub: b64(await crypto.subtle.exportKey('raw', v.publicKey)), priv: (await crypto.subtle.exportKey('jwk', v.privateKey)).d! }, s: null };
  await save(l); return l;
}
/** Ask iPhone for alerts. Needs the Home Screen app. */
export async function subscribe(l: Link): Promise<Link> {
  if (!('serviceWorker' in navigator) || !('PushManager' in window) || (await Notification.requestPermission()) !== 'granted') return l;
  const m = (await navigator.serviceWorker.ready).pushManager, had = await m.getSubscription();
  if (had && b64(had.options.applicationServerKey ?? new ArrayBuffer(0)) !== l.p.pub) await had.unsubscribe();
  const s = (await m.subscribe({ userVisibleOnly: true, applicationServerKey: un64(l.p.pub) })).toJSON(), n = { ...l, s: { endpoint: s.endpoint!, keys: { p256dh: s.keys!.p256dh, auth: s.keys!.auth } } };
  await save(n); return n;
}
/** Flight numbers, airports, dates and your sleeping hours. No names, bookings, hotels or places. */
export function code(l: Link, t: Trip, n: Nudge[]) {
  const r: Record<string, number> = {}; for (const x of n) r[x.day] = (r[x.day] ?? 0) + 1;
  const c: Code = { v: 2, k: l.k, f: myFlights(t).filter((f) => f.track !== false).map((f) => ({ key: keyOf(f), no: f.no, on: f.date, from: f.from.code, to: f.to.code, dep: f.dep ? Date.parse(f.dep) : undefined, arr: Date.parse(f.arr), alert: !f.whose, tz: f.from.tz, tz2: f.to.tz })), q: { sleep: t.sleep, wake: t.wake, bed: t.bed }, r, s: l.s, p: l.s ? l.p : null };
  return b64(new TextEncoder().encode(JSON.stringify(c)));
}
/** What a friend's phone needs: the trip, and the key to read the same live answers. Never the keys that send alerts, and nothing you've made in the book. */
export interface Share { detour: 'share'; v: 1; trip: Trip; live?: { k: string; pub: string } }
export const isShare = (x: unknown): x is Share => !!x && typeof x === 'object' && (x as Share).detour === 'share' && !!(x as Share).trip;
export function share(t: Trip, l: Link | undefined, keep: { ids: string[]; refs: boolean; notes: boolean }): Share {
  const items = t.items.filter((i) => keep.ids.includes(i.id)).map((i) => { const o = { ...i } as Item & { ref?: string; seat?: string; note?: string }; if (!keep.refs) { delete o.ref; delete o.seat; } if (!keep.notes) delete o.note; return o; });
  const used = JSON.stringify([items, t.days]), words = t.tr && Object.fromEntries(Object.entries(t.tr).filter(([en]) => used.includes(JSON.stringify(en).slice(1, -1))));
  return { detour: 'share', v: 1, trip: { ...t, items, tr: words }, live: l?.copied && !l.guest ? { k: l.k, pub: l.p.pub } : undefined };
}
/** On the friend's phone: read the same answers. Alerts are asked for separately. */
export async function join(x: Share) { const had = await load(); if (!x.live || (had && !had.guest)) return; const same = had?.p.pub === x.live.pub; await save({ k: x.live.k, p: { pub: x.live.pub, priv: '' }, s: same ? had!.s : null, guest: true, copied: 'guest' }); }
/** What a friend sends back so the alerts reach them too: where to send, when they sleep, and which flights they have. */
export const guestCode = (l: Link, t: Trip) => b64(new TextEncoder().encode(JSON.stringify({ v: 2, guest: 1, s: l.s, f: myFlights(t).filter((f) => !f.whose).map(keyOf) })));
/** Changes only when the copied code would no longer do its job. */
export const sig = (l: Link, t: Trip) => l.guest ? 'guest' : `2|${l.k.slice(0, 6)}|${l.s?.endpoint.slice(-24) ?? ''}|${myFlights(t).map((f) => `${keyOf(f)}${f.dep ?? f.arr}`).join()}`;
export async function unseal(k: string, b: Uint8Array): Promise<State> {
  const key = await crypto.subtle.importKey('raw', un64(k), 'AES-GCM', false, ['decrypt']);
  return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, key, b.slice(12)))) as State;
}
/** Two doors to the same file, because one of them is often shut in China. */
export async function pull(l: Link): Promise<State | 'none' | 'wrong'> {
  const r = repo(); if (!r) return 'none';
  let missing = 0;
  for (const u of [`https://api.github.com/repos/${r}/contents/live.bin?ref=live`, `https://raw.githubusercontent.com/${r}/live/live.bin?t=${Math.floor(Date.now() / 60000)}`]) try {
    const q = await fetch(u, { headers: u.includes('api.') ? { accept: 'application/vnd.github.raw' } : {}, cache: 'no-store', signal: AbortSignal.timeout(9000), referrerPolicy: 'no-referrer', credentials: 'omit' });
    if (q.status === 404) { missing++; continue; } if (!q.ok) continue;
    const b = new Uint8Array(await q.arrayBuffer()); try { return await unseal(l.k, b); } catch { return 'wrong'; }
  } catch { /* try the other door */ }
  if (missing) return 'none'; throw new Error('offline');
}
export type { Live };

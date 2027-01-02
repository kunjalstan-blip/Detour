// Keeping two phones in step. Each phone writes one locked note about itself, and reads the others'.
// The notes rest on public Nostr relays (NIP-78: private app data). A relay sees scrambled text, an address made from the key, and nothing else.
import type { Item, Trip } from './trip';
import type { Live } from './flight';

/** `k` opens the notes, and is the same on every phone in the trip. `me` is this phone. `send`: it writes as well as reads. */
export interface Pair { k: string; me: string; send: boolean; /** Asked, and only wants to read. */ quiet?: true; /** When this phone's note last got through, and what was in it. */ sent?: number; sig?: string; /** When it last heard back from a relay. */ seen?: number }
/** A few words caught with the + button. Never the photo or the recording that came with it. */
export interface Word { id: string; t: number; date: string; city: string; text?: string; feel?: string; place?: string; voice?: 1 }
/** What one phone tells the others. No photos, no recordings, no position. */
export interface Doc { v: 1; at: number; trip?: Pick<Trip, 'items' | 'loose' | 'tr'> & { lu?: number }; want: Record<string, number>; been: Record<string, number>; words: Word[]; nights: Record<string, { q?: string; a?: string; bite?: string; funny?: string; at: number }>; live: Live[] }
export type Pals = Record<string, Doc>;

const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const url = (b: Uint8Array) => btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
export const fresh = (send: boolean, k = url(crypto.getRandomValues(new Uint8Array(32)))): Pair => ({ k, me: hex(crypto.getRandomValues(new Uint8Array(8))), send });

/** Bookings carry the moment they were last changed, so the newest change wins on both phones. */
export type Stamped = Item & { u?: number };
const bare = (i: Item) => JSON.stringify({ ...i, u: undefined });
export const stamp = (old: Trip | null, next: Trip, t: number): Trip => { if (!old) return next; const was = new Map(old.items.map((i) => [i.id, i as Stamped])), n = { ...next, items: next.items.map((i) => { const o = was.get(i.id); return o && bare(o) === bare(i) ? (o.u && !(i as Stamped).u ? { ...i, u: o.u } : i) : { ...i, u: t }; }) } as Trip & { lu?: number }; if (JSON.stringify(old.loose) !== JSON.stringify(next.loose)) n.lu = t; return n; };
/** The newest version of every booking, and what changed. Nothing is ever taken away by another phone. */
export function blend(T: Trip, d: Doc): { trip: Trip; changed: string[] } {
  const x = d.trip; if (!x) return { trip: T, changed: [] }; const mine = new Map(T.items.map((i) => [i.id, i as Stamped])), changed: string[] = []; let items = T.items;
  for (const i of (x.items ?? []) as Stamped[]) { if (!i?.id || !i.kind) continue; const o = mine.get(i.id); if (o ? (i.u ?? 0) > (o.u ?? 0) : !!i.u) { if (!o || bare(o) !== bare(i)) changed.push(i.id); items = o ? items.map((q) => (q.id === i.id ? i : q)) : [...items, i]; } }
  const L = T as Trip & { lu?: number }, newer = (x.lu ?? 0) > (L.lu ?? 0), tr = x.tr && Object.keys(x.tr).some((k) => !(k in (T.tr ?? {}))) ? { ...x.tr, ...T.tr } : T.tr; if (newer) changed.push('loose');
  return { trip: items === T.items && !newer && tr === T.tr ? T : ({ ...T, items, tr, ...(newer ? { loose: x.loose, lu: x.lu } : {}) } as Trip), changed };
}

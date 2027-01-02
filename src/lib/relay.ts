// Leaving and collecting notes. They rest on public Nostr relays (NIP-78: private app data).
// A relay sees scrambled text, an address made from the key, and nothing else.
import { schnorr } from '@noble/curves/secp256k1.js';
import { gunzipSync, gzipSync, strFromU8, strToU8 } from 'fflate';
import type { Doc, Pair, Pals } from './pair';

export const RELAYS = ['wss://relay.damus.io', 'wss://nos.lol', 'wss://relay.primal.net', 'wss://nostr.mom'];
const hex = (b: Uint8Array) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const b64 = (b: Uint8Array) => { let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const un64 = (s: string) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const sha = async (...p: Uint8Array[]) => new Uint8Array(await crypto.subtle.digest('SHA-256', p.reduce((a, x) => { const o = new Uint8Array(a.length + x.length); o.set(a); o.set(x, a.length); return o; }, new Uint8Array()) as BufferSource));

/** One key from the file, two jobs: one half locks, the other half signs. Neither gives the other away. */
export async function keys(k: string) { const raw = un64(k), lock = await crypto.subtle.importKey('raw', await sha(strToU8('detour lock'), raw) as BufferSource, 'AES-GCM', false, ['encrypt', 'decrypt']), sign = await sha(strToU8('detour sign'), raw); return { lock, sign, pub: hex(schnorr.getPublicKey(sign)) }; }
type Keys = Awaited<ReturnType<typeof keys>>;
export interface Ev { id: string; pubkey: string; created_at: number; kind: number; tags: string[][]; content: string; sig: string }
export async function seal(K: Keys, me: string, d: Doc): Promise<Ev> {
  const iv = crypto.getRandomValues(new Uint8Array(12)), body = gzipSync(strToU8(JSON.stringify(d)), { level: 9 }), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv, additionalData: strToU8(me) as BufferSource }, K.lock, body as BufferSource)), all = new Uint8Array(12 + c.length); all.set(iv); all.set(c, 12);
  const e = { pubkey: K.pub, created_at: Math.floor(d.at / 1000), kind: 30078, tags: [['d', me]], content: b64(all) }, id = await sha(strToU8(JSON.stringify([0, e.pubkey, e.created_at, e.kind, e.tags, e.content])));
  return { ...e, id: hex(id), sig: hex(schnorr.sign(id, K.sign)) };
}
/** Only notes locked with our key open, and only under the name they were locked with. Anything else is ignored. */
export async function unseal(K: Keys, e: Ev): Promise<[string, Doc] | undefined> {
  try { const me = e.tags.find((t) => t[0] === 'd')?.[1]; if (e.pubkey !== K.pub || !me) return; const b = un64(e.content), d = JSON.parse(strFromU8(gunzipSync(new Uint8Array(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12), additionalData: strToU8(me) as BufferSource }, K.lock, b.slice(12)))))) as Doc; return d.v === 1 ? [me, d] : undefined; } catch { return undefined; }
}
/** One visit to every relay at once: leave our note, collect the others, hang up. Any one of them answering is enough. */
export async function visit(p: Pair, mine: Doc | undefined, ms = 9000): Promise<{ docs: Pals; heard: number; kept: number }> {
  const K = await keys(p.k), ev = mine && (await seal(K, p.me, mine)), docs: Pals = {}, got: Ev[] = [];
  const r = await Promise.all(RELAYS.map((u) => new Promise<[boolean, boolean]>((done) => {
    let w: WebSocket, heard = false, kept = false; const end = () => { clearTimeout(i); try { w?.close(); } catch { /* gone */ } done([heard, kept]); }, i = setTimeout(end, ms);
    try { w = new WebSocket(u); } catch { end(); return; }
    w.onopen = () => { if (ev) w.send(JSON.stringify(['EVENT', ev])); w.send(JSON.stringify(['REQ', 'd', { kinds: [30078], authors: [K.pub] }])); };
    w.onerror = w.onclose = end;
    w.onmessage = (m) => { try { const j = JSON.parse(String(m.data)) as [string, string, unknown]; if (j[0] === 'EVENT') got.push(j[2] as Ev); if (j[0] === 'EOSE' || j[0] === 'CLOSED') heard ||= j[0] === 'EOSE'; if (j[0] === 'OK' && j[2] === true) kept = true; if ((j[0] === 'EOSE' || j[0] === 'OK' || j[0] === 'CLOSED') && heard && (!ev || kept || j[0] === 'OK')) end(); } catch { /* not for us */ } };
  })));
  for (const e of got.sort((a, b) => a.created_at - b.created_at)) { const x = await unseal(K, e); if (x && x[0] !== p.me && x[1].at >= (docs[x[0]]?.at ?? 0)) docs[x[0]] = x[1]; }
  return { docs, heard: r.filter((x) => x[0]).length, kept: r.filter((x) => x[1]).length };
}

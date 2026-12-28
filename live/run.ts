// Runs on GitHub Actions. Asks VariFlight about your flights, then leaves an encrypted answer on the `live` branch.
// Nothing about the trip is ever printed: this log is public.
import { execFileSync } from 'node:child_process';
import { Vari, keep, nextLook, type Want } from './vari';
import { decide, fresh, type Code, type State } from './decide';
import { send, un64, b64 } from './push';

const MIN = 60000, MAX = Number(process.env.LOOKUPS ?? 98), LONGEST = Number(process.env.RUN_MINUTES ?? 330) * MIN, began = Date.now();
const git = (a: string[], input?: string | Uint8Array) => execFileSync('git', a, { input, maxBuffer: 1e8, stdio: ['pipe', 'pipe', 'ignore'] });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function seal(key: string, x: unknown) { const k = await crypto.subtle.importKey('raw', un64(key), 'AES-GCM', false, ['encrypt']), iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(x)))); const o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; }
async function open(key: string, b: Uint8Array) { const k = await crypto.subtle.importKey('raw', un64(key), 'AES-GCM', false, ['decrypt']); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12)))) as State; }

async function load(c: Code) {
  let calls = 0, s = fresh();
  try { git(['fetch', '-q', '--depth=1', 'origin', 'live']); } catch { return { s, calls }; }
  try { const [m, n] = git(['show', 'FETCH_HEAD:calls']).toString().trim().split(' '); if (m === 'total') calls = Number(n) || 0; } catch { /* first run */ }
  try { s = await open(c.k, new Uint8Array(git(['show', 'FETCH_HEAD:live.bin']))); } catch { /* a new phone or a new code: start again */ }
  return { s, calls };
}
/** One commit, replaced each time, so no history builds up. */
async function store(c: Code, s: State, calls: number) {
  const blob = (b: string | Uint8Array) => git(['hash-object', '-w', '--stdin'], b).toString().trim();
  const tree = git(['mktree'], `100644 blob ${blob(`total ${calls}\n`)}\tcalls\n100644 blob ${blob(await seal(c.k, s))}\tlive.bin\n`).toString().trim();
  const id = git(['-c', 'user.name=detour', '-c', 'user.email=detour@users.noreply.github.com', 'commit-tree', tree, '-m', 'live']).toString().trim();
  for (let i = 0; ; i++) try { git(['push', '-q', '-f', 'origin', `${id}:refs/heads/live`]); return; } catch (e) { if (i > 2) throw new Error('could not save'); await sleep(4000); }
}

async function main() {
  if (!process.env.TRIP) { console.log('No TRIP secret yet. Copy the code from Setup in the app.'); return; }
  let c: Code; try { c = JSON.parse(new TextDecoder().decode(un64(process.env.TRIP.trim()))); if (c.v !== 2 || !Array.isArray(c.f)) throw 0; } catch { console.log('::error::The TRIP secret isn’t a complete setup code. Copy it again.'); process.exitCode = 1; return; }
  const digest = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(process.env.TRIP.trim()))).slice(0, 12);
  let { s, calls } = await load(c);
  const key = process.env.VARIFLIGHT_KEY?.trim(), api = key ? new Vari(key, fetch, process.env.VARI_BASE || undefined) : null, tried = (s.tried ??= {});
  const push = async (m: unknown, ttl: number) => { if (!c.s || !c.p) return 0; const st = await send(c.s, m, { ...c.p, subject: 'https://github.com' }, ttl).catch(() => 0); if (st === 404 || st === 410) c.s = null; return st; };
  const when = (w: Want) => nextLook(w, s.live[w.key], tried[w.key]);
  /** Is there one to spare, after keeping some back for every other flight still to come? */
  const spare = (w: Want) => MAX - calls > c.f.filter((o) => o !== w && Date.now() < o.arr && !s.live[o.key]?.cancelled).reduce((n, o) => n + keep(o), 0);
  const why = (e: unknown) => (/\b401\b/.test(String(e)) ? 'badkey' : /\b403\b|balance|余额/i.test(String(e)) ? 'spent' : 'fail');
  const look = async (w: Want) => { const n = api!.calls; try { const l = await api!.flight(w, Date.now()); tried[w.key] = Date.now(); if (l) s.live[w.key] = l; s.err = undefined; return !!l; } catch (e) { s.err = why(e); return false; } finally { calls += api!.calls - n; } };
  for (;;) {
    const now = Date.now(), old = s.err; let dirty = false;
    const due = c.f.filter((w) => when(w) <= now + 30000 && now < w.arr + 12 * 3600000 && spare(w));
    if (api && s.err && s.err !== 'spent') try { await api.ok(); s.err = undefined; } catch (e) { s.err = why(e); }
    if (!api) s.err = 'nokey'; else if (s.err === 'badkey') { /* nothing to do until it's replaced */ } else if (calls >= MAX) s.err = 'spent';
    else for (const w of due) { await look(w); dirty = true; if (s.err) break; await sleep(Number(process.env.GAP ?? 2000)); }
    if (s.hello !== `${digest} ${s.err ?? ''}`) {
      // A new code, or something changed about the key. The very first time, try three real flights so we know the answers are there.
      if (api && calls < MAX && !s.err) try { await api.ok(); } catch (e) { s.err = why(e); }
      if (api && !s.err && !s.test) { const three = c.f.filter((w) => w.alert && now < w.arr).slice(0, 3); let n = 0; for (const w of three) { if (s.live[w.key] || (await look(w))) n++; if (s.err) break; } if (!s.err) s.test = [n, three.length]; }
      if (s.err !== 'fail' && s.hello !== `${digest} ${s.err ?? ''}`) { const st = await push({ k: 'hello', e: s.err }, 3600); s.hello = `${digest} ${s.err ?? ''}`; console.log(s.err ? `Set up, but: ${s.err}` : `Connected. Found ${s.test?.[0]} of ${s.test?.[1]} test flights.`, c.s ? `Test alert: ${st === 201 || st === 200 ? 'sent' : `failed (${st})`}` : 'Alerts are off.'); }
      dirty = true;
    }
    const msgs = decide(c, s, now); if (msgs.length) dirty = true;
    if (s.err !== old) dirty = true;
    if (dirty || now - (s.at ?? 0) > 3 * 3600000) { s.at = now; await store(c, s, calls); } // remember first, so a crash can't send twice
    for (const m of msgs) { const l = { ...s.live[m.f] }; await push({ ...m, l }, 7200); }
    console.log(`Checked. ${due.length} looked up, ${msgs.length} alerts, ${calls} lookups so far.`);
    // Stay while a flight is close, else leave it to the next scheduled run.
    const next = Math.min(...c.f.map((w) => { const n = when(w); return n - Date.now() > 100 * MIN || Date.now() > w.arr + 12 * 3600000 || !spare(w) ? Infinity : n; }));
    if (next === Infinity || !api || s.err === 'badkey' || s.err === 'spent' || Date.now() - began > LONGEST || process.env.ONCE) break;
    await sleep(Math.max(s.err ? 6 * MIN : 60000, Math.min(15 * MIN, next - Date.now())));
  }
  if (c.f.every((w) => Date.now() > w.arr + 36 * 3600000)) { console.log('Trip over. Switching the schedule off.'); try { execFileSync('gh', ['workflow', 'disable', 'live.yml'], { stdio: 'ignore' }); } catch { /* no matter */ } }
}
await main();

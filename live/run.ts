// Runs on GitHub Actions. Asks FlightAware about your flights, then leaves an encrypted answer on the `live` branch.
// Nothing about the trip is ever printed: this log is public.
import { execFileSync } from 'node:child_process';
import { Aero, every } from './aero';
import { decide, fresh, type Code, type State } from './decide';
import { send, un64, b64 } from './push';

const MIN = 60000, MAX = Number(process.env.MONTHLY_CALLS ?? 700), LONGEST = Number(process.env.RUN_MINUTES ?? 330) * MIN, began = Date.now();
const git = (a: string[], input?: string | Uint8Array) => execFileSync('git', a, { input, maxBuffer: 1e8, stdio: ['pipe', 'pipe', 'ignore'] });
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
const month = () => new Date().toISOString().slice(0, 7);

export async function seal(key: string, x: unknown) { const k = await crypto.subtle.importKey('raw', un64(key), 'AES-GCM', false, ['encrypt']), iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(x)))); const o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; }
async function open(key: string, b: Uint8Array) { const k = await crypto.subtle.importKey('raw', un64(key), 'AES-GCM', false, ['decrypt']); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12)))) as State; }

async function load(c: Code) {
  let calls = 0, s = fresh();
  try { git(['fetch', '-q', '--depth=1', 'origin', 'live']); } catch { return { s, calls }; }
  try { const [m, n] = git(['show', 'FETCH_HEAD:calls']).toString().trim().split(' '); if (m === month()) calls = Number(n) || 0; } catch { /* first run */ }
  try { s = await open(c.k, new Uint8Array(git(['show', 'FETCH_HEAD:live.bin']))); } catch { /* a new phone or a new code: start again */ }
  return { s, calls };
}
/** One commit, replaced each time, so no history builds up. */
async function store(c: Code, s: State, calls: number) {
  const blob = (b: string | Uint8Array) => git(['hash-object', '-w', '--stdin'], b).toString().trim();
  const tree = git(['mktree'], `100644 blob ${blob(`${month()} ${calls}\n`)}\tcalls\n100644 blob ${blob(await seal(c.k, s))}\tlive.bin\n`).toString().trim();
  const id = git(['-c', 'user.name=detour', '-c', 'user.email=detour@users.noreply.github.com', 'commit-tree', tree, '-m', 'live']).toString().trim();
  for (let i = 0; ; i++) try { git(['push', '-q', '-f', 'origin', `${id}:refs/heads/live`]); return; } catch (e) { if (i > 2) throw new Error('could not save'); await sleep(4000); }
}

async function main() {
  if (!process.env.TRIP) { console.log('No TRIP secret yet. Copy the code from Setup in the app.'); return; }
  let c: Code; try { c = JSON.parse(new TextDecoder().decode(un64(process.env.TRIP.trim()))); if (c.v !== 1 || !Array.isArray(c.f)) throw 0; } catch { console.log('::error::The TRIP secret isn’t a complete setup code. Copy it again.'); process.exitCode = 1; return; }
  const digest = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(process.env.TRIP.trim()))).slice(0, 12);
  let { s, calls } = await load(c);
  const api = process.env.AERO_KEY ? new Aero(process.env.AERO_KEY.trim(), fetch, process.env.AERO_BASE || undefined) : null;
  const push = async (m: unknown, ttl: number) => { if (!c.s || !c.p) return 0; const st = await send(c.s, m, { ...c.p, subject: 'https://github.com' }, ttl).catch(() => 0); if (st === 404 || st === 410) c.s = null; return st; };
  for (;;) {
    const now = Date.now(); let dirty = false; const old = s.err;
    const due = c.f.filter((w) => { const g = every(w, s.live[w.key], now); return g !== Infinity && now - (s.live[w.key]?.fetched ?? 0) >= g - 30000; });
    if (!api) s.err = 'nokey';
    else if (calls >= MAX) s.err = 'spent';
    else if (!due.length && (!s.err || s.err === 'nokey' || s.err === 'badkey') && s.hello === digest) s.err = s.err === 'badkey' ? s.err : undefined;
    if (api && calls < MAX) for (const w of due) {
      const before = api.calls;
      try { const { live } = await api.flight(w, s.live[w.key], now); if (live) s.live[w.key] = live; else if (s.live[w.key]) s.live[w.key].fetched = now; s.err = undefined; } catch (e) { s.err = /401|403/.test(String(e)) ? 'badkey' : 'fail'; }
      calls += api.calls - before; dirty = true; if (due.length > 1) await sleep(Number(process.env.GAP ?? 7000));
    }
    if (s.hello !== digest) {
      // First run with this code: check the key even if no flight is close, then say hello.
      if (api && !due.length) { const st = await fetch(`${process.env.AERO_BASE || 'https://aeroapi.flightaware.com/aeroapi'}/account/usage`, { headers: { 'x-apikey': process.env.AERO_KEY!.trim() } }).then((r) => r.status).catch(() => 0); s.err = st === 401 || st === 403 ? 'badkey' : undefined; }
      const st = await push({ k: 'hello', e: s.err }, 3600); if (!s.err) s.hello = digest; dirty = true; console.log(s.err ? `Set up, but: ${s.err}` : 'Connected.', c.s ? `Test alert: ${st === 201 || st === 200 ? 'sent' : `failed (${st})`}` : 'Alerts are off.');
    }
    const msgs = decide(c, s, now); if (msgs.length) dirty = true;
    if (s.err !== old) dirty = true;
    if (dirty || now - (s.at ?? 0) > 3 * 3600000) { s.at = now; await store(c, s, calls); } // remember first, so a crash can't send twice
    for (const m of msgs) { const l = { ...s.live[m.f] }; if (JSON.stringify(l).length > 2600) delete l.route; await push({ ...m, l }, 7200); }
    console.log(`Checked. ${due.length} looked up, ${msgs.length} alerts, ${calls} lookups this month.`);
    // Stay while a flight is close, else leave it to the next scheduled run.
    const next = Math.min(...c.f.map((w) => { const l = s.live[w.key], g = every(w, l, Date.now()); return g > 35 * MIN ? Infinity : (l?.fetched ?? Date.now()) + g; }));
    if (next === Infinity || Date.now() - began > LONGEST || process.env.ONCE) break;
    await sleep(Math.max(60000, Math.min(15 * MIN, next - Date.now())));
  }
  if (c.f.every((w) => Date.now() > w.arr + 36 * 3600000)) { console.log('Trip over. Switching the schedule off.'); try { execFileSync('gh', ['workflow', 'disable', 'live.yml'], { stdio: 'ignore' }); } catch { /* no matter */ } }
}
await main();

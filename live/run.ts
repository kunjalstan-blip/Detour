// Runs on GitHub Actions. Asks FlightAware about your flights (VariFlight as well, if it has a key), then leaves an encrypted answer on the `live` branch.
// Nothing about the trip is ever printed: this log is public.
import { forecast, hours } from './wx';
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { Aero, every } from './aero';
import { Vari, keep, nextLook, type Want } from './vari';
import { decide, fresh, wakeups, type Code, type State } from './decide';
import { send, un64, b64 } from './push';

const MIN = 60000, MAX = Number(process.env.LOOKUPS ?? 98), MONTHLY = Number(process.env.MONTHLY_CALLS ?? 700), LONGEST = Number(process.env.RUN_MINUTES ?? 330) * MIN, began = Date.now();
const git = (a: string[], input?: string | Uint8Array) => execFileSync('git', a, { input, maxBuffer: 1e8, stdio: ['pipe', 'pipe', 'ignore'] });
const month = () => new Date().toISOString().slice(0, 7);
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

export async function seal(key: string, x: unknown) { const k = await crypto.subtle.importKey('raw', un64(key), 'AES-GCM', false, ['encrypt']), iv = crypto.getRandomValues(new Uint8Array(12)), c = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, k, new TextEncoder().encode(JSON.stringify(x)))); const o = new Uint8Array(12 + c.length); o.set(iv); o.set(c, 12); return o; }
async function open(key: string, b: Uint8Array) { const k = await crypto.subtle.importKey('raw', un64(key), 'AES-GCM', false, ['decrypt']); return JSON.parse(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: b.slice(0, 12) }, k, b.slice(12)))) as State; }

async function load(c: Code) {
  let calls = 0, aero = 0, s = fresh();
  try { git(['fetch', '-q', '--depth=1', 'origin', 'live']); } catch { return { s, calls, aero }; }
  try { for (const x of git(['show', 'FETCH_HEAD:calls']).toString().trim().split('\n')) { const [m, n] = x.split(' '); if (m === 'total') calls = Number(n) || 0; if (m === month()) aero = Number(n) || 0; } } catch { /* first run */ }
  try { s = await open(c.k, new Uint8Array(git(['show', 'FETCH_HEAD:live.bin']))); } catch { /* a new phone or a new code: start again */ }
  return { s, calls, aero };
}
/** One commit, replaced each time, so no history builds up. */
async function store(c: Code, s: State, calls: number, aero: number) {
  const blob = (b: string | Uint8Array) => git(['hash-object', '-w', '--stdin'], b).toString().trim();
  const tree = git(['mktree'], `100644 blob ${blob(`${month()} ${aero}\ntotal ${calls}\n`)}\tcalls\n100644 blob ${blob(await seal(c.k, s))}\tlive.bin\n`).toString().trim();
  const id = git(['-c', 'user.name=detour', '-c', 'user.email=detour@users.noreply.github.com', 'commit-tree', tree, '-m', 'live']).toString().trim();
  for (let i = 0; ; i++) try { git(['push', '-q', '-f', 'origin', `${id}:refs/heads/live`]); return; } catch (e) { if (i > 2) throw new Error('could not save'); await sleep(4000); }
}

async function main() {
  if (!process.env.TRIP) { console.log('No TRIP secret yet. Copy the code from Setup in the app.'); return; }
  let c: Code; try { c = JSON.parse(new TextDecoder().decode(un64(process.env.TRIP.trim()))); if (c.v !== 2 || !Array.isArray(c.f)) throw 0; } catch { console.log('::error::The TRIP secret isn’t a complete setup code. Copy it again.'); process.exitCode = 1; return; }
  const digest = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(process.env.TRIP.trim()))).slice(0, 12);
  let { s, calls, aero } = await load(c);
  const env = (k: string) => process.env[k]?.trim() || undefined, A = env('AERO_KEY') ? new Aero(env('AERO_KEY')!, fetch, env('AERO_BASE')) : null, V = env('VARIFLIGHT_KEY') ? new Vari(env('VARIFLIGHT_KEY')!, fetch, env('VARI_BASE')) : null;
  const tried = (s.tried ??= {}), tried2 = (s.tried2 ??= {}), miss = (s.miss ??= {}), GAP = Number(process.env.GAP ?? 7000);
  // Friends on the same trip: their own phones, the same alerts, for the flights they're on.
  const pals = (process.env.FRIEND ?? '').split(/\s+/).filter(Boolean).flatMap((x) => { try { const g = JSON.parse(new TextDecoder().decode(un64(x))) as { guest?: number; s?: NonNullable<Code['s']>; f?: string[] }; return g.guest === 1 && /^https:\/\//.test(g.s?.endpoint ?? '') && Array.isArray(g.f) ? [{ s: g.s!, f: g.f, id: g.s!.endpoint.slice(-10) }] : []; } catch { console.log('::warning::One of the FRIEND codes isn’t complete. Ask for it again.'); return []; } });
  const toPals = async (m: unknown, ttl: number, only?: string, who = pals) => { let n = 0; if (c.p) for (const g of who) { if ((s.gone ??= []).includes(g.id) || (only && !g.f.includes(only))) continue; const st = await send(g.s, m, { ...c.p, subject: 'https://github.com' }, ttl).catch(() => 0); if (st === 404 || st === 410) s.gone.push(g.id); else if (st === 200 || st === 201) n++; } return n; };
  const push = async (m: unknown, ttl: number) => { if (!c.s || !c.p) return 0; const st = await send(c.s, m, { ...c.p, subject: 'https://github.com' }, ttl).catch(() => 0); if (st === 404 || st === 410) c.s = null; return st; };
  const both = async (m: unknown, ttl: number, f?: string) => { await push(m, ttl); await toPals(m, ttl, f || undefined); };
  const why = (e: unknown) => (/\b401\b/.test(String(e)) ? 'badkey' : /\b(402|403)\b|balance|余额/i.test(String(e)) ? 'spent' : 'fail');
  let errA: string | undefined, errV: string | undefined;
  const open4 = (w: Want) => Date.now() < w.arr + 12 * 3600000;
  /** FlightAware's next look at this flight. */
  const nextA = (w: Want) => { if (!A || errA === 'badkey' || errA === 'spent' || aero >= MONTHLY || !open4(w)) return Infinity; const g = every(w, s.live[w.key], Date.now()); return g === Infinity ? Infinity : (tried[w.key] ?? 0) + g; };
  /** VariFlight fills in when FlightAware has no key, no answer or no such flight. Some lookups are kept back for every other flight to come. */
  const nextV = (w: Want) => { if (!V || errV === 'badkey' || errV === 'spent' || !open4(w) || (A && !errA && aero < MONTHLY && !miss[w.key])) return Infinity; const back = c.f.filter((o) => o !== w && Date.now() < o.arr && !s.live[o.key]?.cancelled).reduce((n, o) => n + keep(o), 0); return MAX - calls > (A ? 0 : back) ? nextLook(w, s.live[w.key], Math.max(tried2[w.key] ?? 0, s.live[w.key]?.src === 'FlightAware' ? s.live[w.key].fetched : 0)) : Infinity; };
  const lookA = async (w: Want) => { const n = A!.calls, had = s.live[w.key]; try { const l = await A!.flight(w, had?.src === 'FlightAware' ? had : undefined, Date.now()); tried[w.key] = Date.now(); miss[w.key] = !l; if (l) s.live[w.key] = l; errA = undefined; } catch (e) { errA = why(e); } finally { aero += A!.calls - n; } };
  const lookV = async (w: Want) => { const n = V!.calls; try { const l = await V!.flight(w, Date.now()); tried2[w.key] = Date.now(); if (l) s.live[w.key] = l; errV = undefined; return !!l; } catch (e) { errV = why(e); return false; } finally { calls += V!.calls - n; } };
  // Every run starts by checking the keys, so a replaced one is noticed straight away. This doesn't use up a lookup.
  if (A) try { await A.ok(); } catch (e) { errA = why(e); }
  if (V) try { await V.ok(); } catch (e) { errV = why(e); }
  s.timer = process.env.TIMER !== 'no';
  for (;;) {
    const now = Date.now(), old = s.err; let dirty = false, n = 0;
    for (const w of c.f) if (nextA(w) <= now + 30000) { if (n++) await sleep(GAP); await lookA(w); dirty = true; if (errA) break; }
    for (const w of c.f) if (nextV(w) <= now + 30000) { n++; await lookV(w); dirty = true; if (errV) break; }
    // One working source is enough. Otherwise say what's wrong with the main one.
    s.err = !A && !V ? 'nokey' : (A && !errA && aero < MONTHLY) || (V && !errV && calls < MAX) ? undefined : (A ? errA : errV) ?? 'spent';
    const mark = `${digest} ${s.err ?? ''}`;
    if (s.hello !== mark && s.err !== 'fail') {
      // The very first time, ask about real flights, so we know the answers are there before the trip needs them.
      if (!s.err && (!s.test || (A && s.test[2] !== 'FlightAware'))) {
        const mine = c.f.filter((w) => now < w.arr), few = A && !errA ? mine : mine.filter((w) => w.alert).slice(0, 3); let k = 0;
        for (const [i, w] of few.entries()) if (A && !errA) { if (i || n) await sleep(GAP); const b = A.calls; try { if (await A.knows(w)) k++; } catch (e) { errA = why(e); } aero += A.calls - b; } else if (s.live[w.key] || (await lookV(w))) k++;
        s.test = [k, few.length, A && !errA ? 'FlightAware' : 'VariFlight'];
      }
      const st = await push({ k: 'hello', e: s.err }, 3600); s.hello = mark; dirty = true;
      console.log(s.err ? `Set up, but: ${s.err}` : `Connected. ${s.test?.[2]} knows ${s.test?.[0]} of ${s.test?.[1]} flights.`, c.s ? `Test alert: ${st === 201 || st === 200 ? 'sent' : `failed (${st})`}` : 'Alerts are off.');
    }
    // A friend's phone says hello once, the first time its code is here.
    const fresh2 = pals.filter((g) => !(s.met ??= []).includes(g.id)); if (fresh2.length && c.p) { const n2 = await toPals({ k: 'hello', e: s.err }, 3600, undefined, fresh2); s.met!.push(...fresh2.map((g) => g.id)); dirty = true; console.log(`Friends’ phones: ${n2} of ${fresh2.length} test alerts sent.`); }
    // It answers but has none of the flights: too early, or a format we can't read? Ask once about someone else's, then try ours again.
    if (V && !errV && s.probed !== 2 && s.test?.[2] === 'VariFlight' && !s.test[0]) {
      s.probed = 2; dirty = true; const n0 = V.calls; let good = false;
      try { const p = await V.probe(new Date(now + 80 * 3600000).toISOString().slice(0, 10)); good = p.readable; console.log(`A sample flight, 3 days ahead: ${good ? 'readable' : 'not readable'} (${p.says})`); } catch (e) { console.log(`A sample flight: ${why(e)}`); }
      calls += V.calls - n0;
      if (good) { const few = c.f.filter((w) => now < w.arr && w.alert).slice(0, 3); let k = 0; for (const w of few) if (await lookV(w)) k++; s.test = [k, few.length, 'VariFlight']; console.log(`Asked again: VariFlight knows ${k} of ${few.length} flights.`); }
    }
    // The weather, a few times a day, from four days before the first flight. Missing it is never a problem.
    if (now - (s.wx?.at ?? 0) > 5 * 3600000 && c.f.some((w) => now > w.arr - 5 * 86400000) && c.f.some((w) => now < w.arr)) try { s.wx = { ...(await forecast(now, fetch, env('WX_BASE'))), h: s.wx?.h, ha: s.wx?.ha }; dirty = true; console.log('Weather: fetched'); } catch { console.log('Weather: not this time'); }
    // And hour by hour, on every run while the trip is on.
    if (s.wx && now - (s.wx.ha ?? 0) > 25 * MIN && c.f.some((w) => now > w.arr - 2 * 86400000) && c.f.some((w) => now < w.arr)) try { s.wx.h = await hours(fetch, env('WX_BASE')); s.wx.ha = now; dirty = true; console.log('Rain by the hour: fetched'); } catch { console.log('Rain by the hour: not this time'); }
    const msgs = decide(c, s, now); if (!msgs.length) msgs.push(...wakeups(c, s, now)); // a flight always goes first
    if (dirty || msgs.length || s.err !== old || now - (s.at ?? 0) > 80 * MIN) { s.at = now; await store(c, s, calls, aero); } // remember first, so a crash can't send twice
    for (const m of msgs) {
      // A wake-up brings the forecast and the flight nearest in time, in case the phone hasn't been opened for a while. The phone chooses what to say.
      if (m.k === 'now') { const near = c.f.map((w) => s.live[w.key]).filter((x) => x && Math.abs((x.in ?? 0) - now) < 6 * 3600000).sort((a, b) => Math.abs(a.in! - now) - Math.abs(b.in! - now))[0], l = { ...(s.live[m.f] ?? near) }, day = new Date(now + 8 * 3600000).toISOString().slice(0, 10); delete l.route; await both({ k: 'now', l, wx: s.wx && { at: s.wx.at, h: s.wx.h, ha: s.wx.ha, c: Object.fromEntries(Object.entries(s.wx.c).map(([k, d]) => [k, d!.filter((x) => x[0] >= day).slice(0, 4)])) } }, 3000, m.f); continue; }
      const l = { ...s.live[m.f] }; if (JSON.stringify(l).length > 2600) delete l.route; await both({ ...m, l }, 7200, m.f);
    }
    console.log(`Checked. ${n} looked up, ${msgs.length} alerts. So far: ${aero} FlightAware this month, ${calls} VariFlight.`);
    // Stay awake while something is close. Otherwise the next run, half an hour from now, picks it up.
    const next = Math.min(...c.f.flatMap((w) => [nextA(w), nextV(w)]).filter((x) => x - Date.now() < 45 * MIN));
    if (next === Infinity || Date.now() - began > LONGEST || process.env.ONCE) break;
    await sleep(Math.max(errA || errV ? 6 * MIN : 60000, Math.min(15 * MIN, next - Date.now())));
  }
  if (c.f.every((w) => Date.now() > w.arr + 36 * 3600000)) { console.log('Trip over. Switching the schedule off.'); writeFileSync('/tmp/over', ''); try { execFileSync('gh', ['workflow', 'disable', 'live.yml'], { stdio: 'ignore' }); } catch { /* no matter */ } }
}
await main();

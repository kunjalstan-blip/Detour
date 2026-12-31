// One test alert to the phone. Prints nothing about the trip.
import { send, un64 } from './push';
import type { Code } from './decide';
const c = JSON.parse(new TextDecoder().decode(un64(process.env.TRIP!.trim()))) as Code;
if (!c.s || !c.p) { console.log('RESULT alerts are not in the setup code'); process.exit(1); }
const st = await send(c.s, { k: 'now', at: Date.parse('2027-01-06T12:45:00+08:00') }, { ...c.p, subject: 'https://github.com' }, 3600);
console.log(`RESULT ${st} from ${/apple/.test(new URL(c.s.endpoint).hostname) ? 'Apple' : 'another push service'} at ${new Date().toISOString()}`);

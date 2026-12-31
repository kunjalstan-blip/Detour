import { useEffect } from 'react';
import { say, buzz, useStore, write } from './store';
import { farAway, near } from '../lib/smart';
import { dateIn, isRehearsing } from '../lib/clock';
import type { Trip } from '../lib/trip';
/** While the app is open: a word when you wander close to something good. Three a day, each place once. */
export function usePing(T: Trip | null, t: number) {
  const { d, live, here } = useStore();
  useEffect(() => {
    if (!T || !here || !d.loc || isRehearsing() || (here.kmh ?? 0) > 30 || here.acc > 300) return; const day = dateIn(t, T.tz), h = d.hello?.day === day ? d.hello.ids : []; if (h.length >= 3) return;
    const x = near(T, t, d, live, [here.lat, here.lon], T.tz, 1).find((q) => q.away! < 0.7 && !q.idea?.rough && q.score > 44 && !h.includes(q.id)); if (!x) return;
    write((y) => { y.hello = { day, ids: [...h, x.id] }; }); say(`${x.title}: ${farAway(x.away!)}. ${x.why}.`, `#/idea/${x.id}`, 7000); buzz();
  }, [here && `${here.lat.toFixed(3)},${here.lon.toFixed(3)}`, Math.floor(t / 300000)]);
}

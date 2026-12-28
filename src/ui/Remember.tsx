import { useMemo, useState } from 'react';
import { Shot, useNow } from './bits';
import { notesOf, usePhotos } from './Book';
import { Player } from './Film';
import { useStore } from './store';
import { rnd } from '../book/art';
import { choose } from '../book/pages';
import { dateIn, niceDate } from '../lib/clock';
import { km } from '../lib/geo';
/** Something from earlier in the trip, handed back. Same spot first, if you're standing on it. */
export function Remember() {
  const { d, trip, here } = useStore(), T = trip!, t = useNow(600000), [ph] = usePhotos(), notes = useMemo(() => notesOf(d), [d]), [film, setF] = useState(''), today = dateIn(t, T.tz), hour = Math.floor(t / 14400000);
  const one = useMemo(() => {
    const old = [...choose(ph.filter((p) => p.date < today), 40).map((p) => ({ date: p.date, photo: p.id, text: d.book?.cap?.[p.id], place: p.place, lat: p.lat, lon: p.lon })), ...(notes.moments ?? []).filter((m) => m.date < today && (m.text || m.photo)).map((m) => ({ date: m.date, photo: m.photo, text: m.text, place: m.place, lat: m.lat, lon: m.lon }))]; if (!old.length) return;
    const spot = here ? old.find((x) => x.lat !== undefined && km([x.lat, x.lon!], [here.lat, here.lon]) < 0.25) : undefined; return { ...(spot ?? old[Math.floor(rnd(`m${hour}`)() * old.length)]), spot: !!spot };
  }, [ph.length, notes, today, hour, here && `${here.lat.toFixed(3)}${here.lon.toFixed(3)}`]);
  if (!one) return null; const n = Math.round((Date.parse(today) - Date.parse(one.date)) / 864e5), when = n === 1 ? 'yesterday' : `${n} days ago`;
  return <section className="remember"><button onClick={() => setF(one.date)} aria-label={`Watch ${niceDate(one.date)}`}><span className="prnt">{one.photo ? <Shot id={one.photo} /> : <q>{one.text}</q>}{one.photo && one.text && <em>{one.text}</em>}</span><span className="rt"><b>{one.spot ? 'You’ve stood here before' : `This was ${when}`}</b><small>{[one.place, 'Tap to watch the day'].filter(Boolean).join('. ')}</small></span></button>{film && <Player T={T} d={notes} photos={ph} day={film} close={() => setF('')} />}</section>;
}

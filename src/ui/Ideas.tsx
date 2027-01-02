import { useTheirs } from './Share';
import { isZh } from '../i18n/tr';
import { ideaIn } from '../lib/maps';
import { useEffect, useMemo, useState } from 'react';
import { Buddy } from './Buddy';
import { calm, Back, Deck, Driver, Fit, Icon, Pic, Wipe, carry, lift, travel, useNow } from './bits';
import { goTo, react, useStore, write } from './store';
import { PLACE, type CityId } from '../content/lines';
import { IDEAS, MOODS, type Idea, type Mood } from '../content/ideas';
import { pic, CREDITS } from '../content/pics';
import { CanIt } from './Can';
import { away, mood } from './Now';
import { niceDate, dateIn, minsIn } from '../lib/clock';

const picked = () => { const p = !!sessionStorage.getItem('pick'); sessionStorage.removeItem('pick'); return p; };
const CITIES: CityId[] = ['kunming', 'dali', 'banna', 'chengdu'];
export function Ideas({ city }: { city: CityId }) {
  const { trip, d, pals } = useStore(), pw = useMemo(() => new Set(Object.values(pals).flatMap((x) => [...Object.keys(x.want ?? {}), ...Object.keys(x.been ?? {})])), [pals]), T = trip!, t = useNow(60000), [m, setM] = useState<Mood | 'Kept' | 'Pick for me' | ''>(() => (picked() ? 'Pick for me' : '')), p = PLACE[city], all = IDEAS.filter((i) => i.city === city), list = all.filter((i) => !m || m === 'Pick for me' || (m === 'Kept' ? d.want[i.id] || d.been[i.id] || pw.has(i.id) : i.mood === m)), kept = all.some((i) => d.want[i.id] || d.been[i.id] || pw.has(i.id));
  useEffect(() => { const f = () => { if (picked()) setM('Pick for me'); }; f(); addEventListener('pick', f); return () => removeEventListener('pick', f); }, []);
  useEffect(() => { if (m !== 'Pick for me') return; const i = setTimeout(() => { const c = document.querySelector('.ideas .chips'); if (c) scrollTo({ top: c.getBoundingClientRect().top + scrollY - 20, behavior: calm() ? 'auto' : 'smooth' }); }, 420); return () => clearTimeout(i); }, [m]);
  const day = (id: string) => { const x = Object.entries(T.loose ?? {}).find(([k, v]) => v.includes(id) && k >= dateIn(t, T.tz)); return x ? niceDate(x[0]).split(',')[0].split(' ')[0] : ''; };
  const order = mood(minsIn(t, T.tz)), deck = useMemo(() => all.filter((i) => !d.been[i.id] && !d.want[i.id]).sort((a, b) => order.indexOf(a.mood) - order.indexOf(b.mood)), [city]);
  return <main className="ideas">
    <nav className="cities" aria-label="Places">{CITIES.map((c) => <a key={c} href={`#/ideas/${c}`} aria-current={c === city ? 'true' : undefined} ><span lang="zh" aria-hidden="true">{PLACE[c].hz}</span><b>{c === 'banna' ? 'Banna' : PLACE[c].name}</b></a>)}</nav>
    <header key={city}><div className={`window n${p.hz.length}`} lang="zh" aria-hidden="true" style={{ backgroundImage: `url(${pic(p.day[0])})` }}>{p.hz}</div>{isZh() ? <h1 className="hush">{p.name}</h1> : <Fit max={96}>{p.name}</Fit>}</header><Buddy>In no order. Skip all of it if the noodles are good.</Buddy>
    <div className="chips" role="group" aria-label="Filter">{(['Pick for me', ...MOODS.filter((x) => all.some((i) => i.mood === x)), ...(kept ? ['Kept'] : [])] as (Mood | 'Kept' | 'Pick for me')[]).map((x) => <button key={x} aria-pressed={m === x} onClick={() => setM(m === x ? '' : x)}>{x}</button>)}</div>
    {m === 'Pick for me' ? <><p className="lead">Right to keep, left for not now.</p><Deck items={deck} tag={(i) => away(T, i, t) || i.mood} onKeep={(i) => { write((x) => { x.want[i.id] = t; }); react('want'); }} open={(i, el) => { lift(i.id, el); goTo(`#/idea/${i.id}`); }} /></> : <div className="wall" key={m}>{list.map((i) => <a key={i.id} href={`#/idea/${i.id}`} className={d.been[i.id] ? 'been' : ''} onClick={(e) => lift(i.id, e.currentTarget)}><Wipe><Pic k={i.pic} zh={i.zh} style={carry(i.id)} />{d.want[i.id] && !d.been[i.id] ? <i className="mk"><Icon k="heart" solid /></i> : d.been[i.id] ? <i className="mk"><Icon k="check" /></i> : null}</Wipe><b>{i.name}</b><span>{i.hook}</span><Theirs id={i.id} /><small>{[away(T, i, t), day(i.id) && `loosely ${day(i.id)}`].filter(Boolean).join(', ')}</small></a>)}</div>}
  </main>;
}
function Theirs({ id }: { id: string }) { const x = useTheirs(id), { d } = useStore(); return x.been || x.want ? <span className="theirs"><Icon k={x.been ? 'check' : 'heart'} solid={!x.been} />{x.been ? 'Your friend went' : d.want[id] ? 'You both kept this' : 'Your friend kept this'}</span> : null; }
export function IdeaPage({ i }: { i: Idea }) {
  const { trip, d } = useStore(), t = useNow(60000), want = !!d.want[i.id], been = !!d.been[i.id], [drv, setD] = useState(false), near = IDEAS.filter((x) => x.city === i.city && x.id !== i.id).sort((a, b) => Math.hypot(a.lat - i.lat, a.lon - i.lon) - Math.hypot(b.lat - i.lat, b.lon - i.lon)).slice(0, 4);
  const facts: [string, string | undefined][] = [['Best light', i.light], ['Takes', i.time], ['Order', i.eat], ['From where you sleep', away(trip!, i, t)], ['Good to know', i.know]];
  return <main className="one"><div className="lead-photo"><Pic k={i.pic} zh={i.zh} style={{ viewTransitionName: 'travel' }} /><Back to={travel.from || `#/ideas/${i.city}`} />{i.cap && <small className="cap">{i.cap}</small>}</div>
    <div className="text"><p className="zh" lang="zh">{i.zh}</p><Fit max={84} as="h1">{i.name}</Fit><p className="hook">{i.hook}</p><Theirs id={i.id} /><CanIt i={i} /><p>{i.about}</p>
      <dl>{facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      <div className="acts"><button className="pill" aria-pressed={want} onClick={() => { write((x) => { if (want) delete x.want[i.id]; else x.want[i.id] = t; }); if (!want) react('want'); }}><Icon k="heart" solid={want} />{want ? 'Kept' : 'Keep'}</button><button className="pill" aria-pressed={been} onClick={() => { write((x) => { if (been) delete x.been[i.id]; else x.been[i.id] = t; }); if (!been) react('been'); }}><Icon k="check" />{been ? 'Been' : 'We went'}</button><a className="pill" href={ideaIn('apple', i)} target="_blank" rel="noreferrer">Apple Maps</a><a className="pill" href={ideaIn('google', i)} target="_blank" rel="noreferrer">Google Maps</a><button className="pill" onClick={() => setD(true)}>Show the driver</button></div>
    </div>
    <section className="near"><h2>While you’re over there</h2><div className="rail">{near.map((x) => <button key={x.id} onClick={(e) => { lift(x.id, e.currentTarget); goTo(`#/idea/${x.id}`); }}><Pic k={x.pic} zh={x.zh} /><b>{x.name}</b></button>)}</div></section>
    {drv && <Driver zh={i.zh} en={i.name} close={() => setD(false)} />}
  </main>;
}
export function Credits() { return <main className="page credits"><header className="head"><Back to="#/setup" /><h1>Photos</h1></header><p className="lead">Every place photo, and who took it. Yours take over in the book.</p><dl>{CREDITS.map(([k, t, b, l]) => <div key={k}><dt>{t}</dt><dd>{b}, {l}</dd></div>)}</dl><h2>The places around you</h2><p className="lead">From <a className="link" href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a> and its contributors, under the Open Database Licence. Copied on 1 January 2027.</p><h2>The view from the plane</h2><p className="lead">Earth by day and night: NASA Blue Marble and Black Marble, from NASA’s GIBS service. The clouds are made up, not today’s weather. Towns: GeoNames, CC BY 4.0. Forecasts: Open-Meteo, CC BY 4.0.</p><h2>The day maps</h2><p className="lead">Contains modified Copernicus Sentinel data, 2021 to 2026. Heights: Copernicus DEM, © DLR 2010–2014 and © Airbus Defence and Space 2014–2018, provided under Copernicus by the European Union and ESA. Colours adjusted, mountains drawn a little taller.</p><p className="lead">Photos from Wikimedia Commons, cropped. Licence texts: creativecommons.org/licenses.</p></main>; }

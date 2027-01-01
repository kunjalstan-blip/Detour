import { apple } from '../lib/maps';
import { Joins } from './Can';
import { Ahead } from './Maps';
import { useEffect, useMemo, useState } from 'react';
import { Back, Copy, Driver, Fit, Icon, Pic, Wipe, carry, lift, travel, useNow } from './bits';
import { setTrip, useStore } from './store';
import { kindIcon } from './Now';
import { Buddy } from './Buddy';
import { Art } from './Stickers';
import { lastDay, type Item, type Stay } from '../lib/trip';
import { dateIn, dur, niceDate, timeIn } from '../lib/clock';
import * as db from '../lib/db';

const key = (i: Item) => (i.kind === 'flight' ? i.dep ?? i.arr : i.kind === 'train' ? i.dep ?? `${i.date}T16:00` : `${i.date}T18:00`);
export function Booked() {
  const { trip, live } = useStore(), t = useNow(60000), today = dateIn(t, trip!.tz), rows = useMemo(() => [...trip!.items].sort((a, b) => key(a).localeCompare(key(b))), [trip]), gone = (i: Item) => (i.kind === 'stay' ? lastDay(i) < today : i.date < today), [old, setOld] = useState(false), past = rows.filter(gone), next = rows.filter((i) => !gone(i));
  let last = '';
  const row = (i: Item) => { const head = i.date !== last; last = i.date; const n = +i.date.slice(8), wd = niceDate(i.date).slice(0, 3);
    return <div key={i.id} className={`row ${i.kind}`}><div className="d">{head && <><b>{n}</b><span>{wd}</span></>}</div>
      {i.kind === 'stay' ? <a className="hotel" href={`#/stay/${i.id}`} onClick={(e) => lift(i.id, e.currentTarget)}><Wipe><Pic k={i.photo} zh={i.zh} style={carry(i.id)} alt={i.cap ?? 'The room'} /></Wipe><b>{i.title}</b><span>{i.nights} night{i.nights > 1 ? 's' : ''}. {i.booked === 'Booked' ? 'Already booked' : i.booked}</span>{i.cancel && Date.parse(i.cancel) > t && <em>Free to cancel for {Date.parse(i.cancel) - t > 172800000 ? `${Math.floor((Date.parse(i.cancel) - t) / 86400000)} more days` : dur(Date.parse(i.cancel) - t)}</em>}</a>
        : <a className="leg" href={`#/go/${i.id}`}><Art k={i.kind === 'flight' ? 'plane' : 'train'} size={36} /><div><b>{i.from.name} to {i.to.name}</b><span>{i.kind === 'flight' ? `${i.no}${i.whose ? ', Mum' : ''}${live[`${i.icao}|${i.date}`] ? ', live' : ''}` : i.booked ? i.no : 'Not booked yet'}</span></div><i>{i.kind === 'flight' ? (i.dep ? timeIn(Date.parse(i.dep), i.from.tz) : timeIn(Date.parse(i.arr), i.to.tz)) : i.dep?.slice(11, 16) ?? '?'}</i></a>}</div>; };
  return <main className="page booked"><header className="head"><h1>Booked</h1><a className="gear" href="#/setup" aria-label="Setup"><Icon k="gear" /></a></header><Buddy hold="case">These are the fixed parts. The rest is up to you.</Buddy>
    {past.length > 0 && <button className="link" onClick={() => setOld(!old)}>{old ? 'Hide' : 'Show'} {past.length} finished</button>}{old && <div className="past">{past.map(row)}</div>}{next.map(row)}<Joins T={trip!} /><Ahead /></main>;
}

export function Files({ id }: { id: string }) {
  const [files, setF] = useState<string[]>([]), [show, setS] = useState(''), pre = `a:${id}:`, load = () => db.keys('blobs').then((k) => setF((k as string[]).filter((x) => x.startsWith(pre)))).catch(() => {}); useEffect(() => { void load(); }, [id]);
  const view = async (k: string) => { const b = await db.get<Blob>('blobs', k); if (b) { if (b.type.startsWith('image/')) setS(URL.createObjectURL(b)); else window.open(URL.createObjectURL(b), '_blank'); } };
  return <>{files.map((k, n) => <button key={k} className="pill" onClick={() => void view(k)}>Open ticket{files.length > 1 ? ` ${n + 1}` : ''}</button>)}<label className="pill">Attach a ticket<input type="file" accept="image/*,application/pdf" onChange={(e) => { const f = e.target.files?.[0]; if (f) void db.put('blobs', f, pre + Date.now()).then(load); }} /></label>{files.length > 0 && <button className="link" onClick={() => { void db.del('blobs', files.at(-1)!).then(load); }}>Remove {files.length > 1 ? 'the last ticket' : 'the ticket'}</button>}{show && <button className="full" onClick={() => { URL.revokeObjectURL(show); setS(''); }} aria-label="Close ticket"><img src={show} alt="Ticket" /></button>}</>;
}

export function StayPage({ s }: { s: Stay }) {
  const { trip } = useStore(), t = useNow(60000), [drv, setD] = useState(false), [edit, setE] = useState(false), left = s.cancel ? Date.parse(s.cancel) - t : 0;
  const save = (p: Partial<Stay>) => { void setTrip({ ...trip!, items: trip!.items.map((x) => (x.id === s.id ? ({ ...x, ...p } as Item) : x)) }); setE(false); };
  return <main className="one stay"><div className="lead-photo"><Pic k={s.photo} zh={s.zh} style={{ viewTransitionName: 'travel' }} alt={s.cap ?? 'The room'} /><Back to={travel.from || '#/booked'} />{s.cap && <small className="cap">{s.cap}</small>}</div>
    <div className="text"><p className="zh" lang="zh">{s.zh}</p><Fit max={72} as="h1">{s.title}</Fit>
      <div className="inout"><div><span>In</span><b>{niceDate(s.date)}</b><em>{s.checkIn ? `from ${s.checkIn}` : 'time not on the booking'}</em></div><div><span>Out</span><b>{niceDate(lastDay(s))}</b><em>{s.checkOut ? `by ${s.checkOut}` : 'time not on the booking'}</em></div></div>
      {left > 0 && <p className={`until ${left < 172800000 ? 'soon' : ''}`}>Free to cancel until {niceDate(dateIn(Date.parse(s.cancel!), trip!.tz))}, {timeIn(Date.parse(s.cancel!), trip!.tz)}</p>}
      <button className="pill wide solid" onClick={() => setD(true)}>Show the driver</button>
      <dl>{([['Room', s.room], ['Breakfast', s.food], ['Payment', s.booked === 'Booked' ? 'Already booked' : s.booked], ['Address', s.address], ['Notes', s.note]] as const).filter(([, v]) => v).map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {s.perks && <ul className="perks">{s.perks.map((x) => <li key={x}>{x}</li>)}</ul>}
      {s.ref && <Copy l="Booking" v={s.ref} />}{s.zhAddr && <Copy l="Address" v={s.zhAddr} />}
      <div className="acts"><a className="pill" href={apple(s.zh ?? s.title, s.lat, s.lon)} target="_blank" rel="noreferrer">Apple Maps</a>{s.phone && <a className="pill" href={`tel:${s.phone.replace(/\s/g, '')}`}>Call</a>}<Files id={s.id} /><button className="pill" onClick={() => setE(!edit)}>Edit</button></div>
      <p className="note">Check the map shows this exact hotel before you set off. For a taxi, Show the driver is the safe one.</p>
      {edit && <form className="form" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget), g = (k: string) => String(f.get(k) ?? '').trim() || undefined; save({ title: g('n') ?? s.title, zh: g('z'), zhAddr: g('a'), phone: g('p'), checkIn: g('i'), checkOut: g('o'), room: g('r'), note: g('m') }); }}>
        {([['n', 'Name', s.title], ['z', 'Name in Chinese', s.zh], ['a', 'Address in Chinese', s.zhAddr], ['p', 'Phone', s.phone], ['r', 'Room', s.room], ['m', 'Notes', s.note]] as const).map(([k, l, v]) => <label key={k}>{l}<input id={`s-${k}`} name={k} defaultValue={v} /></label>)}<div className="two"><label>Check in from<input id="s-i" name="i" type="time" defaultValue={s.checkIn} /></label><label>Out by<input id="s-o" name="o" type="time" defaultValue={s.checkOut} /></label></div><button className="pill solid">Save</button></form>}
    </div>{drv && <Driver zh={s.zh ?? s.title} addr={s.zhAddr} en={s.title} close={() => setD(false)} />}</main>;
}

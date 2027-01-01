import { useEffect, useState } from 'react';
import type { CityId } from '../content/lines';
import { calm } from './bits';
import { resting } from '../lib/rest';
import { Art, type Sticker } from './Stickers';
const INK = '#231d3b', SKIN = '#b7c5f2', SHADE = '#9dafe6', PINK = '#ffb3c6', TRUNK = 'M100 98 C99 124 98 142 112 149 C127 156 141 147 139 131';
/** What it wears, borrowed from wherever you are. */
function Wear({ c }: { c?: CityId }) {
  const s = { stroke: INK, strokeWidth: 4, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const };
  if (c === 'banna') return <g {...s}><path d="M44 48 Q100 22 156 48 Q100 66 44 48Z" fill="#ffd36b" /><path d="M66 43 Q72 8 100 8 Q128 8 134 43 Q100 55 66 43Z" fill="#ffe39a" /><path d="M66 40 Q100 53 134 40" fill="none" stroke="#ff5a36" strokeWidth="7" /></g>;
  if (c === 'dali') return <g {...s}><path d="M58 50 Q60 14 100 12 Q140 14 142 50 Q100 34 58 50Z" fill="#fff" /><path d="M58 50 Q100 34 142 50 L141 58 Q100 43 59 58Z" fill="#ff5a7a" /><g strokeWidth="2.500"><circle cx="78" cy="30" r="6" fill="#ffc21a" /><circle cx="100" cy="24" r="7" fill="#ff5a7a" /><circle cx="122" cy="30" r="6" fill="#4cc38a" /></g><path d="M142 52 q14 8 9 26" fill="none" stroke="#fff" strokeWidth="6" /></g>;
  if (c === 'kunming') return <g {...s}><path d="M56 52 Q58 12 100 12 Q142 12 144 52Z" fill="#ff5a7a" /><path d="M52 46 h96 a6 6 0 016 6 v3 a6 6 0 01-6 6 H52 a6 6 0 01-6-6 v-3 a6 6 0 016-6Z" fill="#fff" /><circle cx="100" cy="11" r="10" fill="#fff" /></g>;
  if (c === 'chengdu') return <g {...s}><path d="M60 44 Q100 22 140 44 L138 55 Q100 34 62 55Z" fill="#ff3d2e" /><path d="M136 46 q18-6 22 6 q-10 6-20 2 q12 6 8 16 q-12-2-14-16Z" fill="#ff3d2e" /></g>;
  if (c === 'sky') return <g {...s}><path d="M56 54 Q58 14 100 14 Q142 14 144 54 Q100 34 56 54Z" fill="#9b6a43" /><rect x="66" y="32" width="30" height="22" rx="10" fill="#9be2ff" /><rect x="104" y="32" width="30" height="22" rx="10" fill="#9be2ff" /></g>;
  return <path d="M92 38 q-6-15-16-15 M100 36 q0-17 2-21 M108 38 q7-12 16-12" fill="none" {...s} />;
}
/** It keeps still, then does one small thing. Drawing it every frame would cost battery for nothing. */
const HABITS = ['blink', 'blink', 'flap', 'blink', 'wag', 'tilt'];
function useHabit(nap?: boolean) {
  const [h, set] = useState('');
  useEffect(() => { if (calm()) return; let a = 0, b = 0; const next = () => { a = window.setTimeout(() => { if (!document.hidden && !resting()) { set(nap ? 'snore' : HABITS[Math.floor(Math.random() * HABITS.length)]); b = window.setTimeout(() => set(''), nap ? 2400 : 1000); } next(); }, 3600 + Math.random() * 3400); }; next(); return () => { clearTimeout(a); clearTimeout(b); }; }, [nap]);
  return h;
}
/** Detour itself: small, round, and always about to suggest something. */
export function Pal({ w = 130, wear, hold, nap, happy, half, cls = '' }: { w?: number; wear?: CityId; hold?: Sticker; nap?: boolean; happy?: boolean; /** Only the head and front feet, for peeking over an edge. */ half?: boolean; cls?: string }) {
  const does = useHabit(nap), s = { stroke: INK, strokeWidth: 4.500, strokeLinejoin: 'round' as const, strokeLinecap: 'round' as const }, ear = (f: 1 | -1) => <g className={`e${f > 0 ? 'r' : 'l'}`}><g transform={f < 0 ? 'translate(200 0) scale(-1 1)' : undefined}><path d="M140 58 C166 34 198 50 195 88 C193 118 166 132 145 112Z" fill={SKIN} {...s} /><path d="M151 68 C167 54 184 64 182 88 C180 105 166 113 153 104Z" fill={PINK} /></g></g>;
  // The same outline, fatter and white, goes underneath so it reads on any colour or photo.
  const rim = <g fill="#fff" stroke="#fff" strokeWidth="17" strokeLinejoin="round" strokeLinecap="round"><g className="er"><path d="M140 58 C166 34 198 50 195 88 C193 118 166 132 145 112Z" /></g><g className="el"><path transform="translate(200 0) scale(-1 1)" d="M140 58 C166 34 198 50 195 88 C193 118 166 132 145 112Z" /></g><ellipse cx="100" cy="82" rx="54" ry="49" />{!half && <path d="M58 140 Q56 116 100 116 Q144 116 142 140 L144 190 Q144 197 137 197 H116 Q109 197 109 190 H91 Q91 197 84 197 H63 Q56 197 56 190Z" />}{wear && wear !== 'home' && wear !== 'chengdu' && <path d="M52 50 Q58 12 100 12 Q142 12 148 50Z" />}<path d={TRUNK} fill="none" strokeWidth="38" /></g>;
  return <svg className={`pal ${cls} ${nap ? 'nap' : ''} ${happy ? 'happy' : ''} ${does}`} viewBox={half ? '-6 -4 212 170' : '-6 -4 212 210'} style={{ width: w, height: (w * (half ? 170 : 210)) / 212 }} aria-hidden="true">{rim}
    {!half && <g className="bod"><path d="M58 140 Q56 116 100 116 Q144 116 142 140 L144 190 Q144 197 137 197 H116 Q109 197 109 190 V182 H91 V190 Q91 197 84 197 H63 Q56 197 56 190Z" fill={SKIN} {...s} /><path d="M66 196 q5-9 10 0 M124 196 q5-9 10 0" fill="#fff" stroke="none" /><path d="M58 128 Q100 150 142 128 L140 141 Q100 163 60 141Z" fill="#ffc21a" {...s} /></g>}
    <g className="hd">{ear(-1)}{ear(1)}<ellipse cx="100" cy="82" rx="54" ry="49" fill={SKIN} {...s} /><path d="M54 100 Q100 142 146 100 Q138 130 100 130 Q62 130 54 100Z" fill={SHADE} opacity=".55" />
      <ellipse cx="64" cy="101" rx="11" ry="7" fill={PINK} /><ellipse cx="136" cy="101" rx="11" ry="7" fill={PINK} />
      {nap ? <path d="M68 86 q9 8 18 0 M114 86 q9 8 18 0" fill="none" {...s} /> : happy ? <path d="M68 88 q9 -11 18 0 M114 88 q9 -11 18 0" fill="none" {...s} /> : <g className="eyes"><ellipse cx="77" cy="84" rx="7.500" ry="9" fill={INK} /><ellipse cx="123" cy="84" rx="7.500" ry="9" fill={INK} /><circle cx="80" cy="80" r="2.800" fill="#fff" /><circle cx="126" cy="80" r="2.800" fill="#fff" /></g>}
      <g className="tk"><path d={TRUNK} fill="none" stroke={INK} strokeWidth="29" strokeLinecap="round" /><path d={TRUNK} fill="none" stroke={SKIN} strokeWidth="20" strokeLinecap="round" /><path d="M92 113 q8 4 16 0 M93 126 q8 4 16-1 M99 139 q9 1 15-6" fill="none" stroke={SHADE} strokeWidth="3.500" strokeLinecap="round" />{hold && <g transform="translate(116 78) rotate(8)"><Art k={hold} rim size={62} /></g>}</g>
      <Wear c={wear} /></g>
    {nap && <g className="zz" fill="none" strokeLinejoin="round" strokeLinecap="round">{[['#fff', 13], [INK, 5.500]].map(([c, q]) => <g key={c} stroke={c as string} strokeWidth={q}><path d="M152 18h15l-15 18h15" /><path d="M178 -2h11l-11 13h11" /></g>)}</g>}
  </svg>;
}

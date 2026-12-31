import type { ReactNode } from 'react';
const I = '#231d3b', R = '#ff5a4d', Y = '#ffc93c', B = '#5b9dff', G = '#4cc38a', P = '#ff9fbb', W = '#fff', L = '#ded7ff', S = '#a7e0ff';
/** Little pictures for everything the app can do. One hand drew them all: same ink, same colours. */
const A = {
  plane: <><path d="M5 27l9-2 9-14c1.500-2.500 5-2 5 1l-2 12 12-2c4-.6 5 4 1 5.400L16 35c-2 .7-3.500.3-4.700-1.200z" fill={W} /><path d="M26 24l-2 9 6 8c1 1 3 0 2.600-1.600L31 27" fill={R} /><path d="M13 24l-4-6-3 .6 1 8" fill={R} /></>,
  route: <><circle cx="24" cy="24" r="17" fill={S} /><path d="M12 15c5-6 12-3 11 2s-7 3-8 8-4 2-6-1 0-6 3-9zM30 22c4-3 9 0 9 5s-5 10-8 8-4-10-1-13z" fill={G} /><path d="M14 31q8-14 20-15" fill="none" stroke={R} strokeDasharray="1 6" strokeWidth="4" /></>,
  compass: <><circle cx="24" cy="24" r="17" fill={W} /><path d="M31 16l-4 11-10 5 4-11z" fill={R} /><path d="M17 32l4-11 6 6z" fill={B} /></>,
  taxi: <><path d="M6 27l4-2 4-9c.6-1.500 1.500-2 3-2h14c1.500 0 2.400.6 3 2l4 9 4 2v9H6z" fill={Y} /><path d="M15 25l3-7h5v7zM26 18h5l3 7h-8z" fill={S} /><path d="M20 10h8v4h-8z" fill={W} /><circle cx="14" cy="36" r="4.500" fill={I} /><circle cx="34" cy="36" r="4.500" fill={I} /></>,
  fit: <><circle cx="24" cy="25" r="16" fill={Y} /><path d="M24 15v10l7 4" fill="none" /><path d="M20 6h8" /></>,
  camera: <><rect x="6" y="14" width="36" height="25" rx="6" fill={P} /><path d="M16 14l3-6h10l3 6z" fill={W} /><circle cx="24" cy="26" r="8.500" fill={W} /><circle cx="24" cy="26" r="4" fill={B} /></>,
  mic: <><rect x="16" y="5" width="16" height="24" rx="8" fill={R} /><path d="M10 22a14 14 0 0028 0M24 36v6M17 42h14" fill="none" /><path d="M17 14h7M17 19h7" /></>,
  film: <><path d="M7 19h34v18a4 4 0 01-4 4H11a4 4 0 01-4-4z" fill={I} /><path d="M7 19l-1.500-7L38 5l2 7z" fill={W} /><path d="M13 10.500l5 6M22 8.500l5 6M31 6.500l5 6" /><path d="M20 24l9 6-9 6z" fill={Y} stroke="none" /></>,
  book: <><path d="M24 12C18 8 11 8 6 10v27c5-2 12-2 18 2z" fill={B} /><path d="M24 12c6-4 13-4 18-2v27c-5-2-12-2-18 2z" fill={W} /><path d="M29 18q5-2 9-1M29 25q5-2 9-1" fill="none" strokeWidth="2.500" /></>,
  moon: <><path d="M33 31A16 16 0 1119 8a13 13 0 0014 23z" fill={Y} /><path d="M35 8l1.600 4 4 1.600-4 1.600L35 19l-1.600-3.800-4-1.600 4-1.600z" fill={W} strokeWidth="2" /></>,
  print: <><path d="M13 6h22v12H13z" fill={W} /><rect x="6" y="17" width="36" height="18" rx="5" fill={L} /><path d="M13 28h22v14H13z" fill={W} /><path d="M18 34h12" /><circle cx="36" cy="22.500" r="1.200" fill={R} stroke="none" /></>,
  video: <><rect x="5" y="13" width="26" height="23" rx="6" fill={G} /><path d="M31 22l11-6v17l-11-6z" fill={W} /><path d="M14 19l8 5.500-8 5.500z" fill={W} /></>,
  check: <><rect x="8" y="8" width="32" height="34" rx="6" fill={W} /><path d="M17 5h14v7H17z" fill={R} /><path d="M15 25l6 6 12-12" fill="none" stroke={G} strokeWidth="5" /></>,
  bell: <><path d="M10 35c4-4 3-9 4-14a10 10 0 0120 0c1 5 0 10 4 14z" fill={Y} /><path d="M20 38a4 4 0 008 0" fill={R} /><path d="M24 10V6" /></>,
  photos: <><rect x="12" y="6" width="28" height="26" rx="3" fill={P} transform="rotate(8 26 19)" /><rect x="7" y="13" width="29" height="28" rx="3" fill={W} /><path d="M11 17h21v16H11z" fill={S} strokeWidth="2" /><path d="M11 33l7-9 5 5 3-3 6 7z" fill={G} strokeWidth="2" /></>,
  warp: <><circle cx="24" cy="25" r="16" fill={L} /><path d="M24 16v10h7" fill="none" /><path d="M6 16l3 9 8-4" fill="none" stroke={R} strokeWidth="4" /></>,
  box: <><path d="M6 16l18-8 18 8v19l-18 8-18-8z" fill="#e8b27a" /><path d="M6 16l18 8 18-8M24 24v19" fill="none" /><path d="M15 12l18 8v7l5-2v-7L20 10z" fill={Y} /></>,
  broom: <><path d="M35 5L25 23" strokeWidth="5" stroke="#b77b45" /><path d="M17 20l14 8-6 14c-8 1-16-3-19-8 6-2 9-7 11-14z" fill={Y} /><path d="M17 41l5-10M11 38l7-9" /></>,
  train: <><rect x="9" y="5" width="30" height="32" rx="9" fill={W} /><path d="M9 24h30v5a8 8 0 01-8 8H17a8 8 0 01-8-8z" fill={R} /><path d="M14 11h20v9H14z" fill={S} /><circle cx="16" cy="30" r="1.800" fill={Y} /><circle cx="32" cy="30" r="1.800" fill={Y} /><path d="M16 38l-4 5M32 38l4 5" /></>,
  late: <><circle cx="24" cy="27" r="15" fill={W} /><path d="M24 18v9l-6 4" fill="none" stroke={R} strokeWidth="4" /><path d="M7 14l7-7M41 14l-7-7" stroke={R} strokeWidth="5" /></>,
  heart: <path d="M24 41S7 31 7 18.500A9 9 0 0124 14a9 9 0 0117 4.500C41 31 24 41 24 41z" fill={R} />,
  cards: <><rect x="17" y="7" width="22" height="30" rx="5" fill={B} transform="rotate(12 28 22)" /><rect x="8" y="10" width="22" height="31" rx="5" fill={W} /><path d="M19 32s-7-4-7-8.500a3.600 3.600 0 017-1.500 3.600 3.600 0 017 1.500C26 28 19 32 19 32z" fill={R} strokeWidth="2.500" /></>,
  pin: <><path d="M24 43S9 30 9 19a15 15 0 0130 0c0 11-15 24-15 24z" fill={R} /><circle cx="24" cy="19" r="6" fill={W} /></>,
  bed: <><path d="M5 12v27M5 32h38v7M43 32v-6a6 6 0 00-6-6H20v12" fill={B} /><circle cx="12.500" cy="24.500" r="4.500" fill={W} /></>,
  case: <><path d="M17 14V9a3 3 0 013-3h8a3 3 0 013 3v5" fill="none" /><rect x="7" y="14" width="34" height="26" rx="6" fill={R} /><path d="M15 14v26M33 14v26" /><circle cx="24" cy="26" r="4" fill={Y} /></>,
  cup: <><path d="M8 17h25v13a9 9 0 01-9 9h-7a9 9 0 01-9-9z" fill={W} /><path d="M33 20h4a5 5 0 010 11h-4" fill="none" /><path d="M16 12q-3-3 0-6M24 12q-3-3 0-6" fill="none" /></>,
  bowl: <><path d="M5 23h38c0 9-6 16-13 18H18C11 39 5 32 5 23z" fill={R} /><path d="M9 23c2-6 8-5 9-1 2-6 9-6 11-1 2-4 8-4 10 2" fill={Y} /><path d="M29 17L41 5M34 19L44 9" stroke="#b77b45" /></>,
  bun: <><path d="M14 26l10 17 10-17z" fill="#e8b27a" /><path d="M11 26a13 13 0 1126 0c0 3-4 3-5 0-1 4-6 4-8 0-2 4-7 4-8 0-1 3-5 3-5 0z" fill={P} /><circle cx="25" cy="10" r="3.500" fill={R} /></>,
  glass: <><path d="M7 9h34L26 26v13h7v3H15v-3h7V26z" fill={S} /><path d="M12 15h24L24 27z" fill={P} stroke="none" /><path d="M7 9h34L26 26v13h7v3H15v-3h7V26z" /><circle cx="35" cy="8" r="4" fill={G} /></>,
  view: <><path d="M4 39L17 14l9 15 5-8 13 18z" fill={G} /><path d="M17 14l5.500 9-5 3-5-3.500z" fill={W} /><circle cx="36" cy="12" r="5" fill={Y} /></>,
  gate: <><path d="M4 17c9 0 15-4 20-11 5 7 11 11 20 11l-3 6H7z" fill={R} /><path d="M10 23h28v19h-9V32a5 5 0 00-10 0v10h-9z" fill={Y} /></>,
  tree: <><path d="M21 30h6v13h-6z" fill="#b77b45" /><path d="M24 4c8 0 13 6 12 12 5 3 4 15-6 15H18C8 31 7 19 12 16 11 10 16 4 24 4z" fill={G} /></>,
  bag: <><path d="M9 16h30l3 26H6z" fill={P} /><path d="M16 21v-6a8 8 0 0116 0v6" fill="none" /></>,
  wave: <><path d="M4 27c5-6 9-6 13 0s9 6 13 0 9-6 14 0v15H4z" fill={B} /><path d="M4 18c5-6 9-6 13 0s9 6 13 0 9-6 14 0" fill="none" stroke={B} strokeWidth="4" /></>,
  boat: <><path d="M5 28h38l-6 12H11z" fill={R} /><path d="M12 28v-9h20l5 9z" fill={W} /><path d="M20 19V8h7v11" fill={Y} /></>,
  loo: <><rect x="6" y="6" width="36" height="36" rx="8" fill={B} /><circle cx="17" cy="15" r="3" fill={W} /><circle cx="31" cy="15" r="3" fill={W} /><path d="M13 21h8v15h-8zM31 21l5 10h-3v5h-4v-5h-3z" fill={W} /></>,
  cross: <><rect x="6" y="6" width="36" height="36" rx="8" fill={W} /><path d="M20 13h8v7h7v8h-7v7h-8v-7h-7v-8h7z" fill={G} /></>,
  walk: <><circle cx="26" cy="8" r="4.500" fill={Y} /><path d="M25 14l-7 5-3 8M25 14l3 9 8 4M25 14l-3 14-8 13M22 28l9 5 2 9" fill="none" strokeWidth="5" /></>,
  more: <><rect x="7" y="7" width="15" height="15" rx="5" fill={R} /><rect x="26" y="7" width="15" height="15" rx="5" fill={Y} /><rect x="7" y="26" width="15" height="15" rx="5" fill={G} /><rect x="26" y="26" width="15" height="15" rx="5" fill={B} /></>,
} satisfies Record<string, ReactNode>;
export type Sticker = keyof typeof A;
export function Art({ k, size = 48, rim }: { k: Sticker; size?: number; rim?: boolean }) {
  return <svg x="0" y="0" className="art" viewBox="0 0 48 48" width={size} height={size} overflow="visible" aria-hidden="true">{rim && <g className="rim" fill="none" strokeLinejoin="round" strokeLinecap="round">{A[k]}</g>}<g stroke={I} strokeWidth="3" strokeLinejoin="round" strokeLinecap="round" fill="none">{A[k]}</g></svg>;
}

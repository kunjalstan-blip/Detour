// Reads when and where a phone video was shot, and takes a still from it.
export interface Shot { t?: number; date?: string; hm?: string; lat?: number; lon?: number; dur?: number }
/** Only the index of the file is read, wherever it sits, never the whole video. */
export async function shotInfo(f: Blob): Promise<Shot> {
  let at = 0, moov: Uint8Array | undefined;
  for (let i = 0; i < 64 && at + 8 <= f.size; i++) { const h = new DataView(await f.slice(at, at + 16).arrayBuffer()); let n = h.getUint32(0); const k = String.fromCharCode(...[4, 5, 6, 7].map((x) => h.getUint8(x))); if (n === 1 && h.byteLength >= 16) n = Number(h.getBigUint64(8)); if (n === 0) n = f.size - at; if (n < 8) break; if (k === 'moov') { moov = new Uint8Array(await f.slice(at, at + Math.min(n, 4e7)).arrayBuffer()); break; } at += n; }
  if (!moov) return {}; let s = ''; for (let i = 0; i < moov.length; i += 8192) s += String.fromCharCode(...moov.subarray(i, i + 8192)); const out: Shot = {};
  const g = /([+-]\d{2}\.\d{2,})([+-]\d{3}\.\d{2,})(?:[+-]\d+(?:\.\d+)?)?(?:CRS[^/]*)?\//.exec(s); if (g && (+g[1] || +g[2])) { out.lat = +g[1]; out.lon = +g[2]; }
  const c = /(20\d\d-\d\d-\d\d)T(\d\d:\d\d):(\d\d)(?:\.\d+)?([+-]\d\d):?(\d\d)/.exec(s); if (c) { out.t = Date.parse(`${c[1]}T${c[2]}:${c[3]}${c[4]}:${c[5]}`); out.date = c[1]; out.hm = c[2]; }
  const m = s.indexOf('mvhd'); if (m > 0) { const d = new DataView(moov.buffer, moov.byteOffset + m + 4), v = d.getUint8(0), made = v ? Number(d.getBigUint64(4)) : d.getUint32(4), scale = d.getUint32(v ? 20 : 12), len = v ? Number(d.getBigUint64(24)) : d.getUint32(16); if (scale) out.dur = len / scale; if (!out.t && made > 3e9) out.t = (made - 2082844800) * 1000; } return out;
}
/** A still, about a third of the way in, and the picture's size. */
export async function still(f: Blob, max: number): Promise<{ c: HTMLCanvasElement; w: number; h: number; dur: number }> {
  const v = document.createElement('video'), u = URL.createObjectURL(f); v.muted = true; v.playsInline = true; v.preload = 'auto'; v.src = u;
  const wait = (e: string, ms = 12000) => new Promise<void>((r, j) => { const t = setTimeout(() => j(new Error('video')), ms); v.addEventListener(e, () => { clearTimeout(t); r(); }, { once: true }); v.addEventListener('error', () => { clearTimeout(t); j(new Error('video')); }, { once: true }); });
  try { v.load(); if (v.readyState < 1) await wait('loadedmetadata'); const go = wait('seeked'); v.currentTime = Math.min(1.5, (v.duration || 1) / 3); await go; if (v.readyState < 2) await wait('loadeddata').catch(() => {}); const w = v.videoWidth, h = v.videoHeight, k = Math.min(1, max / Math.max(w, h)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w * k)); c.height = Math.max(1, Math.round(h * k)); c.getContext('2d')!.drawImage(v, 0, 0, c.width, c.height); return { c, w, h, dur: v.duration }; } finally { v.removeAttribute('src'); v.load(); URL.revokeObjectURL(u); }
}

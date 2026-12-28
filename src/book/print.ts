// Makes the PDF here on the phone. Print: 210 mm square with 3 mm bleed at 300 dpi. Share: small enough to send.
import { paint } from './paint';
import type { Page } from './pages';
import { forPrint } from './pages';
import { fonts, load, original, wayOf } from './pics';
import type { Trip } from '../lib/trip';
import type { Photo } from '../lib/photos';
export type Quality = 'print' | 'share';
const MM = 72 / 25.4, enc = new TextEncoder();
/** A PDF holding one JPEG per page, with trim and bleed boxes a printer understands. */
export function pdf(pages: { jpg: Blob; px: number }[], bleed: number, title: string): Blob {
  const parts: (Blob | Uint8Array)[] = [], off: number[] = []; let at = 0; const put = (x: string | Blob) => { const b = typeof x === 'string' ? enc.encode(x) : x; parts.push(b); at += b instanceof Blob ? b.size : b.length; }, obj = (n: number, f: () => void) => { off[n] = at; put(`${n} 0 obj\n`); f(); put('\nendobj\n'); };
  const S = (210 + bleed * 2) * MM, b = bleed * MM, f = (x: number) => x.toFixed(3), hex = [...title].map((c) => c.charCodeAt(0).toString(16).padStart(4, '0')).join('');
  put('%PDF-1.4\n%\u00e2\u00e3\n'); obj(1, () => put('<< /Type /Catalog /Pages 2 0 R /ViewerPreferences << /DisplayDocTitle true >> >>')); obj(2, () => put(`<< /Type /Pages /Count ${pages.length} /Kids [${pages.map((_, i) => `${4 + i * 3} 0 R`).join(' ')}] >>`)); obj(3, () => put(`<< /Title <feff${hex}> /Creator (Detour) >>`));
  pages.forEach((p, i) => { const n = 4 + i * 3, c = `q ${f(S)} 0 0 ${f(S)} 0 0 cm /I Do Q`; obj(n, () => put(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${f(S)} ${f(S)}] /BleedBox [0 0 ${f(S)} ${f(S)}] /TrimBox [${f(b)} ${f(b)} ${f(S - b)} ${f(S - b)}] /Resources << /XObject << /I ${n + 1} 0 R >> >> /Contents ${n + 2} 0 R >>`)); obj(n + 1, () => { put(`<< /Type /XObject /Subtype /Image /Width ${p.px} /Height ${p.px} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${p.jpg.size} >>\nstream\n`); put(p.jpg); put('\nendstream'); }); obj(n + 2, () => put(`<< /Length ${c.length} >>\nstream\n${c}\nendstream`)); });
  const x = at, n = 4 + pages.length * 3; put(`xref\n0 ${n}\n0000000000 65535 f \n`); for (let i = 1; i < n; i++) put(`${String(off[i]).padStart(10, '0')} 00000 n \n`); put(`trailer\n<< /Size ${n} /Root 1 0 R /Info 3 0 R >>\nstartxref\n${x}\n%%EOF\n`); return new Blob(parts as BlobPart[], { type: 'application/pdf' });
}
export async function make(T: Trip, pages: Page[], q: Quality, tick: (n: number) => void, stop: () => boolean): Promise<Blob | null> {
  if (q === 'print') pages = forPrint(pages); await fonts(); const bleed = q === 'print' ? 3 : 0, px = q === 'print' ? Math.round(((210 + bleed * 2) / 25.4) * 300) : 1100, b = (bleed / 210) * 1000, k = px / (1000 + b * 2), out: { jpg: Blob; px: number }[] = [], way = wayOf(T), c = document.createElement('canvas'); c.width = c.height = px; const g = c.getContext('2d')!;
  for (const [i, p] of pages.entries()) { if (stop()) return null; tick(i); const im = new Map<string, Awaited<ReturnType<typeof load>>>(); for (const x of p.photos as Photo[]) im.set(x.id, await (q === 'print' ? original(x.id) : load(x.id))); g.setTransform(k, 0, 0, k, b * k, b * k); g.imageSmoothingQuality = 'high'; paint(g, p, (id) => im.get(id), b + 1, way); im.clear(); out.push({ jpg: await new Promise<Blob>((r, j) => c.toBlob((x) => (x ? r(x) : j(new Error('encode'))), 'image/jpeg', q === 'print' ? 0.92 : 0.8)), px }); await new Promise((r) => setTimeout(r)); }
  c.width = c.height = 1; tick(pages.length); return pdf(out, bleed, pages[0]?.title ?? 'Detour');
}

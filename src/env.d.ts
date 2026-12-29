declare module 'exifr/dist/lite.esm.mjs' { const x: { parse(f: Blob, o?: unknown): Promise<unknown>; gps(f: Blob): Promise<unknown> }; export default x; }
declare module '*.png' { const u: string; export default u; }
interface Preview { clips?: Record<string, string>; wx?: import('./lib/can').Forecast['c']; photos: { pic: string; date: string; hm: string; place: string; lat?: number; lon?: number; clip?: number }[]; nights: Record<string, { bite?: string; funny?: string; q?: string; a?: string }>; moments: { id: string; t: string; date: string; city: string; text?: string; feel?: string; place?: string; photo?: string; lat?: number; lon?: number }[]; trail?: Record<string, [number, number, string][]>; been: Record<string, string>; trip: unknown; at: string; took: [string, string][]; jump: [string, string, string][] }
/** Only set when building the preview, from a file that isn't in this repository. */
declare const __PV__: Preview | null;
declare module '*.webp' { const u: string; export default u; }

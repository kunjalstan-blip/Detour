declare module 'exifr/dist/lite.esm.mjs' { const x: { parse(f: Blob, o?: unknown): Promise<unknown>; gps(f: Blob): Promise<unknown> }; export default x; }
declare module '*.png' { const u: string; export default u; }
interface Preview { photos: { pic: string; date: string; hm: string; place: string }[]; nights: Record<string, { bite?: string; funny?: string }>; moments: { id: string; t: string; date: string; city: string; text?: string; feel?: string; place?: string; photo?: string }[]; been: Record<string, string>; trip: unknown; at: string; took: [string, string][]; jump: [string, string, string][] }
/** Only set when building the preview, from a file that isn't in this repository. */
declare const __PV__: Preview | null;
declare module '*.webp' { const u: string; export default u; }

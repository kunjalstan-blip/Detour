declare module 'exifr/dist/lite.esm.mjs' { const x: { parse(f: Blob, o?: unknown): Promise<unknown>; gps(f: Blob): Promise<unknown> }; export default x; }
declare module '*.png' { const u: string; export default u; }
interface Preview { trip: unknown; at: string; took: [string, string][]; jump: [string, string, string][] }
/** Only set when building the preview, from a file that isn't in this repository. */
declare const __PV__: Preview | null;
declare module '*.webp' { const u: string; export default u; }

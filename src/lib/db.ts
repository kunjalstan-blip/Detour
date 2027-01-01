// Small IndexedDB wrapper. Everything the book will ever need is saved here from day one.
const NAME = 'detour', VER = 1;
export type Store = 'kv' | 'photos' | 'blobs' | 'log';
let p: Promise<IDBDatabase> | null = null;
function open() {
  return (p ??= new Promise((res, rej) => {
    const r = indexedDB.open(NAME, VER);
    r.onupgradeneeded = () => {
      const d = r.result;
      d.createObjectStore('kv');
      d.createObjectStore('photos', { keyPath: 'id' });
      d.createObjectStore('blobs');
      d.createObjectStore('log', { keyPath: 'id' });
    };
    r.onsuccess = () => { r.result.onclose = () => { p = null; }; res(r.result); };
    r.onerror = () => { p = null; rej(r.error); };
  }));
}
/** iPhones drop this connection behind a web app's back, above all after the phone has been locked. So: open it again and have another go. */
async function run<T>(s: Store, mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  for (let n = 0; ; n++) try { return await once(s, mode, f); } catch (e) { if (n > 2 || (e as DOMException)?.name === 'QuotaExceededError') throw e; const old = p; p = null; void old?.then((d) => d.close()).catch(() => {}); await new Promise((r) => setTimeout(r, 60 * (n + 1) ** 2)); }
}
const soon = <T,>(w: Promise<T>) => new Promise<T>((res, rej) => { const i = setTimeout(() => rej(new DOMException('Too slow', 'TimeoutError')), 4000); w.then((x) => { clearTimeout(i); res(x); }, (e) => { clearTimeout(i); rej(e); }); });
async function once<T>(s: Store, mode: IDBTransactionMode, f: (o: IDBObjectStore) => IDBRequest<T> | void): Promise<T> {
  const d = await soon(open());
  return new Promise((res, rej) => {
    const t = d.transaction(s, mode); const q = f(t.objectStore(s));
    t.oncomplete = () => res((q ? q.result : undefined) as T);
    t.onerror = t.onabort = () => rej(t.error);
  });
}
export const get = <T,>(s: Store, k: string) => run<T | undefined>(s, 'readonly', (o) => o.get(k));
export const all = <T,>(s: Store) => run<T[]>(s, 'readonly', (o) => o.getAll());
export const keys = (s: Store) => run<IDBValidKey[]>(s, 'readonly', (o) => o.getAllKeys());
export const put = (s: Store, v: unknown, k?: string) => run(s, 'readwrite', (o) => { k === undefined ? o.put(v) : o.put(v, k); });
export const del = (s: Store, k: string) => run(s, 'readwrite', (o) => { o.delete(k); });
export const clear = (s: Store) => run(s, 'readwrite', (o) => { o.clear(); });

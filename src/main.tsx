import { createRoot } from 'react-dom/client';
import './style.css';
import { App } from './ui/App';
import { boot, say } from './ui/store';
import { add, lang, start } from './i18n/tr';
import { names, onCanvas } from './i18n/names';
// The Chinese words are only loaded when they're wanted.
void (async () => {
  if (lang() === 'zh') try { const m = await import('./i18n/zh'); start(m.default); add(names()); onCanvas(); document.documentElement.lang = 'zh-Hans'; } catch { /* English, then */ }
  createRoot(document.getElementById('root')!).render(<App />);
  void boot(__PV__);
})();
if (!import.meta.env.DEV && !import.meta.env.VITE_PREVIEW && 'serviceWorker' in navigator) {
  // A new version takes over quietly if you've only just opened the app; otherwise it waits to be asked.
  const had = !!navigator.serviceWorker.controller, at = Date.now(); let used = false; for (const k of ['pointerdown', 'keydown']) addEventListener(k, () => { used = true; }, { once: true });
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!had) return; if (!used && Date.now() - at < 20000) location.reload(); else say('There’s a newer Detour. Tap to open it', 'reload', 12000); });
  void navigator.serviceWorker.register('./sw.js').then((r) => { let last = Date.now(); document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - last > 30 * 60000) { last = Date.now(); void r.update().catch(() => {}); } }); });
}

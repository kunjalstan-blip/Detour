import { createRoot } from 'react-dom/client';
import './style.css';
import { App } from './ui/App';
import { boot } from './ui/store';
createRoot(document.getElementById('root')!).render(<App />);
void boot(__PV__);
if (!import.meta.env.DEV && !import.meta.env.VITE_PREVIEW && 'serviceWorker' in navigator) void navigator.serviceWorker.register('./sw.js');

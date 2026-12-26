import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { App } from './App';
import { act } from './store/store';
import './styles/fonts.css';
import './styles/app.css';

createRoot(document.getElementById('app')!).render(<StrictMode><App /></StrictMode>);

if (import.meta.env.PROD && import.meta.env.MODE !== 'single' && 'serviceWorker' in navigator && location.protocol !== 'file:') addEventListener('load', () => {
  const had = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.register('./sw.js').then((r) => { r.addEventListener('updatefound', () => { const w = r.installing; w?.addEventListener('statechange', () => { if (w.state !== 'installed') return; if (had) act.toast('Há uma versão nova da FLAVORA', { label: 'Atualizar', run: () => { w.postMessage('assumir'); navigator.serviceWorker.addEventListener('controllerchange', () => location.reload(), { once: true }); } }); else act.toast('Pronta para uso sem internet'); }); }); }).catch(() => { /* sem service worker, o aplicativo segue funcionando com internet */ });
});

import { registerSW } from 'virtual:pwa-register';
import { render } from 'preact';
import { App } from './app';
import './ui.css';

render(<App />, document.getElementById('app')!);

// Pide al navegador que no borre los datos cuando falte espacio (en los Xiaomi pasa).
navigator.storage?.persist?.().catch(() => {});

// Al haber versión nueva, se instala y la página se recarga sola.
// Además de al abrir, lo comprueba al volver a la app y cada hora si se queda abierta.
registerSW({
  immediate: true,
  onRegisteredSW(_url, reg) {
    if (!reg) return;
    const check = () => { if (navigator.onLine) reg.update().catch(() => {}); };
    setInterval(check, 60 * 60 * 1000);
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') check(); });
  },
});

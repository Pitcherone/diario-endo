import { registerSW } from 'virtual:pwa-register';
import { render } from 'preact';
import { App } from './app';
import './ui.css';

render(<App />, document.getElementById('app')!);

// Pide al navegador que no borre los datos cuando falte espacio (en los Xiaomi pasa).
navigator.storage?.persist?.().catch(() => {});

// Al haber versión nueva, se instala y la página se recarga sola.
registerSW({ immediate: true });

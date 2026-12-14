import { registerSW } from 'virtual:pwa-register';
import { render } from 'preact';
import { App } from './app';
import './ui.css';

render(<App />, document.getElementById('app')!);

// Al haber versión nueva, se instala y la página se recarga sola.
registerSW({ immediate: true });

import { useState } from 'preact/hooks';
import { saveSettings } from '../db';
import { importAll } from '../logic/backup';
import { todayKey } from '../logic/dates';

export function Bienvenida() {
  const [error, setError] = useState('');

  async function load(e: Event, mode: 'merge' | 'replace') {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    try {
      await importAll(f, mode);
      await finish();
    } catch (err) { setError((err as Error).message); }
  }

  async function finish() {
    const { getSettings } = await import('../db');
    const s = await getSettings();
    await saveSettings({ welcomed: true, programStart: s.programStart ?? todayKey() });
  }

  return (
    <main class="welcome">
      <h1>Diario Endo</h1>
      <p>Tu diario de síntomas, ciclo, comida, suplementos y entrenamiento. Todo se guarda <b>solo en este móvil</b>.</p>
      <label class="btn primary file">
        Cargar datos iniciales
        <input type="file" accept="application/json,.json" onChange={e => load(e, 'merge')} />
      </label>
      <label class="btn file">
        Restaurar una copia de seguridad
        <input type="file" accept="application/json,.json" onChange={e => load(e, 'replace')} />
      </label>
      <button type="button" class="btn ghost" onClick={finish}>Empezar sin datos</button>
      {error && <p class="error" role="alert">{error}</p>}
    </main>
  );
}

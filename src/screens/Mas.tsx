import { Consulta } from './Consulta';
import { Fiv } from './Fiv';
import { useState } from 'preact/hooks';
import { db, getSettings, saveSettings } from '../db';
import { exportAll, importAll } from '../logic/backup';
import { buildICS } from '../logic/ics';
import { todayKey } from '../logic/dates';
import { saveFile, useLive } from '../store';
import { Card } from '../components';
import { Analiticas } from './Analiticas';
import { Ajustes } from './Ajustes';
import { Calendario } from './Calendario';
import type { Go } from '../app';

export function Mas({ initialView, go }: { initialView?: 'calendario' | 'fiv'; go: Go }) {
  const [view, setView] = useState<'menu' | 'analiticas' | 'ajustes' | 'calendario' | 'fiv' | 'consulta'>(initialView ?? 'menu');
  const [msg, setMsg] = useState('');
  const s = useLive(() => getSettings());
  const persisted = useLive(async () => (await navigator.storage?.persisted?.()) ?? null);

  if (view === 'analiticas') return <Analiticas back={() => setView('menu')} />;
  if (view === 'ajustes') return <Ajustes back={() => setView('menu')} />;
  if (view === 'consulta') return <Consulta back={() => setView('menu')} />;
  if (view === 'fiv') return <Fiv back={() => setView('menu')} />;
  if (view === 'calendario') return <Calendario back={() => setView('menu')} go={go} />;

  async function backup() {
    setMsg('');
    try {
      const how = await saveFile(await exportAll(), `diario-endo-${todayKey()}.json`);
      await saveSettings({ lastBackup: todayKey() });
      setMsg(how === 'shared' ? '✓ Copia compartida. Guárdala en Drive o envíatela.' : '✓ Copia descargada en el móvil.');
    } catch (e) { if ((e as Error).name !== 'AbortError') setMsg('No se pudo hacer la copia: ' + (e as Error).message); }
  }

  async function restore(e: Event, mode: 'replace' | 'merge') {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    if (mode === 'replace' && !confirm('Esto sustituye TODOS los datos de este móvil por los de la copia. ¿Seguir?')) return;
    try {
      await importAll(f, mode);
      setMsg(mode === 'replace' ? '✓ Copia restaurada.' : '✓ Datos iniciales cargados.');
    } catch (err) { setMsg('✗ ' + (err as Error).message + ' No se ha cambiado nada.'); }
  }

  async function calendar() {
    const ics = buildICS(await db.meds.toArray(), await getSettings());
    try {
      await saveFile(new Blob([ics], { type: 'text/calendar' }), 'diario-endo-recordatorios.ics');
      setMsg('✓ Abre el archivo con Google Calendar para crear los recordatorios.');
    } catch (e) { if ((e as Error).name !== 'AbortError') setMsg('No se pudo crear el calendario.'); }
  }

  return (
    <div class="screen">
      <h1>Más</h1>
      <Card>
        <button type="button" class="btn wide" onClick={() => setView('consulta')}>📋 Preparar la consulta</button>
        <button type="button" class="btn wide" onClick={() => setView('fiv')}>💉 Tratamiento FIV: fase, pauta y citas</button>
        <button type="button" class="btn wide" onClick={() => setView('calendario')}>📅 Calendario</button>
        <button type="button" class="btn wide" onClick={() => setView('analiticas')}>🩸 Analíticas</button>
        <button type="button" class="btn wide" onClick={() => setView('ajustes')}>⚙️ Ajustes (fechas, suplementos, objetivos, IA)</button>
      </Card>

      <Card title="Copia de seguridad">
        <p class="muted">Última copia: {s?.lastBackup ?? 'nunca'}. Los datos solo están en este móvil: haz una copia cada semana o dos.</p>
        {persisted != null && <p class="muted">{persisted ? '🔒 El navegador protege tus datos (no los borra si falta espacio).' : 'El navegador aún no protege tus datos del borrado automático: instala la app en la pantalla de inicio y haz copias.'}</p>}
        <p class="muted">La copia lleva tu historial de salud: envíatela solo a ti (Drive o tu propio correo).</p>
        <button type="button" class="btn primary wide" onClick={backup}>💾 Hacer copia ahora</button>
        <label class="btn file wide">Restaurar una copia
          <input type="file" onChange={e => restore(e, 'replace')} />
        </label>
        <label class="btn file wide">Cargar datos iniciales
          <input type="file" onChange={e => restore(e, 'merge')} />
        </label>
      </Card>

      <Card title="Recordatorios">
        <p class="muted">Crea avisos diarios en Google Calendar para tus suplementos y para apuntar cómo estás (21:30). Los avisos no dicen nombres de suplementos ni de la app. Si ya tenías avisos antiguos, bórralos en Google Calendar.</p>
        <button type="button" class="btn wide" onClick={calendar}>📅 Descargar calendario</button>
      </Card>

      {msg && <p class={msg.startsWith('✓') ? 'ok-text' : 'error'} role="status">{msg}</p>}
      <p class="muted center">Versión de la app: {__APP_VERSION__}</p>
    </div>
  );
}

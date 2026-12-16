import { useState } from 'preact/hooks';
import { db, getSettings, saveSettings } from '../db';
import { saveFile, useLive } from '../store';
import { consultaReport, doubtFromMed } from '../logic/consulta';
import { todayKey } from '../logic/dates';
import { Card, SavedText } from '../components';

export function Consulta({ back }: { back: () => void }) {
  const today = todayKey();
  const data = useLive(async () => ({
    s: await getSettings(), days: await db.days.toArray(), meds: await db.meds.toArray(),
    logs: await db.medLogs.toArray(), labs: await db.labs.toArray(), meals: await db.meals.toArray(),
  }), []);
  const [doubt, setDoubt] = useState('');
  const [msg, setMsg] = useState('');
  if (!data) return null;
  const { s } = data;
  const doubts = s.doubts ?? [];
  const addDoubt = (d: string) => { const t = d.trim(); if (t && !doubts.includes(t)) saveSettings({ doubts: [...doubts, t] }); };
  const pendingMeds = data.meds.filter(m => m.pending && !doubts.includes(doubtFromMed(m)));
  const report = consultaReport({ ...data, today });

  async function share() {
    const nav = navigator as Navigator & { share?: (d: ShareData) => Promise<void> };
    try {
      if (nav.share) { await nav.share({ title: 'Resumen para la consulta', text: report }); setMsg('✓ Compartido.'); return; }
      await saveFile(new Blob([report], { type: 'text/plain' }), `consulta-${today}.txt`); setMsg('✓ Descargado.');
    } catch { setMsg('No se ha compartido.'); }
  }

  return (
    <div class="screen">
      <button type="button" class="link" onClick={back}>‹ Volver</button>
      <h1>Preparar la consulta</h1>

      <Card title="Mis dudas para la clínica">
        <ul class="list">
          {doubts.map(d => (
            <li class="meal-row"><span class="meal-name">{d}</span>
              <button type="button" class="btn icon" aria-label={`Quitar duda: ${d}`} onClick={() => saveSettings({ doubts: doubts.filter(x => x !== d) })}>✕</button></li>
          ))}
        </ul>
        <label class="field"><span>Nueva duda</span>
          <input value={doubt} placeholder="p. ej. ¿Puedo seguir nadando en la estimulación?" onInput={e => setDoubt((e.target as HTMLInputElement).value)}
            onKeyDown={e => { if (e.key === 'Enter') { addDoubt(doubt); setDoubt(''); } }} />
        </label>
        <button type="button" class="btn wide" disabled={!doubt.trim()} onClick={() => { addDoubt(doubt); setDoubt(''); }}>+ Añadir duda</button>
        {pendingMeds.length > 0 && <>
          <p class="label">Suplementos pendientes de consultar:</p>
          <div class="chips">{pendingMeds.map(m => <button type="button" class="chip" onClick={() => addDoubt(doubtFromMed(m))}>+ {m.name}</button>)}</div>
        </>}
      </Card>

      <Card title="Alergias">
        <SavedText label="Alergias o intolerancias a medicamentos" value={s.allergies} placeholder="Ninguna conocida" onSave={v => saveSettings({ allergies: v || undefined })} />
      </Card>

      <Card title="Vista previa">
        <pre class="report">{report}</pre>
        <p class="notice-soft">Esto contiene tu historial de salud. Compártelo solo con quien tú quieras (tu clínica o tú misma).</p>
        <button type="button" class="btn primary wide" onClick={share}>📤 Compartir o guardar</button>
        {msg && <p class="ok-text" role="status">{msg}</p>}
      </Card>
    </div>
  );
}

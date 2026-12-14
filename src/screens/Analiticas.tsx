import { useState } from 'preact/hooks';
import { db, getSettings, saveSettings } from '../db';
import { useLive } from '../store';
import { todayKey } from '../logic/dates';
import { Card } from '../components';
import type { Lab } from '../types';

export function Analiticas({ back }: { back: () => void }) {
  const data = useLive(async () => ({ labs: await db.labs.orderBy('date').reverse().toArray(), s: await getSettings() }));
  const [form, setForm] = useState<Partial<Lab>>({ date: todayKey() });
  const [newTest, setNewTest] = useState('');
  if (!data) return null;
  const { labs, s } = data;

  const byName = new Map<string, Lab[]>();
  for (const l of labs) byName.set(l.name, [...(byName.get(l.name) ?? []), l]);
  const names = [...byName.keys()].sort((a, b) => a.localeCompare(b, 'es'));

  async function add() {
    if (!form.name?.trim() || form.value == null || !form.date) return;
    await db.labs.add({ date: form.date, name: form.name.trim(), value: form.value, unit: form.unit?.trim() ?? '', ref: form.ref?.trim() || undefined });
    setForm({ date: form.date });
  }
  const setTests = (pendingTests: typeof s.pendingTests) => saveSettings({ pendingTests });

  return (
    <div class="screen">
      <button type="button" class="link" onClick={back}>‹ Volver</button>
      <h1>Analíticas</h1>

      <Card title="Pruebas pendientes">
        {s.pendingTests.length === 0 && <p class="muted">Ninguna apuntada.</p>}
        <ul class="list">
          {s.pendingTests.map((t, i) => (
            <li>
              <button type="button" class={'check' + (t.done ? ' on' : '')} aria-pressed={t.done}
                onClick={() => setTests(s.pendingTests.map((x, j) => (j === i ? { ...x, done: !x.done } : x)))}>
                <span class="box">{t.done ? '✓' : ''}</span><span>{t.name}</span>
              </button>
            </li>
          ))}
        </ul>
        <div class="item-row">
          <input value={newTest} placeholder="Nueva prueba" onInput={e => setNewTest((e.target as HTMLInputElement).value)} />
          <button type="button" class="btn" onClick={() => { if (newTest.trim()) { setTests([...s.pendingTests, { name: newTest.trim(), done: false }]); setNewTest(''); } }}>Añadir</button>
        </div>
      </Card>

      <Card title="Añadir un valor">
        <div class="grid2">
          <label class="field"><span>Fecha</span><input type="date" value={form.date} onChange={e => setForm({ ...form, date: (e.target as HTMLInputElement).value })} /></label>
          <label class="field"><span>Prueba</span><input list="lab-names" value={form.name ?? ''} onInput={e => setForm({ ...form, name: (e.target as HTMLInputElement).value })} /></label>
          <label class="field"><span>Valor</span><input type="number" inputMode="decimal" step="any" value={form.value ?? ''} onChange={e => setForm({ ...form, value: Number((e.target as HTMLInputElement).value) })} /></label>
          <label class="field"><span>Unidad</span><input value={form.unit ?? ''} onInput={e => setForm({ ...form, unit: (e.target as HTMLInputElement).value })} /></label>
          <label class="field"><span>Rango normal</span><input value={form.ref ?? ''} placeholder="p. ej. 30–100" onInput={e => setForm({ ...form, ref: (e.target as HTMLInputElement).value })} /></label>
        </div>
        <datalist id="lab-names">{names.map(n => <option value={n} />)}</datalist>
        <button type="button" class="btn primary wide" onClick={add}>Guardar valor</button>
      </Card>

      <Card title="Historial">
        {names.length === 0 && <p class="muted">Aún no hay analíticas. Cárgalas con los datos iniciales o añádelas arriba.</p>}
        {names.map(n => (
          <details class="lab">
            <summary><b>{n}</b><span>{byName.get(n)![0].value} {byName.get(n)![0].unit}<small> · {byName.get(n)![0].date}</small></span></summary>
            <ul class="list">
              {byName.get(n)!.map(l => (
                <li class="meal-row"><span class="meal-name">{l.date}: <b>{l.value} {l.unit}</b>{l.ref ? <small> (normal {l.ref})</small> : ''}</span>
                  <button type="button" class="btn icon" aria-label="Borrar valor" onClick={() => confirm('¿Borrar este valor?') && db.labs.delete(l.id!)}>🗑️</button></li>
              ))}
            </ul>
          </details>
        ))}
      </Card>
    </div>
  );
}

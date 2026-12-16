import { useState } from 'preact/hooks';
import { checkKey } from '../logic/gemini';
import { db, getSettings, saveSettings } from '../db';
import { useLive } from '../store';
import { Card, NumField, Toggle } from '../components';
import type { Med, MedSlot, Settings, Targets } from '../types';

const MED_SLOTS: MedSlot[] = ['desayuno', 'comida', 'cena', 'demanda'];
import { MED_SLOT_LABEL } from '../logic/meals';

function DateField({ label, value, onChange }: { label: string; value?: string; onChange: (v?: string) => void }) {
  return (
    <label class="field"><span>{label}</span>
      <input type="date" value={value ?? ''} onChange={e => onChange((e.target as HTMLInputElement).value || undefined)} />
    </label>
  );
}

export function Ajustes({ back }: { back: () => void }) {
  const data = useLive(async () => ({ s: await getSettings(), meds: await db.meds.toArray() }));
  const [newPeriod, setNewPeriod] = useState('');
  const [newSuspect, setNewSuspect] = useState('');
  const [keyMsg, setKeyMsg] = useState('');
  const [med, setMed] = useState<Partial<Med>>({ slot: 'desayuno', time: '11:00', active: true });
  if (!data) return null;
  const { s, meds } = data;
  const set = (p: Partial<Settings>) => saveSettings(p);
  const setT = (p: Partial<Targets>) => saveSettings({ targets: { ...s.targets, ...p } });

  return (
    <div class="screen">
      <button type="button" class="link" onClick={back}>‹ Volver</button>
      <h1>Ajustes</h1>

      <Card title="Ciclo y fechas">
        <NumField label="Duración habitual del ciclo" suffix="días" value={s.cycleLength} onChange={v => v && set({ cycleLength: v })} />
        <p class="label">Inicios de regla</p>
        <div class="chips">
          {[...s.periodStarts].reverse().map(p => (
            <button type="button" class="chip" aria-label={`Quitar ${p}`} onClick={() => confirm(`¿Quitar la regla del ${p}?`) && set({ periodStarts: s.periodStarts.filter(x => x !== p) })}>{p} ✕</button>
          ))}
        </div>
        <div class="item-row">
          <input type="date" value={newPeriod} aria-label="Nuevo inicio de regla" onChange={e => setNewPeriod((e.target as HTMLInputElement).value)} />
          <button type="button" class="btn" onClick={() => { if (newPeriod && !s.periodStarts.includes(newPeriod)) set({ periodStarts: [...s.periodStarts, newPeriod].sort() }); setNewPeriod(''); }}>Añadir</button>
        </div>
        <DateField label="Empiezo tratamiento hormonal (sin predecir ovulación)" value={s.hormonalFrom} onChange={v => set({ hormonalFrom: v })} />
        <DateField label="Inicio de la estimulación FIV" value={s.ivfStimStart} onChange={v => set({ ivfStimStart: v })} />
        <DateField label="Fecha prevista de la FIV" value={s.ivfDate} onChange={v => set({ ivfDate: v })} />
        <Toggle label="Mostrar en Hoy cuánto falta para la FIV" value={!s.hideIvfCountdown} onChange={v => set({ hideIvfCountdown: !v })} />
        <DateField label="Inicio del plan de entreno" value={s.programStart} onChange={v => set({ programStart: v })} />
      </Card>

      <Card title="Suplementos y medicación">
        <p class="notice-soft">Esta lista es tu registro. Qué tomar, cuánto y cuándo lo decide tu clínica.</p>
        <ul class="list">
          {meds.map(m => (
            <li class="med">
              <Toggle label={`${m.name} · ${m.dose} · ${MED_SLOT_LABEL[m.slot]}${m.time ? ' ' + m.time : ''}${m.pending ? ' · a consultar' : ''}`}
                value={m.active} onChange={v => db.meds.update(m.id!, { active: v })} />
              <button type="button" class="btn icon" aria-label={`Borrar ${m.name}`} onClick={() => confirm(`¿Borrar ${m.name}?`) && db.meds.delete(m.id!)}>🗑️</button>
            </li>
          ))}
        </ul>
        <p class="label">Añadir</p>
        <div class="grid2">
          <label class="field"><span>Nombre</span><input value={med.name ?? ''} onInput={e => setMed({ ...med, name: (e.target as HTMLInputElement).value })} /></label>
          <label class="field"><span>Dosis</span><input value={med.dose ?? ''} onInput={e => setMed({ ...med, dose: (e.target as HTMLInputElement).value })} /></label>
          <label class="field"><span>Cuándo</span>
            <select value={med.slot} onChange={e => setMed({ ...med, slot: (e.target as HTMLSelectElement).value as MedSlot })}>
              {MED_SLOTS.map(x => <option value={x}>{MED_SLOT_LABEL[x]}</option>)}
            </select></label>
          <label class="field"><span>Hora</span><input type="time" value={med.time ?? ''} onChange={e => setMed({ ...med, time: (e.target as HTMLInputElement).value })} /></label>
        </div>
        <Toggle label="Pendiente de consultar con la clínica" value={med.pending} onChange={v => setMed({ ...med, pending: v })} />
        <button type="button" class="btn primary wide" onClick={async () => {
          if (!med.name?.trim()) return;
          await db.meds.add({ name: med.name.trim(), dose: med.dose?.trim() ?? '', slot: med.slot ?? 'desayuno', time: med.slot === 'demanda' ? '' : med.time ?? '', active: true, pending: med.pending });
          setMed({ slot: 'desayuno', time: '11:00', active: true });
        }}>Añadir</button>
        <p class="muted">Si cambias horarios, vuelve a descargar el calendario en Más.</p>
      </Card>

      <Card title="Alimentos sospechosos">
        <div class="chips">
          {s.suspects.map(x => <button type="button" class="chip" aria-label={`Quitar ${x}`} onClick={() => set({ suspects: s.suspects.filter(y => y !== x) })}>{x} ✕</button>)}
        </div>
        <div class="item-row">
          <input value={newSuspect} placeholder="Añadir alimento" onInput={e => setNewSuspect((e.target as HTMLInputElement).value)} />
          <button type="button" class="btn" onClick={() => { const v = newSuspect.trim().toLowerCase(); if (v && !s.suspects.includes(v)) set({ suspects: [...s.suspects, v] }); setNewSuspect(''); }}>Añadir</button>
        </div>
      </Card>

      <Card title="Objetivos diarios">
        <div class="grid2">
          <NumField label="Proteína mín." suffix="g" value={s.targets.protein[0]} onChange={v => v && setT({ protein: [v, s.targets.protein[1]] })} />
          <NumField label="Proteína máx." suffix="g" value={s.targets.protein[1]} onChange={v => v && setT({ protein: [s.targets.protein[0], v] })} />
          <NumField label="Calcio" suffix="mg" value={s.targets.calcium} onChange={v => v && setT({ calcium: v })} />
          <NumField label="Fibra" suffix="g" value={s.targets.fiber} onChange={v => v && setT({ fiber: v })} />
          <NumField label="Verdura" suffix="g" value={s.targets.vegGrams} onChange={v => v && setT({ vegGrams: v })} />
          <NumField label="Agua" suffix="vasos" value={s.targets.waterGlasses} onChange={v => v && setT({ waterGlasses: v })} />
          <NumField label="Café máx." suffix="tazas" value={s.targets.coffeeMaxMl / 100} onChange={v => v != null && setT({ coffeeMaxMl: Math.round(v * 100) })} />
          <NumField label="Pasos" value={s.targets.steps} onChange={v => v && setT({ steps: v })} />
        </div>
      </Card>

      <Card title="IA para las fotos (Google Gemini)">
        <p class="muted">Gratis con tu cuenta de Google: entra en aistudio.google.com, pulsa "Get API key", créala y pégala aquí. Se guarda solo en este móvil.</p>
        <label class="field"><span>Clave</span>
          <input type="password" autoComplete="off" value={s.geminiKey ?? ''} onChange={e => set({ geminiKey: (e.target as HTMLInputElement).value.trim() || undefined })} />
        </label>
        <label class="field"><span>Modelo</span>
          <input value={s.geminiModel} onChange={e => set({ geminiModel: (e.target as HTMLInputElement).value.trim() || 'gemini-flash-latest' })} />
        </label>
        <button type="button" class="btn wide" onClick={async () => {
          setKeyMsg('Comprobando…');
          const r = await checkKey(s.geminiKey ?? '');
          if (r.ok && r.model) await set({ geminiModel: r.model });
          setKeyMsg((r.ok ? '✓ ' : '✗ ') + r.message);
        }}>Probar la clave</button>
        {keyMsg && <p class={keyMsg.startsWith('✓') ? 'ok-text' : keyMsg.startsWith('✗') ? 'error' : 'muted'} role="status">{keyMsg}</p>}
      </Card>
      <Card title="IA de reserva (OpenRouter, gratis)">
        <p class="muted">Se usa sola cuando Google falla o se queda sin cupo. Entra en openrouter.ai, crea una cuenta gratis (con Google vale), ve a "Keys" → "Create key", cópiala y pégala aquí. No hace falta tarjeta.</p>
        <p class="muted">Ojo: con los modelos gratis, OpenRouter puede guardar las fotos de comida para mejorar sus modelos.</p>
        <label class="field"><span>Clave de OpenRouter</span>
          <input type="password" autoComplete="off" value={s.openrouterKey ?? ''} onChange={e => set({ openrouterKey: (e.target as HTMLInputElement).value.trim() || undefined })} />
        </label>
      </Card>
      <p class="muted center">Versión de la app: {__APP_VERSION__}</p>
    </div>
  );
}

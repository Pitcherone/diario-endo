import { useState } from 'preact/hooks';
import { db } from '../db';
import { markPeriod, patchDay, useLive } from '../store';
import { nowHM, todayKey } from '../logic/dates';
import { takenTime } from '../logic/meals';
import { Card, Chips, MultiChips, NumField, Toggle } from '../components';
import type { Bleeding, DayLog } from '../types';

const BLEEDING: Bleeding[] = ['nada', 'manchado', 'ligero', 'medio', 'abundante'];
const ZONES = ['bajo_vientre', 'lumbar', 'otra'];
const ZONE_LABEL = { bajo_vientre: 'Bajo vientre', lumbar: 'Lumbar', otra: 'Otra' };
const LEVEL4 = [0, 1, 2, 3] as const;
const LEVEL4_LABEL = { 0: 'Nada', 1: 'Poco', 2: 'Bastante', 3: 'Mucho' };
const FIVE = [1, 2, 3, 4, 5] as const;
const MOOD_LABEL = { 1: '😞', 2: '🙁', 3: '😐', 4: '🙂', 5: '😄' };
const BRISTOL = [1, 2, 3, 4, 5, 6, 7] as const;

export function Registro() {
  const [date, setDate] = useState(todayKey());
  const [saved, setSaved] = useState(false);
  const data = useLive(async () => ({
    day: (await db.days.get(date)) ?? ({ date } as DayLog),
    onDemand: await db.meds.filter(m => m.active && m.slot === 'demanda').toArray(),
    logs: await db.medLogs.where('date').equals(date).toArray(),
  }), [date]);
  if (!data) return null;
  const { day, onDemand, logs } = data;
  const set = (patch: Partial<DayLog>) => { setSaved(false); return patchDay(date, patch); };

  return (
    <div class="screen">
      <header class="bar-head">
        <h1>Registro</h1>
        <input type="date" value={date} max={todayKey()} aria-label="Día" onChange={e => setDate((e.target as HTMLInputElement).value || todayKey())} />
      </header>

      <Card title="Dolor">
        <label class="slider">
          <input type="range" min={0} max={10} value={day.pain ?? 0} aria-label="Dolor de 0 a 10"
            onInput={e => set({ pain: Number((e.target as HTMLInputElement).value) })} />
          <span class="big">{day.pain ?? '–'}</span>
        </label>
        <MultiChips options={ZONES} labels={ZONE_LABEL} value={day.painZones ?? []} onChange={v => set({ painZones: v })} />
        <Toggle label="Dolor en relaciones" value={day.dyspareunia} onChange={v => set({ dyspareunia: v })} />
        <Toggle label="Dolor lumbar al levantarme" value={day.lowBackAM} onChange={v => set({ lowBackAM: v })} />
        {onDemand.map(m => (
          <button type="button" class="btn" onClick={() => db.medLogs.add({ medId: m.id!, date, time: takenTime(date, todayKey(), nowHM()) })}>
            💊 Tomé {m.name}
          </button>
        ))}
        {logs.filter(l => onDemand.some(m => m.id === l.medId)).map(l => (
          <p class="muted">✓ {onDemand.find(m => m.id === l.medId)?.name}{l.time ? ` a las ${l.time}` : ' ese día'}
            <button type="button" class="link" onClick={() => db.medLogs.delete(l.id!)}>quitar</button></p>
        ))}
      </Card>

      <Card title="Regla">
        <Chips options={BLEEDING} value={day.bleeding} onChange={v => set({ bleeding: v })} />
        <button type="button" class="btn" onClick={() => { markPeriod(date); set({ bleeding: day.bleeding && day.bleeding !== 'nada' ? day.bleeding : 'medio' }); }}>
          🩸 Hoy me ha bajado la regla
        </button>
      </Card>

      <Card title="Digestión">
        <p class="label">Hinchazón</p>
        <Chips options={LEVEL4} labels={LEVEL4_LABEL} value={day.bloating} onChange={v => set({ bloating: v })} />
        <p class="label">Gases</p>
        <Chips options={LEVEL4} labels={LEVEL4_LABEL} value={day.gas} onChange={v => set({ gas: v })} />
        <p class="label">Deposición (escala de Bristol: 1 dura · 4 normal · 7 líquida)</p>
        <div class="chips">
          {BRISTOL.map(b => <button type="button" class={'chip' + (day.bristol === b ? ' on' : '')} onClick={() => set({ bristol: day.bristol === b ? undefined : b })}>{b}</button>)}
          <button type="button" class={'chip' + (day.bristol === null ? ' on' : '')} onClick={() => set({ bristol: day.bristol === null ? undefined : null })}>No he ido</button>
        </div>
        <Toggle label="Ardor de boca" value={day.mouthBurn} onChange={v => set({ mouthBurn: v })} />
      </Card>

      <Card title="Energía, ánimo y sueño">
        <p class="label">Energía al despertar</p>
        <Chips options={FIVE} value={day.wakeEnergy} onChange={v => set({ wakeEnergy: v })} />
        <p class="label">Energía durante el día</p>
        <Chips options={FIVE} value={day.energy} onChange={v => set({ energy: v })} />
        <p class="label">Ánimo</p>
        <Chips options={FIVE} labels={MOOD_LABEL} value={day.mood} onChange={v => set({ mood: v })} />
        <p class="label">Sueño</p>
        <Chips options={['bien', 'regular', 'mal'] as const} value={day.sleep} onChange={v => set({ sleep: v })} />
      </Card>

      <Card title="Opcional">
        <NumField label="Agua" suffix="vasos" value={day.water} onChange={v => set({ water: v })} />
        <NumField label="Pasos (del reloj)" value={day.steps} onChange={v => set({ steps: v })} />
        <NumField label="Horas de sueño" step={0.5} value={day.sleepHours} onChange={v => set({ sleepHours: v })} />
        <NumField label="Peso" step={0.1} suffix="kg" value={day.weight} onChange={v => set({ weight: v })} />
        <NumField label="Cintura" step={0.5} suffix="cm" value={day.waist} onChange={v => set({ waist: v })} />
        <label class="field"><span>Nota</span>
          <textarea rows={3} value={day.note ?? ''} onChange={e => set({ note: (e.target as HTMLTextAreaElement).value })} />
        </label>
      </Card>

      <button type="button" class="btn primary wide" onClick={async () => { await set({ logged: true }); setSaved(true); }}>
        {saved ? '✓ Guardado' : 'Guardar el día'}
      </button>
      <p class="muted center">Los cambios se guardan solos al tocarlos.</p>
    </div>
  );
}

import { useEffect, useRef, useState } from 'preact/hooks';
import { db, getSettings } from '../db';
import { logExtraMed, markPeriod, patchDay, useLive } from '../store';
import { addDays, nowHM, todayKey } from '../logic/dates';
import { takenTime } from '../logic/meals';
import { analgesicNotice } from '../logic/fiv';
import { dyspareuniaNotice, dyspLevel, ENERGY_LABEL, LEVEL4_LABEL, shouldStartPeriod, STRESS_LABEL } from '../logic/registro';
import { Card, Chips, DateNav, MultiChips, NumField, Toggle } from '../components';
import type { Bleeding, DayLog } from '../types';

const BLEEDING: Bleeding[] = ['nada', 'manchado', 'ligero', 'medio', 'abundante'];
const BLEEDING_LABEL: Record<Bleeding, string> = { nada: 'Nada', manchado: 'Manchado', ligero: 'Poca', medio: 'Normal', abundante: 'Mucha' };
const ZONES = ['bajo_vientre', 'lumbar', 'otra'];
const ZONE_LABEL = { bajo_vientre: 'Bajo vientre', lumbar: 'Lumbar', otra: 'Otra' };
const LEVEL4 = [0, 1, 2, 3] as const;
const FIVE = [1, 2, 3, 4, 5] as const;
const THREE = [1, 2, 3] as const;
const MOOD_LABEL = { 1: '😞', 2: '🙁', 3: '😐', 4: '🙂', 5: '😄' };
const BRISTOL = [1, 2, 3, 4, 5, 6, 7] as const;

export function Registro() {
  const today = todayKey();
  const [date, setDate] = useState(today);
  const [done, setDone] = useState(false);
  const [periodMsg, setPeriodMsg] = useState('');
  const [extraName, setExtraName] = useState('');
  const [extraTime, setExtraTime] = useState('');
  const data = useLive(async () => ({
    day: (await db.days.get(date)) ?? ({ date } as DayLog),
    prev: await db.days.get(addDays(date, -1)),
    recent: await db.days.where('date').between(addDays(date, -13), date, true, true).toArray(),
    s: await getSettings(),
    onDemand: await db.meds.filter(m => m.active && m.slot === 'demanda').toArray(),
    logs: await db.medLogs.where('date').equals(date).toArray(),
  }), [date]);

  // La nota se guarda mientras escribe (con una pequeña espera) y al salir del campo.
  const [note, setNote] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  useEffect(() => { setNote(null); setDone(false); setPeriodMsg(''); }, [date]);
  const flushNote = (v: string) => { clearTimeout(timer.current); patchDay(date, { note: v }); };

  if (!data) return null;
  const { day, prev, recent, s, onDemand, logs } = data;
  const set = (patch: Partial<DayLog>) => { setDone(false); return patchDay(date, patch); };
  const dysp = dyspareuniaNotice(recent, date);

  async function setBleeding(v: Bleeding | undefined) {
    await set({ bleeding: v });
    if (shouldStartPeriod(date, v, prev?.bleeding, s.periodStarts)) {
      await markPeriod(date);
      setPeriodMsg('🩸 Apuntado como primer día de regla.');
    }
  }

  return (
    <div class="screen">
      <h1>Registro</h1>
      <DateNav date={date} today={today} onChange={setDate} />

      <Card title="Lo esencial">
        <p class="label">Dolor</p>
        <label class="slider">
          <input type="range" min={0} max={10} value={day.pain ?? 0} aria-label="Dolor de 0 a 10"
            onInput={e => set({ pain: Number((e.target as HTMLInputElement).value) })} />
          <span class="big">{day.pain ?? '–'}</span>
        </label>
        <button type="button" class={'chip' + (day.pain === 0 ? ' on' : '')} aria-pressed={day.pain === 0} onClick={() => set({ pain: 0 })}>Sin dolor</button>
        {analgesicNotice(s.ivfPhase) && <p class="notice-soft">{analgesicNotice(s.ivfPhase)}</p>}
        {onDemand.map(m => (
          <button type="button" class="btn" onClick={() => db.medLogs.add({ medId: m.id!, date, time: takenTime(date, today, nowHM()) })}>
            💊 Tomé {m.name}
          </button>
        ))}
        {logs.filter(l => onDemand.some(m => m.id === l.medId)).map(l => (
          <p class="muted">✓ {onDemand.find(m => m.id === l.medId)?.name}{l.time ? ` a las ${l.time}` : ' ese día'}
            <button type="button" class="link" onClick={() => db.medLogs.delete(l.id!)}>quitar</button></p>
        ))}
        <details class="extra-med">
          <summary>💊 ¿Has tomado algo más? (ibuprofeno, paracetamol…)</summary>
          <label class="field"><span>Qué has tomado</span>
            <input list="med-names" value={extraName} placeholder="p. ej. Ibuprofeno 600" onInput={e => setExtraName((e.target as HTMLInputElement).value)} />
          </label>
          <datalist id="med-names">{onDemand.map(m => <option value={m.name} />)}</datalist>
          <label class="field"><span>Hora</span>
            <input type="time" value={extraTime} onInput={e => setExtraTime((e.target as HTMLInputElement).value)} />
          </label>
          <button type="button" class="btn" disabled={!extraName.trim()} onClick={async () => {
            await logExtraMed(extraName, date, extraTime || takenTime(date, today, nowHM())); setExtraName(''); setExtraTime('');
          }}>Apuntar toma</button>
          <p class="muted">La próxima vez te saldrá como botón para apuntarlo con un toque.</p>
        </details>

        <p class="label">Hinchazón</p>
        <Chips options={LEVEL4} labels={LEVEL4_LABEL} value={day.bloating} onChange={v => set({ bloating: v })} />
        <p class="label">Ánimo</p>
        <Chips options={FIVE} labels={MOOD_LABEL} value={day.mood} onChange={v => set({ mood: v })} />
        <p class="label">Energía</p>
        <Chips options={FIVE} labels={ENERGY_LABEL} value={day.energy} onChange={v => set({ energy: v })} />
        <p class="label">Estrés o ansiedad</p>
        <Chips options={THREE} labels={STRESS_LABEL} value={day.stress} onChange={v => set({ stress: v })} />
      </Card>

      <Card title="Regla">
        <Chips options={BLEEDING} labels={BLEEDING_LABEL} value={day.bleeding} onChange={setBleeding} />
        {periodMsg && <p class="ok-text" role="status">{periodMsg}</p>}
        {!periodMsg && !s.periodStarts.includes(date) && (
          <button type="button" class="btn" onClick={async () => { await markPeriod(date); if (!day.bleeding || day.bleeding === 'nada') await set({ bleeding: 'medio' }); setPeriodMsg('🩸 Apuntado como primer día de regla.'); }}>
            🩸 {date === today ? 'Hoy' : 'Este día'} me ha bajado la regla
          </button>
        )}
      </Card>

      <label class="field"><span>Nota</span>
        <textarea rows={3} value={note ?? day.note ?? ''} placeholder="Lo que quieras recordar de hoy"
          onInput={e => { const v = (e.target as HTMLTextAreaElement).value; setNote(v); clearTimeout(timer.current); timer.current = window.setTimeout(() => patchDay(date, { note: v }), 500); }}
          onBlur={e => flushNote((e.target as HTMLTextAreaElement).value)} />
      </label>

      <details class="card more">
        <summary><h2>Más detalle (opcional)</h2></summary>
        <p class="label">Dónde duele</p>
        <MultiChips options={ZONES} labels={ZONE_LABEL} value={day.painZones ?? []} onChange={v => set({ painZones: v })} />
        <p class="label">Dolor con la regla</p>
        <Chips options={LEVEL4} labels={LEVEL4_LABEL} value={day.periodPain} onChange={v => set({ periodPain: v })} />
        <p class="label">Dolor al ir al baño</p>
        <Chips options={LEVEL4} labels={LEVEL4_LABEL} value={day.bowelPain} onChange={v => set({ bowelPain: v })} />
        <p class="label">Dolor al orinar</p>
        <Chips options={LEVEL4} labels={LEVEL4_LABEL} value={day.urinePain} onChange={v => set({ urinePain: v })} />
        <p class="label">Dolor en las relaciones</p>
        <Chips options={LEVEL4} labels={LEVEL4_LABEL} value={dyspLevel(day)} onChange={v => set({ dyspareuniaLevel: v, dyspareunia: v == null ? undefined : v >= 2 })} />
        {dysp && <p class="notice-soft">{dysp}</p>}
        <Toggle label="Dolor lumbar al levantarme" value={day.lowBackAM} onChange={v => set({ lowBackAM: v })} />

        <p class="label">Gases</p>
        <Chips options={LEVEL4} labels={LEVEL4_LABEL} value={day.gas} onChange={v => set({ gas: v })} />
        <p class="label">Deposición (escala de Bristol: 1 dura · 4 normal · 7 líquida)</p>
        <div class="chips">
          {BRISTOL.map(b => <button type="button" class={'chip' + (day.bristol === b ? ' on' : '')} onClick={() => set({ bristol: day.bristol === b ? undefined : b })}>{b}</button>)}
          <button type="button" class={'chip' + (day.bristol === null ? ' on' : '')} onClick={() => set({ bristol: day.bristol === null ? undefined : null })}>No he ido</button>
        </div>
        <Toggle label="Ardor de boca" value={day.mouthBurn} onChange={v => set({ mouthBurn: v })} />

        <p class="label">Energía al despertar</p>
        <Chips options={FIVE} labels={ENERGY_LABEL} value={day.wakeEnergy} onChange={v => set({ wakeEnergy: v })} />
        <p class="label">Sueño</p>
        <Chips options={['bien', 'regular', 'mal'] as const} labels={{ bien: 'Bien', regular: 'Regular', mal: 'Mal' }} value={day.sleep} onChange={v => set({ sleep: v })} />

        <NumField label="Agua" suffix="vasos" value={day.water} onChange={v => set({ water: v })} />
        <NumField label="Pasos (del reloj)" value={day.steps} onChange={v => set({ steps: v })} />
        <NumField label="Horas de sueño" step={0.5} value={day.sleepHours} onChange={v => set({ sleepHours: v })} />
        <NumField label="Peso" step={0.1} suffix="kg" value={day.weight} onChange={v => set({ weight: v })} />
        <NumField label="Cintura" step={0.5} suffix="cm" value={day.waist} onChange={v => set({ waist: v })} />
      </details>

      <button type="button" class="btn primary wide" onClick={async () => { if (note != null) flushNote(note); await set({ logged: true }); setDone(true); }}>
        {done ? '✓ Apuntado' : 'Listo'}
      </button>
      <p class="muted center">Se guarda solo al tocar. Apunta solo lo que te apetezca.</p>
    </div>
  );
}

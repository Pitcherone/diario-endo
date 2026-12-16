import { useState } from 'preact/hooks';
import { db, getSettings, saveSettings } from '../db';
import { saveFile, useLive } from '../store';
import { agendaICS, IVF_PHASE_LABEL, IVF_PHASES, MISSED_DOSE } from '../logic/fiv';
import { todayKey } from '../logic/dates';
import { Card, Chips, SavedText, Toggle } from '../components';
import type { Appointment, IvfMed } from '../types';

const ROUTES = ['subcutánea', 'oral', 'vaginal', 'intramuscular', 'otra'];
const emptyMed = (): IvfMed => ({ drug: '', dose: '', route: 'subcutánea', time: '', start: todayKey() });
const emptyAppt = (): Appointment => ({ date: todayKey(), time: '', what: '' });
const fmt = (d?: string) => (d ? d.split('-').reverse().slice(0, 2).join('/') : '');

function Text({ label, value, onInput, type = 'text', placeholder }: { label: string; value?: string; onInput: (v: string) => void; type?: 'text' | 'date' | 'time' | 'tel'; placeholder?: string }) {
  return (
    <label class="field"><span>{label}</span>
      <input {...({ type } as any)} value={value ?? ''} placeholder={placeholder} onInput={e => onInput((e.target as HTMLInputElement).value)} />
    </label>
  );
}

export function Fiv({ back }: { back: () => void }) {
  const today = todayKey();
  const data = useLive(async () => ({
    s: await getSettings(),
    meds: await db.ivfMeds.orderBy('start').toArray(),
    appts: await db.appointments.orderBy('date').toArray(),
  }), []);
  const [med, setMed] = useState<IvfMed | null>(null);
  const [appt, setAppt] = useState<Appointment | null>(null);
  const [msg, setMsg] = useState('');
  if (!data) return null;
  const { s, meds, appts } = data;
  const current = meds.filter(m => !m.end || m.end >= today);
  const past = meds.filter(m => m.end && m.end < today);

  async function saveMed() {
    if (!med || !med.drug.trim() || !med.dose.trim() || !med.time || !med.start) { setMsg('Faltan el fármaco, la dosis, la hora o el día de inicio.'); return; }
    const clean = { ...med, end: med.end || undefined, note: med.note?.trim() || undefined };
    await db.ivfMeds.put(clean);
    setMed(null); setMsg('✓ Pauta guardada.');
  }
  async function saveAppt() {
    if (!appt || !appt.what.trim() || !appt.date) { setMsg('Falta qué es la cita o el día.'); return; }
    await db.appointments.put({ ...appt, time: appt.time || undefined, note: appt.note?.trim() || undefined });
    setAppt(null); setMsg('✓ Cita guardada.');
  }
  async function exportAgenda() {
    const ics = agendaICS(meds.filter(m => !m.end || m.end >= today), appts.filter(a => a.date >= today));
    try {
      const how = await saveFile(new Blob([ics], { type: 'text/calendar' }), 'mi-agenda.ics');
      setMsg(how === 'shared' ? 'Elige Google Calendar para importarla.' : 'Descargado: ábrelo para añadirlo al calendario.');
    } catch { setMsg('No se pudo exportar la agenda.'); }
  }
  const medLine = (m: IvfMed) => `${m.time} · ${m.dose} · ${m.route} · ${fmt(m.start)}${m.end ? '–' + fmt(m.end) : ' en adelante'}`;

  return (
    <div class="screen">
      <button type="button" class="link" onClick={back}>‹ Volver</button>
      <h1>Tratamiento FIV</h1>
      <p class="notice-soft">La pauta la decide tu clínica. Aquí la copias tal cual te la dan, para tenerla a mano y marcar cada toma.</p>

      <Card title="¿En qué fase estás?">
        <Chips options={IVF_PHASES} labels={IVF_PHASE_LABEL} value={s.ivfPhase} onChange={v => saveSettings({ ivfPhase: v, ivfPhaseStart: v ? today : undefined })} />
        {s.ivfPhase && <Text label="Desde el día" type="date" value={s.ivfPhaseStart} onInput={v => saveSettings({ ivfPhaseStart: v || undefined })} />}
        <p class="muted">Cámbiala cuando te lo diga la clínica. El entreno y la pantalla de Hoy se adaptan a la fase.</p>
      </Card>

      <Card title="Teléfonos">
        <SavedText label="Clínica" type="tel" value={s.clinicPhone} onSave={v => saveSettings({ clinicPhone: v || undefined })} />
        <SavedText label="Urgencias de la clínica (fuera de horario)" type="tel" value={s.clinicUrgentPhone} onSave={v => saveSettings({ clinicUrgentPhone: v || undefined })} />
      </Card>

      <Card title="Pauta">
        {current.length === 0 && !med && <p class="muted">Aún no hay pauta apuntada.</p>}
        <ul class="list">
          {current.map(m => (
            <li class={'meal-row' + (m.trigger ? ' trigger' : '')}>
              <span class="meal-name"><b>{m.trigger ? '⚠️ ' : ''}{m.drug}</b><small>{medLine(m)}{m.note ? ` · ${m.note}` : ''}</small></span>
              <button type="button" class="btn icon" aria-label={`Editar ${m.drug}`} onClick={() => setMed({ ...m })}>✏️</button>
              <button type="button" class="btn icon" aria-label={`Terminar ${m.drug}`} title="Terminar hoy" onClick={() => confirm(`¿Terminar ${m.drug} hoy? Queda en el historial.`) && db.ivfMeds.update(m.id!, { end: today })}>⏹️</button>
            </li>
          ))}
        </ul>
        {!med && <button type="button" class="btn wide" onClick={() => { setMed(emptyMed()); setMsg(''); }}>+ Añadir a la pauta</button>}
        {med && (
          <div class="editing card">
            <Text label="Fármaco (como lo pone la clínica)" value={med.drug} onInput={v => setMed({ ...med, drug: v })} />
            <Text label="Dosis, tal cual" placeholder="p. ej. 150 UI, 1 pluma, 2 comprimidos" value={med.dose} onInput={v => setMed({ ...med, dose: v })} />
            <p class="label">Vía</p>
            <Chips options={ROUTES} value={med.route} onChange={v => setMed({ ...med, route: v ?? 'otra' })} />
            <Text label="Hora" type="time" value={med.time} onInput={v => setMed({ ...med, time: v })} />
            <Text label="Desde" type="date" value={med.start} onInput={v => setMed({ ...med, start: v })} />
            <Text label="Hasta (si lo sabes)" type="date" value={med.end} onInput={v => setMed({ ...med, end: v || undefined })} />
            <Text label="Nota" value={med.note} placeholder="p. ej. en la nevera" onInput={v => setMed({ ...med, note: v })} />
            <Toggle label="Es la inyección desencadenante (hora exacta)" value={med.trigger} onChange={v => setMed({ ...med, trigger: v })} />
            <button type="button" class="btn primary wide" onClick={saveMed}>Guardar</button>
            <button type="button" class="btn wide" onClick={() => setMed(null)}>Cancelar</button>
            {med.id != null && <button type="button" class="link" onClick={async () => { if (confirm('¿Borrar esta línea de la pauta? Si ya la terminaste, mejor usa ⏹️ para guardar el historial.')) { await db.transaction('rw', db.ivfMeds, db.ivfDoses, async () => { await db.ivfDoses.where('medId').equals(med.id!).delete(); await db.ivfMeds.delete(med.id!); }); setMed(null); } }}>Borrar</button>}
          </div>
        )}
        <p class="muted">{MISSED_DOSE}</p>
        {past.length > 0 && (
          <details><summary>Historial ({past.length})</summary>
            <ul class="list">{past.map(m => <li><b>{m.drug}</b> <small>{medLine(m)}</small></li>)}</ul>
          </details>
        )}
      </Card>

      <Card title="Citas">
        <ul class="list">
          {appts.filter(a => a.date >= today).map(a => (
            <li class="meal-row">
              <span class="meal-name"><b>{fmt(a.date)}{a.time ? ' · ' + a.time : ''}</b> {a.what}<small>{a.note}</small></span>
              <button type="button" class="btn icon" aria-label={`Editar cita ${a.what}`} onClick={() => setAppt({ ...a })}>✏️</button>
              <button type="button" class="btn icon" aria-label={`Borrar cita ${a.what}`} onClick={() => confirm('¿Borrar la cita?') && db.appointments.delete(a.id!)}>🗑️</button>
            </li>
          ))}
        </ul>
        {!appt && <button type="button" class="btn wide" onClick={() => { setAppt(emptyAppt()); setMsg(''); }}>+ Añadir cita</button>}
        {appt && (
          <div class="editing card">
            <Text label="Qué es" placeholder="p. ej. Ecografía de control" value={appt.what} onInput={v => setAppt({ ...appt, what: v })} />
            <Text label="Día" type="date" value={appt.date} onInput={v => setAppt({ ...appt, date: v })} />
            <Text label="Hora" type="time" value={appt.time} onInput={v => setAppt({ ...appt, time: v })} />
            <Text label="Nota" placeholder="p. ej. en ayunas, ir acompañada" value={appt.note} onInput={v => setAppt({ ...appt, note: v })} />
            <button type="button" class="btn primary wide" onClick={saveAppt}>Guardar cita</button>
            <button type="button" class="btn wide" onClick={() => setAppt(null)}>Cancelar</button>
          </div>
        )}
        <p class="muted">En la ecografía: respira hacia la barriga y suelta la zona de abajo cuando empiecen. Puedes pedir una pausa.</p>
      </Card>

      <button type="button" class="btn wide" onClick={exportAgenda}>📅 Pasar la agenda al calendario del móvil</button>
      <p class="muted">En el calendario sale solo «Tratamiento» y «Cita», sin nombres de fármacos.</p>
      {msg && <p class="ok-text" role="status">{msg}</p>}
    </div>
  );
}

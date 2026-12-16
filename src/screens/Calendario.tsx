import { useState } from 'preact/hooks';
import { db, getSettings } from '../db';
import { useLive } from '../store';
import { dayMarks, monthGrid, type DayMarks } from '../logic/calendar';
import { todayKey } from '../logic/dates';
import { SLOT_LABEL } from '../logic/meals';
import { Card } from '../components';
import type { Go } from '../app';

const ICONS: [keyof DayMarks, string, string][] = [
  ['fuerza', '💪', 'Fuerza hecha'], ['otroEntreno', '🏊', 'Otro entreno (piscina, caminata, suave…)'],
  ['pasos', '👟', '5000 pasos o más'], ['comida', '🥗', 'Comida sana: 2 o más platos completos'],
  ['cuidado', '🌙', 'Día de cuidarme'], ['regla', '🩸', 'Regla'], ['dolor', '🌡️', 'Dolor de 5 o más'],
];
const WEEK = ['L', 'M', 'X', 'J', 'V', 'S', 'D'];

function shiftMonth(ym: string, n: number): string {
  const [y, m] = ym.split('-').map(Number);
  const d = new Date(y, m - 1 + n, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function Calendario({ back, go }: { back: () => void; go: Go }) {
  const today = todayKey();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [sel, setSel] = useState<string>(today);
  const data = useLive(async () => {
    const s = await getSettings();
    const from = `${ym}-01`, to = `${ym}-31`;
    const [days, meals, workouts] = await Promise.all([
      db.days.where('date').between(from, to, true, true).toArray(),
      db.meals.where('date').between(from, to, true, true).toArray(),
      db.workouts.where('date').between(from, to, true, true).toArray(),
    ]);
    return { s, days, meals, workouts };
  }, [ym]);
  if (!data) return null;
  const { s, days, meals, workouts } = data;
  const info = (d: string) => {
    const day = days.find(x => x.date === d), workout = workouts.find(x => x.date === d), dm = meals.filter(m => m.date === d);
    return { day, workout, meals: dm, marks: dayMarks({ day, workout, meals: dm, stepsTarget: s.targets.steps }) };
  };
  const monthName = new Date(ym + '-15T12:00').toLocaleDateString('es-ES', { month: 'long', year: 'numeric' }).replace(/^./, c => c.toUpperCase());
  const grid = monthGrid(ym);
  const totals = ICONS.map(([k, icon]) => [icon, grid.flat().filter(d => d && d <= today && info(d).marks[k]).length] as const);
  const d = info(sel);
  const selLabel = new Date(sel + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  return (
    <div class="screen">
      <button type="button" class="link" onClick={back}>‹ Volver</button>
      <h1>Calendario</h1>
      <div class="date-nav">
        <button type="button" class="btn icon" aria-label="Mes anterior" onClick={() => setYm(shiftMonth(ym, -1))}>◀</button>
        <b class="date-label">{monthName}</b>
        <button type="button" class="btn icon" aria-label="Mes siguiente" disabled={ym >= today.slice(0, 7)} onClick={() => setYm(shiftMonth(ym, 1))}>▶</button>
      </div>
      <table class="cal">
        <thead><tr>{WEEK.map(w => <th>{w}</th>)}</tr></thead>
        <tbody>
          {grid.map(week => (
            <tr>{week.map(day => (
              <td>{day && (
                <button type="button" class={(day === today ? 'today ' : '') + (day === sel ? 'sel' : '')} aria-label={day} onClick={() => setSel(day)} disabled={day > today}>
                  <span class="n">{Number(day.slice(8))}</span>
                  <span class="ic">{ICONS.filter(([k]) => info(day).marks[k]).map(([, i]) => i).join('')}</span>
                </button>
              )}</td>
            ))}</tr>
          ))}
        </tbody>
      </table>
      <div class="cal-legend">{ICONS.map(([, i, l]) => <span>{i} {l}</span>)}</div>
      <p class="muted">Este mes: {totals.map(([i, n]) => `${i} ${n}`).join(' · ')}</p>
      <p class="warm">Los días de descanso también cuentan.</p>

      <Card title={selLabel}>
        {d.marks.cuidado && <p>🌙 Día de cuidarme</p>}
        {(d.day?.pain != null || d.marks.regla) && <p>{d.day?.pain != null ? `Dolor ${d.day.pain}/10` : ''}{d.day?.pain != null && d.marks.regla ? ' · ' : ''}{d.marks.regla ? '🩸 Regla' : ''}</p>}
        <p>{d.workout?.done ? `${d.marks.fuerza ? '💪' : '🏊'} Entreno hecho (${d.workout.minutes} min)` : (d.marks.cuidado ? '🌙 Descanso' : '— Sin entreno apuntado')}</p>
        <p>👟 {d.day?.steps != null ? `${d.day.steps.toLocaleString('es-ES')} pasos (objetivo ${s.targets.steps.toLocaleString('es-ES')})` : 'Pasos sin apuntar'}</p>
        <p>🍽️ {d.meals.length ? d.meals.map(m => `${SLOT_LABEL[m.slot]}: ${m.name}${m.plate.missing.length === 0 ? ' ✓' : ''}`).join(' · ') : 'Sin comidas apuntadas'}</p>
        <div class="media">
          <button type="button" class="btn small-text" onClick={() => go('comida', { date: sel })}>🍽️ Comidas de ese día</button>
          <button type="button" class="btn small-text" onClick={() => go('entreno', { date: sel })}>💪 Entreno de ese día</button>
        </div>
      </Card>
    </div>
  );
}

import { useEffect, useState } from 'preact/hooks';
import { db } from '../db';
import { sessionForDate, useLive } from '../store';
import { exerciseSteps, shortVersion, weekPlan } from '../logic/training';
import { FIGURES, figureSvg } from '../logic/figures';
import { addDays, weekday } from '../logic/dates';
import { getSettings } from '../db';
import { weekIndexFor } from '../logic/training';
import { byId, mediaFor } from '../logic/exercises';
import { todayKey } from '../logic/dates';
import { Card, DateNav, ExerciseFigure, GuidedTimer, NumField } from '../components';
import type { Go } from '../app';
import type { Feeling, Workout } from '../types';

const FEELINGS: { id: Feeling; label: string }[] = [
  { id: 'facil', label: '😌 Fácil' }, { id: 'bien', label: '🙂 Bien' }, { id: 'duro', label: '😮‍💨 Duro' }, { id: 'dolio', label: '🤕 Me dolió' },
];

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function Entreno({ initialDate, go }: { initialDate?: string; go?: Go }) {
  const today = todayKey();
  const [date, setDate] = useState(initialDate ?? today);
  const data = useLive(async () => {
    const s = await getSettings();
    const history = await db.workouts.toArray();
    const week = weekPlan(date, { weekIndex: weekIndexFor(date, s.programStart ?? date), history });
    return { session: await sessionForDate(date), workout: await db.workouts.get(date), week, done: history.filter(w => w.done).map(w => w.date) };
  }, [date]);
  const lastDay = addDays(today, 6 - weekday(today) + 7); // hasta el domingo de la semana que viene
  const [running, setRunning] = useState(false);
  const [secs, setSecs] = useState(0);
  const [short, setShort] = useState(false);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setSecs(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  if (!data) return null;
  const { workout } = data;
  const session = short ? shortVersion(data.session) : data.session;
  const base: Workout = workout ?? { date, plannedType: session.type, done: false, minutes: 0, checked: [], level: session.level };
  const checked = base.checked ?? [];
  const save = (patch: Partial<Workout>) => db.workouts.put({ ...base, ...patch });
  const toggle = (id: string) => save({ checked: checked.includes(id) ? checked.filter(c => c !== id) : [...checked, id] });
  const total = session.blocks.reduce((a, b) => a + b.items.length, 0);
  const minutesDone = () => Math.max(base.minutes, Math.round(secs / 60) || session.totalMinutes);
  const finish = () => { setRunning(false); save({ done: true, minutes: minutesDone() }); };

  return (
    <div class="screen">
      <DateNav date={date} today={today} max={lastDay} onChange={d => { setDate(d); setShort(false); }} />
      <h1>{session.title}</h1>
      {date < today && <p class="muted">Estás apuntando el entreno de otro día.</p>}
      {date > today && <p class="notice-soft">Esto es lo que toca ese día. Puede cambiar si ese día apuntas dolor o regla abundante.</p>}
      <p class="muted">Hasta {session.totalMinutes} min{session.poolMeters && !session.short ? ` · unos ${session.poolMeters} m` : ''}
        {session.type === 'suave' && (date === today ? ' · hoy toca suave por cómo estás' : ' · tocaba suave')}</p>
      {session.tip && <p class="notice-soft">{session.tip}</p>}
      {data.session.totalMinutes > 20 && (
        <button type="button" class="btn wide" onClick={() => setShort(!short)}>{short ? 'Volver a la sesión completa' : '⏱️ Hoy solo 20 min'}</button>
      )}

      <details class="timer-wrap" open={running || secs > 0}>
        <summary>⏱️ Cronómetro</summary>
        <div class="timer">
          <span class="big">{fmt(secs)}</span>
          <button type="button" class="btn primary" onClick={() => setRunning(!running)}>{running ? 'Pausa' : secs ? 'Seguir' : 'Empezar'}</button>
          {secs > 0 && !running && <button type="button" class="btn" onClick={() => setSecs(0)}>Reiniciar</button>}
        </div>
      </details>

      {session.blocks.map((b, bi) => (
        <Card title={`${b.title} · ${b.minutes} min`}>
          <ul class="list">
            {b.items.map((it, ii) => {
              const id = `${bi}-${ii}`;
              const ex = byId(it.exerciseId);
              const on = checked.includes(id);
              const media = mediaFor(it.exerciseId);
              const detail = [it.sets && `${it.sets} series`, it.reps, it.load].filter(Boolean).join(' · ');
              return (
                <li>
                  <div class={'check' + (on ? ' on' : '')}>
                    <button type="button" class="box" aria-label={`Hecho: ${ex?.name ?? it.exerciseId}`} aria-pressed={on} onClick={() => toggle(id)}>{on ? '✓' : ''}</button>
                    <div class="ex-body">
                    <details class="ex-more">
                      <summary><b>{ex?.name ?? it.exerciseId}</b><small>{detail}{it.note ? ` · ${it.note}` : ''}</small><span class="ex-hint">ver cómo se hace ▾</span></summary>
                      <GuidedTimer steps={exerciseSteps(it, session.type)} onFinish={() => { if (!on) toggle(id); }} />
                      {FIGURES[it.exerciseId] && <ExerciseFigure frames={FIGURES[it.exerciseId].frames.map(f => ({ svg: figureSvg(f), cap: f.cap }))} />}
                      <p>{ex?.how}</p>
                      {ex?.stop && <p class="muted">✋ {ex.stop}</p>}
                      {media && (
                        <div class="media">
                          <a class="btn small-text" href={media.video} target="_blank" rel="noopener">▶ Ver vídeo</a>
                          <a class="btn small-text" href={media.images} target="_blank" rel="noopener">🖼️ Ver imágenes</a>
                        </div>
                      )}
                    </details>
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        </Card>
      ))}

      {session.type === 'piscina' && (
        <Card title="Piscina">
          <NumField label="Metros nadados" suffix="m" value={base.poolMeters} onChange={v => save({ poolMeters: v })} />
        </Card>
      )}

      {date <= today && <Card title="¿Cómo ha ido?">
        {!base.done && <button type="button" class="btn primary wide" onClick={finish}>✓ Sesión hecha</button>}
        {checked.length > 0 && <p class="muted">{checked.length} de {total} ejercicios marcados</p>}
        <p class="label">{base.done ? '¿Qué tal te ha sentado? (opcional)' : 'O dime qué tal te ha sentado:'}</p>
        <div class="chips">
          {FEELINGS.map(f => (
            <button type="button" class={'chip' + (base.feeling === f.id ? ' on' : '')}
              onClick={() => { setRunning(false); save({ done: true, feeling: f.id, minutes: minutesDone() }); }}>
              {f.label}
            </button>
          ))}
        </div>
        {base.done && <p class="ok-text">✓ Sesión guardada{base.feeling === 'dolio' ? '. La próxima será suave.' : '.'}</p>}
        {base.done && <button type="button" class="btn small-text" onClick={() => save({ done: false, feeling: undefined })}>Deshacer</button>}
      </Card>}

      <Card title="Plan de la semana">
        <ul class="list week">
          {data.week.map(d => (
            <li><button type="button" class={'week-day' + (d.date === date ? ' on' : '') + (d.date === today ? ' today' : '')} onClick={() => { setDate(d.date); setShort(false); window.scrollTo(0, 0); }}>
              <span>{new Date(d.date + 'T12:00').toLocaleDateString('es-ES', { weekday: 'short', day: 'numeric' })}</span>
              <span>{d.title}{d.type !== 'descanso' ? ` · ${d.minutes} min` : ''}</span>
              <span>{data.done.includes(d.date) ? '✓' : ''}</span>
            </button></li>
          ))}
        </ul>
        <p class="muted">Hay 9 tipos de sesión: fuerza de tren superior, de tren inferior y de cuerpo completo, piscina, caminata, movilidad, descanso y, según cómo estés, suave, de viaje o de paseo durante la FIV.</p>
        {go && <button type="button" class="btn wide" onClick={() => go('mas', { view: 'calendario' })}>📅 Ver el calendario del mes</button>}
      </Card>
    </div>
  );
}

import { useEffect, useState } from 'preact/hooks';
import { db } from '../db';
import { sessionForDate, useLive } from '../store';
import { byId, mediaFor } from '../logic/exercises';
import { todayKey } from '../logic/dates';
import { Card, DateNav, NumField } from '../components';
import type { Feeling, Workout } from '../types';

const FEELINGS: { id: Feeling; label: string }[] = [
  { id: 'facil', label: '😌 Fácil' }, { id: 'bien', label: '🙂 Bien' }, { id: 'duro', label: '😮‍💨 Duro' }, { id: 'dolio', label: '🤕 Me dolió' },
];

const fmt = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

export function Entreno({ initialDate }: { initialDate?: string }) {
  const today = todayKey();
  const [date, setDate] = useState(initialDate ?? today);
  const data = useLive(async () => ({ session: await sessionForDate(date), workout: await db.workouts.get(date) }), [date]);
  const [running, setRunning] = useState(false);
  const [secs, setSecs] = useState(0);

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => setSecs(s => s + 1), 1000);
    return () => clearInterval(t);
  }, [running]);

  if (!data) return null;
  const { session, workout } = data;
  const base: Workout = workout ?? { date, plannedType: session.type, done: false, minutes: 0, checked: [], level: session.level };
  const checked = base.checked ?? [];
  const save = (patch: Partial<Workout>) => db.workouts.put({ ...base, ...patch });
  const toggle = (id: string) => save({ checked: checked.includes(id) ? checked.filter(c => c !== id) : [...checked, id] });
  const total = session.blocks.reduce((a, b) => a + b.items.length, 0);

  return (
    <div class="screen">
      <DateNav date={date} today={today} onChange={setDate} />
      <h1>{session.title}</h1>
      {date !== today && <p class="muted">Estás apuntando el entreno de otro día.</p>}
      <p class="muted">{session.totalMinutes} min · nivel {session.level}{session.poolMeters ? ` · objetivo ≈${session.poolMeters} m` : ''}
        {session.type === 'suave' && (date === today ? ' · hoy toca suave por cómo estás' : ' · tocaba suave')}</p>

      <div class="timer">
        <span class="big">{fmt(secs)}</span>
        <button type="button" class="btn primary" onClick={() => setRunning(!running)}>{running ? 'Pausa' : secs ? 'Seguir' : 'Empezar'}</button>
        {secs > 0 && !running && <button type="button" class="btn" onClick={() => setSecs(0)}>Reiniciar</button>}
      </div>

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
                    <details>
                      <summary><b>{ex?.name ?? it.exerciseId}</b><small>{detail}{it.note ? ` · ${it.note}` : ''}</small></summary>
                      <p>{ex?.how}</p>
                      {media && (
                        <div class="media">
                          <a class="btn small-text" href={media.video} target="_blank" rel="noopener">▶ Ver vídeo</a>
                          <a class="btn small-text" href={media.images} target="_blank" rel="noopener">🖼️ Ver imágenes</a>
                        </div>
                      )}
                    </details>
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

      <Card title="¿Cómo ha ido?">
        <p class="muted">{checked.length} de {total} ejercicios hechos</p>
        <div class="chips">
          {FEELINGS.map(f => (
            <button type="button" class={'chip' + (base.feeling === f.id ? ' on' : '')}
              onClick={() => { setRunning(false); save({ done: true, feeling: f.id, minutes: Math.max(base.minutes, Math.round(secs / 60) || session.totalMinutes) }); }}>
              {f.label}
            </button>
          ))}
        </div>
        {base.done && <p class="ok-text">✓ Sesión guardada{base.feeling === 'dolio' ? '. Mañana toca sesión suave.' : '.'}</p>}
      </Card>
    </div>
  );
}

import { useState } from 'preact/hooks';
import { db, getSettings } from '../db';
import { addMeal, backupOverdue, patchDay, sessionForDate, toggleMedTaken, useLive } from '../store';
import { cycleInfo, PHASE_LABEL } from '../logic/cycle';
import { nowHM, todayKey } from '../logic/dates';
import { Card, Toggle } from '../components';
import type { Go } from '../app';
import type { Favorite, MealSlot } from '../types';
import { MEAL_SLOTS, SLOT_LABEL } from '../logic/meals';

const SLOTS: { id: MealSlot; label: string }[] = MEAL_SLOTS.map(id => ({ id, label: SLOT_LABEL[id] }));

export function Hoy({ go }: { go: Go }) {
  const today = todayKey();
  const [favFor, setFavFor] = useState<MealSlot | null>(null);
  const data = useLive(async () => {
    const s = await getSettings();
    const [day, meds, logs, meals, favorites, workout, session, overdue] = await Promise.all([
      db.days.get(today), db.meds.toArray(), db.medLogs.where('date').equals(today).toArray(),
      db.meals.where('date').equals(today).toArray(), db.favorites.toArray(), db.workouts.get(today),
      sessionForDate(today), backupOverdue(today),
    ]);
    return { s, day, meds, logs, meals, favorites, workout, session, overdue };
  }, [today]);
  if (!data) return null;
  const { s, day, meds, logs, meals, favorites, workout, session, overdue } = data;
  const c = cycleInfo(today, s);
  const water = day?.water ?? 0;
  const daily = meds.filter(m => m.active && !m.pending && m.slot !== 'demanda').sort((a, b) => a.time.localeCompare(b.time));
  const fecha = new Date().toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' });

  async function useFavorite(f: Favorite, slot: MealSlot) {
    await addMeal({ date: today, slot, name: f.name, items: f.items, nutrients: f.nutrients, tags: f.tags,
      vegGrams: f.vegGrams, coffeeMl: f.coffeeMl, flaxGrams: f.flaxGrams, fromFavorite: f.id });
    setFavFor(null);
  }

  return (
    <div class="screen">
      <header class="hero">
        <p class="date">{fecha}</p>
        <h1>{c.day ? `Día ${c.day} del ciclo` : 'Día de ciclo desconocido'}</h1>
        <p>{c.phase ? PHASE_LABEL[c.phase] : 'Apunta el inicio de tu regla en Registro'}
          {c.daysToIvf != null && c.daysToIvf > 0 && <> · <b>faltan {c.daysToIvf} días para la FIV</b></>}</p>
      </header>

      {overdue && (
        <button type="button" class="notice" onClick={() => go('mas')}>
          💾 Hace más de dos semanas de tu última copia. Toca para hacerla (un minuto).
        </button>
      )}

      <button type="button" class="btn wide" onClick={() => go('mas', { view: 'calendario' })}>📅 Ver calendario: fuerza, pasos y comida sana</button>

      <Card title="¿Cómo estás hoy?">
        <button type="button" class="btn primary" onClick={() => go('registro')}>
          {day?.logged ? '✓ Registro hecho · editar' : 'Apuntar cómo estoy'}
        </button>
      </Card>

      {daily.length > 0 && (
        <Card title="Suplementos">
          <ul class="list">
            {daily.map(m => {
              const log = logs.find(l => l.medId === m.id);
              return (
                <li>
                  <button type="button" class={'check' + (log ? ' on' : '')} aria-pressed={!!log}
                    onClick={() => (!log || confirm(`¿Quitar la toma de ${m.name}?`)) && toggleMedTaken(m.id!, today, nowHM())}>
                    <span class="box">{log ? '✓' : ''}</span>
                    <span><b>{m.name}</b><small>{m.dose} · {m.time}{log ? ` · tomado ${log.time}` : ''}</small></span>
                  </button>
                </li>
              );
            })}
          </ul>
        </Card>
      )}

      <Card title="Agua">
        <div class="water">
          <span class="big">{water} <small>/ {s.targets.waterGlasses} vasos</small></span>
          <button type="button" class="btn small" aria-label="Quitar un vaso" disabled={water === 0}
            onClick={() => patchDay(today, { water: Math.max(0, water - 1) })}>−</button>
          <button type="button" class="btn primary" onClick={() => patchDay(today, { water: water + 1 })}>+1 vaso</button>
        </div>
      </Card>

      <Card title="Entreno de hoy">
        <p><b>{session.title}</b> · {session.totalMinutes} min{workout?.done ? ' · ✓ hecho' : ''}</p>
        <button type="button" class="btn primary" onClick={() => go('entreno')}>{workout?.done ? 'Ver sesión' : 'Empezar'}</button>
      </Card>

      <Card title="Comidas">
        {SLOTS.map(sl => {
          const list = meals.filter(m => m.slot === sl.id);
          return (
            <div class="meal-slot">
              <div class="meal-row">
                <span class="meal-name">{sl.label}{list.length ? ': ' + list.map(m => m.name).join(', ') : ''}</span>
                <button type="button" class="btn icon" aria-label={`Foto de ${sl.label}`} onClick={() => go('comida', { slot: sl.id })}>📷</button>
                <button type="button" class="btn icon" aria-label={`Favoritos para ${sl.label}`} onClick={() => setFavFor(favFor === sl.id ? null : sl.id)}>⭐</button>
              </div>
              {favFor === sl.id && (
                <div class="fav-list">
                  {favorites.length === 0 && <p class="muted">Aún no hay favoritos. Guarda uno desde Comida.</p>}
                  {favorites.map(f => <button type="button" class="chip" onClick={() => useFavorite(f, sl.id)}>{f.name}</button>)}
                </div>
              )}
            </div>
          );
        })}
      </Card>

      <Card>
        <Toggle label="✈️ Modo viaje / turno de noche" value={day?.travelMode} onChange={v => patchDay(today, { travelMode: v })} />
      </Card>
    </div>
  );
}

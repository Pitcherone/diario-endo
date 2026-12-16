import { useState } from 'preact/hooks';
import { db, getSettings } from '../db';
import { addMeal, backupOverdue, saveFile, patchDay, sessionForDate, toggleMedTaken, useLive } from '../store';
import { heroText } from '../logic/cycle';
import { absenceMessage, dailyMessage, PAIN_CARD } from '../logic/cuidado';
import { ACTIVE_PHASES, alarmInfo, analgesicNotice, BETA_TEXT, medsForDate, MISSED_DOSE, SITES } from '../logic/fiv';
import { addDays, weekday } from '../logic/dates';
import { dayMarks } from '../logic/calendar';
import { weekSummary } from '../logic/summary';
import { exportAll } from '../logic/backup';
import { saveSettings } from '../db';
import { nowHM, todayKey } from '../logic/dates';
import { Card, Toggle } from '../components';
import type { Go } from '../app';
import type { Favorite, MealSlot } from '../types';
import { MEAL_SLOTS, SLOT_LABEL } from '../logic/meals';

const SLOTS: { id: MealSlot; label: string }[] = MEAL_SLOTS.map(id => ({ id, label: SLOT_LABEL[id] }));

export function Hoy({ go }: { go: Go }) {
  const today = todayKey();
  const [favFor, setFavFor] = useState<MealSlot | null>(null);
  const [backupMsg, setBackupMsg] = useState('');
  const data = useLive(async () => {
    const s = await getSettings();
    const [day, meds, logs, meals, favorites, workout, session, overdue] = await Promise.all([
      db.days.get(today), db.meds.toArray(), db.medLogs.where('date').equals(today).toArray(),
      db.meals.where('date').equals(today).toArray(), db.favorites.toArray(), db.workouts.get(today),
      sessionForDate(today), backupOverdue(today),
    ]);
    const lastActive = [(await db.days.where('date').below(today).last())?.date, (await db.meals.where('date').below(today).last())?.date,
      (await db.workouts.where('date').below(today).last())?.date].filter(Boolean).sort().pop();
    const tomorrow = addDays(today, 1);
    const [ivfMeds, doses, appts] = await Promise.all([db.ivfMeds.toArray(), db.ivfDoses.where('date').equals(today).toArray(),
      db.appointments.where('date').between(today, tomorrow, true, true).toArray()]);
    let week = null;
    if (weekday(today) === 6) {
      const monday = addDays(today, -6);
      const [wDays, wMeals, wWork] = await Promise.all([db.days.where('date').between(monday, today, true, true).toArray(),
        db.meals.where('date').between(monday, today, true, true).toArray(), db.workouts.where('date').between(monday, today, true, true).toArray()]);
      week = weekSummary(Array.from({ length: 7 }, (_, i) => addDays(monday, i)).map(d => {
        const dl = wDays.find(x => x.date === d);
        return { date: d, steps: dl?.steps, marks: dayMarks({ day: dl, workout: wWork.find(w => w.date === d), meals: wMeals.filter(m => m.date === d), stepsTarget: s.targets.steps }) };
      }));
    }
    return { s, day, meds, logs, meals, favorites, workout, session, overdue, lastActive, ivfMeds, doses, appts, tomorrow, week };
  }, [today]);
  if (!data) return null;
  const { s, day, meds, logs, meals, favorites, workout, session, overdue, lastActive, ivfMeds, doses, appts, tomorrow, week } = data;
  const inIvf = !!s.ivfPhase && ACTIVE_PHASES.includes(s.ivfPhase);
  const todayMeds = medsForDate(ivfMeds, today), tomorrowMeds = medsForDate(ivfMeds, tomorrow);
  const alarm = alarmInfo(s);
  const analg = analgesicNotice(s.ivfPhase);
  const care = !!day?.careDay;
  const welcome = absenceMessage(lastActive, today) ?? dailyMessage(today);
  const hero = heroText(today, s);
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
        <h1>{hero.title}</h1>
        {(hero.subtitle || hero.ivf) && <p>{[hero.subtitle, hero.ivf].filter(Boolean).join(' · ')}</p>}
      </header>
      <p class="warm">{welcome}</p>

      <button type="button" class={'btn wide' + (care ? ' care-on' : '')} aria-pressed={care} onClick={() => patchDay(today, { careDay: !care })}>
        {care ? '🌙 Hoy toca cuidarme · toca para volver al día normal' : '🌙 Hoy toca cuidarme'}
      </button>
      {care && <p class="muted">Hoy solo lo básico. El entreno cuenta como descanso, y descansar también cuenta.</p>}

      {(care || (day?.pain ?? 0) >= 5) && (
        <Card title={PAIN_CARD.title}>
          <ul class="tips">{PAIN_CARD.steps.map(t => <li>{t}</li>)}</ul>
          {analg && <p class="notice-soft">{analg}</p>}
          <p class="notice-soft">{PAIN_CARD.alarm}</p>
        </Card>
      )}

      {(inIvf || s.ivfPhase === 'preparacion') && (todayMeds.length > 0 || tomorrowMeds.length > 0 || appts.length > 0) && (
        <Card title="Tratamiento">
          <ul class="list">
            {todayMeds.map(m => {
              const dose = doses.find(d => d.medId === m.id);
              return (
                <li class={m.trigger ? 'trigger' : ''}>
                  <div class="meal-row">
                    <span class="meal-name"><b>{m.time} · {m.drug}</b><small>{m.dose} · {m.route}{m.trigger ? ' · ⚠️ hora exacta' : ''}{m.note ? ` · ${m.note}` : ''}</small></span>
                    {dose
                      ? <button type="button" class="btn small-text" onClick={() => confirm(`¿Quitar la toma de ${m.drug}?`) && db.ivfDoses.delete(dose.id!)}>✓ {dose.time}</button>
                      : <button type="button" class="btn primary" onClick={() => db.transaction('rw', db.ivfDoses, async () => { if (!(await db.ivfDoses.where('date').equals(today).filter(d => d.medId === m.id).count())) await db.ivfDoses.add({ medId: m.id!, date: today, time: nowHM() }); })}>Puesta</button>}
                  </div>
                  {dose && m.route === 'subcutánea' && (
                    <div class="chips">{SITES.map(site => <button type="button" class={'chip' + (dose.site === site ? ' on' : '')} onClick={() => db.ivfDoses.update(dose.id!, { site: dose.site === site ? undefined : site })}>{site}</button>)}</div>
                  )}
                </li>
              );
            })}
          </ul>
          {appts.map(a => <p>📍 {a.date === today ? 'Hoy' : 'Mañana'}{a.time ? ` a las ${a.time}` : ''}: <b>{a.what}</b>{a.note ? ` · ${a.note}` : ''}</p>)}
          {tomorrowMeds.length > 0 && <p class="muted">Mañana: {tomorrowMeds.map(m => `${m.time} ${m.drug}${m.trigger ? ' ⚠️' : ''}`).join(' · ')}</p>}
          <p class="muted">{MISSED_DOSE}</p>
        </Card>
      )}

      {inIvf && s.ivfPhase === 'betaespera' && <p class="notice-soft">{BETA_TEXT}</p>}

      {inIvf && (
        <details class="card more">
          <summary><h2>¿Cuándo llamar?</h2></summary>
          <p><b>Llama hoy a tu clínica</b>{alarm.clinicPhone ? <> · <a href={`tel:${alarm.clinicPhone}`}>{alarm.clinicPhone}</a></> : ''}{alarm.urgentPhone ? <> · urgencias <a href={`tel:${alarm.urgentPhone}`}>{alarm.urgentPhone}</a></> : ''} si:</p>
          <ul class="tips">{alarm.today.map(t => <li>{t}</li>)}</ul>
          <p><b>Llama al <a href="tel:112">112</a> o ve a urgencias</b> si:</p>
          <ul class="tips">{alarm.now.map(t => <li>{t}</li>)}</ul>
          {!alarm.clinicPhone && <p class="muted">Apunta el teléfono de tu clínica en Más › Tratamiento FIV.</p>}
          <p class="muted">Orientativo: lo que te diga tu clínica manda.</p>
        </details>
      )}

      {week && (
        <Card title="🌿 Tu semana">
          {week.lines.length > 0 && <ul class="tips">{week.lines.map(l => <li>{l}</li>)}</ul>}
          {week.gentle && <p>{week.gentle}</p>}
        </Card>
      )}

      {overdue && (
        <div class="notice">
          <p>💾 Hace más de dos semanas de tu última copia. Tus datos solo están en este móvil: guárdalos en Drive o envíatelos por WhatsApp.</p>
          <button type="button" class="btn primary" onClick={async () => {
            setBackupMsg('');
            try {
              const how = await saveFile(await exportAll(), `diario-endo-${today}.json`);
              await saveSettings({ lastBackup: today });
              setBackupMsg(how === 'shared' ? '✓ Copia hecha.' : '✓ Copia descargada en el móvil.');
            } catch (e) { if ((e as Error).name !== 'AbortError') setBackupMsg('No se pudo: ' + (e as Error).message); }
          }}>Guardar copia ahora</button>
        </div>
      )}
      {backupMsg && <p class="ok-text">{backupMsg}</p>}

      <button type="button" class="btn wide" onClick={() => go('mas', { view: 'calendario' })}>📅 Calendario: lo que has conseguido este mes</button>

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

      {!care && <>
      <Card title="Entreno de hoy">
        <p><b>{session.title}</b>{session.type === 'descanso' ? ' · el descanso también cuenta' : ` · hasta ${session.totalMinutes} min`}{workout?.done ? ' · ✓ hecho' : ''}</p>
        <button type="button" class={session.type === 'descanso' ? 'btn' : 'btn primary'} onClick={() => go('entreno')}>{workout?.done || session.type === 'descanso' ? 'Ver sesión' : 'Empezar'}</button>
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
      </>}
    </div>
  );
}

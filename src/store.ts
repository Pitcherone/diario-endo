import { useEffect, useState } from 'preact/hooks';
import { liveQuery } from 'dexie';
import { db, getSettings, saveSettings } from './db';
import type { DayLog, Meal } from './types';
import { plateCheck } from './logic/nutrition';
import { cycleInfo } from './logic/cycle';
import { sessionFor, weekIndexFor, type Session } from './logic/training';
import { addDays, todayKey } from './logic/dates';

/** Suscripción reactiva a una consulta de Dexie. */
export function useLive<T>(query: () => Promise<T>, deps: unknown[] = []): T | undefined {
  const [value, setValue] = useState<T>();
  useEffect(() => {
    const sub = liveQuery(query).subscribe({ next: setValue, error: e => console.error(e) });
    return () => sub.unsubscribe();
  }, deps);
  return value;
}

export async function patchDay(date: string, patch: Partial<DayLog>): Promise<DayLog> {
  const prev = (await db.days.get(date)) ?? { date };
  const next = { ...prev, ...patch, date };
  await db.days.put(next);
  return next;
}

export async function toggleMedTaken(medId: number, date: string, time: string): Promise<void> {
  const existing = await db.medLogs.where('date').equals(date).filter(l => l.medId === medId).first();
  if (existing?.id != null) await db.medLogs.delete(existing.id);
  else await db.medLogs.add({ medId, date, time });
}

export async function addMeal(m: Omit<Meal, 'plate' | 'id'>): Promise<number> {
  return db.meals.add({ ...m, plate: plateCheck(m.items) });
}

export async function sessionForDate(date: string): Promise<Session> {
  const [s, day, history] = await Promise.all([getSettings(), db.days.get(date), db.workouts.toArray()]);
  const start = s.programStart ?? date;
  return sessionFor(date, {
    weekIndex: weekIndexFor(date, start),
    history,
    painToday: day?.pain,
    bleeding: day?.bleeding,
    phase: cycleInfo(date, s).phase,
    travelMode: day?.travelMode,
    careDay: day?.careDay,
    ivfPhase: s.ivfPhase,
  });
}

/** Avisa si la última copia tiene más de 14 días; sin copia, cuenta desde el primer dato apuntado. */
export async function backupOverdue(today: string = todayKey()): Promise<boolean> {
  const firsts = [(await db.days.orderBy('date').first())?.date, (await db.meals.orderBy('date').first())?.date, (await db.workouts.orderBy('date').first())?.date].filter(Boolean) as string[];
  if (!firsts.length) return false;
  const s = await getSettings();
  const since = s.lastBackup ?? firsts.sort()[0];
  return since < addDays(today, -14);
}

export async function markPeriod(date: string): Promise<void> {
  const s = await getSettings();
  if (!s.periodStarts.includes(date)) await saveSettings({ periodStarts: [...s.periodStarts, date].sort() });
}

/** Comparte el archivo (en Android abre "Compartir") o lo descarga. */
export async function saveFile(blob: Blob, filename: string): Promise<'shared' | 'downloaded'> {
  const file = new File([blob], filename, { type: blob.type });
  const nav = navigator as Navigator & { canShare?: (d: unknown) => boolean };
  if (nav.share && nav.canShare?.({ files: [file] })) {
    try { await nav.share({ files: [file], title: filename }); return 'shared'; }
    catch (e) { if ((e as Error).name === 'AbortError') throw e; }
  }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
  return 'downloaded';
}

/** Sustituye una comida guardada (corregir errores) y recalcula el plato. */
export async function updateMeal(id: number, m: Omit<Meal, 'plate' | 'id'>): Promise<void> {
  await db.meals.put({ ...m, id, plate: plateCheck(m.items) });
}

/** Apunta una toma suelta (p. ej. un ibuprofeno). Si la medicación no existe, la crea como «a demanda». */
export async function logExtraMed(name: string, date: string, time: string): Promise<void> {
  const clean = name.trim().replace(/\s+/g, ' ');
  if (!clean) return;
  await db.transaction('rw', db.meds, db.medLogs, async () => {
    const found = await db.meds.filter(m => m.slot === 'demanda' && m.name.trim().toLowerCase() === clean.toLowerCase()).first();
    let medId = found?.id;
    if (found && !found.active) await db.meds.update(found.id!, { active: true });
    if (medId == null) medId = await db.meds.add({ name: clean, dose: '', slot: 'demanda', time: '', active: true });
    await db.medLogs.add({ medId, date, time });
  });
}

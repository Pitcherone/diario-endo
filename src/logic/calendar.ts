import type { DayLog, Meal, Workout } from '../types';
import { addDays, weekday } from './dates';

/** Semanas del mes ('YYYY-MM'), de lunes a domingo; null = hueco. */
export function monthGrid(ym: string): (string | null)[][] {
  const first = `${ym}-01`;
  const cells: (string | null)[] = Array(weekday(first)).fill(null);
  for (let d = first; d.startsWith(ym); d = addDays(d, 1)) cells.push(d);
  while (cells.length % 7) cells.push(null);
  const weeks: (string | null)[][] = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return weeks;
}

/** Con 5000 pasos el día ya cuenta: el objetivo es un ideal, no un mínimo. */
export const STEPS_MIN = 5000;

export interface DayMarks { fuerza: boolean; otroEntreno: boolean; pasos: boolean; comida: boolean; cuidado: boolean; dolor: boolean; regla: boolean }

/** Qué se ha cumplido ese día. Comida sana = 2 o más platos completos. */
export function dayMarks({ workout, day, meals, stepsTarget }: { workout?: Workout; day?: DayLog; meals: Meal[]; stepsTarget: number }): DayMarks {
  const done = !!workout?.done;
  const fuerza = done && workout!.plannedType.startsWith('fuerza');
  const complete = meals.filter(m => m.plate.carb && m.plate.protein && m.plate.veg).length;
  return { fuerza, otroEntreno: done && !fuerza, pasos: (day?.steps ?? 0) >= Math.min(STEPS_MIN, stepsTarget), comida: complete >= 2,
    cuidado: !!day?.careDay, dolor: (day?.pain ?? 0) >= 5, regla: ['ligero', 'medio', 'abundante'].includes(day?.bleeding ?? '') };
}

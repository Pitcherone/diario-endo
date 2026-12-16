import type { DayMarks } from './calendar';

export interface WeekEntry { date: string; marks: DayMarks; steps?: number }

/** Resumen amable de la semana: solo lo conseguido; si fue dura, una frase de cuidado. */
export function weekSummary(entries: WeekEntry[]): { lines: string[]; gentle?: string } {
  const lines: string[] = [];
  const n = (f: (e: WeekEntry) => boolean) => entries.filter(f).length;
  const trained = n(e => e.marks.fuerza || e.marks.otroEntreno);
  const food = n(e => e.marks.comida);
  const steps = entries.map(e => e.steps ?? 0).filter(s => s > 0);
  if (trained) lines.push(`💪 ${trained} ${trained === 1 ? 'entreno' : 'entrenos'}`);
  if (food) lines.push(`🥗 ${food} ${food === 1 ? 'día' : 'días'} con comida completa`);
  if (steps.length) lines.push(`👣 ${Math.round(steps.reduce((a, b) => a + b, 0) / steps.length).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.')} pasos de media`);
  const hard = n(e => e.marks.dolor || e.marks.cuidado);
  const gentle = hard >= 3 ? 'Ha sido una semana dura. Descansar y cuidarte también es avanzar.'
    : !lines.length ? 'Semana tranquila. Descansar también cuenta.' : undefined;
  return gentle ? { lines, gentle } : { lines };
}

import type { Bleeding, DayLog } from '../types';
import { diffDays } from './dates';

export const ENERGY_LABEL: Record<number, string> = { 1: 'Muy poca', 2: 'Poca', 3: 'Normal', 4: 'Bastante', 5: 'Mucha' };
export const STRESS_LABEL: Record<number, string> = { 1: 'Poco', 2: 'Algo', 3: 'Mucho' };
export const LEVEL4_LABEL: Record<number, string> = { 0: 'Nada', 1: 'Poco', 2: 'Bastante', 3: 'Mucho' };

const REAL_BLEEDING: Bleeding[] = ['ligero', 'medio', 'abundante'];

/** Apuntar sangrado de verdad (no manchado) el primer día marca el inicio de la regla. */
export function shouldStartPeriod(date: string, bleeding: Bleeding | undefined, prevDay: Bleeding | undefined, periodStarts: string[]): boolean {
  if (!bleeding || !REAL_BLEEDING.includes(bleeding)) return false;
  if (prevDay && REAL_BLEEDING.includes(prevDay)) return false;
  return !periodStarts.some(p => { const d = diffDays(p, date); return d >= 0 && d < 10; });
}

/** Nivel 0–3; los registros antiguos guardaban solo sí/no. */
export function dyspLevel(day: DayLog): number | undefined {
  if (day.dyspareuniaLevel != null) return day.dyspareuniaLevel;
  if (day.dyspareunia != null) return day.dyspareunia ? 2 : 0;
  return undefined;
}

export const DYSP_NOTICE = 'Si el dolor en las relaciones se repite, merece la pena comentarlo con ginecología y con una fisio de suelo pélvico. Es muy frecuente y tiene tratamiento.';

export function dyspareuniaNotice(days: DayLog[], today: string): string | null {
  const n = days.filter(d => { const ago = diffDays(d.date, today); return ago >= 0 && ago < 14 && (dyspLevel(d) ?? 0) >= 2; }).length;
  return n >= 2 ? DYSP_NOTICE : null;
}

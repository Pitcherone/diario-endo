import type { Settings } from '../types';
import { diffDays } from './dates';
import { ivfHeader } from './fiv';

export type Phase = 'regla' | 'folicular' | 'ovulacion' | 'lutea' | 'hormonal' | 'fiv';
export interface CycleInfo { day: number | null; phase: Phase | null; daysToIvf: number | null; }

export const PHASE_LABEL: Record<Phase, string> = {
  regla: 'Regla', folicular: 'Fase folicular (estimación)', ovulacion: 'Posible ovulación (estimación)', lutea: 'Fase lútea (estimación)',
  hormonal: 'Con tratamiento hormonal', fiv: 'Tratamiento FIV',
};

export function cycleInfo(date: string, s: Settings): CycleInfo {
  const daysToIvf = s.ivfDate ? diffDays(date, s.ivfDate) : null;
  const last = [...s.periodStarts].filter(p => p <= date).sort().pop();
  const day = last ? diffDays(last, date) + 1 : null;

  let phase: Phase | null = null;
  if (s.ivfStimStart && date >= s.ivfStimStart) phase = 'fiv';
  else if (s.hormonalFrom && date >= s.hormonalFrom) phase = 'hormonal';
  else if (day !== null) {
    const L = s.cycleLength || 28;
    if (day <= 5) phase = 'regla';
    else if (day <= L - 17) phase = 'folicular';
    else if (day <= L - 12) phase = 'ovulacion';
    else if (day <= L + 7) phase = 'lutea';
  }
  return { day, phase, daysToIvf };
}

export interface HeroText { title: string; subtitle: string | null; ivf: string | null }

export function heroText(date: string, s: Settings): HeroText {
  const ivfTitle = ivfHeader(s, date);
  if (ivfTitle) return { title: ivfTitle, subtitle: null, ivf: null };
  const c = cycleInfo(date, s);
  let ivf: string | null = null;
  if (!s.hideIvfCountdown && c.daysToIvf != null && c.daysToIvf > 0) {
    ivf = c.daysToIvf < 7 ? `FIV prevista en unos ${c.daysToIvf} días` : `FIV prevista en unas ${Math.round(c.daysToIvf / 7)} semanas`;
  }
  return {
    title: c.day ? `Día ${c.day} del ciclo` : 'Apunta tu regla cuando quieras',
    subtitle: c.phase ? PHASE_LABEL[c.phase] : null,
    ivf,
  };
}

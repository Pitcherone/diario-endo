import type { Workout, Feeling } from '../types';
import { weekday, diffDays } from './dates';

export type SessionType = 'fuerza_sup' | 'fuerza_inf' | 'fuerza_full' | 'piscina' | 'caminata' | 'movilidad' | 'suave' | 'viaje';
export interface SessionItem { exerciseId: string; sets?: number; reps?: string; load?: string; note?: string; }
export interface Block { title: string; minutes: number; items: SessionItem[]; }
export interface Session { type: SessionType; title: string; blocks: Block[]; totalMinutes: number; level: number; poolMeters?: number; }

export interface TrainingCtx {
  weekIndex: number;
  history: Workout[];
  lastFeeling?: Feeling;
  painToday?: number;
  bleeding?: string;
  phase?: string | null;
  travelMode?: boolean;
}

export const SESSION_TITLE: Record<SessionType, string> = {
  fuerza_sup: 'Fuerza tren superior', fuerza_inf: 'Fuerza tren inferior', fuerza_full: 'Fuerza cuerpo completo',
  piscina: 'Piscina', caminata: 'Caminata', movilidad: 'Movilidad y core suave', suave: 'Sesión suave', viaje: 'Sesión de viaje',
};

const WEEK: SessionType[] = ['fuerza_sup', 'piscina', 'fuerza_inf', 'movilidad', 'fuerza_full', 'caminata', 'fuerza_full'];
const STRENGTH = new Set(['fuerza_sup', 'fuerza_inf', 'fuerza_full']);

export function weekIndexFor(date: string, programStart: string): number {
  return Math.max(0, Math.floor(diffDays(programStart, date) / 7));
}

/** Nivel de carga 1..8 según las dos últimas sesiones de fuerza. */
export function nextLevel(history: Workout[], before: string): number {
  const recent = history
    .filter(w => w.date < before && w.done && STRENGTH.has(w.plannedType))
    .sort((a, b) => a.date.localeCompare(b.date))
    .slice(-2);
  const prev = recent.length ? (recent[recent.length - 1].level ?? 1) : 1;
  if (recent.some(w => w.feeling === 'dolio')) return Math.max(1, prev - 1);
  if (recent.length === 2 && recent.every(w => w.feeling === 'facil' || w.feeling === 'bien')) return Math.min(8, prev + 1);
  return prev;
}

const UPPER_KG = [2, 3, 4, 5, 6, 7, 8, 10];
const LOWER_KG = [4, 5, 6, 8, 10, 12, 14, 16];
const BANDS = ['goma muy suave', 'goma suave', 'goma suave', 'goma media', 'goma media', 'goma fuerte', 'goma fuerte', 'goma muy fuerte'];

function load(id: string, level: number): string | undefined {
  const i = level - 1;
  if (['remo_manc', 'press_banco_manc', 'press_hombro_sentada', 'curl_biceps', 'triceps_banco'].includes(id)) return `${UPPER_KG[i]} kg cada mano`;
  if (['peso_muerto_rumano', 'hip_thrust_banco'].includes(id)) return `${LOWER_KG[i]} kg`;
  if (['remo_goma', 'face_pull', 'abduccion_goma', 'pallof'].includes(id)) return BANDS[i];
  return undefined;
}

const STRENGTH_ITEMS: Record<string, string[]> = {
  fuerza_sup: ['remo_manc', 'press_banco_manc', 'remo_goma', 'press_hombro_sentada', 'face_pull', 'curl_biceps', 'triceps_banco', 'bird_dog'],
  fuerza_inf: ['puente_gluteo', 'peso_muerto_rumano', 'sentadilla_banco', 'abduccion_goma', 'isquio_fitball', 'step_up_bajo', 'gemelos', 'dead_bug'],
  fuerza_full: ['hip_thrust_banco', 'remo_manc', 'sentadilla_banco', 'press_banco_manc', 'peso_muerto_rumano', 'remo_goma', 'pallof', 'plancha_lateral_rod'],
};

const items = (ids: string[], level: number, sets: number, reps: string): SessionItem[] =>
  ids.map(id => ({ exerciseId: id, sets, reps, load: load(id, level) }));

const simple = (ids: string[], reps = '1–2 min'): SessionItem[] => ids.map(id => ({ exerciseId: id, reps }));

function strength(type: SessionType, w: number, level: number): Block[] {
  const all = STRENGTH_ITEMS[type];
  const stretch: Block = { title: 'Estiramientos', minutes: 10, items: simple(['postura_nino', 'estiramiento_psoas', 'estiramiento_isquios', 'resp_diafragmatica']) };
  if (w <= 1) return [
    { title: 'Fuerza ligera', minutes: 25, items: items(all.slice(0, 5), level, 2, '10–12') },
    { title: 'Caminata', minutes: 25, items: [{ exerciseId: 'caminata', reps: '25 min' }] },
    stretch,
  ];
  if (w <= 3) return [
    { title: 'Fuerza', minutes: 35, items: items(all.slice(0, 6), level, 3, '10–12') },
    { title: 'Caminata', minutes: 15, items: [{ exerciseId: 'caminata', reps: '15 min' }] },
    stretch,
  ];
  return [
    { title: 'Calentamiento', minutes: 10, items: simple(['gato_vaca', 'movilidad_cadera', 'rotacion_toracica']) },
    { title: 'Fuerza', minutes: 40, items: items(all, level, 3, '8–12') },
    stretch,
  ];
}

export function poolMetersFor(w: number): number { return Math.min(1200, 300 + 75 * w); }

function pool(w: number): Block[] {
  const m = poolMetersFor(w);
  return [
    { title: 'Calentamiento en agua', minutes: 10, items: [{ exerciseId: 'agua_calentamiento', reps: '100 m o 5 min' }] },
    { title: 'Técnica', minutes: 15, items: [{ exerciseId: 'tabla_patada', reps: '4 × 25 m' }, { exerciseId: 'respiracion_crol', reps: '4 × 25 m' }] },
    { title: 'Series de crol', minutes: 25, items: [{ exerciseId: 'series_crol', reps: `${Math.round(m / 25)} × 25 m (≈${m} m)` }] },
    { title: 'Vuelta a la calma', minutes: 10, items: [{ exerciseId: 'agua_vuelta_calma', reps: '5–10 min' }] },
  ];
}

export function sessionFor(date: string, ctx: TrainingCtx): Session {
  const level = nextLevel(ctx.history, date);
  const lastFeeling = ctx.lastFeeling ?? [...ctx.history].filter(h => h.date < date && h.done).sort((a, b) => a.date.localeCompare(b.date)).pop()?.feeling;
  let type: SessionType = WEEK[weekday(date)];
  const soft = (ctx.painToday ?? 0) >= 7 || ctx.bleeding === 'abundante' || lastFeeling === 'dolio' || ctx.phase === 'fiv';
  if (ctx.travelMode) type = 'viaje';
  else if (soft) type = 'suave';

  let blocks: Block[];
  switch (type) {
    case 'piscina': blocks = pool(ctx.weekIndex); break;
    case 'caminata': blocks = [
      { title: 'Caminata', minutes: 50, items: [{ exerciseId: 'caminata', reps: '50 min' }] },
      { title: 'Estiramientos', minutes: 10, items: simple(['estiramiento_psoas', 'estiramiento_isquios', 'postura_nino']) },
    ]; break;
    case 'movilidad': blocks = [
      { title: 'Movilidad', minutes: 15, items: simple(['gato_vaca', 'rotacion_toracica', 'movilidad_cadera', 'fitball_pelvis'], '3 min') },
      { title: 'Core suave', minutes: 20, items: items(['bird_dog', 'dead_bug', 'plancha_lateral_rod', 'pallof', 'fitball_equilibrio'], level, 3, '8–10') },
      { title: 'Estiramientos', minutes: 15, items: simple(['postura_nino', 'estiramiento_psoas', 'estiramiento_isquios', 'estiramiento_pecho'], '3 min') },
      { title: 'Respiración', minutes: 10, items: [{ exerciseId: 'resp_diafragmatica', reps: '10 min' }] },
    ]; break;
    case 'suave': blocks = [
      { title: 'Caminata suave', minutes: 30, items: [{ exerciseId: 'caminata_suave', reps: '30 min' }] },
      { title: 'Movilidad suave', minutes: 20, items: simple(['fitball_pelvis', 'gato_vaca', 'postura_nino', 'estiramiento_psoas'], '5 min') },
      { title: 'Respiración', minutes: 10, items: [{ exerciseId: 'resp_diafragmatica', reps: '10 min' }] },
    ]; break;
    case 'viaje': blocks = [
      { title: 'Caminata', minutes: 30, items: [{ exerciseId: 'caminata', reps: '30 min' }] },
      { title: 'Peso corporal', minutes: 20, items: items(['sentadilla_silla', 'flexion_pared', 'gemelos'], level, 3, '10–12') },
      { title: 'Estiramientos', minutes: 10, items: simple(['estiramiento_pecho', 'movilidad_cadera', 'gemelos'].slice(0, 2)) },
    ]; break;
    default: blocks = strength(type, ctx.weekIndex, level);
  }
  return {
    type, title: SESSION_TITLE[type], blocks, level,
    totalMinutes: blocks.reduce((a, b) => a + b.minutes, 0),
    poolMeters: type === 'piscina' ? poolMetersFor(ctx.weekIndex) : undefined,
  };
}

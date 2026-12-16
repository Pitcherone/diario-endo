import type { IvfPhase, Workout, Feeling } from '../types';
import { addDays, weekday, diffDays } from './dates';

export type SessionType = 'fuerza_sup' | 'fuerza_inf' | 'fuerza_full' | 'piscina' | 'caminata' | 'movilidad' | 'suave' | 'viaje' | 'descanso' | 'paseo';
export interface SessionItem { exerciseId: string; sets?: number; reps?: string; load?: string; note?: string; }
export interface Block { title: string; minutes: number; items: SessionItem[]; }
export interface Session { type: SessionType; title: string; blocks: Block[]; totalMinutes: number; level: number; poolMeters?: number; tip?: string; short?: boolean; }

export interface TrainingCtx {
  weekIndex: number;
  history: Workout[];
  lastFeeling?: Feeling;
  painToday?: number;
  bleeding?: string;
  phase?: string | null;
  travelMode?: boolean;
  careDay?: boolean;
  ivfPhase?: IvfPhase;
}

export const SESSION_TITLE: Record<SessionType, string> = {
  fuerza_sup: 'Fuerza tren superior', fuerza_inf: 'Fuerza tren inferior', fuerza_full: 'Fuerza cuerpo completo',
  piscina: 'Piscina', caminata: 'Caminata', movilidad: 'Movilidad y core suave', suave: 'Sesión suave', viaje: 'Sesión de viaje', descanso: 'Descanso', paseo: 'Paseo y respiración',
};

const WEEK: SessionType[] = ['fuerza_sup', 'piscina', 'fuerza_inf', 'movilidad', 'fuerza_full', 'caminata', 'descanso'];
const STRENGTH = new Set(['fuerza_sup', 'fuerza_inf', 'fuerza_full']);

export function weekIndexFor(date: string, programStart: string): number {
  return Math.max(0, Math.floor(diffDays(programStart, date) / 7));
}

/** Nivel de carga 1..8. Sube despacio: tres sesiones seguidas fáciles o bien. "Duro" lo mantiene; "me dolió" lo baja. */
export function nextLevel(history: Workout[], before: string): number {
  const done = history
    .filter(w => w.date < before && w.done && STRENGTH.has(w.plannedType))
    .sort((a, b) => a.date.localeCompare(b.date));
  const prev = done.length ? (done[done.length - 1].level ?? 1) : 1;
  const rated = done.filter(w => w.feeling).slice(-3);
  // Solo baja si la última valorada dolió (si no, un mismo "me dolió" bajaría varias veces seguidas).
  if (rated.at(-1)?.feeling === 'dolio') return Math.max(1, prev - 1);
  if (rated.some(w => w.feeling === 'dolio')) return prev;
  if (rated.length === 3 && rated.every(w => w.feeling === 'facil' || w.feeling === 'bien')) return Math.min(8, prev + 1);
  return prev;
}

const UPPER_KG = [2, 3, 4, 5, 6, 7, 8, 10];
const LOWER_KG = [4, 5, 6, 8, 10, 12, 14, 16];
const BANDS = ['goma muy suave', 'goma suave', 'goma suave', 'goma media', 'goma media', 'goma fuerte', 'goma fuerte', 'goma muy fuerte'];

function load(id: string, level: number): string | undefined {
  const i = level - 1;
  if (['remo_manc', 'press_banco_manc', 'press_hombro_sentada', 'curl_biceps', 'triceps_banco'].includes(id)) return `${UPPER_KG[i]} kg cada mano`;
  if (id === 'peso_muerto_rumano') return `${LOWER_KG[i]} kg`;
  if (['remo_goma', 'face_pull', 'abduccion_goma'].includes(id)) return BANDS[i];
  return undefined;
}

const STRENGTH_ITEMS: Record<string, string[]> = {
  fuerza_sup: ['remo_manc', 'press_banco_manc', 'remo_goma', 'press_hombro_sentada', 'face_pull', 'curl_biceps', 'triceps_banco'],
  fuerza_inf: ['puente_gluteo', 'peso_muerto_rumano', 'sentadilla_banco', 'abduccion_goma', 'isquio_fitball', 'step_up_bajo', 'gemelos'],
  fuerza_full: ['puente_gluteo', 'remo_manc', 'sentadilla_banco', 'press_banco_manc', 'peso_muerto_rumano', 'remo_goma', 'abduccion_goma'],
};

const items = (ids: string[], level: number, sets: number, reps: string): SessionItem[] =>
  ids.map(id => ({ exerciseId: id, sets, reps, load: load(id, level) }));

const simple = (ids: string[], reps = '1–2 min'): SessionItem[] => ids.map(id => ({ exerciseId: id, reps }));

/** Respiración y soltar el suelo pélvico: al empezar y al terminar. */
const breathe = (minutes = 3): Block => ({ title: 'Respirar y soltar', minutes, items: [
  { exerciseId: 'resp_diafragmatica', reps: minutes > 3 ? '3 min' : '1–2 min' }, { exerciseId: 'descenso_suelo_pelvico', reps: minutes > 3 ? '2 min' : '1 min' },
] });

export const STRENGTH_TIP = 'Suelta el aire al hacer fuerza, sin aguantar la respiración. Lo que te haya enseñado tu fisio manda sobre estos textos.';

function strength(type: SessionType, w: number, level: number): Block[] {
  const all = STRENGTH_ITEMS[type];
  const stretch = (minutes: number): Block => ({ title: 'Estiramientos', minutes, items: simple(['postura_nino', 'estiramiento_psoas', 'estiramiento_isquios']) });
  if (w <= 1) return [breathe(),
    { title: 'Fuerza ligera', minutes: 25, items: items(all.slice(0, 5), level, 2, '10–12') },
    { title: 'Caminata', minutes: 20, items: [{ exerciseId: 'caminata', reps: '20 min' }] },
    stretch(6), breathe()];
  if (w <= 3) return [breathe(),
    { title: 'Fuerza', minutes: 30, items: items(all.slice(0, 6), level, 3, '10–12') },
    { title: 'Caminata', minutes: 15, items: [{ exerciseId: 'caminata', reps: '15 min' }] },
    stretch(6), breathe()];
  return [breathe(),
    { title: 'Calentamiento', minutes: 8, items: simple(['gato_vaca', 'movilidad_cadera', 'rotacion_toracica']) },
    { title: 'Fuerza', minutes: 35, items: items(all, level, 3, '8–12') },
    stretch(8), breathe()];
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
  const soft = (ctx.painToday ?? 0) >= 5 || ctx.bleeding === 'abundante' || lastFeeling === 'dolio';
  const ivf = ctx.ivfPhase ?? (ctx.phase === 'fiv' ? 'estimulacion' : undefined);
  if (ctx.careDay || ivf === 'puncion') type = 'descanso';
  else if (ivf === 'estimulacion' || ivf === 'transferencia' || ivf === 'betaespera') type = 'paseo';
  else if (ctx.travelMode) type = 'viaje';
  else if (soft) type = 'suave';

  let blocks: Block[];
  let tip: string | undefined;
  switch (type) {
    case 'piscina': blocks = pool(ctx.weekIndex); break;
    case 'caminata': blocks = [breathe(),
      { title: 'Caminata', minutes: 35, items: [{ exerciseId: 'caminata', reps: '35 min' }] },
      { title: 'Estiramientos', minutes: 8, items: simple(['estiramiento_psoas', 'estiramiento_isquios', 'postura_nino', 'mariposa_tumbada']) },
      breathe()]; break;
    case 'movilidad': blocks = [breathe(),
      { title: 'Movilidad', minutes: 15, items: simple(['gato_vaca', 'rotacion_toracica', 'movilidad_cadera', 'fitball_pelvis'], '3 min') },
      { title: 'Core suave', minutes: 12, items: [{ exerciseId: 'bird_dog', sets: 2, reps: '6–8 por lado' }, { exerciseId: 'dead_bug', sets: 2, reps: '6–8 por lado, versión suave' }] },
      { title: 'Estiramientos', minutes: 12, items: simple(['postura_nino', 'mariposa_tumbada', 'rotacion_tumbada', 'estiramiento_psoas'], '3 min') },
      breathe()];
      tip = 'Sin apretar la tripa: respira tranquila durante todo el bloque.'; break;
    case 'suave': blocks = [breathe(),
      { title: 'Movilidad suave', minutes: 12, items: simple(['fitball_pelvis', 'gato_vaca', 'mariposa_tumbada', 'rotacion_tumbada'], '3 min') },
      breathe(5)];
      tip = 'Hoy toca suave. Si te apetece, añade un paseo tranquilo.'; break;
    case 'paseo': blocks = [breathe(),
      { title: 'Paseo tranquilo', minutes: 25, items: [{ exerciseId: 'caminata_suave', reps: '20–30 min' }] },
      { title: 'Estiramiento suave', minutes: 5, items: simple(['mariposa_tumbada'], '3–5 min') },
      breathe(5)];
      tip = 'Durante el tratamiento: paseos y respiración, sin giros, sin abdominales y sin pesos. Lo decide tu clínica: si te ha dicho otra cosa, manda lo suyo.'; break;
    case 'descanso': blocks = [breathe(5)];
      if (ivf === 'puncion') { tip = 'Tras la punción toca descansar. Vuelve a moverte cuando te lo diga tu clínica.'; break; }
      tip = 'Hoy toca descansar: el descanso también es parte del plan. Si te apetece, un paseo tranquilo.'; break;
    case 'viaje': blocks = [breathe(),
      { title: 'Caminata', minutes: 25, items: [{ exerciseId: 'caminata', reps: '25 min' }] },
      { title: 'Peso corporal', minutes: 20, items: items(['sentadilla_silla', 'flexion_pared', 'gemelos'], level, 3, '10–12') },
      { title: 'Estiramientos', minutes: 6, items: simple(['estiramiento_pecho', 'movilidad_cadera']) },
      breathe()];
      tip = STRENGTH_TIP; break;
    default: blocks = strength(type, ctx.weekIndex, level); tip = STRENGTH_TIP;
  }
  return {
    type, title: SESSION_TITLE[type], blocks, level, tip,
    totalMinutes: blocks.reduce((a, b) => a + b.minutes, 0),
    poolMeters: type === 'piscina' ? poolMetersFor(ctx.weekIndex) : undefined,
  };
}

/** "Hoy solo 20 min": respirar, lo principal recortado y soltar. */
export function shortVersion(s: Session): Session {
  if (s.totalMinutes <= 20) return s;
  const main = [...s.blocks].filter(b => b.title !== 'Respirar y soltar').sort((a, b) => b.minutes - a.minutes)[0];
  const mainItems = main.items.slice(0, 3).map(i => ({
    ...i, sets: i.sets ? 2 : undefined,
    reps: i.exerciseId === 'caminata' || i.exerciseId === 'caminata_suave' || s.type === 'piscina' ? '12 min a ritmo cómodo' : i.reps,
  }));
  const blocks = [breathe(), { title: main.title, minutes: 12, items: mainItems }, breathe(5)];
  return { ...s, title: `${s.title} · versión de 20 min`, blocks, totalMinutes: 20, short: true };
}

/** Las 7 sesiones de la semana (de lunes a domingo) de la fecha dada. */
export function weekPlan(date: string, ctx: TrainingCtx): { date: string; type: SessionType; title: string; minutes: number }[] {
  const monday = addDays(date, -weekday(date));
  return Array.from({ length: 7 }, (_, i) => {
    const d = addDays(monday, i);
    const s = sessionFor(d, ctx);
    return { date: d, type: s.type, title: s.title, minutes: s.totalMinutes };
  });
}

export interface TimerStep { kind: 'work' | 'rest'; label: string; seconds?: number }

/** Pasos del cronómetro guiado: series con descanso, o cuenta atrás si va por tiempo. */
export function exerciseSteps(it: SessionItem, type: string): TimerStep[] {
  const reps = it.reps ?? '';
  const t = reps.match(/(\d+)(?:\s*–\s*\d+)?\s*(min|s)\b/);
  const seconds = t ? Number(t[1]) * (t[2] === 'min' ? 60 : 1) : undefined;
  const sets = it.sets ?? 1;
  const rest = type.startsWith('fuerza') ? 60 : 30;
  const out: TimerStep[] = [];
  for (let i = 1; i <= sets; i++) {
    if (i > 1) out.push({ kind: 'rest', label: 'Descansa', seconds: rest });
    const label = sets > 1 ? `Serie ${i} de ${sets}${reps ? ' · ' + reps : ''}` : reps || 'Hazlo a tu ritmo';
    out.push(seconds ? { kind: 'work', label, seconds } : { kind: 'work', label });
  }
  return out;
}

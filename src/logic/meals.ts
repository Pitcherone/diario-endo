import type { MealSlot, MedSlot } from '../types';

export const MEAL_SLOTS: MealSlot[] = ['desayuno', 'almuerzo', 'comida', 'merienda', 'cena', 'recena'];
export const SLOT_LABEL: Record<MealSlot, string> = {
  desayuno: 'Desayuno', almuerzo: 'Almuerzo', comida: 'Comida', merienda: 'Merienda', cena: 'Cena', recena: 'Recena',
};

/** Franja que toca según la hora (0-23). */
export function slotByHour(h: number = new Date().getHours()): MealSlot {
  if (h < 5) return 'recena';
  if (h < 10) return 'desayuno';
  if (h < 13) return 'almuerzo';
  if (h < 17) return 'comida';
  if (h < 20) return 'merienda';
  if (h < 23) return 'cena';
  return 'recena';
}

const WORDS: Record<string, number> = { un: 1, una: 1, uno: 1, dos: 2, tres: 3, cuatro: 4, cinco: 5, media: 0.5, medio: 0.5 };

/** Gramos por unidad de cada medida casera; el primer ingrediente que coincida manda. */
const MEASURES: [RegExp, [RegExp, number][], number][] = [
  [/cucharaditas?/, [[/aceite/, 4], [/az[uú]car/, 4], [/miel/, 7], [/sal\b/, 5]], 5],
  [/cucharadas?/, [[/aceite/, 10], [/az[uú]car/, 12], [/miel/, 20], [/mantequilla/, 12], [/harina/, 10]], 15],
  [/chorritos?/, [], 5],
  [/pu[nñ]ados?/, [], 30],
  [/rebanadas?/, [], 30],
  [/vasos?|tazas?/, [], 200],
  [/pizcas?/, [], 1],
];

/** "2 cucharadas de aceite" → 20. Sin medida casera reconocible devuelve undefined. */
export function gramsFromMeasure(text: string): number | undefined {
  const t = text.toLowerCase();
  for (const [unit, specific, def] of MEASURES) {
    const m = t.match(new RegExp(`(?:(\\d+(?:[.,]\\d+)?|\\d+/\\d+|${Object.keys(WORDS).join('|')})\\s+)?(?:${unit.source})`));
    if (!m) continue;
    const q = m[1];
    const qty = !q ? 1 : q in WORDS ? WORDS[q] : q.includes('/') ? Number(q.split('/')[0]) / Number(q.split('/')[1]) : Number(q.replace(',', '.'));
    const per = specific.find(([re]) => re.test(t))?.[1] ?? def;
    return Math.round(qty * per);
  }
  return undefined;
}

/** Las franjas de suplementos se nombran por momento del día: con o sin comida lo dice la clínica. */
export const MED_SLOT_LABEL: Record<MedSlot, string> = { desayuno: 'Por la mañana', comida: 'A mediodía', cena: 'Por la noche', demanda: 'Si hace falta' };

/** Hora de una toma: la de ahora solo si se apunta hoy; en un día pasado no se sabe. */
export function takenTime(date: string, today: string, now: string): string {
  return date === today ? now : '';
}

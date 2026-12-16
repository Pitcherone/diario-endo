import type { Meal, MealItem, MealSlot, Nutrients, Plate, Targets } from '../types';

export const EMPTY_NUTRIENTS: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, calcium: 0, iron: 0, folate: 0, omega3: 0 };

const TIPS: Record<string, string> = {
  hidrato: 'un poco de patata, boniato, arroz integral, legumbre o pan integral',
  proteína: 'huevo, pescado, pollo, legumbre, yogur o queso fresco',
  verdura: 'una ensalada, una crema de verduras o verdura al horno',
};

/** Plato completo = hidrato + proteína + verdura. La grasa se apunta pero no se exige. */
export function plateCheck(items: MealItem[]): Plate {
  const has = (...g: string[]) => items.some(i => i.group && g.includes(i.group));
  const p = { carb: has('carb', 'legume'), protein: has('protein', 'dairy', 'legume'), fat: has('fat'), veg: has('veg') };
  const missing = [!p.carb && 'hidrato', !p.protein && 'proteína', !p.veg && 'verdura'].filter(Boolean) as string[];
  return { ...p, missing, tip: missing.length ? `Idea para completarlo: ${missing.map(m => TIPS[m]).join('; ')}.` : undefined };
}

/** Sugerencia suave, solo en comida y cena y solo si hay ingredientes. */
export function plateIdea(items: MealItem[], slot: MealSlot): string | null {
  if (slot !== 'comida' && slot !== 'cena') return null;
  if (!items.some(i => i.name.trim())) return null;
  return plateCheck(items).tip ?? null;
}

export function vegFromItems(items: MealItem[]): number | undefined {
  const veg = items.filter(i => i.group === 'veg' && i.grams);
  return veg.length ? veg.reduce((a, i) => a + (i.grams ?? 0), 0) : undefined;
}

/** Una taza de café ≈ 100 ml de café (el resto es leche). */
export function coffeeCups(ml: number): number {
  return Math.round((ml / 100) * 2) / 2;
}

export function itemsToText(items: MealItem[]): string {
  return items.filter(i => i.name.trim()).map(i => (i.grams ? `${i.name.trim()} ${i.grams} g` : i.name.trim())).join(', ');
}

export interface DaySummary {
  kcal: number; protein: number; calcium: number; fiber: number; iron: number; folate: number; omega3: number;
  vegGrams: number; mainMealsComplete: number; suspectsHit: Record<string, number>;
  flax: boolean; flaxGrams: number; coffeeMl: number; waterL: number;
}

export function dailySummary(meals: Meal[], water: number, t: Targets): DaySummary {
  const sum = (f: (m: Meal) => number | undefined) => Math.round(meals.reduce((a, m) => a + (f(m) ?? 0), 0) * 10) / 10;
  const suspectsHit: Record<string, number> = {};
  for (const m of meals) for (const tag of m.tags) suspectsHit[tag] = (suspectsHit[tag] ?? 0) + 1;
  const flaxGrams = sum(m => m.flaxGrams);
  return {
    kcal: sum(m => m.nutrients.kcal), protein: sum(m => m.nutrients.protein), calcium: sum(m => m.nutrients.calcium),
    fiber: sum(m => m.nutrients.fiber), iron: sum(m => m.nutrients.iron), folate: sum(m => m.nutrients.folate),
    omega3: sum(m => m.nutrients.omega3), vegGrams: sum(m => m.vegGrams),
    mainMealsComplete: meals.filter(m => (m.slot === 'comida' || m.slot === 'cena' || m.slot === 'almuerzo') && m.plate.carb && m.plate.protein && m.plate.veg).length,
    suspectsHit, flaxGrams, flax: flaxGrams >= t.flaxGrams, coffeeMl: sum(m => m.coffeeMl), waterL: water * 0.25,
  };
}

interface Portion { items: MealItem[]; nutrients: Nutrients; vegGrams?: number; flaxGrams?: number }
const r1 = (n: number) => Math.round(n * 10) / 10;

/** Cambia el tamaño de la ración: escala gramos, nutrientes, verdura y lino (el café es aparte). */
export function scalePortion<T extends Portion>(d: T, f: number): T {
  const g = (n?: number) => (n == null ? undefined : Math.round(n * f));
  const nutrients = Object.fromEntries(Object.entries(d.nutrients).map(([k, v]) => [k, k === 'kcal' ? Math.round(v * f) : r1(v * f)])) as unknown as Nutrients;
  return { ...d, items: d.items.map(i => ({ ...i, grams: g(i.grams) })), nutrients, vegGrams: g(d.vegGrams), flaxGrams: g(d.flaxGrams) };
}

/** Lo que ha escrito que le sentó mal, sin repetir, lo más reciente primero. */
export function feltBadHistory(meals: Meal[], limit = 12): { text: string; date: string }[] {
  const seen = new Map<string, { text: string; date: string }>();
  for (const m of [...meals].sort((a, b) => b.date.localeCompare(a.date))) {
    const text = m.feltBad?.trim();
    if (!text) continue;
    const key = text.toLowerCase();
    if (!seen.has(key)) seen.set(key, { text, date: m.date });
  }
  return [...seen.values()].slice(0, limit);
}

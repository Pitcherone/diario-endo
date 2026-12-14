import { describe, it, expect } from 'vitest';
import { plateCheck, dailySummary, EMPTY_NUTRIENTS } from '../src/logic/nutrition';
import { DEFAULT_SETTINGS } from '../src/db';
import type { Meal } from '../src/types';

const meal = (p: Partial<Meal>): Meal => ({
  date: '2026-12-14', slot: 'comida', name: 'x', items: [], nutrients: { ...EMPTY_NUTRIENTS }, tags: [],
  plate: { carb: false, protein: false, fat: false, veg: false, missing: [] }, ...p,
});

describe('plateCheck', () => {
  it('avena con leche, fruta y nueces: falta verdura', () => {
    const p = plateCheck([
      { name: 'avena', group: 'carb' }, { name: 'leche', group: 'dairy' },
      { name: 'fruta', group: 'fruit' }, { name: 'nueces', group: 'fat' },
    ]);
    expect(p).toMatchObject({ carb: true, protein: true, fat: true, veg: false });
    expect(p.missing).toEqual(['verdura']);
  });
  it('cena sin hidrato da consejo', () => {
    const p = plateCheck([{ name: 'merluza', group: 'protein' }, { name: 'ensalada', group: 'veg' }, { name: 'aceite', group: 'fat' }]);
    expect(p.missing).toEqual(['hidrato']);
    expect(p.tip).toMatch(/patata|pan integral|arroz/);
  });
});

describe('dailySummary', () => {
  const t = DEFAULT_SETTINGS.targets;
  it('suma nutrientes, cuenta comidas completas y sospechosos', () => {
    const full = { carb: true, protein: true, fat: true, veg: true, missing: [] };
    const s = dailySummary([
      meal({ nutrients: { ...EMPTY_NUTRIENTS, protein: 30, calcium: 200 }, plate: full, tags: ['pasta'], vegGrams: 150 }),
      meal({ slot: 'cena', nutrients: { ...EMPTY_NUTRIENTS, protein: 25 }, tags: ['pasta', 'fritos'], vegGrams: 100 }),
      meal({ slot: 'almuerzo', flaxGrams: 30, coffeeMl: 150 }),
    ], 5, t);
    expect(s.protein).toBe(55);
    expect(s.calcium).toBe(200);
    expect(s.mainMealsComplete).toBe(1);
    expect(s.suspectsHit).toEqual({ pasta: 2, fritos: 1 });
    expect(s.vegGrams).toBe(250);
    expect(s.flax).toBe(true);
    expect(s.coffeeMl).toBe(150);
    expect(s.waterL).toBe(1.25);
  });
});

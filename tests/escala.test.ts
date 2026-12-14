import { describe, it, expect } from 'vitest';
import { scalePortion } from '../src/logic/nutrition';
import { buildPrompt } from '../src/logic/gemini';

describe('tamaño de la ración', () => {
  const d = { items: [{ name: 'lentejas', grams: 200 }, { name: 'aceite', grams: 10 }, { name: 'sal' }],
    nutrients: { kcal: 400, protein: 18, carbs: 40, fat: 12, fiber: 10, calcium: 50, iron: 5, folate: 150, omega3: 0.2 },
    vegGrams: 50, flaxGrams: 10, coffeeMl: 100 };
  it('escala gramos de ingredientes, nutrientes, verdura y lino; no el café', () => {
    const r = scalePortion(d, 0.5);
    expect(r.items.map(i => i.grams)).toEqual([100, 5, undefined]);
    expect(r.nutrients.kcal).toBe(200);
    expect(r.nutrients.omega3).toBe(0.1);
    expect(r.vegGrams).toBe(25);
    expect(r.flaxGrams).toBe(5);
    expect(r.coffeeMl).toBe(100);
  });
  it('redondea a números razonables', () => {
    const r = scalePortion(d, 1.25);
    expect(r.items[1].grams).toBe(13);
    expect(r.nutrients.kcal).toBe(500);
  });
});

describe('prompt: escala', () => {
  const p = buildPrompt([]);
  it('usa referencias de tamaño (plato, cubiertos)', () => {
    expect(p).toMatch(/26/);
    expect(p).toMatch(/tenedor/);
  });
  it('pregunta por el tamaño si no hay referencia', () => expect(p).toMatch(/no hay ninguna referencia/i));
});

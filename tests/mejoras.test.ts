import { describe, it, expect, beforeEach } from 'vitest';
import { MEAL_SLOTS, SLOT_LABEL, slotByHour, gramsFromMeasure } from '../src/logic/meals';
import { monthGrid, dayMarks } from '../src/logic/calendar';
import { buildPrompt } from '../src/logic/gemini';
import { analyzeMeal } from '../src/logic/ai';
import { DEFAULT_SETTINGS, db } from '../src/db';
import { addMeal, updateMeal } from '../src/store';
import type { Meal, Nutrients } from '../src/types';

const N: Nutrients = { kcal: 0, protein: 0, carbs: 0, fat: 0, fiber: 0, calcium: 0, iron: 0, folate: 0, omega3: 0 };

describe('franjas de comida', () => {
  it('incluye desayuno y recena en orden', () => {
    expect(MEAL_SLOTS).toEqual(['desayuno', 'almuerzo', 'comida', 'merienda', 'cena', 'recena']);
    expect(SLOT_LABEL.desayuno).toBe('Desayuno');
    expect(SLOT_LABEL.recena).toBe('Recena');
  });
  it('propone la franja por la hora', () => {
    expect(slotByHour(8)).toBe('desayuno');
    expect(slotByHour(11)).toBe('almuerzo');
    expect(slotByHour(14)).toBe('comida');
    expect(slotByHour(18)).toBe('merienda');
    expect(slotByHour(21)).toBe('cena');
    expect(slotByHour(23)).toBe('recena');
    expect(slotByHour(1)).toBe('recena');
  });
});

describe('medidas caseras a gramos', () => {
  it('cucharadas de aceite', () => expect(gramsFromMeasure('2 cucharadas de aceite')).toBe(20));
  it('cucharadita de azúcar', () => expect(gramsFromMeasure('1 cucharadita de azúcar')).toBe(4));
  it('media cucharada y palabras', () => expect(gramsFromMeasure('media cucharada de miel')).toBe(10));
  it('dos cucharadas genéricas', () => expect(gramsFromMeasure('dos cucharadas de tomate frito')).toBe(30));
  it('sin número cuenta 1', () => expect(gramsFromMeasure('cucharada de aceite de oliva')).toBe(10));
  it('vaso y puñado', () => {
    expect(gramsFromMeasure('1 vaso de leche')).toBe(200);
    expect(gramsFromMeasure('un puñado de nueces')).toBe(30);
  });
  it('sin medida no inventa', () => expect(gramsFromMeasure('lentejas')).toBeUndefined());
});

describe('calendario', () => {
  it('rejilla del mes empezando en lunes', () => {
    const g = monthGrid('2026-12');
    expect(g[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(g.flat().filter(Boolean)).toHaveLength(31);
    expect(g.every(w => w.length === 7)).toBe(true);
  });
  it('marca fuerza, pasos y comida sana', () => {
    const plate = { carb: true, protein: true, fat: true, veg: true, missing: [] };
    const meal = (slot: Meal['slot']): Meal => ({ date: 'd', slot, name: 'x', items: [], nutrients: N, tags: [], plate });
    const m = dayMarks({
      workout: { date: 'd', plannedType: 'fuerza_sup', done: true, minutes: 30 },
      day: { date: 'd', steps: 9000 }, meals: [meal('comida'), meal('cena')], stepsTarget: 8000,
    });
    expect(m).toMatchObject({ fuerza: true, otroEntreno: false, pasos: true, comida: true });
  });
  it('no marca si no llega', () => {
    const m = dayMarks({ workout: { date: 'd', plannedType: 'piscina', done: true, minutes: 30 }, day: { date: 'd', steps: 3000 }, meals: [], stepsTarget: 8000 });
    expect(m).toMatchObject({ fuerza: false, otroEntreno: true, pasos: false, comida: false });
  });
});

describe('describir con palabras', () => {
  it('el prompt incluye la descripción y la tabla de medidas', () => {
    const p = buildPrompt({ suspects: [], description: 'lentejas con 2 cucharadas de aceite', photo: false });
    expect(p).toContain('lentejas con 2 cucharadas de aceite');
    expect(p).toMatch(/cucharada sopera de aceite.*10 g/);
    expect(p).toMatch(/No hay foto/);
  });
  it('analyzeMeal sin foto no manda imagen', async () => {
    let sent = '';
    const f = async (_u: string, init: any) => {
      sent = init.body;
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ name: 'x', items: [] }) }] } }] }));
    };
    await analyzeMeal(null, { ...DEFAULT_SETTINGS, geminiKey: 'k' }, f as any, async () => {}, [], 'tortilla');
    expect(sent).toContain('tortilla');
    expect(sent).not.toContain('inline_data');
  });
});

describe('editar comida', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });
  it('updateMeal cambia los datos y recalcula el plato', async () => {
    const id = await addMeal({ date: '2026-12-14', slot: 'comida', name: 'Arroz', items: [{ name: 'arroz', group: 'carb' }], nutrients: N, tags: [] });
    await updateMeal(id, { date: '2026-12-13', slot: 'cena', name: 'Arroz con verdura', items: [{ name: 'arroz', group: 'carb' }, { name: 'calabacín', group: 'veg' }], nutrients: N, tags: [] });
    const m = await db.meals.get(id);
    expect(m!.date).toBe('2026-12-13');
    expect(m!.slot).toBe('cena');
    expect(m!.plate.veg).toBe(true);
    expect(await db.meals.count()).toBe(1);
  });
});

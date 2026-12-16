import { describe, expect, it } from 'vitest';
import { coffeeCups, dailySummary, itemsToText, plateCheck, plateIdea, vegFromItems } from '../src/logic/nutrition';
import { buildPrompt } from '../src/logic/gemini';
import { heroText } from '../src/logic/cycle';
import { DEFAULT_SETTINGS, getSettings, saveSettings } from '../src/db';
import type { Meal, Settings } from '../src/types';

const S = (p: Partial<Settings> = {}): Settings => ({ ...structuredClone(DEFAULT_SETTINGS), ...p });

describe('plato sin culpa', () => {
  it('el aceite no es obligatorio: hidrato + proteína + verdura ya es completo', () => {
    const p = plateCheck([{ name: 'arroz', group: 'carb' }, { name: 'pollo', group: 'protein' }, { name: 'brócoli', group: 'veg' }]);
    expect(p.missing).toEqual([]);
  });
  it('la idea solo sale en comida y cena, y nunca sin ingredientes', () => {
    const items = [{ name: 'pollo', group: 'protein' as const }];
    expect(plateIdea(items, 'desayuno')).toBeNull();
    expect(plateIdea(items, 'merienda')).toBeNull();
    expect(plateIdea([], 'comida')).toBeNull();
    const idea = plateIdea(items, 'cena')!;
    expect(idea).toMatch(/^Idea para completarlo/);
    expect(idea).not.toMatch(/Falta/);
  });
  it('sin idea si el plato ya está completo', () => {
    expect(plateIdea([{ name: 'lentejas', group: 'legume' }, { name: 'zanahoria', group: 'veg' }], 'comida')).toBeNull();
  });
  it('platos completos del día sin exigir grasa', () => {
    const m = { slot: 'comida', items: [], nutrients: {}, tags: [], plate: plateCheck([{ name: 'arroz', group: 'carb' }, { name: 'pollo', group: 'protein' }, { name: 'tomate', group: 'veg' }]) } as unknown as Meal;
    expect(dailySummary([m], 0, DEFAULT_SETTINGS.targets).mainMealsComplete).toBe(1);
  });
});

describe('verdura y café', () => {
  it('la verdura se calcula sumando los ingredientes de verdura', () => {
    expect(vegFromItems([{ name: 'tomate', group: 'veg', grams: 120 }, { name: 'lechuga', group: 'veg', grams: 50 }, { name: 'pan', group: 'carb', grams: 60 }])).toBe(170);
    expect(vegFromItems([{ name: 'pan', group: 'carb', grams: 60 }])).toBeUndefined();
  });
  it('el café se cuenta en tazas', () => {
    expect(coffeeCups(0)).toBe(0);
    expect(coffeeCups(100)).toBe(1);
    expect(coffeeCups(200)).toBe(2);
    expect(coffeeCups(150)).toBe(1.5);
  });
  it('objetivo de verdura 300 g, y se actualiza el antiguo 200', async () => {
    expect(DEFAULT_SETTINGS.targets.vegGrams).toBe(300);
    await saveSettings({ targets: { ...DEFAULT_SETTINGS.targets, vegGrams: 200 } });
    expect((await getSettings()).targets.vegGrams).toBe(300);
    await saveSettings({ targets: { ...DEFAULT_SETTINGS.targets, vegGrams: 250 } });
    expect((await getSettings()).targets.vegGrams).toBe(250);
  });
  it('los ingredientes se pasan a texto para recalcular', () => {
    expect(itemsToText([{ name: 'lentejas', grams: 250 }, { name: 'aceite' }, { name: ' ' }])).toBe('lentejas 250 g, aceite');
  });
});

describe('cabecera', () => {
  it('FIV en semanas y "prevista"', () => {
    const h = heroText('2026-12-16', S({ ivfDate: '2027-04-20', periodStarts: ['2026-12-10'] }));
    expect(h.title).toBe('Día 7 del ciclo');
    expect(h.ivf).toBe('FIV prevista en unas 18 semanas');
  });
  it('se puede ocultar la cuenta atrás', () => {
    expect(heroText('2026-12-16', S({ ivfDate: '2027-04-20', hideIvfCountdown: true })).ivf).toBeNull();
  });
  it('sin regla apuntada no dice "desconocido"', () => {
    const h = heroText('2026-12-16', S());
    expect(h.title).toBe('Apunta tu regla cuando quieras');
    expect(JSON.stringify(h)).not.toMatch(/desconocido/i);
  });
  it('la última semana habla en días', () => {
    expect(heroText('2027-04-15', S({ ivfDate: '2027-04-20' })).ivf).toBe('FIV prevista en unos 5 días');
  });
});

describe('prompt amable', () => {
  const p = buildPrompt({ suspects: [] });
  it('empieza por lo positivo y sin culpa', () => {
    expect(p).toMatch(/Empieza por lo positivo/);
    expect(p).toMatch(/no uses palabras como «malo»/i);
    expect(p).toMatch(/No hables de calorías/);
  });
  it('avisa de pescado con mercurio, alcohol y crudos', () => {
    expect(p).toMatch(/pez espada/);
    expect(p).toMatch(/alcohol/);
    expect(p).toMatch(/crud/);
  });
  it('nunca habla de medicación ni suplementos', () => {
    expect(p).toMatch(/No hables de medicación, suplementos ni dosis/);
  });
});

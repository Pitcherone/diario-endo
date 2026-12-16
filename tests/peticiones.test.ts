import { describe, expect, it } from 'vitest';
import { feltBadHistory } from '../src/logic/nutrition';
import { consultaReport } from '../src/logic/consulta';
import { FIGURES, figureSvg } from '../src/logic/figures';
import { EXERCISES } from '../src/logic/exercises';
import { weekPlan } from '../src/logic/training';
import { DEFAULT_SETTINGS } from '../src/db';
import type { Meal } from '../src/types';

const meal = (date: string, feltBad?: string): Meal => ({ date, slot: 'comida', name: 'x', items: [], nutrients: {} as any, tags: [], plate: {} as any, feltBad });

describe('lo que sienta mal, escrito por ella', () => {
  it('historial sin repetidos, lo más reciente primero', () => {
    const h = feltBadHistory([meal('2026-12-01', 'Hinchazón con el melón'), meal('2026-12-10', 'Ardor tras el café'), meal('2026-12-12', '  hinchazón con el melón '), meal('2026-12-13'), meal('2026-12-14', ' ')]);
    expect(h).toEqual([{ text: 'hinchazón con el melón', date: '2026-12-12' }, { text: 'Ardor tras el café', date: '2026-12-10' }]);
  });
  it('sale en el resumen de la consulta con fecha', () => {
    const r = consultaReport({ days: [], meds: [], logs: [], labs: [], meals: [meal('2026-12-10', 'Ardor tras el café')], s: structuredClone(DEFAULT_SETTINGS), today: '2026-12-16' });
    expect(r).toMatch(/Comidas que sentaron mal/);
    expect(r).toMatch(/10\/12: Ardor tras el café/);
  });
});

describe('dibujos de los ejercicios', () => {
  it('todos los ejercicios tienen dibujo', () => {
    for (const e of EXERCISES) expect(FIGURES[e.id], e.id).toBeTruthy();
  });
  it('cada dibujo es un SVG válido con figura', () => {
    for (const e of EXERCISES) {
      const svg = figureSvg(FIGURES[e.id].frames[0]);
      expect(svg, e.id).toMatch(/^<svg[^>]*viewBox/);
      expect(svg).toMatch(/<circle/); // la cabeza
      expect(svg).not.toMatch(/NaN|undefined/);
    }
  });
});

describe('plan de la semana', () => {
  it('7 días de lunes a domingo con su sesión', () => {
    const w = weekPlan('2026-12-16', { weekIndex: 0, history: [] });
    expect(w.map(d => d.date)).toEqual(['2026-12-14', '2026-12-15', '2026-12-16', '2026-12-17', '2026-12-18', '2026-12-19', '2026-12-20']);
    expect(w.map(d => d.type)).toEqual(['fuerza_sup', 'piscina', 'fuerza_inf', 'movilidad', 'fuerza_full', 'caminata', 'descanso']);
  });
});

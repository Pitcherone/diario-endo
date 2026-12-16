import { describe, expect, it } from 'vitest';
import { sessionFor, shortVersion } from '../src/logic/training';
import { byId, EXERCISES } from '../src/logic/exercises';
import { dayMarks } from '../src/logic/calendar';
import { addDays } from '../src/logic/dates';
import type { Workout } from '../src/types';

const ctx = (o: any = {}) => ({ weekIndex: 0, history: [] as Workout[], ...o });
const STRENGTH = ['fuerza_sup', 'fuerza_inf', 'fuerza_full'];
const ids = (s: ReturnType<typeof sessionFor>) => s.blocks.flatMap(b => b.items.map(i => i.exerciseId));

describe('semana realista', () => {
  it('3 días de fuerza y 1 de descanso por semana', () => {
    const types = Array.from({ length: 7 }, (_, i) => sessionFor(addDays('2026-12-14', i), ctx()).type);
    expect(types.filter(t => STRENGTH.includes(t)).length).toBe(3);
    expect(types.filter(t => t === 'descanso').length).toBe(1);
  });
  it('la hora es un máximo y la caminata ya no es de 50 min', () => {
    for (let i = 0; i < 7; i++) for (const w of [0, 2, 5]) expect(sessionFor(addDays('2026-12-14', i), ctx({ weekIndex: w })).totalMinutes).toBeLessThanOrEqual(60);
    const cam = sessionFor('2026-12-19', ctx());
    expect(cam.blocks.find(b => /caminata/i.test(b.title))!.minutes).toBeLessThan(50);
  });
  it('dolor ≥ 5 → sesión suave de 20 min', () => {
    const s = sessionFor('2026-12-14', ctx({ painToday: 5 }));
    expect(s.type).toBe('suave');
    expect(s.totalMinutes).toBe(20);
    expect(sessionFor('2026-12-14', ctx({ painToday: 4 })).type).toBe('fuerza_sup');
  });
  it('"Hoy solo 20 min" deja una versión de 20 min con respiración', () => {
    const s = shortVersion(sessionFor('2026-12-14', ctx({ weekIndex: 5 })));
    expect(s.totalMinutes).toBe(20);
    expect(ids(s)).toContain('resp_diafragmatica');
    expect(s.blocks.reduce((a, b) => a + b.minutes, 0)).toBe(20);
  });
});

describe('progresión despacio', () => {
  const w = (date: string, feeling: Workout['feeling'], level = 2): Workout => ({ date, plannedType: 'fuerza_sup', done: true, feeling, minutes: 60, level });
  it('sube de nivel solo tras 3 sesiones fáciles o bien', () => {
    expect(sessionFor('2026-12-14', ctx({ history: [w('2026-12-07', 'bien'), w('2026-12-09', 'facil')] })).level).toBe(2);
    expect(sessionFor('2026-12-14', ctx({ history: [w('2026-12-04', 'bien'), w('2026-12-07', 'bien'), w('2026-12-09', 'facil')] })).level).toBe(3);
  });
  it('"duro" mantiene el nivel', () => {
    expect(sessionFor('2026-12-14', ctx({ history: [w('2026-12-04', 'bien'), w('2026-12-07', 'duro'), w('2026-12-09', 'facil')] })).level).toBe(2);
  });
});

describe('ejercicios seguros y claros', () => {
  it('se quitan plancha lateral, Pallof, hip thrust con peso y fitball de equilibrio', () => {
    for (const id of ['plancha_lateral_rod', 'pallof', 'hip_thrust_banco', 'fitball_equilibrio']) expect(EXERCISES.find(e => e.id === id), id).toBeUndefined();
  });
  it('bicho muerto y cuadrupedia solo en movilidad, nunca en fuerza', () => {
    for (let i = 0; i < 7; i++) for (const wk of [0, 2, 5]) {
      const s = sessionFor(addDays('2026-12-14', i), ctx({ weekIndex: wk }));
      if (STRENGTH.includes(s.type)) expect(ids(s).filter(x => x === 'dead_bug' || x === 'bird_dog')).toEqual([]);
    }
  });
  it('puente sin apretar glúteos y con nombre claro', () => {
    const p = byId('puente_gluteo');
    expect(p.name).toBe('Subir la cadera tumbada');
    expect(p.how).not.toMatch(/apretando/);
  });
  it('todo ejercicio tiene "cuándo parar"', () => {
    for (const e of EXERCISES) expect(e.stop, e.id).toMatch(/\w/);
  });
  it('nuevos: soltar el suelo pélvico, mariposa y rotación tumbada', () => {
    expect(byId('descenso_suelo_pelvico').name).toMatch(/Soltar el suelo pélvico/);
    expect(byId('mariposa_tumbada')).toBeTruthy();
    expect(byId('rotacion_tumbada')).toBeTruthy();
  });
  it('respiración al inicio y al final de las sesiones en tierra', () => {
    for (let i = 0; i < 7; i++) {
      const s = sessionFor(addDays('2026-12-14', i), ctx({ weekIndex: 3 }));
      if (s.type === 'piscina') continue;
      const first = s.blocks[0].items.map(x => x.exerciseId), last = s.blocks.at(-1)!.items.map(x => x.exerciseId);
      expect(first, s.type).toContain('resp_diafragmatica');
      expect(last, s.type).toContain('descenso_suelo_pelvico');
    }
  });
  it('las sesiones de fuerza recuerdan soltar el aire al hacer fuerza', () => {
    expect(sessionFor('2026-12-14', ctx()).tip).toMatch(/Suelta el aire al hacer fuerza/);
  });
});

describe('pasos', () => {
  it('5000 pasos ya cuentan como día cumplido', () => {
    expect(dayMarks({ day: { date: 'x', steps: 5000 } as any, meals: [], stepsTarget: 8000 }).pasos).toBe(true);
    expect(dayMarks({ day: { date: 'x', steps: 4999 } as any, meals: [], stepsTarget: 8000 }).pasos).toBe(false);
  });
});

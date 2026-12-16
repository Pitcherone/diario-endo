import { describe, it, expect } from 'vitest';
import { sessionFor, weekIndexFor } from '../src/logic/training';
import { EXERCISES } from '../src/logic/exercises';
import { addDays } from '../src/logic/dates';
import type { Workout } from '../src/types';

const ctx = (o: any = {}) => ({ weekIndex: 0, history: [] as Workout[], ...o });

describe('biblioteca de ejercicios', () => {
  it('ningún ejercicio tiene impacto', () => {
    expect(EXERCISES.length).toBeGreaterThan(20);
    expect(EXERCISES.every(e => e.impact === false)).toBe(true);
    const bad = /salto|burpee|carrera|correr|jumping|comba/i;
    expect(EXERCISES.filter(e => bad.test(e.name + ' ' + e.how))).toEqual([]);
  });
});

describe('sessionFor', () => {
  it('14 días seguidos: como mucho 60 minutos', () => {
    for (let i = 0; i < 14; i++) {
      const d = addDays('2026-12-14', i);
      for (const w of [0, 2, 5]) expect(sessionFor(d, ctx({ weekIndex: w })).totalMinutes).toBeLessThanOrEqual(60);
    }
  });
  it('lunes semana 0: fuerza superior con caminata', () => {
    const s = sessionFor('2026-12-14', ctx());
    expect(s.type).toBe('fuerza_sup');
    expect(s.blocks.some(b => /caminata/i.test(b.title))).toBe(true);
  });
  it('martes piscina, sábado caminata', () => {
    expect(sessionFor('2026-12-15', ctx()).type).toBe('piscina');
    expect(sessionFor('2026-12-19', ctx()).type).toBe('caminata');
  });
  it('desde la semana 4 la fuerza ocupa 35 min', () => {
    const s = sessionFor('2026-12-14', ctx({ weekIndex: 4 }));
    expect(s.blocks.find(b => /fuerza/i.test(b.title))!.minutes).toBe(35);
  });
  it('dolor ≥ 7 → sesión suave', () => {
    expect(sessionFor('2026-12-14', ctx({ painToday: 7 })).type).toBe('suave');
  });
  it('regla abundante → suave', () => {
    expect(sessionFor('2026-12-14', ctx({ bleeding: 'abundante' })).type).toBe('suave');
  });
  it('fase FIV → paseo sin giros', () => {
    expect(sessionFor('2026-12-14', ctx({ phase: 'fiv' })).type).toBe('paseo');
  });
  it('"me dolió" en la sesión anterior → suave', () => {
    expect(sessionFor('2026-12-14', ctx({ lastFeeling: 'dolio' })).type).toBe('suave');
  });
  it('modo viaje → viaje, sin material', () => {
    const s = sessionFor('2026-12-14', ctx({ travelMode: true }));
    expect(s.type).toBe('viaje');
    const ids = s.blocks.flatMap(b => b.items.map(i => i.exerciseId));
    expect(ids.every(id => { const e = EXERCISES.find(x => x.id === id)!; return e.equipment === 'ninguno' || e.kind === 'respiracion'; })).toBe(true);
  });
  it('la carga sube tras tres sesiones de fuerza fáciles/bien', () => {
    const hist: Workout[] = [
      { date: '2026-12-04', plannedType: 'fuerza_inf', done: true, feeling: 'bien', minutes: 60 },
      { date: '2026-12-07', plannedType: 'fuerza_sup', done: true, feeling: 'bien', minutes: 60 },
      { date: '2026-12-11', plannedType: 'fuerza_full', done: true, feeling: 'facil', minutes: 60 },
    ];
    expect(sessionFor('2026-12-14', ctx({ history: hist })).level).toBe(2);
    expect(sessionFor('2026-12-14', ctx()).level).toBe(1);
  });
  it('la carga baja si alguna reciente fue "me dolió"', () => {
    const hist: Workout[] = [
      { date: '2026-12-07', plannedType: 'fuerza_sup', done: true, feeling: 'bien', minutes: 60, level: 3 } as any,
      { date: '2026-12-09', plannedType: 'fuerza_inf', done: true, feeling: 'dolio', minutes: 60, level: 3 } as any,
    ];
    expect(sessionFor('2026-12-14', ctx({ history: hist })).level).toBe(2);
  });
  it('weekIndexFor cuenta semanas desde el inicio del programa', () => {
    expect(weekIndexFor('2026-12-14', '2026-12-14')).toBe(0);
    expect(weekIndexFor('2027-01-12', '2026-12-14')).toBe(4);
  });
});

import { describe, expect, it } from 'vitest';
import { absenceMessage, dailyMessage, PAIN_CARD } from '../src/logic/cuidado';
import { dayMarks } from '../src/logic/calendar';
import { sessionFor } from '../src/logic/training';
import { addDays } from '../src/logic/dates';

describe('día de cuidado', () => {
  it('cuenta como descanso en el entreno', () => {
    const s = sessionFor('2026-12-14', { weekIndex: 0, history: [], careDay: true });
    expect(s.type).toBe('descanso');
  });
  it('sale como 🌙 en el calendario, con dolor y regla', () => {
    const m = dayMarks({ day: { date: 'x', careDay: true, pain: 6, bleeding: 'medio' }, meals: [], stepsTarget: 8000 });
    expect(m.cuidado).toBe(true);
    expect(m.dolor).toBe(true);
    expect(m.regla).toBe(true);
    const n = dayMarks({ day: { date: 'x', pain: 3, bleeding: 'manchado' }, meals: [], stepsTarget: 8000 });
    expect([n.cuidado, n.dolor, n.regla]).toEqual([false, false, false]);
  });
});

describe('tarjeta de día de dolor', () => {
  const t = JSON.stringify(PAIN_CARD);
  it('calor con tela, posturas y respiración', () => {
    expect(t).toMatch(/15–20 min/);
    expect(t).toMatch(/tela/);
    expect(t).toMatch(/postura del niño/i);
    expect(t).toMatch(/5 min/);
  });
  it('cuándo llamar y sin dar dosis', () => {
    expect(t).toMatch(/fiebre/);
    expect(t).toMatch(/urgencias|112/);
    expect(t).toMatch(/lo que te haya pautado tu médica/);
    expect(t).not.toMatch(/\d+\s?mg/);
  });
});

describe('mensajes cálidos', () => {
  it('un mensaje cada día, estable y sin culpa', () => {
    const seen = new Set<string>();
    for (let i = 0; i < 30; i++) {
      const d = addDays('2026-12-01', i);
      const m = dailyMessage(d);
      expect(m).toBe(dailyMessage(d));
      expect(m).not.toMatch(/deberías|tienes que|no has/i);
      seen.add(m);
    }
    expect(seen.size).toBeGreaterThan(5);
  });
  it('al volver tras días sin apuntar: los días vacíos no cuentan en contra', () => {
    expect(absenceMessage('2026-12-10', '2026-12-16')).toMatch(/los días vacíos no cuentan en contra/i);
    expect(absenceMessage('2026-12-14', '2026-12-16')).toBeNull();
    expect(absenceMessage(undefined, '2026-12-16')).toBeNull();
  });
});

import { describe, expect, it } from 'vitest';
import { dyspLevel, dyspareuniaNotice, ENERGY_LABEL, shouldStartPeriod, STRESS_LABEL } from '../src/logic/registro';
import type { DayLog } from '../src/types';

describe('regla en el registro marca el inicio del ciclo', () => {
  it('primer día con sangrado de verdad → inicio', () => {
    expect(shouldStartPeriod('2026-12-16', 'medio', undefined, ['2026-11-18'])).toBe(true);
    expect(shouldStartPeriod('2026-12-16', 'ligero', 'nada', [])).toBe(true);
  });
  it('manchado o nada no marcan inicio', () => {
    expect(shouldStartPeriod('2026-12-16', 'manchado', undefined, [])).toBe(false);
    expect(shouldStartPeriod('2026-12-16', 'nada', undefined, [])).toBe(false);
    expect(shouldStartPeriod('2026-12-16', undefined, undefined, [])).toBe(false);
  });
  it('si ayer ya sangraba o hay un inicio reciente, no repite', () => {
    expect(shouldStartPeriod('2026-12-16', 'medio', 'abundante', [])).toBe(false);
    expect(shouldStartPeriod('2026-12-16', 'medio', undefined, ['2026-12-12'])).toBe(false);
    expect(shouldStartPeriod('2026-12-16', 'medio', undefined, ['2026-12-16'])).toBe(false);
  });
});

describe('dolor en las relaciones', () => {
  it('lee el antiguo sí/no como nivel', () => {
    expect(dyspLevel({ date: 'x', dyspareunia: true })).toBe(2);
    expect(dyspLevel({ date: 'x', dyspareunia: false })).toBe(0);
    expect(dyspLevel({ date: 'x', dyspareuniaLevel: 3, dyspareunia: true })).toBe(3);
    expect(dyspLevel({ date: 'x' })).toBeUndefined();
  });
  const d = (date: string, lvl: number): DayLog => ({ date, dyspareuniaLevel: lvl });
  it('mensaje sereno si se repite (2 o más días con bastante dolor en 2 semanas)', () => {
    const msg = dyspareuniaNotice([d('2026-12-05', 2), d('2026-12-14', 3)], '2026-12-16');
    expect(msg).toMatch(/ginecología/);
    expect(msg).toMatch(/fisio de suelo pélvico/);
    expect(msg).toMatch(/tiene tratamiento/);
  });
  it('sin mensaje con un solo día, con poco dolor o fuera de las 2 semanas', () => {
    expect(dyspareuniaNotice([d('2026-12-14', 3)], '2026-12-16')).toBeNull();
    expect(dyspareuniaNotice([d('2026-12-10', 1), d('2026-12-14', 1)], '2026-12-16')).toBeNull();
    expect(dyspareuniaNotice([d('2026-11-20', 3), d('2026-12-14', 3)], '2026-12-16')).toBeNull();
  });
});

describe('etiquetas', () => {
  it('energía con palabras y estrés Poco/Algo/Mucho', () => {
    expect(ENERGY_LABEL[1]).toMatch(/poca/i);
    expect(ENERGY_LABEL[5]).toMatch(/mucha/i);
    expect(Object.values(STRESS_LABEL)).toEqual(['Poco', 'Algo', 'Mucho']);
  });
});

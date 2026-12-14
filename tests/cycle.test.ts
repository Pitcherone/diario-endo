import { describe, it, expect } from 'vitest';
import { cycleInfo } from '../src/logic/cycle';
import { DEFAULT_SETTINGS } from '../src/db';
import type { Settings } from '../src/types';

const s = (p: Partial<Settings>): Settings => ({ ...structuredClone(DEFAULT_SETTINGS), ...p });

describe('cycleInfo', () => {
  const base = s({ periodStarts: ['2026-11-29'], cycleLength: 28 });
  it('día 19 en lútea', () => {
    expect(cycleInfo('2026-12-17', base)).toMatchObject({ day: 19, phase: 'lutea' });
  });
  it('regla los primeros días', () => {
    expect(cycleInfo('2026-12-01', base).phase).toBe('regla');
  });
  it('ovulación en días 12-16 con ciclo de 28', () => {
    expect(cycleInfo('2026-12-12', base).phase).toBe('ovulacion'); // día 14
  });
  it('usa la última regla anterior a la fecha', () => {
    const t = s({ periodStarts: ['2026-11-29', '2026-12-26'], cycleLength: 28 });
    expect(cycleInfo('2026-12-27', t)).toMatchObject({ day: 2, phase: 'regla' });
  });
  it('sin reglas: desconocido', () => {
    expect(cycleInfo('2026-12-14', s({}))).toMatchObject({ day: null, phase: null });
  });
  it('modo hormonal desde la fecha indicada', () => {
    const t = s({ periodStarts: ['2027-01-20'], hormonalFrom: '2027-02-01' });
    expect(cycleInfo('2027-02-10', t).phase).toBe('hormonal');
  });
  it('fase fiv desde la estimulación', () => {
    const t = s({ periodStarts: ['2027-03-20'], hormonalFrom: '2027-02-01', ivfStimStart: '2027-04-01' });
    expect(cycleInfo('2027-04-03', t).phase).toBe('fiv');
  });
  it('cuenta atrás a la FIV', () => {
    expect(cycleInfo('2026-12-14', s({ ivfDate: '2027-05-01' })).daysToIvf).toBe(138);
  });
  it('ciclo muy pasado de fecha: día sigue contando pero sin fase inventada', () => {
    expect(cycleInfo('2027-02-02', base)).toMatchObject({ day: 66, phase: null });
  });
});

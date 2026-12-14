import { describe, it, expect } from 'vitest';
import { todayKey, addDays, diffDays } from '../src/logic/dates';

describe('dates', () => {
  it('todayKey usa hora local, también en cambio de hora', () => {
    expect(todayKey(new Date(2026, 2, 29, 0, 30))).toBe('2026-03-29');
  });
  it('diffDays cruza año', () => {
    expect(diffDays('2026-12-31', '2027-01-02')).toBe(2);
  });
  it('addDays cruza cambio de hora de marzo', () => {
    expect(addDays('2026-03-28', 2)).toBe('2026-03-30');
  });
});

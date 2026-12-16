import { describe, expect, it } from 'vitest';
import { agendaICS } from '../src/logic/fiv';
import { sessionFor, shortVersion } from '../src/logic/training';
import type { Workout } from '../src/types';

describe('revisión final', () => {
  it('una pauta sin fecha de fin se repite desde hoy', () => {
    const ics = agendaICS([{ id: 1, drug: 'X', dose: '1', route: 'oral', time: '08:00', start: '2026-12-01' }], [], '2026-12-16');
    expect(ics).toMatch(/DTSTART:20261216T080000/);
    expect(ics).toMatch(/RRULE:FREQ=DAILY;COUNT=60/);
  });
  it('una pauta con fin empieza hoy si ya había empezado', () => {
    const ics = agendaICS([{ id: 1, drug: 'X', dose: '1', route: 'oral', time: '08:00', start: '2026-12-01', end: '2026-12-20' }], [], '2026-12-16');
    expect(ics).toMatch(/DTSTART:20261216T080000/);
    expect(ics).toMatch(/UNTIL=20261220T235959/);
  });
  it('un "me dolió" baja el nivel una sola vez', () => {
    const w = (date: string, feeling: Workout['feeling'], level: number): Workout => ({ date, plannedType: 'fuerza_sup', done: true, feeling, minutes: 50, level });
    const ctx = (history: Workout[]) => ({ weekIndex: 0, history });
    expect(sessionFor('2026-12-14', ctx([w('2026-12-07', 'dolio', 4)])).level).toBe(3);
    expect(sessionFor('2026-12-14', ctx([w('2026-12-07', 'dolio', 4), w('2026-12-09', 'bien', 3)])).level).toBe(3);
  });
  it('la versión corta del paseo dice 12 min', () => {
    const s = shortVersion(sessionFor('2027-04-12', { weekIndex: 0, history: [], ivfPhase: 'estimulacion' }));
    expect(s.blocks.flatMap(b => b.items).find(i => i.exerciseId === 'caminata_suave')!.reps).toMatch(/12 min/);
  });
});

import { describe, it, expect } from 'vitest';
import { buildICS } from '../src/logic/ics';
import { DEFAULT_SETTINGS } from '../src/db';
import type { Med } from '../src/types';

const meds: Med[] = [
  { name: 'A', dose: '1', slot: 'desayuno', time: '11:00', active: true },
  { name: 'B', dose: '1', slot: 'desayuno', time: '11:00', active: true },
  { name: 'C', dose: '1', slot: 'comida', time: '14:30', active: true },
  { name: 'D', dose: '2', slot: 'cena', time: '21:00', active: true },
  { name: 'E', dose: '1', slot: 'demanda', time: '', active: true },
  { name: 'F', dose: '1', slot: 'cena', time: '21:00', active: false },
];

describe('calendario .ics', () => {
  const ics = buildICS(meds, DEFAULT_SETTINGS, new Date(2026, 11, 14));
  it('tiene 4 eventos: 3 franjas de suplementos + registro (sin entreno ni copia)', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(4);
    expect(ics.match(/RRULE:FREQ=DAILY/g)).toHaveLength(4);
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
  });
  it('usa horas locales y títulos discretos, sin nombres ni dosis', () => {
    expect(ics).toContain('DTSTART:20261214T110000');
    expect(ics).toContain('DTSTART:20261214T213000');
    expect(ics).toContain('SUMMARY:Mis suplementos (mañana)');
    expect(ics).not.toMatch(/SUMMARY:.*\bA\b/);
    expect(ics).not.toContain('A: 1');
    expect(ics).not.toMatch(/(SUMMARY|X-WR-CALNAME|DESCRIPTION):.*endo/i);
    expect(ics).toContain('BEGIN:VALARM');
  });
  it('sin suplementos activos solo queda el registro', () => {
    expect(buildICS([], DEFAULT_SETTINGS, new Date(2026, 11, 14)).match(/BEGIN:VEVENT/g)).toHaveLength(1);
  });
});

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
  it('tiene 6 eventos: 3 franjas + entreno + registro + copia', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)).toHaveLength(6);
    expect(ics.match(/RRULE:FREQ=DAILY/g)).toHaveLength(5);
    expect(ics).toContain('RRULE:FREQ=WEEKLY;BYDAY=SU');
    expect(ics.trimEnd().endsWith('END:VCALENDAR')).toBe(true);
  });
  it('usa horas locales y nombra los suplementos', () => {
    expect(ics).toContain('DTSTART:20261214T110000');
    expect(ics).toContain('DTSTART:20261214T171500');
    expect(ics).toContain('DTSTART:20261214T213000');
    expect(ics).toMatch(/SUMMARY:Suplementos desayuno: A\\, B/);
    expect(ics).not.toContain(' F');
    expect(ics).toContain('BEGIN:VALARM');
  });
  it('sin suplementos activos solo quedan 3 eventos', () => {
    expect(buildICS([], DEFAULT_SETTINGS, new Date(2026, 11, 14)).match(/BEGIN:VEVENT/g)).toHaveLength(3);
  });
});

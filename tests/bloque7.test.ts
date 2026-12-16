import { describe, expect, it } from 'vitest';
import { consultaReport, doubtFromMed } from '../src/logic/consulta';
import { DEFAULT_SETTINGS } from '../src/db';
import type { DayLog, Lab, Med, MedLog, Settings } from '../src/types';

const today = '2026-12-16';
const S = (p: Partial<Settings> = {}): Settings => ({ ...structuredClone(DEFAULT_SETTINGS), ...p });
const days: DayLog[] = [
  { date: '2026-12-01', pain: 7, bleeding: 'abundante', periodPain: 3 },
  { date: '2026-12-02', pain: 5, bleeding: 'medio', bowelPain: 2 },
  { date: '2026-12-10', pain: 2, dyspareuniaLevel: 2 },
  { date: '2026-08-01', pain: 9 }, // fuera de los 3 meses
];
const meds: Med[] = [
  { id: 1, name: 'Analgésico', dose: '1 comprimido', slot: 'demanda', time: '', active: true },
  { id: 2, name: 'Vitamina D', dose: '1 cápsula', slot: 'desayuno', time: '09:00', active: true },
  { id: 3, name: 'Omega 3', dose: '1', slot: 'cena', time: '21:00', active: true, pending: true },
];
const logs: MedLog[] = [
  { medId: 1, date: '2026-12-01', time: '10:00' }, { medId: 1, date: '2026-12-02', time: '' },
  { medId: 2, date: '2026-12-15', time: '09:00' }, { medId: 2, date: '2026-12-16', time: '09:00' },
];
const labs: Lab[] = [{ date: '2026-11-20', name: 'Vitamina D', value: 28, unit: 'ng/ml' }, { date: '2026-06-01', name: 'Vitamina D', value: 18, unit: 'ng/ml' }];
const r = consultaReport({ days, meds, logs, labs, s: S({ periodStarts: ['2026-11-03', '2026-12-01'], allergies: 'Penicilina', doubts: ['¿Puedo seguir con el omega 3?'] }), today });

describe('preparar la consulta', () => {
  it('dolor de los últimos 3 meses, sin datos antiguos', () => {
    expect(r).toMatch(/Dolor \(últimos 3 meses\)/);
    expect(r).toMatch(/máximo 7/);
    expect(r).toMatch(/2 días con dolor de 5 o más/);
  });
  it('regla: última, días y duración del ciclo', () => {
    expect(r).toMatch(/Última regla: 01\/12\/2026/);
    expect(r).toMatch(/28 días/);
    expect(r).toMatch(/2 días de regla/);
  });
  it('síntomas, incluido el dolor en las relaciones', () => {
    expect(r).toMatch(/Dolor con la regla.*1 día/);
    expect(r).toMatch(/Dolor al ir al baño.*1 día/);
    expect(r).toMatch(/Dolor en las relaciones.*1 día/);
  });
  it('tomas de analgésico con fechas, sin umbral ni juicio', () => {
    expect(r).toMatch(/Analgésico: 2 tomas en 30 días, última el 02\/12/);
    expect(r).toMatch(/01\/12 10:00/);
    expect(r).not.toMatch(/demasiad|excesiv|abuso/i);
  });
  it('suplementos con adherencia discreta y pendientes', () => {
    expect(r).toMatch(/Vitamina D \(1 cápsula\): apuntado 2 de los últimos 30 días/);
    expect(r).toMatch(/Omega 3.*pendiente de consultar/);
  });
  it('analíticas con fecha, la más reciente', () => {
    expect(r).toMatch(/Vitamina D: 28 ng\/ml \(20\/11\/2026\)/);
    expect(r).not.toMatch(/18 ng/);
  });
  it('alergias y dudas', () => {
    expect(r).toMatch(/Alergias: Penicilina/);
    expect(r).toMatch(/¿Puedo seguir con el omega 3\?/);
  });
  it('duda con un toque desde un suplemento pendiente', () => {
    expect(doubtFromMed(meds[2])).toBe('¿Sigo tomando Omega 3 (1)?');
  });
});

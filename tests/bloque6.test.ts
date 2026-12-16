import { describe, expect, it } from 'vitest';
import { agendaICS, alarmInfo, analgesicNotice, BETA_TEXT, MISSED_DOSE, medsForDate, phaseDay } from '../src/logic/fiv';
import { heroText, PHASE_LABEL } from '../src/logic/cycle';
import { sessionFor } from '../src/logic/training';
import { DEFAULT_SETTINGS, db, TABLES } from '../src/db';
import { exportAll } from '../src/logic/backup';
import type { IvfMed, Settings } from '../src/types';

const S = (p: Partial<Settings> = {}): Settings => ({ ...structuredClone(DEFAULT_SETTINGS), ...p });
const med = (p: Partial<IvfMed>): IvfMed => ({ drug: 'Fármaco X', dose: '150 UI', route: 'subcutánea', time: '20:00', start: '2027-04-10', ...p });

describe('fase de la FIV', () => {
  it('día de estimulación en la cabecera', () => {
    const s = S({ ivfPhase: 'estimulacion', ivfPhaseStart: '2027-04-10' });
    expect(phaseDay(s, '2027-04-12')).toBe(3);
    expect(heroText('2027-04-12', s).title).toBe('Día 3 de estimulación');
    expect(heroText('2027-04-12', s).ivf).toBeNull();
  });
  it('la ovulación y la fase lútea se muestran como estimación', () => {
    expect(PHASE_LABEL.ovulacion).toMatch(/estimad|estimación/i);
    expect(PHASE_LABEL.lutea).toMatch(/estimad|estimación/i);
  });
  it('entreno por fase: sin giros ni abdominales en estimulación, descanso en la punción', () => {
    const est = sessionFor('2027-04-12', { weekIndex: 3, history: [], ivfPhase: 'estimulacion' });
    const ids = est.blocks.flatMap(b => b.items.map(i => i.exerciseId));
    expect(ids.some(i => /rotacion|dead_bug|bird_dog|fitball|fuerza|remo|press/.test(i))).toBe(false);
    expect(est.tip).toMatch(/clínica/);
    expect(sessionFor('2027-04-12', { weekIndex: 3, history: [], ivfPhase: 'puncion' }).type).toBe('descanso');
    expect(sessionFor('2027-04-12', { weekIndex: 3, history: [], ivfPhase: 'transferencia' }).type).toBe('paseo');
    expect(sessionFor('2027-04-12', { weekIndex: 3, history: [], ivfPhase: 'preparacion' }).type).toBe('fuerza_sup');
  });
  it('aviso de analgésicos de la estimulación a la betaespera', () => {
    expect(analgesicNotice('estimulacion')).toMatch(/Antes de tomar un analgésico, consulta a tu clínica/);
    expect(analgesicNotice('betaespera')).toBeTruthy();
    expect(analgesicNotice('preparacion')).toBeNull();
    expect(analgesicNotice(undefined)).toBeNull();
  });
});

describe('pauta', () => {
  it('solo las tomas activas ese día, por hora', () => {
    const list = [med({ id: 1, time: '21:00' }), med({ id: 2, time: '08:00' }), med({ id: 3, start: '2027-04-15' }), med({ id: 4, end: '2027-04-11' })];
    expect(medsForDate(list, '2027-04-12').map(m => m.id)).toEqual([2, 1]);
  });
  it('si se salta una toma, llamar y no ponerse doble', () => {
    expect(MISSED_DOSE).toMatch(/llama a tu clínica/i);
    expect(MISSED_DOSE).toMatch(/No te pongas doble/);
  });
  it('la betaespera en calma', () => {
    expect(BETA_TEXT).toMatch(/Los síntomas en la betaespera no dicen si ha funcionado/);
  });
  it('alarma con los teléfonos de Ajustes', () => {
    const a = alarmInfo(S({ clinicPhone: '900 000 000' }));
    expect(a.clinicPhone).toBe('900 000 000');
    expect(a.today.length).toBeGreaterThan(2);
    expect(a.now.length).toBeGreaterThan(1);
  });
});

describe('agenda .ics discreta', () => {
  it('sin nombres de fármacos ni dosis, con fin de la pauta y citas sin nota', () => {
    const ics = agendaICS([med({ id: 1, end: '2027-04-18' }), med({ id: 2, trigger: true, start: '2027-04-19', end: '2027-04-19', time: '22:30' })],
      [{ id: 5, date: '2027-04-21', time: '09:15', what: 'Punción en la clínica', note: 'en ayunas' }]);
    expect(ics).not.toMatch(/Fármaco|150 UI|Punción|ayunas|FIV|fertil/i);
    expect(ics).toMatch(/SUMMARY:Tratamiento/);
    expect(ics).toMatch(/RRULE:FREQ=DAILY;UNTIL=20270418T235959/);
    expect(ics).toMatch(/DTSTART:20270419T223000/);
    expect(ics).toMatch(/SUMMARY:Cita/);
    expect(ics).toMatch(/DTSTART:20270421T091500/);
  });
});

describe('datos', () => {
  it('nuevas tablas en la base y en la copia', async () => {
    for (const t of ['ivfMeds', 'ivfDoses', 'appointments']) expect(TABLES).toContain(t);
    await db.ivfMeds.add(med({}));
    const json = JSON.parse(await (await exportAll()).text());
    expect(json.tables.ivfMeds.length).toBe(1);
  });
});

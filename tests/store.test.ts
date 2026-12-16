import { describe, it, expect, beforeEach } from 'vitest';
import { db, saveSettings } from '../src/db';
import { patchDay, toggleMedTaken, addMeal, sessionForDate, backupOverdue, markPeriod } from '../src/store';

describe('store', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });

  it('patchDay combina cambios sin perder campos', async () => {
    await patchDay('2026-12-14', { pain: 5 });
    await patchDay('2026-12-14', { mood: 3 });
    expect(await db.days.get('2026-12-14')).toEqual({ date: '2026-12-14', pain: 5, mood: 3 });
  });

  it('toggleMedTaken marca y desmarca la toma del día', async () => {
    const id = await db.meds.add({ name: 'X', dose: '1', slot: 'comida', time: '14:30', active: true });
    await toggleMedTaken(id, '2026-12-14', '14:35');
    expect(await db.medLogs.where('date').equals('2026-12-14').count()).toBe(1);
    await toggleMedTaken(id, '2026-12-14', '14:40');
    expect(await db.medLogs.count()).toBe(0);
  });

  it('addMeal calcula el plato', async () => {
    const id = await addMeal({ date: '2026-12-14', slot: 'comida', name: 'Pollo con arroz', items: [{ name: 'pollo', group: 'protein' }, { name: 'arroz', group: 'carb' }], nutrients: { kcal: 500, protein: 30, carbs: 50, fat: 10, fiber: 2, calcium: 20, iron: 1, folate: 10, omega3: 0 }, tags: [] });
    const m = await db.meals.get(id);
    expect(m!.plate.missing).toEqual(['grasa', 'verdura']);
  });

  it('sessionForDate pasa a suave con dolor ≥7 y respeta modo viaje', async () => {
    await saveSettings({ programStart: '2026-12-14' });
    expect((await sessionForDate('2026-12-14')).type).toBe('fuerza_sup'); // lunes
    await patchDay('2026-12-14', { pain: 8 });
    expect((await sessionForDate('2026-12-14')).type).toBe('suave');
    await patchDay('2026-12-14', { pain: 2, travelMode: true });
    expect((await sessionForDate('2026-12-14')).type).toBe('viaje');
  });

  it('backupOverdue: avisa a los 14 días, contando desde el primer dato si nunca hubo copia', async () => {
    expect(await backupOverdue('2026-12-14')).toBe(false);
    await patchDay('2026-12-01', { pain: 1 });
    expect(await backupOverdue('2026-12-14')).toBe(false);
    await patchDay('2026-11-25', { pain: 1 });
    expect(await backupOverdue('2026-12-14')).toBe(true);
    await saveSettings({ lastBackup: '2026-12-01' });
    expect(await backupOverdue('2026-12-14')).toBe(false);
    await saveSettings({ lastBackup: '2026-11-29' });
    expect(await backupOverdue('2026-12-14')).toBe(true);
  });

  it('markPeriod añade el inicio de regla una sola vez', async () => {
    await markPeriod('2026-12-24'); await markPeriod('2026-12-24');
    const s = await (await import('../src/db')).getSettings();
    expect(s.periodStarts).toEqual(['2026-12-24']);
  });
});

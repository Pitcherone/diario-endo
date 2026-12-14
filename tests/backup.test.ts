import { describe, it, expect, beforeEach } from 'vitest';
import { db, getSettings } from '../src/db';
import { exportAll, importAll, BackupError } from '../src/logic/backup';

describe('copia de seguridad', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });

  it('exportar → borrar → importar devuelve los mismos días', async () => {
    await db.days.bulkPut([{ date: '2026-12-01', pain: 4 }, { date: '2026-12-02', pain: 6, mood: 3 }]);
    await db.settings.put({ key: 'main', value: { cycleLength: 27 } } as any);
    const blob = await exportAll();
    await db.delete(); await db.open();
    expect(await db.days.count()).toBe(0);
    await importAll(blob, 'replace');
    expect(await db.days.orderBy('date').toArray()).toEqual([{ date: '2026-12-01', pain: 4 }, { date: '2026-12-02', pain: 6, mood: 3 }]);
    expect((await getSettings()).cycleLength).toBe(27);
  });

  it('rechaza una copia de otra app sin tocar los datos', async () => {
    await db.days.put({ date: '2026-12-01', pain: 4 });
    const bad = new Blob([JSON.stringify({ app: 'otra', version: 1, tables: { days: [] } })]);
    await expect(importAll(bad, 'replace')).rejects.toBeInstanceOf(BackupError);
    expect(await db.days.count()).toBe(1);
  });

  it('rechaza un archivo que no es JSON sin tocar los datos', async () => {
    await db.days.put({ date: '2026-12-01', pain: 4 });
    await expect(importAll(new Blob(['no es json{']), 'replace')).rejects.toBeInstanceOf(BackupError);
    await expect(importAll(new Blob([JSON.stringify({ app: 'diario-endo', version: 99, tables: {} })]), 'replace')).rejects.toBeInstanceOf(BackupError);
    expect(await db.days.count()).toBe(1);
  });

  it('merge conserva lo que había y combina ajustes', async () => {
    await db.days.put({ date: '2026-12-01', pain: 4 });
    await db.settings.put({ key: 'main', value: { geminiKey: 'k' } } as any);
    const seed = new Blob([JSON.stringify({ app: 'diario-endo', version: 1, tables: {
      meds: [{ name: 'Vitamina X', dose: '1', slot: 'comida', time: '14:30', active: true }],
      settings: [{ key: 'main', value: { periodStarts: ['2026-11-29'] } }],
    } })]);
    await importAll(seed, 'merge');
    expect(await db.days.count()).toBe(1);
    expect(await db.meds.count()).toBe(1);
    const s = await getSettings();
    expect(s.geminiKey).toBe('k');
    expect(s.periodStarts).toEqual(['2026-11-29']);
  });
});

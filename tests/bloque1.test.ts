import { describe, it, expect, beforeEach } from 'vitest';
import { db, getSettings, saveSettings } from '../src/db';
import { exportAll, importAll } from '../src/logic/backup';

describe('copias seguras', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });

  it('la copia no lleva las claves de la IA', async () => {
    await saveSettings({ geminiKey: 'AIzaSECRETA', openrouterKey: 'sk-or-SECRETA' });
    const text = await (await exportAll()).text();
    expect(text).not.toContain('SECRETA');
  });

  it('restaurar una copia conserva las claves que ya hay en el móvil', async () => {
    const blob = await exportAll();
    await saveSettings({ geminiKey: 'AIzaMIA' });
    await importAll(blob, 'replace');
    expect((await getSettings()).geminiKey).toBe('AIzaMIA');
  });

  it('cargar datos iniciales no pisa lo que ya hay', async () => {
    await db.meds.add({ id: 1, name: 'Lo mío', dose: '1', slot: 'comida', time: '14:00', active: true });
    const inicial = new Blob([JSON.stringify({ app: 'diario-endo', version: 1, tables: {
      meds: [{ id: 1, name: 'Inicial', dose: '1', slot: 'cena', time: '21:00', active: true }, { id: 2, name: 'Otra', dose: '1', slot: 'cena', time: '21:00', active: true }],
    } })]);
    await importAll(inicial, 'merge');
    expect((await db.meds.get(1))!.name).toBe('Lo mío');
    expect(await db.meds.count()).toBe(2);
  });
});

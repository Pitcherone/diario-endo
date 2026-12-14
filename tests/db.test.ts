import { describe, it, expect, beforeEach } from 'vitest';
import { db, getSettings, saveSettings } from '../src/db';

describe('db', () => {
  beforeEach(async () => { await db.delete(); await db.open(); });

  it('getSettings devuelve valores por defecto en DB vacía', async () => {
    const s = await getSettings();
    expect(s.suspects).toHaveLength(7);
    expect(s.suspects).toContain('pasta');
    expect(s.targets.protein).toEqual([65, 85]);
    expect(s.geminiModel).toBe('gemini-flash-latest');
    expect(s.periodStarts).toEqual([]);
  });

  it('saveSettings persiste cambios parciales', async () => {
    await saveSettings({ cycleLength: 27 });
    const s = await getSettings();
    expect(s.cycleLength).toBe(27);
    expect(s.suspects).toHaveLength(7);
  });
});

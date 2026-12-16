import { describe, it, expect } from 'vitest';
import { weekSummary } from '../src/logic/summary';
import { exerciseSteps } from '../src/logic/training';
import type { DayMarks } from '../src/logic/calendar';

const m = (p: Partial<DayMarks> = {}): DayMarks => ({ fuerza: false, otroEntreno: false, pasos: false, comida: false, cuidado: false, dolor: false, regla: false, ...p });

describe('resumen de la semana', () => {
  it('solo cuenta lo positivo', () => {
    const r = weekSummary([
      { date: '2026-12-14', marks: m({ fuerza: true, comida: true }), steps: 8000 },
      { date: '2026-12-15', marks: m({ otroEntreno: true, pasos: true }), steps: 6000 },
      { date: '2026-12-16', marks: m({ comida: true }) },
    ]);
    expect(r.lines).toEqual(['💪 2 entrenos', '🥗 2 días con comida completa', '👣 7.000 pasos de media']);
    expect(r.lines.join(' ')).not.toMatch(/(^|\s)0 |no has|falt/i);
    expect(r.gentle).toBeUndefined();
  });
  it('semana dura: frase amable y nada de reproches', () => {
    const r = weekSummary(['14', '15', '16'].map(d => ({ date: '2026-12-' + d, marks: m({ dolor: true }) })));
    expect(r.lines).toEqual([]);
    expect(r.gentle).toMatch(/descans|cuid/i);
  });
});

describe('cronómetro guiado', () => {
  it('series con descanso entre ellas', () => {
    expect(exerciseSteps({ exerciseId: 'x', sets: 2, reps: '10–12' }, 'fuerza_inf')).toEqual([
      { kind: 'work', label: 'Serie 1 de 2 · 10–12' },
      { kind: 'rest', label: 'Descansa', seconds: 60 },
      { kind: 'work', label: 'Serie 2 de 2 · 10–12' },
    ]);
  });
  it('ejercicios por tiempo cuentan atrás', () => {
    expect(exerciseSteps({ exerciseId: 'x', reps: '1–2 min' }, 'movilidad')).toEqual([{ kind: 'work', label: '1–2 min', seconds: 60 }]);
    expect(exerciseSteps({ exerciseId: 'x', reps: '20 min' }, 'caminata')[0].seconds).toBe(1200);
    expect(exerciseSteps({ exerciseId: 'x', reps: '100 m o 5 min' }, 'piscina')[0].seconds).toBe(300);
    expect(exerciseSteps({ exerciseId: 'x', sets: 3, reps: '30 s' }, 'movilidad')).toHaveLength(5);
  });
});

import { db } from '../src/db';
import { logExtraMed } from '../src/store';

describe('apuntar una medicación suelta', () => {
  it('crea la medicación a demanda una sola vez y apunta cada toma', async () => {
    await db.delete(); await db.open();
    await logExtraMed('Ibuprofeno 600', '2026-12-16', '10:00');
    await logExtraMed('  ibuprofeno 600 ', '2026-12-16', '18:00');
    const meds = await db.meds.toArray();
    expect(meds).toHaveLength(1);
    expect(meds[0]).toMatchObject({ name: 'Ibuprofeno 600', slot: 'demanda', active: true });
    expect((await db.medLogs.toArray()).map(l => l.time)).toEqual(['10:00', '18:00']);
  });
  it('no apunta nada sin nombre', async () => {
    await db.delete(); await db.open();
    await logExtraMed('   ', '2026-12-16', '10:00');
    expect(await db.medLogs.count()).toBe(0);
  });
});

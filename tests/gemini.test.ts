import { describe, it, expect } from 'vitest';
import { parseAnalysis, analyzePhoto, buildPrompt, AnalysisError, pickModel } from '../src/logic/gemini';

const good = {
  name: 'Ensalada de pollo', items: [{ name: 'pollo', grams: 120, group: 'protein' }, { name: 'lechuga', grams: 100, group: 'veg' }],
  nutrients: { kcal: 350, protein: 35, carbs: 10, fat: 15, fiber: 4, calcium: 60, iron: 2, folate: 80, omega3: 0.1 },
  tags: [], vegGrams: 100,
};

describe('gemini', () => {
  it('el prompt incluye los sospechosos y pide JSON', () => {
    const p = buildPrompt(['melón', 'pasta']);
    expect(p).toContain('melón');
    expect(p).toContain('pasta');
    expect(p).toMatch(/JSON/);
  });
  it('parseAnalysis acepta JSON dentro de bloque de código', () => {
    const a = parseAnalysis('```json\n' + JSON.stringify(good) + '\n```');
    expect(a.name).toBe('Ensalada de pollo');
    expect(a.nutrients.protein).toBe(35);
  });
  it('parseAnalysis rellena nutrientes que faltan con 0', () => {
    const a = parseAnalysis(JSON.stringify({ name: 'x', items: [] }));
    expect(a.nutrients.iron).toBe(0);
    expect(a.tags).toEqual([]);
  });
  it('parseAnalysis con basura lanza AnalysisError', () => {
    expect(() => parseAnalysis('no sé qué es esto')).toThrow(AnalysisError);
  });
  it('429 → mensaje de límite gratuito', async () => {
    const f = async () => new Response('{}', { status: 429 });
    await expect(analyzePhoto(new Blob(['x'], { type: 'image/jpeg' }), 'k', 'm', [], f as any)).rejects.toThrow('Has llegado al límite gratuito de hoy');
  });
  it('sin clave → mensaje claro sin llamar a la red', async () => {
    let called = false;
    const f = async () => { called = true; return new Response('{}'); };
    await expect(analyzePhoto(new Blob(['x']), '', 'm', [], f as any)).rejects.toThrow(/clave/);
    expect(called).toBe(false);
  });
  it('respuesta correcta → análisis', async () => {
    const body = { candidates: [{ content: { parts: [{ text: JSON.stringify(good) }] } }] };
    let url = '';
    const f = async (u: string) => { url = u; return new Response(JSON.stringify(body), { status: 200 }); };
    const a = await analyzePhoto(new Blob(['x'], { type: 'image/jpeg' }), 'KEY', 'gemini-flash-latest', ['pasta'], f as any);
    expect(a.name).toBe('Ensalada de pollo');
    expect(url).toContain('models/gemini-2.5-flash:generateContent');
  });
  it('sin conexión → mensaje claro', async () => {
    const f = async () => { throw new TypeError('Failed to fetch'); };
    await expect(analyzePhoto(new Blob(['x']), 'k', 'm', [], f as any)).rejects.toThrow(/conexión/);
  });
});

describe('modelo retirado (404)', () => {
  const okBody = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(good) }] } }] }), { status: 200 });
  const list = { models: [
    { name: 'models/gemini-2.0-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.5-flash', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.5-flash-image', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/gemini-3.8-pro', supportedGenerationMethods: ['generateContent'] },
    { name: 'models/text-embedding-004', supportedGenerationMethods: ['embedContent'] },
  ] };

  it('pickModel prefiere el alias flash-latest, luego el Flash estable más nuevo', () => {
    expect(pickModel(list.models)).toBe('gemini-3.5-flash');
    expect(pickModel([...list.models, { name: 'models/gemini-flash-latest', supportedGenerationMethods: ['generateContent'] }])).toBe('gemini-flash-latest');
    expect(pickModel([{ name: 'models/gemini-3.5-flash-lite', supportedGenerationMethods: ['generateContent'] }])).toBe('gemini-3.5-flash-lite');
    expect(pickModel([])).toBeNull();
  });

  it('con 404 busca otro modelo, reintenta y devuelve el modelo usado', async () => {
    const calls: string[] = [];
    const f = async (url: string) => {
      calls.push(url);
      if (url.includes('gemini-2.5-flash:')) return new Response('{}', { status: 404 });
      if (url.endsWith('/models?pageSize=1000')) return new Response(JSON.stringify(list), { status: 200 });
      return okBody();
    };
    const a = await analyzePhoto(new Blob(['x'], { type: 'image/jpeg' }), 'k', 'gemini-flash-latest', [], f as any);
    expect(a.name).toBe('Ensalada de pollo');
    expect(a.model).toBe('gemini-3.5-flash');
    expect(calls[2]).toContain('gemini-3.5-flash:generateContent');
  });

  it('si no hay modelo alternativo, mensaje claro', async () => {
    const f = async (url: string) => url.includes('/models?') ? new Response(JSON.stringify({ models: [] })) : new Response('{}', { status: 404 });
    await expect(analyzePhoto(new Blob(['x']), 'k', 'viejo', [], f as any)).rejects.toThrow(/modelo/);
  });
});

import { describe, it, expect } from 'vitest';
import { parseAnalysis, analyzePhoto, buildPrompt, AnalysisError, pickModel, rankModels, checkKey } from '../src/logic/gemini';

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
    await expect(analyzePhoto(new Blob(['x'], { type: 'image/jpeg' }), 'k', 'm', [], f as any)).rejects.toThrow(/cupo gratuito/);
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
    const a = await analyzePhoto(new Blob(['x'], { type: 'image/jpeg' }), 'KEY', 'gemini-2.5-flash', ['pasta'], f as any);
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
    const a = await analyzePhoto(new Blob(['x'], { type: 'image/jpeg' }), 'k', 'gemini-2.5-flash', [], f as any);
    expect(a.name).toBe('Ensalada de pollo');
    expect(a.model).toBe('gemini-3.5-flash');
    expect(calls[2]).toContain('gemini-3.5-flash:generateContent');
  });

  it('si no hay modelo alternativo, mensaje claro', async () => {
    const f = async (url: string) => url.includes('/models?') ? new Response(JSON.stringify({ models: [] })) : new Response('{}', { status: 404 });
    await expect(analyzePhoto(new Blob(['x']), 'k', 'viejo', [], f as any)).rejects.toThrow(/modelo/);
  });
});

describe('diagnóstico de la IA', () => {
  const okBody = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(good) }] } }] }), { status: 200 });
  const gen = (id: string) => ({ name: 'models/' + id, supportedGenerationMethods: ['generateContent'] });

  it('rankModels ordena candidatos: alias, Flash estables nuevos, preview, lite', () => {
    expect(rankModels([gen('gemini-3.5-flash-lite'), gen('gemini-3.0-flash'), gen('gemini-3.5-flash-preview-05'), gen('gemini-3.5-flash'), gen('gemini-flash-latest')]))
      .toEqual(['gemini-flash-latest', 'gemini-3.5-flash', 'gemini-3.0-flash', 'gemini-3.5-flash-preview-05', 'gemini-3.5-flash-lite']);
  });

  it('si el primer alternativo también da 404, prueba el siguiente', async () => {
    const f = async (url: string) => {
      if (url.endsWith('/models?pageSize=1000')) return new Response(JSON.stringify({ models: [gen('gemini-flash-latest'), gen('gemini-3.5-flash')] }));
      if (url.includes('gemini-3.5-flash:')) return okBody();
      return new Response(JSON.stringify({ error: { message: 'models/x is not found' } }), { status: 404 });
    };
    const a = await analyzePhoto(new Blob(['x']), 'k', 'gemini-2.5-flash', [], f as any);
    expect(a.model).toBe('gemini-3.5-flash');
  });

  it('el error final dice el modelo y el mensaje de Google', async () => {
    const f = async () => new Response(JSON.stringify({ error: { message: 'Internal problem XYZ' } }), { status: 500 });
    await expect(analyzePhoto(new Blob(['x']), 'k', 'gemini-9-flash', [], f as any, async () => {})).rejects.toThrow(/gemini-9-flash.*Internal problem XYZ/);
  });

  it('checkKey informa del modelo elegido o del problema', async () => {
    const ok = async () => new Response(JSON.stringify({ models: [gen('gemini-3.5-flash')] }));
    expect(await checkKey('k', ok as any)).toMatchObject({ ok: true, model: 'gemini-3.5-flash' });
    const bad = async () => new Response(JSON.stringify({ error: { message: 'API key not valid' } }), { status: 400 });
    expect(await checkKey('k', bad as any)).toMatchObject({ ok: false });
    expect((await checkKey('k', bad as any)).message).toMatch(/API key not valid/);
    expect((await checkKey('', ok as any)).ok).toBe(false);
  });
});

describe('Google saturado (503)', () => {
  const okBody = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(good) }] } }] }), { status: 200 });
  const gen = (id: string) => ({ name: 'models/' + id, supportedGenerationMethods: ['generateContent'] });
  const noSleep = async () => {};

  it('reintenta el mismo modelo tras un 503 y luego funciona', async () => {
    let n = 0;
    const f = async () => (++n === 1 ? new Response('{}', { status: 503 }) : okBody());
    const a = await analyzePhoto(new Blob(['x']), 'k', 'gemini-flash-latest', [], f as any, noSleep);
    expect(a.model).toBe('gemini-flash-latest');
    expect(n).toBe(2);
  });

  it('si sigue saturado, prueba otro modelo Flash (también lite)', async () => {
    const f = async (url: string) => {
      if (url.endsWith('/models?pageSize=1000')) return new Response(JSON.stringify({ models: [gen('gemini-flash-latest'), gen('gemini-3.5-flash-lite')] }));
      if (url.includes('gemini-3.5-flash-lite:')) return okBody();
      return new Response('{}', { status: 503 });
    };
    const a = await analyzePhoto(new Blob(['x']), 'k', 'gemini-flash-latest', [], f as any, noSleep);
    expect(a.model).toBe('gemini-3.5-flash-lite');
  });

  it('si todo está saturado, mensaje claro', async () => {
    const f = async (url: string) => url.endsWith('/models?pageSize=1000')
      ? new Response(JSON.stringify({ models: [gen('gemini-flash-latest')] }))
      : new Response(JSON.stringify({ error: { message: 'high demand' } }), { status: 503 });
    await expect(analyzePhoto(new Blob(['x']), 'k', 'gemini-flash-latest', [], f as any, noSleep)).rejects.toThrow(/saturad/);
  });
});

describe('Google no contesta', () => {
  const okBody = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(good) }] } }] }), { status: 200 });
  const gen = (id: string) => ({ name: 'models/' + id, supportedGenerationMethods: ['generateContent'] });
  const hang = (_url: string, init?: RequestInit) => new Promise<Response>((_, rej) => {
    init?.signal?.addEventListener('abort', () => rej(new DOMException('timeout', 'AbortError')));
  });

  it('corta una petición colgada y prueba otro modelo', async () => {
    const f = async (url: string, init?: RequestInit) => {
      if (url.endsWith('/models?pageSize=1000')) return new Response(JSON.stringify({ models: [gen('gemini-flash-latest'), gen('gemini-3.5-flash-lite')] }));
      if (url.includes('gemini-3.5-flash-lite:')) return okBody();
      return hang(url, init);
    };
    const a = await analyzePhoto(new Blob(['x']), 'k', 'gemini-flash-latest', [], f as any, async () => {}, { requestMs: 20, totalMs: 1000 });
    expect(a.model).toBe('gemini-3.5-flash-lite');
  });

  it('si todo se cuelga, termina con un mensaje claro dentro del tiempo total', async () => {
    const t0 = Date.now();
    await expect(analyzePhoto(new Blob(['x']), 'k', 'gemini-flash-latest', [], hang as any, async () => {}, { requestMs: 20, totalMs: 200 }))
      .rejects.toThrow(/tarda demasiado|saturada/);
    expect(Date.now() - t0).toBeLessThan(1000);
  });
});

describe('cupo agotado en un modelo (429)', () => {
  const okBody = () => new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify(good) }] } }] }), { status: 200 });
  const gen = (id: string) => ({ name: 'models/' + id, supportedGenerationMethods: ['generateContent'] });
  it('prueba otro modelo con su propio cupo, sin reintentar el agotado', async () => {
    const calls: string[] = [];
    const f = async (url: string) => {
      calls.push(url);
      if (url.endsWith('/models?pageSize=1000')) return new Response(JSON.stringify({ models: [gen('gemini-flash-latest'), gen('gemini-3.5-flash-lite')] }));
      if (url.includes('gemini-3.5-flash-lite:')) return okBody();
      return new Response('{}', { status: 429 });
    };
    const a = await analyzePhoto(new Blob(['x']), 'k', 'gemini-flash-latest', [], f as any, async () => {});
    expect(a.model).toBe('gemini-3.5-flash-lite');
    expect(calls.filter(u => u.includes('gemini-flash-latest:')).length).toBe(1);
  });
});

import { describe, it, expect } from 'vitest';
import { analyzeMeal, analyzeOpenRouter } from '../src/logic/ai';
import { AnalysisError } from '../src/logic/gemini';
import { DEFAULT_SETTINGS } from '../src/db';

const good = { name: 'Tortilla', items: [{ name: 'huevo', grams: 100, group: 'protein' }], nutrients: { kcal: 200, protein: 13, carbs: 1, fat: 15, fiber: 0, calcium: 50, iron: 2, folate: 40, omega3: 0 }, tags: [] };
const orOk = () => new Response(JSON.stringify({ choices: [{ message: { content: '```json\n' + JSON.stringify(good) + '\n```' } }] }), { status: 200 });
const blob = new Blob(['x'], { type: 'image/jpeg' });
const noSleep = async () => {};

describe('OpenRouter', () => {
  it('envía la foto al router gratuito y lee la respuesta', async () => {
    let req: any;
    const f = async (url: string, init: any) => { req = { url, init }; return orOk(); };
    const a = await analyzeOpenRouter(blob, 'sk-or-x', ['pasta'], f as any);
    expect(a.name).toBe('Tortilla');
    expect(a.model).toBe('openrouter/free');
    expect(req.url).toBe('https://openrouter.ai/api/v1/chat/completions');
    expect(req.init.headers.Authorization).toBe('Bearer sk-or-x');
    const body = JSON.parse(req.init.body);
    expect(body.model).toBe('openrouter/free');
    expect(body.messages[0].content[1].image_url.url).toMatch(/^data:image\/jpeg;base64,/);
  });
  it('clave mala y límite dan mensajes claros', async () => {
    await expect(analyzeOpenRouter(blob, 'k', [], (async () => new Response('{}', { status: 401 })) as any)).rejects.toThrow(/OpenRouter.*clave/);
    await expect(analyzeOpenRouter(blob, 'k', [], (async () => new Response('{}', { status: 429 })) as any)).rejects.toThrow(/OpenRouter.*límite/);
  });
});

describe('analyzeMeal: Gemini y, si falla, OpenRouter', () => {
  it('si Gemini falla y hay clave de OpenRouter, no la usa sin preguntar: ofrece probarla', async () => {
    const calls: string[] = [];
    const f = async (url: string) => { calls.push(url); return url.includes('openrouter.ai') ? orOk() : new Response('{}', { status: 429 }); };
    const s = { ...DEFAULT_SETTINGS, geminiKey: 'g', openrouterKey: 'o' };
    const err = await analyzeMeal(blob, s, f as any, noSleep).catch(e => e);
    expect(err).toBeInstanceOf(AnalysisError);
    expect(err.offerOpenRouter).toBe(true);
    expect(calls.some(u => u.includes('openrouter.ai'))).toBe(false);
  });
  it('con su permiso, usa OpenRouter', async () => {
    const f = async (url: string) => url.includes('openrouter.ai') ? orOk() : new Response('{}', { status: 429 });
    const s = { ...DEFAULT_SETTINGS, geminiKey: 'g', openrouterKey: 'o' };
    const a = await analyzeMeal(blob, s, f as any, noSleep, [], '', { provider: 'openrouter' });
    expect(a.model).toBe('openrouter/free');
  });
  it('solo OpenRouter si no hay clave de Gemini', async () => {
    const calls: string[] = [];
    const f = async (url: string) => { calls.push(url); return orOk(); };
    await analyzeMeal(blob, { ...DEFAULT_SETTINGS, openrouterKey: 'o' }, f as any, noSleep);
    expect(calls.every(u => u.includes('openrouter.ai'))).toBe(true);
  });
  it('si falla OpenRouter con permiso, lo dice', async () => {
    const f = async () => new Response('{}', { status: 429 });
    await expect(analyzeMeal(blob, { ...DEFAULT_SETTINGS, geminiKey: 'g', openrouterKey: 'o' }, f as any, noSleep, [], '', { provider: 'openrouter' })).rejects.toBeInstanceOf(AnalysisError);
  });
  it('sin ninguna clave pide ponerla', async () => {
    await expect(analyzeMeal(blob, DEFAULT_SETTINGS, (async () => orOk()) as any, noSleep)).rejects.toBeInstanceOf(AnalysisError);
  });
});

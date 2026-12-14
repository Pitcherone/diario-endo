import { describe, it, expect } from 'vitest';
import { buildPrompt, parseAnalysis } from '../src/logic/gemini';
import { plateCheck } from '../src/logic/nutrition';
import { analyzeMeal } from '../src/logic/ai';
import { DEFAULT_SETTINGS } from '../src/db';

describe('prompt mejorado', () => {
  const p = buildPrompt({ suspects: ['pasta'] });
  it('legumbres como grupo propio', () => expect(p).toMatch(/legume = legumbres/));
  it('pide estimar la grasa oculta', () => expect(p).toMatch(/aceite.*aunque no se vea/));
  it('contexto español', () => expect(p).toMatch(/España/));
  it('permite preguntar dudas', () => expect(p).toMatch(/"questions"/));
  it('pide comentario pensando en la endometriosis, sin consejo médico', () => {
    expect(p).toMatch(/"endoComment"/);
    expect(p).toMatch(/endometriosis/);
    expect(p).toMatch(/no des consejo médico/i);
  });
  it('incluye las respuestas de la usuaria si las hay', () => {
    const q = buildPrompt({ suspects: [], answers: [{ q: '¿Lleva aceite?', a: 'Una cucharada' }] });
    expect(q).toContain('¿Lleva aceite?');
    expect(q).toContain('Una cucharada');
    expect(q).toMatch(/no repitas esas preguntas/i);
  });
  it('sigue aceptando solo la lista de sospechosos', () => expect(buildPrompt(['melón'])).toContain('melón'));
});

describe('respuesta con preguntas y comentario', () => {
  it('parseAnalysis lee questions (máx. 3) y endoComment', () => {
    const a = parseAnalysis(JSON.stringify({ name: 'x', items: [], questions: ['a', 'b', 'c', 'd', 5], endoComment: 'Buen omega-3.' }));
    expect(a.questions).toEqual(['a', 'b', 'c']);
    expect(a.endoComment).toBe('Buen omega-3.');
  });
});

describe('legumbres en el plato', () => {
  it('cuentan como hidrato y proteína', () => {
    const pl = plateCheck([{ name: 'lentejas', group: 'legume' }, { name: 'aceite', group: 'fat' }, { name: 'zanahoria', group: 'veg' }]);
    expect(pl.carb).toBe(true);
    expect(pl.protein).toBe(true);
    expect(pl.missing).toEqual([]);
  });
});

describe('las respuestas llegan a la IA', () => {
  it('analyzeMeal manda las respuestas en el prompt', async () => {
    let sent = '';
    const f = async (_u: string, init: any) => {
      sent = init.body;
      return new Response(JSON.stringify({ candidates: [{ content: { parts: [{ text: JSON.stringify({ name: 'x', items: [] }) }] } }] }));
    };
    await analyzeMeal(new Blob(['x']), { ...DEFAULT_SETTINGS, geminiKey: 'k' }, f as any, async () => {}, [{ q: '¿Frito?', a: 'A la plancha' }]);
    expect(sent).toContain('A la plancha');
  });
});

import type { Settings } from '../types';
import { analyzePhoto, AnalysisError, buildPrompt, parseAnalysis, toBase64, type Answer, type MealAnalysis, type PromptInput } from './gemini';

const OR_URL = 'https://openrouter.ai/api/v1/chat/completions';
export const OR_MODEL = 'openrouter/free';

/** Análisis con OpenRouter: su router gratuito elige un modelo que entienda fotos. */
export async function analyzeOpenRouter(blob: Blob | null, key: string, suspects: string[] | PromptInput, fetchImpl: typeof fetch = fetch, timeoutMs = 40000): Promise<MealAnalysis> {
  const body = {
    model: OR_MODEL,
    messages: [{ role: 'user', content: [
      { type: 'text', text: buildPrompt(suspects) },
      ...(blob ? [{ type: 'image_url', image_url: { url: `data:${blob.type || 'image/jpeg'};base64,${await toBase64(blob)}` } }] : []),
    ] }],
  };
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), timeoutMs);
  let res: Response;
  try {
    res = await fetchImpl(OR_URL, {
      method: 'POST', signal: ctrl.signal,
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}`, 'X-Title': 'Diario Endo' },
      body: JSON.stringify(body),
    });
  } catch {
    throw new AnalysisError(ctrl.signal.aborted ? 'OpenRouter tarda demasiado en contestar.' : 'Sin conexión con OpenRouter.');
  } finally { clearTimeout(t); }
  if (res.status === 401 || res.status === 403) throw new AnalysisError('OpenRouter rechaza la clave. Revísala en Más → Ajustes.');
  if (res.status === 429) throw new AnalysisError('OpenRouter: has llegado al límite gratuito de hoy.');
  if (res.status === 402) throw new AnalysisError('OpenRouter pide saldo para este uso; los modelos gratuitos no están disponibles ahora.');
  if (!res.ok) throw new AnalysisError(`OpenRouter no ha respondido (error ${res.status}).`);
  const data = await res.json().catch(() => null);
  const content = data?.choices?.[0]?.message?.content;
  const text = typeof content === 'string' ? content : Array.isArray(content) ? content.map((p: any) => p?.text ?? '').join('') : '';
  return { ...parseAnalysis(text), model: OR_MODEL };
}

/** Gemini; si falla y hay clave de OpenRouter, se ofrece probarlo (no se envía la foto sin permiso). */
export async function analyzeMeal(blob: Blob | null, s: Settings, fetchImpl: typeof fetch = fetch,
  sleep?: (ms: number) => Promise<void>, answers: Answer[] = [], description = '',
  opts: { provider?: 'auto' | 'openrouter' } = {}): Promise<MealAnalysis> {
  const input: PromptInput = { suspects: s.suspects, answers, description, photo: !!blob };
  const g = s.geminiKey?.trim(), o = s.openrouterKey?.trim();
  if (!g && !o) throw new AnalysisError('Falta la clave de la IA. Ponla en Más → Ajustes (Google Gemini u OpenRouter).');
  if (!g || opts.provider === 'openrouter') {
    if (!o) throw new AnalysisError('Falta la clave de OpenRouter. Ponla en Más → Ajustes.');
    return analyzeOpenRouter(blob, o, input, fetchImpl);
  }
  try {
    return await analyzePhoto(blob, g, s.geminiModel, input, fetchImpl, sleep, o ? { requestMs: 20000, totalMs: 30000 } : undefined);
  } catch (err) {
    if (!o || !(err instanceof AnalysisError) || /Sin conexión/.test(err.message)) throw err;
    const offer = new AnalysisError(`${err.message}\nPuedes probar con la IA de reserva (OpenRouter). Ojo: sus modelos gratuitos pueden guardar la foto y usarla para entrenar.`);
    offer.offerOpenRouter = true;
    throw offer;
  }
}

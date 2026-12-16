import type { MealItem, Nutrients } from '../types';
import { EMPTY_NUTRIENTS } from './nutrition';

export interface MealAnalysis {
  name: string; items: MealItem[]; nutrients: Nutrients; tags: string[];
  vegGrams?: number; coffeeMl?: number; flaxGrams?: number; notes?: string;
  questions?: string[];
  endoComment?: string;
  /** Modelo que respondió (cambia si el configurado se retiró). */
  model?: string;
}

export class AnalysisError extends Error {
  /** Google ha fallado y hay clave de OpenRouter: se puede probar con permiso de la usuaria. */
  offerOpenRouter?: boolean;
}

export interface Answer { q: string; a: string }
export interface PromptInput { suspects: string[]; answers?: Answer[]; description?: string; photo?: boolean }

export function buildPrompt(input: string[] | PromptInput): string {
  const { suspects, answers = [], description = '', photo = true } = Array.isArray(input) ? { suspects: input } as PromptInput : input;
  const answered = answers.filter(x => x.a.trim());
  return `Eres un asistente de nutrición. ${photo ? 'Analiza la foto de esta comida.' : 'No hay foto: estima la comida solo con la descripción de la usuaria.'} Es comida casera o de bar de España (por ejemplo tortilla de patata, legumbres, cocido, tostadas con tomate y aceite, ensaladas, guisos, pescado a la plancha): usa raciones y recetas típicas españolas para una mujer adulta.
Para el tamaño usa las referencias que se vean: un plato llano español mide unos 26 cm, un plato hondo unos 22 cm, un tenedor unos 20 cm, una cuchara sopera unos 17 cm, un vaso unos 200-250 ml, una mano adulta unos 18 cm. Fíjate en cuánto del plato ocupa la comida y en la altura. Si no hay ninguna referencia clara de tamaño, pregunta por la cantidad (por ejemplo si es un plato normal, pequeño o grande).
${description.trim() ? `La usuaria describe la comida así: «${description.trim()}». Tenlo muy en cuenta.
` : ''}Si la usuaria habla de medidas caseras, pásalas a gramos: 1 cucharada sopera de aceite ≈ 10 g, de azúcar ≈ 12 g, de miel ≈ 20 g, otras cucharadas ≈ 15 g; 1 cucharadita ≈ 4-5 g; 1 chorrito de aceite ≈ 5 g; 1 vaso o taza ≈ 200 ml; 1 puñado de frutos secos ≈ 30 g; 1 rebanada de pan ≈ 30 g.
Estima también la grasa oculta: el aceite de oliva de cocinar, freír o aliñar aunque no se vea, y ponlo como ingrediente aparte con sus gramos.
Si algo importante no se ve claro (cómo está cocinado, si lleva aceite o salsa, el tamaño de la ración, qué es un ingrediente), haz como mucho 3 preguntas cortas en "questions" y da igualmente tu mejor estimación. Si está claro, deja "questions" vacío. No te inventes ingredientes que no se ven.
Añade "endoComment": una o dos frases breves y cálidas sobre este plato pensando en alguien con endometriosis que se prepara para una FIV y busca una alimentación antiinflamatoria. Empieza por lo positivo del plato (verdura, fibra, legumbres, pescado, aceite de oliva, frutos secos…). Si hay algo que conviene moderar (fritos, ultraprocesados, azúcar, bollería, harinas refinadas, mucha carne roja o procesada), sugiérelo en positivo, como una idea para otra vez; no uses palabras como «malo», «prohibido» o «error», ni hagas sentir culpa. No hables de calorías ni de peso. Avisa con suavidad solo si ves alcohol, pescado grande con mucho mercurio (pez espada, atún rojo, tiburón o cazón, lucio) o algo crudo o poco hecho (carne, pescado sin congelar antes, huevo crudo, leche o queso sin pasteurizar). No hables de medicación, suplementos ni dosis. No des consejo médico ni hables de curar nada.
Responde SOLO con JSON válido con esta forma exacta:
{"name": "nombre corto del plato en español",
 "items": [{"name": "ingrediente", "grams": número, "group": "carb|legume|protein|fat|veg|fruit|dairy|other"}],
 "nutrients": {"kcal": n, "protein": g, "carbs": g, "fat": g, "fiber": g, "calcium": mg, "iron": mg, "folate": µg, "omega3": g},
 "tags": [lista con los alimentos de esta lista que aparezcan en el plato: ${JSON.stringify(suspects)}],
 "vegGrams": gramos de verdura, "coffeeMl": ml de café si hay, "flaxGrams": gramos de semillas de lino si hay,
 "questions": ["pregunta corta", ...],
 "endoComment": "comentario breve",
 "notes": "una frase breve si algo es dudoso"}
Grupos: carb = cereales, pan, pasta, arroz, patata; legume = legumbres (lentejas, garbanzos, alubias, guisantes, soja), que cuentan como hidrato y proteína; protein = carne, pescado, huevo, tofu; dairy = leche, yogur, queso, kéfir; fat = aceite, aguacate, frutos secos, semillas; veg = verduras y hortalizas; fruit = fruta.${answered.length ? `
La usuaria ha respondido a tus preguntas; úsalo para ajustar la estimación y no repitas esas preguntas:
${answered.map(x => `- ${x.q} → ${x.a}`).join('\n')}` : ''}
No incluyas texto fuera del JSON.`;
}

const num = (v: unknown) => (typeof v === 'number' && isFinite(v) ? v : Number(v) || 0);

export function parseAnalysis(text: string): MealAnalysis {
  const cleaned = text.replace(/^[\s\S]*?```(?:json)?\s*/i, m => (m.includes('```') ? '' : m)).replace(/```[\s\S]*$/, '').trim();
  let raw: any;
  try { raw = JSON.parse(cleaned); } catch {
    const m = text.match(/\{[\s\S]*\}/);
    try { raw = m ? JSON.parse(m[0]) : null; } catch { raw = null; }
  }
  if (!raw || typeof raw !== 'object' || typeof raw.name !== 'string') throw new AnalysisError('No he podido entender la respuesta de la IA. Apúntalo a mano.');
  const n = raw.nutrients ?? {};
  const nutrients = Object.fromEntries(Object.keys(EMPTY_NUTRIENTS).map(k => [k, num(n[k])])) as unknown as Nutrients;
  return {
    name: raw.name,
    items: Array.isArray(raw.items) ? raw.items.filter((i: any) => i && typeof i.name === 'string').map((i: any) => ({ name: i.name, grams: i.grams != null ? num(i.grams) : undefined, group: i.group })) : [],
    nutrients,
    tags: Array.isArray(raw.tags) ? raw.tags.filter((t: unknown) => typeof t === 'string') : [],
    vegGrams: raw.vegGrams != null ? num(raw.vegGrams) : undefined,
    coffeeMl: raw.coffeeMl != null ? num(raw.coffeeMl) : undefined,
    flaxGrams: raw.flaxGrams != null ? num(raw.flaxGrams) : undefined,
    notes: typeof raw.notes === 'string' ? raw.notes : undefined,
    questions: Array.isArray(raw.questions) ? raw.questions.filter((q: unknown) => typeof q === 'string' && q.trim()).slice(0, 3) : [],
    endoComment: typeof raw.endoComment === 'string' && raw.endoComment.trim() ? raw.endoComment.trim() : undefined,
  };
}

export async function toBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < buf.length; i += 0x8000) s += String.fromCharCode(...buf.subarray(i, i + 0x8000));
  return btoa(s);
}

const API = 'https://generativelanguage.googleapis.com/v1beta';

interface ModelInfo { name: string; supportedGenerationMethods?: string[] }

/** Ordena los modelos Flash útiles de la lista de Google: alias "latest", Flash estables más nuevos, preview y por último "lite". */
export function rankModels(models: ModelInfo[]): string[] {
  const ids = models
    .filter(m => m.supportedGenerationMethods?.includes('generateContent'))
    .map(m => m.name.replace(/^models\//, ''))
    .filter(id => id.startsWith('gemini') && id.includes('flash') && !/image|tts|audio|live|thinking|exp|embed/.test(id));
  const ver = (id: string) => Number(id.match(/gemini-(\d+(?:\.\d+)?)/)?.[1] ?? 0);
  const rank = (id: string) => (id === 'gemini-flash-latest' ? -1 : 0) + (id.includes('lite') ? 2 : 0) + (/preview/.test(id) ? 1 : 0);
  return ids
    .filter(id => id === 'gemini-flash-latest' || /gemini-\d/.test(id))
    .sort((a, b) => rank(a) - rank(b) || ver(b) - ver(a) || a.length - b.length);
}

export function pickModel(models: ModelInfo[]): string | null {
  return rankModels(models)[0] ?? null;
}

/** Hace una petición con límite de tiempo; si Google no contesta a tiempo devuelve un 504 "de mentira" para tratarlo como saturado. */
async function timed(url: string, init: RequestInit, ms: number, fetchImpl: typeof fetch): Promise<Response> {
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), Math.max(1, ms));
  try {
    return await fetchImpl(url, { ...init, signal: ctrl.signal });
  } catch (e) {
    if (ctrl.signal.aborted) return new Response(JSON.stringify({ error: { message: 'Google no ha contestado a tiempo' } }), { status: 504 });
    throw new AnalysisError('Sin conexión. Guarda la comida a mano o inténtalo más tarde.');
  } finally { clearTimeout(t); }
}

async function googleMessage(res: Response): Promise<string> {
  try {
    const d = await res.clone().json();
    return String(d?.error?.message ?? '').slice(0, 200);
  } catch { return ''; }
}

async function listModels(key: string, fetchImpl: typeof fetch, ms = 15000): Promise<{ ids: string[]; status: number; message: string }> {
  try {
    const res = await timed(`${API}/models?pageSize=1000`, { headers: { 'x-goog-api-key': key } }, ms, fetchImpl);
    if (!res.ok) return { ids: [], status: res.status, message: await googleMessage(res) };
    const data = await res.json();
    return { ids: rankModels(Array.isArray(data?.models) ? data.models : []), status: 200, message: '' };
  } catch { return { ids: [], status: 0, message: 'sin conexión' }; }
}

const quota = () => new AnalysisError('Google dice que se ha agotado el cupo gratuito (en todos los modelos que he probado). Suele reiniciarse a las 9:00 (hora de España). Mientras, usa un favorito o apúntalo a mano.');

async function saturated(res: Response, model: string): Promise<AnalysisError> {
  const m = await googleMessage(res);
  return new AnalysisError(`La IA de Google está saturada ahora mismo (error ${res.status} con ${model}${m ? ': ' + m : ''}). Inténtalo en unos minutos o apúntalo a mano.`);
}

/** Comprueba la clave y dice qué modelo se usaría. */
export async function checkKey(key: string, fetchImpl: typeof fetch = fetch): Promise<{ ok: boolean; message: string; model?: string }> {
  if (!key) return { ok: false, message: 'No hay clave puesta.' };
  const r = await listModels(key, fetchImpl);
  if (r.status === 0) return { ok: false, message: 'Sin conexión con Google.' };
  if (r.status !== 200) return { ok: false, message: `Google rechaza la clave (error ${r.status}${r.message ? ': ' + r.message : ''}).` };
  if (!r.ids.length) return { ok: false, message: 'La clave funciona, pero Google no ofrece ningún modelo Flash para fotos.' };
  return { ok: true, model: r.ids[0], message: `La clave funciona. Modelo disponible: ${r.ids[0]}.` };
}

export async function analyzePhoto(blob: Blob | null, key: string, model: string, suspects: string[] | PromptInput, fetchImpl: typeof fetch = fetch,
  sleep: (ms: number) => Promise<void> = ms => new Promise(r => setTimeout(r, ms)),
  limits: { requestMs: number; totalMs: number } = { requestMs: 25000, totalMs: 60000 }): Promise<MealAnalysis> {
  if (!key) throw new AnalysisError('Falta la clave de la IA de Google. Ponla en Más → Ajustes.');
  const body = {
    contents: [{ parts: [{ text: buildPrompt(suspects) }, ...(blob ? [{ inline_data: { mime_type: blob.type || 'image/jpeg', data: await toBase64(blob) } }] : [])] }],
    generationConfig: { responseMimeType: 'application/json', temperature: 0.2 },
  };
  const busy = (st: number) => st === 500 || st === 502 || st === 503 || st === 504;
  const deadline = Date.now() + limits.totalMs;
  const left = () => deadline - Date.now();
  const tooSlow = () => new AnalysisError('La IA de Google tarda demasiado en contestar. Inténtalo en unos minutos o apúntalo a mano.');
  const post = async (m: string) => {
    if (left() <= 0) throw tooSlow();
    return timed(`${API}/models/${encodeURIComponent(m)}:generateContent`, {
      method: 'POST', headers: { 'Content-Type': 'application/json', 'x-goog-api-key': key }, body: JSON.stringify(body),
    }, Math.min(limits.requestMs, left()), fetchImpl);
  };
  let used = model;
  let res = await post(used);
  if (busy(res.status)) {
    // Google saturado: esperamos un poco y reintentamos el mismo modelo una vez.
    await sleep(2000);
    res = await post(used);
  }
  if (res.status === 404 || res.status === 429 || busy(res.status)) {
    // Modelo retirado o saturado: probamos hasta 3 Flash más (incluidos los "lite", que suelen estar menos cargados).
    const tried = new Set([used]);
    if (left() <= 0) throw tooSlow();
    const alts = (await listModels(key, fetchImpl, Math.min(15000, left()))).ids.filter(id => !tried.has(id)).slice(0, 3);
    if (!alts.length) {
      if (res.status === 429) throw quota();
      if (busy(res.status)) throw await saturated(res, used);
      throw new AnalysisError(`El modelo de IA "${used}" no responde y Google no ofrece otro. Prueba "Probar la clave" en Más → Ajustes.`);
    }
    for (const alt of alts) {
      used = alt;
      res = await post(used);
      if (res.status !== 404 && res.status !== 429 && !busy(res.status)) break;
    }
    if (busy(res.status)) throw await saturated(res, used);
  }
  if (res.status === 429) throw quota();
  if (res.status === 400 || res.status === 401 || res.status === 403) {
    const m = await googleMessage(res);
    throw new AnalysisError(`Google rechaza la petición (error ${res.status}${m ? ': ' + m : ''}). Revisa la clave en Más → Ajustes.`);
  }
  if (!res.ok) {
    const m = await googleMessage(res);
    throw new AnalysisError(`La IA no ha respondido (error ${res.status} con ${used}${m ? ': ' + m : ''}). Apúntalo a mano.`);
  }
  const data = await res.json().catch(() => null);
  const text = data?.candidates?.[0]?.content?.parts?.map((p: any) => p.text ?? '').join('') ?? '';
  return { ...parseAnalysis(text), model: used };
}

/** Reduce la foto a ~1024 px para gastar menos datos y cupo. Solo en navegador. */
export async function shrinkImage(file: Blob, max = 1024): Promise<Blob> {
  if (typeof createImageBitmap === 'undefined') return file;
  const bmp = await createImageBitmap(file);
  const scale = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bmp.width * scale); canvas.height = Math.round(bmp.height * scale);
  canvas.getContext('2d')!.drawImage(bmp, 0, 0, canvas.width, canvas.height);
  return await new Promise(r => canvas.toBlob(b => r(b ?? file), 'image/jpeg', 0.8));
}

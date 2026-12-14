import { useEffect, useRef, useState } from 'preact/hooks';
import { db, getSettings, saveSettings } from '../db';
import { addMeal, useLive } from '../store';
import { shrinkImage, AnalysisError } from '../logic/gemini';
import { analyzeMeal, OR_MODEL } from '../logic/ai';
import { dailySummary, EMPTY_NUTRIENTS, plateCheck, scalePortion } from '../logic/nutrition';
import { todayKey } from '../logic/dates';
import { Bar, Card, Chips, MultiChips, NumField } from '../components';
import type { MealItem, MealSlot, Nutrients } from '../types';

const PORTIONS: [number, string][] = [[0.5, 'Mitad'], [0.75, 'Algo menos'], [1.25, 'Algo más'], [1.5, 'Mucho más']];

const SLOTS = ['almuerzo', 'comida', 'merienda', 'cena'] as const;
const SLOT_LABEL = { almuerzo: 'Almuerzo', comida: 'Comida', merienda: 'Merienda', cena: 'Cena' };
const GROUPS = { carb: 'Hidrato', legume: 'Legumbre', protein: 'Proteína', dairy: 'Lácteo', fat: 'Grasa', veg: 'Verdura', fruit: 'Fruta', other: 'Otro' };
const NUTRIENT_FIELDS: [keyof Nutrients, string, string][] = [
  ['kcal', 'Calorías', 'kcal'], ['protein', 'Proteína', 'g'], ['carbs', 'Hidratos', 'g'], ['fat', 'Grasa', 'g'],
  ['fiber', 'Fibra', 'g'], ['calcium', 'Calcio', 'mg'], ['iron', 'Hierro', 'mg'],
];

function slotByHour(): MealSlot {
  const h = new Date().getHours();
  return h < 13 ? 'almuerzo' : h < 17 ? 'comida' : h < 20 ? 'merienda' : 'cena';
}

interface Draft {
  name: string; items: MealItem[]; nutrients: Nutrients; tags: string[];
  vegGrams?: number; coffeeMl?: number; flaxGrams?: number; endoComment?: string;
}
const emptyDraft = (): Draft => ({ name: '', items: [], nutrients: { ...EMPTY_NUTRIENTS }, tags: [] });

export function Comida({ initialSlot }: { initialSlot?: MealSlot }) {
  const today = todayKey();
  const [slot, setSlot] = useState<MealSlot>(initialSlot ?? slotByHour());
  const [photo, setPhoto] = useState<Blob | null>(null);
  const [preview, setPreview] = useState('');
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState('');
  const [draft, setDraft] = useState<Draft>(emptyDraft());
  const [asFav, setAsFav] = useState(false);
  const [saved, setSaved] = useState('');
  const [questions, setQuestions] = useState<string[]>([]);
  const [answers, setAnswers] = useState<string[]>([]);
  const qRef = useRef<HTMLDivElement>(null);
  useEffect(() => { if (questions.length) qRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, [questions]);
  const run = useRef(0);

  const data = useLive(async () => {
    const s = await getSettings();
    const meals = await db.meals.where('date').equals(today).toArray();
    const day = await db.days.get(today);
    return { s, meals, sum: dailySummary(meals, day?.water ?? 0, s.targets) };
  }, [today]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function onPhoto(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    const small = await shrinkImage(f).catch(() => f);
    setPhoto(small); setPreview(URL.createObjectURL(small)); setSaved('');
    await analyze(small);
  }

  async function analyze(blob: Blob, withAnswers: { q: string; a: string }[] = []) {
    const s = await getSettings();
    const id = ++run.current;
    setBusy(true); setMsg('');
    try {
      const a = await analyzeMeal(blob, s, undefined, undefined, withAnswers);
      if (id !== run.current) return; // cancelado
      if (a.model && a.model !== OR_MODEL && a.model !== s.geminiModel) await saveSettings({ geminiModel: a.model });
      setDraft({ name: a.name, items: a.items, nutrients: a.nutrients, tags: a.tags, vegGrams: a.vegGrams, coffeeMl: a.coffeeMl, flaxGrams: a.flaxGrams, endoComment: a.endoComment });
      setQuestions(a.questions ?? []); setAnswers((a.questions ?? []).map(() => ''));
      const qs = a.questions ?? [];
      setMsg(qs.length ? `La IA tiene ${qs.length === 1 ? 'una duda' : qs.length + ' dudas'}: contesta justo debajo de la foto para afinar el cálculo.`
        : withAnswers.length ? 'Revisa: recalculado con tus respuestas.'
        : a.notes ? `La IA dice: ${a.notes}` : 'Revisa y corrige lo que haga falta antes de guardar.');
    } catch (err) {
      if (id !== run.current) return;
      setMsg(err instanceof AnalysisError ? err.message : 'No se pudo analizar la foto. Apúntalo a mano abajo.');
    } finally { if (id === run.current) setBusy(false); }
  }

  function cancel() {
    run.current++;
    setBusy(false);
    setMsg('Análisis cancelado. Apúntalo a mano abajo o vuelve a analizar.');
  }

  async function save() {
    const name = draft.name.trim() || 'Comida';
    await addMeal({ date: today, slot, ...draft, name });
    if (asFav) await db.favorites.add({ name, slot, items: draft.items, nutrients: draft.nutrients, tags: draft.tags, vegGrams: draft.vegGrams, coffeeMl: draft.coffeeMl, flaxGrams: draft.flaxGrams });
    setDraft(emptyDraft()); setPhoto(null); setPreview(''); setMsg(''); setAsFav(false); setQuestions([]); setAnswers([]);
    setSaved(`✓ ${name} guardado en ${SLOT_LABEL[slot]}${asFav ? ' y en favoritos' : ''}`);
  }

  if (!data) return null;
  const { s, meals, sum } = data;
  const plate = plateCheck(draft.items);
  const setItem = (i: number, patch: Partial<MealItem>) => setDraft({ ...draft, items: draft.items.map((it, j) => (j === i ? { ...it, ...patch } : it)) });

  return (
    <div class="screen">
      <h1>Comida</h1>
      <Chips options={SLOTS} labels={SLOT_LABEL} value={slot} onChange={v => v && setSlot(v)} />

      <Card title="1 · Foto del plato">
        <label class="btn primary file wide">
          📷 Hacer foto
          <input type="file" accept="image/*" capture="environment" onChange={onPhoto} />
        </label>
        {!preview && <p class="muted">Consejo: haz la foto desde arriba, con todo el plato y el tenedor al lado. Así la IA calcula mejor la cantidad.</p>}
        {preview && <img class="photo" src={preview} alt="Foto de la comida" />}
        {busy && (
          <div class="meal-row">
            <p class="muted meal-name" role="status">Analizando la foto… (puede tardar hasta 1 minuto)</p>
            <button type="button" class="btn" onClick={cancel}>Cancelar</button>
          </div>
        )}
        {msg && <p class={msg.startsWith('La IA dice') || msg.startsWith('La IA tiene') || msg.startsWith('Revisa') || msg.startsWith('Análisis cancelado') ? 'muted' : 'error'} role="status">{msg}</p>}
        {draft.endoComment && !busy && <p class="endo">💬 {draft.endoComment}</p>}
        {photo && !busy && <button type="button" class="btn" onClick={() => analyze(photo)}>Volver a analizar</button>}
      </Card>

      {questions.length > 0 && !busy && (
        <div class="card questions" ref={qRef}>
          <h2>🤔 La IA tiene dudas</h2>
          <p class="muted">Escribe la respuesta en cada casilla y pulsa «Recalcular». Es opcional: si no contestas, se queda con su estimación.</p>
          {questions.map((q, i) => (
            <label class="field"><span>{q}</span>
              <input value={answers[i] ?? ''} placeholder="Tu respuesta" onInput={e => setAnswers(answers.map((x, j) => (j === i ? (e.target as HTMLInputElement).value : x)))} />
            </label>
          ))}
          <button type="button" class="btn primary wide" disabled={!answers.some(a => a.trim()) || !photo}
            onClick={() => photo && analyze(photo, questions.map((q, i) => ({ q, a: answers[i] ?? '' })))}>Recalcular con mis respuestas</button>
        </div>
      )}

      <Card title="2 · Revisa o apúntalo a mano">
        <label class="field"><span>Nombre</span>
          <input value={draft.name} placeholder="p. ej. Ensalada con pollo" onInput={e => setDraft({ ...draft, name: (e.target as HTMLInputElement).value })} />
        </label>
        <p class="label">Ingredientes</p>
        {draft.items.map((it, i) => (
          <div class="item-row">
            <input value={it.name} aria-label="Ingrediente" onInput={e => setItem(i, { name: (e.target as HTMLInputElement).value })} />
            <input type="number" inputMode="numeric" value={it.grams ?? ''} aria-label="Gramos" placeholder="g"
              onChange={e => setItem(i, { grams: Number((e.target as HTMLInputElement).value) || undefined })} />
            <select value={it.group ?? 'other'} aria-label="Grupo" onChange={e => setItem(i, { group: (e.target as HTMLSelectElement).value as MealItem['group'] })}>
              {Object.entries(GROUPS).map(([k, v]) => <option value={k}>{v}</option>)}
            </select>
            <button type="button" class="btn icon" aria-label="Quitar ingrediente" onClick={() => setDraft({ ...draft, items: draft.items.filter((_, j) => j !== i) })}>✕</button>
          </div>
        ))}
        <button type="button" class="btn" onClick={() => setDraft({ ...draft, items: [...draft.items, { name: '', group: 'other' }] })}>+ Ingrediente</button>
        {draft.items.some(i => i.grams) && (
          <>
            <p class="label">¿La cantidad no cuadra? Ajusta toda la ración:</p>
            <div class="chips">
              {PORTIONS.map(([f, label]) => <button type="button" class="chip" onClick={() => setDraft(scalePortion(draft, f))}>{label}</button>)}
            </div>
          </>
        )}

        <div class={'plate' + (plate.missing.length ? '' : ' ok')}>
          {plate.missing.length ? <>🍽️ Falta: {plate.missing.join(', ')}. <small>{plate.tip}</small></> : '✓ Plato completo'}
        </div>

        <details>
          <summary>Nutrientes</summary>
          <div class="grid2">
            {NUTRIENT_FIELDS.map(([k, label, unit]) => (
              <NumField label={label} suffix={unit} value={draft.nutrients[k]} onChange={v => setDraft({ ...draft, nutrients: { ...draft.nutrients, [k]: v ?? 0 } })} />
            ))}
            <NumField label="Verdura" suffix="g" value={draft.vegGrams} onChange={v => setDraft({ ...draft, vegGrams: v })} />
            <NumField label="Café" suffix="ml" value={draft.coffeeMl} onChange={v => setDraft({ ...draft, coffeeMl: v })} />
            <NumField label="Lino" suffix="g" value={draft.flaxGrams} onChange={v => setDraft({ ...draft, flaxGrams: v })} />
          </div>
        </details>

        <p class="label">¿Lleva algo de tu lista de sospechosos?</p>
        <MultiChips options={s.suspects} value={draft.tags} onChange={v => setDraft({ ...draft, tags: v })} />

        <label class="toggle"><span>Guardar también como favorito</span>
          <input type="checkbox" checked={asFav} onChange={e => setAsFav((e.target as HTMLInputElement).checked)} /></label>
        <button type="button" class="btn primary wide" onClick={save}>Guardar comida</button>
        {saved && <p class="ok-text" role="status">{saved}</p>}
      </Card>

      <Card title="Resumen de hoy">
        <Bar label="Proteína" value={sum.protein} min={s.targets.protein[0]} max={s.targets.protein[1]} unit=" g" />
        <Bar label="Calcio" value={sum.calcium} min={s.targets.calcium} unit=" mg" />
        <Bar label="Fibra" value={sum.fiber} min={s.targets.fiber} unit=" g" />
        <Bar label="Verdura" value={sum.vegGrams} min={s.targets.vegGrams} unit=" g" />
        <Bar label="Lino" value={sum.flaxGrams} min={s.targets.flaxGrams} unit=" g" />
        <Bar label="Agua" value={sum.waterL * 4} min={s.targets.waterGlasses} unit=" vasos" />
        <p class={sum.coffeeMl > s.targets.coffeeMaxMl ? 'error' : 'muted'}>Café: {sum.coffeeMl} ml (máx. {s.targets.coffeeMaxMl})</p>
        <p class="muted">Platos completos hoy: {sum.mainMealsComplete} · {Math.round(sum.kcal)} kcal (solo orientativo)</p>
        {Object.keys(sum.suspectsHit).length > 0 && <p class="muted">Sospechosos hoy: {Object.entries(sum.suspectsHit).map(([k, n]) => `${k} ×${n}`).join(', ')}</p>}
        <ul class="list">
          {meals.map(m => (
            <li class="meal-row">
              <span class="meal-name">{SLOT_LABEL[m.slot]}: {m.name}{m.plate.missing.length === 0 ? ' ✓' : ''}</span>
              <button type="button" class="btn icon" aria-label={`Borrar ${m.name}`} onClick={() => confirm(`¿Borrar ${m.name}?`) && db.meals.delete(m.id!)}>🗑️</button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

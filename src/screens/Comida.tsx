import { useEffect, useRef, useState } from 'preact/hooks';
import { db, getSettings, saveSettings } from '../db';
import { addMeal, updateMeal, useLive } from '../store';
import { shrinkImage, AnalysisError } from '../logic/gemini';
import { analyzeMeal, OR_MODEL } from '../logic/ai';
import { coffeeCups, dailySummary, feltBadHistory, EMPTY_NUTRIENTS, itemsToText, plateIdea, scalePortion, vegFromItems } from '../logic/nutrition';
import { todayKey } from '../logic/dates';
import { Bar, Card, Chips, DateNav, NumField } from '../components';
import { MEAL_SLOTS, SLOT_LABEL, slotByHour, gramsFromMeasure } from '../logic/meals';
import type { Meal, MealItem, MealSlot, Nutrients } from '../types';

const PORTIONS: [number, string][] = [[0.5, 'Mitad'], [0.75, 'Algo menos'], [1.25, 'Algo más'], [1.5, 'Mucho más']];

const GROUPS = { carb: 'Hidrato', legume: 'Legumbre', protein: 'Proteína', dairy: 'Lácteo', fat: 'Grasa', veg: 'Verdura', fruit: 'Fruta', other: 'Otro' };
const NUTRIENT_FIELDS: [keyof Nutrients, string, string][] = [
  ['kcal', 'Calorías', 'kcal'], ['protein', 'Proteína', 'g'], ['carbs', 'Hidratos', 'g'], ['fat', 'Grasa', 'g'],
  ['fiber', 'Fibra', 'g'], ['calcium', 'Calcio', 'mg'], ['iron', 'Hierro', 'mg'],
];

interface Draft {
  name: string; items: MealItem[]; nutrients: Nutrients; tags: string[]; feltBad?: string;
  vegGrams?: number; coffeeMl?: number; flaxGrams?: number; endoComment?: string;
}
const emptyDraft = (): Draft => ({ name: '', items: [], nutrients: { ...EMPTY_NUTRIENTS }, tags: [] });

export function Comida({ initialSlot, initialDate }: { initialSlot?: MealSlot; initialDate?: string }) {
  const today = todayKey();
  const [date, setDate] = useState(initialDate ?? today);
  const [touched, setTouched] = useState(false);
  const [editing, setEditing] = useState<number | null>(null);
  const [description, setDescription] = useState('');
  const [offerOR, setOfferOR] = useState(false);
  const editRef = useRef<HTMLDivElement>(null);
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
  const lastCall = useRef<{ blob: Blob | null; withAnswers: { q: string; a: string }[]; desc: string }>({ blob: null, withAnswers: [], desc: '' });

  const data = useLive(async () => {
    const s = await getSettings();
    const meals = await db.meals.where('date').equals(date).toArray();
    meals.sort((a, b) => MEAL_SLOTS.indexOf(a.slot) - MEAL_SLOTS.indexOf(b.slot));
    const day = await db.days.get(date);
    const badHistory = feltBadHistory(await db.meals.toArray());
    return { s, meals, badHistory, sum: dailySummary(meals, day?.water ?? 0, s.targets) };
  }, [date]);

  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview); }, [preview]);

  async function onPhoto(e: Event) {
    const input = e.target as HTMLInputElement;
    const f = input.files?.[0];
    input.value = '';
    if (!f) return;
    const small = await shrinkImage(f).catch(() => f);
    setPhoto(small); setPreview(URL.createObjectURL(small)); setSaved('');
    await analyze(small, [], description);
  }

  async function analyze(blob: Blob | null, withAnswers: { q: string; a: string }[] = [], desc = '', provider: 'auto' | 'openrouter' = 'auto') {
    const s = await getSettings();
    const id = ++run.current;
    setBusy(true); setMsg(''); setOfferOR(false);
    lastCall.current = { blob, withAnswers, desc };
    try {
      const a = await analyzeMeal(blob, s, undefined, undefined, withAnswers, desc, { provider });
      if (id !== run.current) return; // cancelado
      if (a.model && a.model !== OR_MODEL && a.model !== s.geminiModel) await saveSettings({ geminiModel: a.model });
      setDraft(d => ({ name: a.name, items: a.items, nutrients: a.nutrients, tags: a.tags, vegGrams: a.vegGrams, coffeeMl: a.coffeeMl, flaxGrams: a.flaxGrams, endoComment: a.endoComment, feltBad: d.feltBad }));
      setQuestions(a.questions ?? []); setAnswers((a.questions ?? []).map(() => '')); setTouched(false);
      const qs = a.questions ?? [];
      setMsg(qs.length ? `La IA tiene ${qs.length === 1 ? 'una duda' : qs.length + ' dudas'}: contesta justo debajo de la foto para afinar el cálculo.`
        : withAnswers.length ? 'Revisa: recalculado con tus respuestas.'
        : a.notes ? `La IA dice: ${a.notes}` : 'Revisa y corrige lo que haga falta antes de guardar.');
    } catch (err) {
      if (id !== run.current) return;
      setMsg(err instanceof AnalysisError ? err.message : 'No se pudo analizar la foto. Apúntalo a mano abajo.');
      setOfferOR(err instanceof AnalysisError && !!err.offerOpenRouter);
    } finally { if (id === run.current) setBusy(false); }
  }

  function cancel() {
    run.current++;
    setBusy(false);
    setMsg('Análisis cancelado. Apúntalo a mano abajo o vuelve a analizar.');
  }

  function reset() {
    setDraft(emptyDraft()); setPhoto(null); setPreview(''); setMsg(''); setAsFav(false); setQuestions([]); setAnswers([]);
    setEditing(null); setDescription(''); setTouched(false);
  }

  function edit(m: Meal) {
    reset();
    setEditing(m.id!); setSlot(m.slot); setSaved('');
    setDraft({ name: m.name, items: m.items, nutrients: m.nutrients, tags: m.tags, vegGrams: m.vegGrams, coffeeMl: m.coffeeMl, flaxGrams: m.flaxGrams, endoComment: m.endoComment, feltBad: m.feltBad });
    setTimeout(() => editRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
  }

  async function save() {
    const name = draft.name.trim() || 'Comida';
    const wasEditing = editing != null;
    if (wasEditing) await updateMeal(editing!, { date, slot, ...draft, name });
    else await addMeal({ date, slot, ...draft, name });
    if (asFav) await db.favorites.add({ name, slot, items: draft.items, nutrients: draft.nutrients, tags: draft.tags, vegGrams: draft.vegGrams, coffeeMl: draft.coffeeMl, flaxGrams: draft.flaxGrams });
    reset();
    setSaved(`✓ ${name} ${wasEditing ? 'corregido' : 'guardado'} en ${SLOT_LABEL[slot]}${date === today ? '' : ' del ' + date.split('-').reverse().slice(0, 2).join('/')}${asFav ? ' y en favoritos' : ''}`);
  }

  if (!data) return null;
  const { s, meals, sum, badHistory } = data;
  const idea = plateIdea(draft.items, slot);
  /** Cambiar ingredientes recalcula la verdura y ofrece recalcular con la IA. */
  const setItems = (f: (items: MealItem[]) => MealItem[]) => {
    setDraft(d => { const items = f(d.items); return { ...d, items, vegGrams: vegFromItems(items) ?? d.vegGrams }; });
    setTouched(true);
  };
  const setItem = (i: number, patch: Partial<MealItem>) => setItems(items => items.map((it, j) => (j === i ? { ...it, ...patch } : it)));
  const recalc = () => { setTouched(false); analyze(null, [], `Ingredientes corregidos por la usuaria (son los buenos, respeta nombres y gramos): ${itemsToText(draft.items)}.${description.trim() ? ' ' + description.trim() : ''}`); };

  return (
    <div class="screen">
      <h1>Comida</h1>
      <DateNav date={date} today={today} onChange={d => { setDate(d); setSaved(''); }} />
      <Chips options={MEAL_SLOTS} labels={SLOT_LABEL} value={slot} onChange={v => v && setSlot(v)} />

      <Card title="1 · Foto o descripción">
        {!s.aiNoticeSeen && (
          <div class="notice-soft">
            <p>La foto y lo que escribas se envían a la IA de Google para calcular la comida. No incluyas caras ni datos personales. El resto de tus datos no sale del móvil.</p>
            <button type="button" class="btn small-text" onClick={() => saveSettings({ aiNoticeSeen: true })}>Entendido</button>
          </div>
        )}
        <label class="btn primary file wide">
          📷 Hacer foto
          <input type="file" accept="image/*" capture="environment" onChange={onPhoto} />
        </label>
        {!preview && <p class="muted">Consejo: haz la foto desde arriba, con todo el plato y el tenedor al lado. Así la IA calcula mejor la cantidad.</p>}
        {preview && <img class="photo" src={preview} alt="Foto de la comida" />}
        <label class="field"><span>{photo ? 'Añade lo que no se ve (opcional)' : 'O cuéntaselo con palabras'}</span>
          <textarea value={description} placeholder="p. ej. lentejas con chorizo y 2 cucharadas de aceite" onInput={e => setDescription((e.target as HTMLTextAreaElement).value)} />
        </label>
        {description.trim() && !busy && <button type="button" class="btn primary wide" onClick={() => analyze(photo, [], description)}>{photo ? 'Recalcular con la foto y mi texto' : 'Calcular con la IA'}</button>}
        {busy && (
          <div class="meal-row">
            <p class="muted meal-name" role="status">Analizando… (puede tardar hasta 1 minuto)</p>
            <button type="button" class="btn" onClick={cancel}>Cancelar</button>
          </div>
        )}
        {msg && <p class={msg.startsWith('La IA dice') || msg.startsWith('La IA tiene') || msg.startsWith('Revisa') || msg.startsWith('Análisis cancelado') ? 'muted' : 'error'} role="status">{msg}</p>}
        {offerOR && !busy && (
          <button type="button" class="btn wide" onClick={() => analyze(lastCall.current.blob, lastCall.current.withAnswers, lastCall.current.desc, 'openrouter')}>Probar con la IA de reserva</button>
        )}
        {draft.endoComment && !busy && <p class="endo">💬 {draft.endoComment}</p>}
        {photo && !busy && <button type="button" class="btn" onClick={() => analyze(photo, [], description)}>Volver a analizar</button>}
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
          <button type="button" class="btn primary wide" disabled={!answers.some(a => a.trim()) || (!photo && !description.trim())}
            onClick={() => analyze(photo, questions.map((q, i) => ({ q, a: answers[i] ?? '' })), description)}>Recalcular con mis respuestas</button>
        </div>
      )}

      <div ref={editRef} class={editing != null ? 'card editing' : 'card'}>
        <div class="card-head"><h2>{editing != null ? '✏️ Corrigiendo comida guardada' : '2 · Revisa o apúntalo a mano'}</h2></div>
        <label class="field"><span>Nombre</span>
          <input value={draft.name} placeholder="p. ej. Ensalada con pollo" onInput={e => setDraft({ ...draft, name: (e.target as HTMLInputElement).value })} />
        </label>
        <p class="label">Ingredientes</p>
        {draft.items.map((it, i) => (
          <div class="item-row">
            <input class="item-name" value={it.name} aria-label="Ingrediente" placeholder="p. ej. 2 cucharadas de aceite" onInput={e => setItem(i, { name: (e.target as HTMLInputElement).value })}
              onChange={e => { const g = gramsFromMeasure((e.target as HTMLInputElement).value); if (g != null) setItem(i, { name: (e.target as HTMLInputElement).value, grams: g }); }} />
            <input type="number" inputMode="numeric" value={it.grams ?? ''} aria-label="Gramos" placeholder="g"
              onInput={e => { const v = (e.target as HTMLInputElement).value; if (v === '' || !isNaN(Number(v))) setItem(i, { grams: v === '' ? undefined : Number(v) }); }} />
            <select value={it.group ?? 'other'} aria-label="Grupo" onChange={e => setItem(i, { group: (e.target as HTMLSelectElement).value as MealItem['group'] })}>
              {Object.entries(GROUPS).map(([k, v]) => <option value={k}>{v}</option>)}
            </select>
            <button type="button" class="btn icon" aria-label="Quitar ingrediente" onClick={() => setItems(items => items.filter((_, j) => j !== i))}>✕</button>
          </div>
        ))}
        <button type="button" class="btn" onClick={() => setItems(items => [...items, { name: '', group: 'other' }])}>+ Ingrediente</button>
        {touched && !busy && draft.items.some(i => i.name.trim()) && <button type="button" class="btn wide" onClick={recalc}>🔄 Recalcular con mis cambios</button>}
        {draft.items.some(i => i.grams) && (
          <>
            <p class="label">¿La cantidad no cuadra? Ajusta toda la ración:</p>
            <div class="chips">
              {PORTIONS.map(([f, label]) => <button type="button" class="chip" onClick={() => setDraft(scalePortion(draft, f))}>{label}</button>)}
            </div>
          </>
        )}

        {idea && (
          <details class="plate">
            <summary>💡 Una idea para este plato</summary>
            <small>{idea}</small>
          </details>
        )}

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

        <details class="felt" open={!!draft.feltBad}>
          <summary>😣 ¿Te ha sentado mal algo?</summary>
          <label class="field"><span>Escríbelo con tus palabras</span>
            <textarea rows={2} value={draft.feltBad ?? ''} placeholder="p. ej. me hinchó mucho, ardor a la hora…" onInput={e => { const v = (e.target as HTMLTextAreaElement).value; setDraft(d => ({ ...d, feltBad: v })); }} />
          </label>
          {badHistory.length > 0 && <>
            <p class="label">Lo que has apuntado otras veces (toca para repetirlo):</p>
            <ul class="list history">
              {badHistory.map(h => <li><button type="button" class="link" onClick={() => setDraft(d => ({ ...d, feltBad: h.text }))}>{h.text}</button> <small class="muted">{h.date.split('-').reverse().slice(0, 2).join('/')}</small></li>)}
            </ul>
          </>}
        </details>

        <label class="toggle"><span>Guardar también como favorito</span>
          <input type="checkbox" checked={asFav} onChange={e => setAsFav((e.target as HTMLInputElement).checked)} /></label>
        <button type="button" class="btn primary wide" onClick={save}>{editing != null ? 'Guardar cambios' : 'Guardar comida'}</button>
        {editing != null && <button type="button" class="btn wide" onClick={() => { reset(); setSaved(''); }}>Cancelar corrección</button>}
        {saved && <p class="ok-text" role="status">{saved}</p>}
      </div>

      <Card title={date === today ? 'Resumen de hoy' : 'Resumen del día'}>
        <Bar label="Proteína" value={sum.protein} min={s.targets.protein[0]} max={s.targets.protein[1]} unit=" g" />
        <Bar label="Calcio" value={sum.calcium} min={s.targets.calcium} unit=" mg" />
        <Bar label="Fibra" value={sum.fiber} min={s.targets.fiber} unit=" g" />
        <Bar label="Verdura" value={sum.vegGrams} min={s.targets.vegGrams} unit=" g" />
        <Bar label="Agua" value={sum.waterL * 4} min={s.targets.waterGlasses} unit=" vasos" />
        <p class="muted">☕ Café: {coffeeCups(sum.coffeeMl)} {coffeeCups(sum.coffeeMl) === 1 ? 'taza' : 'tazas'} (lo recomendable, hasta {coffeeCups(s.targets.coffeeMaxMl)})
          {sum.flaxGrams > 0 && <> · Lino: {sum.flaxGrams} g</>}</p>
        <p class="muted">Platos completos: {sum.mainMealsComplete}</p>
        <details><summary>Más datos</summary><p class="muted">{Math.round(sum.kcal)} kcal (solo orientativo)</p></details>
        {meals.some(m => m.feltBad?.trim()) && <p class="muted">😣 Te sentó mal: {meals.filter(m => m.feltBad?.trim()).map(m => `${m.name} (${m.feltBad!.trim()})`).join(' · ')}</p>}
        <ul class="list">
          {meals.map(m => (
            <li class="meal-row">
              <span class="meal-name">{SLOT_LABEL[m.slot]}: {m.name}{m.plate.missing.length === 0 ? ' ✓' : ''}</span>
              <button type="button" class="btn icon" aria-label={`Corregir ${m.name}`} onClick={() => edit(m)}>✏️</button>
              <button type="button" class="btn icon" aria-label={`Borrar ${m.name}`} onClick={() => confirm(`¿Borrar ${m.name}?`) && db.meals.delete(m.id!)}>🗑️</button>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}

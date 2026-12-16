import { useEffect, useRef, useState } from 'preact/hooks';
import { addDays } from './logic/dates';
import type { ComponentChildren } from 'preact';

export function Card({ title, children, right }: { title?: string; children: ComponentChildren; right?: ComponentChildren }) {
  return (
    <section class="card">
      {title && <div class="card-head"><h2>{title}</h2>{right}</div>}
      {children}
    </section>
  );
}

export function Chips<T extends string | number>({ options, value, onChange, labels }: {
  options: readonly T[]; value: T | undefined | null; onChange: (v: T | undefined) => void; labels?: Partial<Record<T, string>>;
}) {
  return (
    <div class="chips">
      {options.map(o => (
        <button type="button" class={'chip' + (value === o ? ' on' : '')} aria-pressed={value === o}
          onClick={() => onChange(value === o ? undefined : o)}>{labels?.[o] ?? String(o)}</button>
      ))}
    </div>
  );
}

export function MultiChips({ options, value, onChange, labels }: {
  options: readonly string[]; value: string[]; onChange: (v: string[]) => void; labels?: Record<string, string>;
}) {
  return (
    <div class="chips">
      {options.map(o => {
        const on = value.includes(o);
        return <button type="button" class={'chip' + (on ? ' on' : '')} aria-pressed={on}
          onClick={() => onChange(on ? value.filter(v => v !== o) : [...value, o])}>{labels?.[o] ?? o}</button>;
      })}
    </div>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean | undefined; onChange: (v: boolean) => void }) {
  return (
    <label class="toggle">
      <span>{label}</span>
      <input type="checkbox" role="switch" checked={!!value} onChange={e => onChange((e.target as HTMLInputElement).checked)} />
    </label>
  );
}

export function NumField({ label, value, onChange, step = 1, suffix }: {
  label: string; value: number | undefined; onChange: (v: number | undefined) => void; step?: number; suffix?: string;
}) {
  return (
    <label class="field">
      <span>{label}</span>
      <span class="row">
        <input type="number" inputMode="decimal" step={step} value={value ?? ''}
          onChange={e => { const v = (e.target as HTMLInputElement).value; onChange(v === '' ? undefined : Number(v)); }} />
        {suffix && <small>{suffix}</small>}
      </span>
    </label>
  );
}

export function Bar({ label, value, min, unit = "" }: { label: string; value: number; min: number; max?: number; unit?: string }) {
  const pct = Math.min(100, Math.round((value / (min || 1)) * 100));
  const ok = value >= min; // pasarse no se marca: sin rojo ni culpa
  return (
    <div class="bar">
      <div class="bar-label"><span>{label}</span><span>{Math.round(value)}{unit}{ok ? ' ✓' : ''}</span></div>
      <div class="bar-track"><div class={'bar-fill' + (ok ? ' ok' : '')} style={{ width: pct + '%' }} /></div>
    </div>
  );
}

/** Selector de día: ◀ fecha ▶ (no deja pasar de hoy). */
export function DateNav({ date, onChange, today, max = today }: { date: string; onChange: (d: string) => void; today: string; max?: string }) {
  const label = date === today ? 'Hoy' : new Date(date + 'T12:00').toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'short' }).replace(/^./, c => c.toUpperCase());
  const shift = (n: number) => { const k = addDays(date, n); onChange(k > max ? max : k); };
  return (
    <div class="date-nav">
      <button type="button" class="btn icon" aria-label="Día anterior" onClick={() => shift(-1)}>◀</button>
      <label class="date-label"><b>{label}</b>
        <input type="date" value={date} max={max} aria-label="Elegir día" onChange={e => onChange((e.target as HTMLInputElement).value || today)} />
      </label>
      <button type="button" class="btn icon" aria-label="Día siguiente" disabled={date >= max} onClick={() => shift(1)}>▶</button>
    </div>
  );
}

/** Campo de texto que guarda al salir (y tras una pausa al escribir), sin que un refresco de datos le borre lo tecleado. */
export function SavedText({ label, value, onSave, type = 'text', placeholder }: {
  label: string; value: string | undefined; onSave: (v: string) => void; type?: 'text' | 'tel'; placeholder?: string;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const timer = useRef<number | undefined>(undefined);
  const commit = (v: string) => { clearTimeout(timer.current); onSave(v.trim()); };
  return (
    <label class="field"><span>{label}</span>
      <input {...({ type } as any)} value={draft ?? value ?? ''} placeholder={placeholder}
        onInput={e => { const v = (e.target as HTMLInputElement).value; setDraft(v); clearTimeout(timer.current); timer.current = window.setTimeout(() => onSave(v.trim()), 600); }}
        onBlur={e => { commit((e.target as HTMLInputElement).value); setDraft(null); }} />
    </label>
  );
}

/** Dibujo del ejercicio: inicio → final. */
export function ExerciseFigure({ frames }: { frames: { svg: string; cap?: string }[] }) {
  return (
    <div class="figure">
      {frames.map((f, i) => (
        <>
          {i > 0 && <span class="fig-arrow" aria-hidden="true">→</span>}
          <figure><div class="fig-svg" dangerouslySetInnerHTML={{ __html: f.svg }} />{f.cap && <figcaption>{f.cap}</figcaption>}</figure>
        </>
      ))}
    </div>
  );
}

function beep() {
  try {
    const Ctx = window.AudioContext || (window as any).webkitAudioContext;
    const ctx = new Ctx(); const o = ctx.createOscillator(); const g = ctx.createGain();
    o.frequency.value = 880; g.gain.value = 0.2; o.connect(g); g.connect(ctx.destination);
    o.start(); o.stop(ctx.currentTime + 0.35); o.onended = () => ctx.close();
  } catch { /* sin sonido */ }
  navigator.vibrate?.(300);
}

/** Cronómetro guiado: serie a serie, con cuenta atrás en descansos y ejercicios por tiempo. */
export function GuidedTimer({ steps, onFinish }: { steps: { kind: 'work' | 'rest'; label: string; seconds?: number }[]; onFinish: () => void }) {
  const [i, setI] = useState(-1);
  const [left, setLeft] = useState(0);
  const step = steps[i];
  useEffect(() => {
    if (!step?.seconds) return;
    setLeft(step.seconds);
    const id = setInterval(() => setLeft(l => {
      if (l <= 1) { clearInterval(id); beep(); setTimeout(() => next(), 0); return 0; }
      return l - 1;
    }), 1000);
    return () => clearInterval(id);
  }, [i]);
  useEffect(() => { if (i === steps.length) onFinish(); }, [i]);
  function next() {
    setI(cur => Math.min(cur + 1, steps.length));
  }
  if (i < 0) return <button type="button" class="btn small-text" onClick={() => setI(0)}>▶ Hacerlo con guía</button>;
  if (i >= steps.length) return <p class="ok-text">✓ ¡Hecho! <button type="button" class="link" onClick={() => setI(-1)}>repetir</button></p>;
  const mm = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`;
  return (
    <div class={'guided ' + step.kind} role="status" aria-live="polite">
      <p class="guided-label">{step.kind === 'rest' ? '😮‍💨 ' : '⏱️ '}{step.label}</p>
      {step.seconds ? <p class="guided-time">{mm}</p> : <p class="muted">Hazlo a tu ritmo y toca «Hecho» al terminar.</p>}
      <div class="row">
        <button type="button" class="btn primary" onClick={next}>{step.kind === 'rest' ? 'Saltar descanso' : step.seconds ? 'Terminar ya' : 'Hecho'}</button>
        <button type="button" class="link" onClick={() => setI(-1)}>parar</button>
      </div>
    </div>
  );
}

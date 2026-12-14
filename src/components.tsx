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

export function Bar({ label, value, min, max, unit = '' }: { label: string; value: number; min: number; max?: number; unit?: string }) {
  const pct = Math.min(100, Math.round((value / (min || 1)) * 100));
  const ok = value >= min && (max == null || value <= max);
  const over = max != null && value > max;
  return (
    <div class="bar">
      <div class="bar-label"><span>{label}</span><span>{Math.round(value)}{unit} / {max != null ? `${min}–${max}` : min}{unit}</span></div>
      <div class="bar-track"><div class={'bar-fill' + (ok ? ' ok' : over ? ' over' : '')} style={{ width: pct + '%' }} /></div>
    </div>
  );
}

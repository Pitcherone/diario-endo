import { useState } from 'preact/hooks';
import { db, getSettings } from './db';
import { useLive } from './store';
import { Hoy } from './screens/Hoy';
import { Registro } from './screens/Registro';
import { Comida } from './screens/Comida';
import { Entreno } from './screens/Entreno';
import { Mas } from './screens/Mas';
import { Bienvenida } from './screens/Bienvenida';
import type { MealSlot } from './types';

export type Tab = 'hoy' | 'registro' | 'comida' | 'entreno' | 'mas';
export interface NavParams { slot?: MealSlot; date?: string; view?: 'calendario' | 'fiv'; }
export type Go = (tab: Tab, params?: NavParams) => void;

const TABS: { id: Tab; icon: string; label: string }[] = [
  { id: 'hoy', icon: '🏠', label: 'Hoy' },
  { id: 'registro', icon: '📝', label: 'Registro' },
  { id: 'comida', icon: '🍽️', label: 'Comida' },
  { id: 'entreno', icon: '💪', label: 'Entreno' },
  { id: 'mas', icon: '⚙️', label: 'Más' },
];

export function App() {
  const [tab, setTab] = useState<Tab>('hoy');
  const [params, setParams] = useState<NavParams>({});
  const boot = useLive(async () => ({ s: await getSettings(), days: await db.days.count() }));
  const go: Go = (t, p = {}) => { setTab(t); setParams(p); window.scrollTo(0, 0); };

  if (!boot) return <main class="loading">Cargando…</main>;
  if (!boot.s.welcomed && boot.days === 0) return <Bienvenida />;

  return (
    <>
      <main>
        {tab === 'hoy' && <Hoy go={go} />}
        {tab === 'registro' && <Registro />}
        {tab === 'comida' && <Comida key={(params.slot ?? '') + (params.date ?? '')} initialSlot={params.slot} initialDate={params.date} />}
        {tab === 'entreno' && <Entreno key={params.date ?? ''} initialDate={params.date} go={go} />}
        {tab === 'mas' && <Mas key={params.view ?? ''} initialView={params.view} go={go} />}
      </main>
      <nav class="tabs">
        {TABS.map(t => (
          <button type="button" class={tab === t.id ? 'on' : ''} aria-current={tab === t.id ? 'page' : undefined} onClick={() => go(t.id)}>
            <span aria-hidden="true">{t.icon}</span>{t.label}
          </button>
        ))}
      </nav>
    </>
  );
}

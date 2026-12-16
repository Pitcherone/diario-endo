import Dexie, { type Table } from 'dexie';
import type { Appointment, DayLog, Meal, Favorite, IvfDose, IvfMed, Med, MedLog, Workout, Lab, Settings } from './types';

export const DEFAULT_SUSPECTS = ['melón', 'harina blanca', 'pan blanco', 'azúcar', 'bollería industrial', 'fritos', 'pasta'];

export const DEFAULT_SETTINGS: Settings = {
  periodStarts: [],
  cycleLength: 28,
  suspects: DEFAULT_SUSPECTS,
  targets: { protein: [65, 85], calcium: 1000, fiber: 25, vegGrams: 300, waterGlasses: 8, flaxGrams: 30, coffeeMaxMl: 200, steps: 8000 },
  geminiModel: 'gemini-flash-latest',
  pendingTests: [],
};

class AppDB extends Dexie {
  days!: Table<DayLog, string>;
  meals!: Table<Meal, number>;
  favorites!: Table<Favorite, number>;
  meds!: Table<Med, number>;
  medLogs!: Table<MedLog, number>;
  workouts!: Table<Workout, string>;
  labs!: Table<Lab, number>;
  settings!: Table<{ key: string; value: Settings }, string>;
  ivfMeds!: Table<IvfMed, number>;
  ivfDoses!: Table<IvfDose, number>;
  appointments!: Table<Appointment, number>;

  constructor() {
    super('diario-endo');
    this.version(1).stores({
      days: 'date',
      meals: '++id, date',
      favorites: '++id, name',
      meds: '++id, slot',
      medLogs: '++id, date, medId',
      workouts: 'date',
      labs: '++id, date, name',
      settings: 'key',
    });
    // v2: pauta de la FIV, tomas puestas y citas. Las tablas anteriores no cambian.
    this.version(2).stores({
      ivfMeds: '++id, start',
      ivfDoses: '++id, date, medId',
      appointments: '++id, date',
    });
  }
}

export const db = new AppDB();

export async function getSettings(): Promise<Settings> {
  const row = await db.settings.get('main');
  const s = { ...structuredClone(DEFAULT_SETTINGS), ...(row?.value ?? {}) };
  if (s.targets.vegGrams === 200) s.targets = { ...s.targets, vegGrams: 300 }; // antiguo objetivo por defecto
  return s;
}

export async function saveSettings(patch: Partial<Settings>): Promise<Settings> {
  const next = { ...(await getSettings()), ...patch };
  await db.settings.put({ key: 'main', value: next });
  return next;
}

export const TABLES = ['days', 'meals', 'favorites', 'meds', 'medLogs', 'workouts', 'labs', 'settings', 'ivfMeds', 'ivfDoses', 'appointments'] as const;

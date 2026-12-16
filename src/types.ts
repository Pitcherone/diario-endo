export type Bleeding = 'nada' | 'manchado' | 'ligero' | 'medio' | 'abundante';
export type Feeling = 'facil' | 'bien' | 'duro' | 'dolio';
export type MealSlot = 'desayuno' | 'almuerzo' | 'comida' | 'merienda' | 'cena' | 'recena';
export type MedSlot = 'desayuno' | 'comida' | 'cena' | 'demanda';

export interface DayLog {
  date: string;
  pain?: number;               // 0-10
  painZones?: string[];        // 'bajo_vientre' | 'lumbar' | 'otra'
  dyspareunia?: boolean;       // antiguo sí/no
  dyspareuniaLevel?: number;   // 0-3 dolor en las relaciones
  bowelPain?: number;          // 0-3 dolor al ir al baño
  urinePain?: number;          // 0-3 dolor al orinar
  periodPain?: number;         // 0-3 dolor con la regla
  stress?: number;             // 1-3 estrés o ansiedad: poco, algo, mucho
  bloating?: number;           // 0-3
  gas?: number;                // 0-3
  bristol?: number | null;     // 1-7, null = no ha ido
  wakeEnergy?: number;         // 1-5
  lowBackAM?: boolean;
  sleep?: 'bien' | 'regular' | 'mal';
  mouthBurn?: boolean;
  energy?: number;             // 1-5
  mood?: number;               // 1-5
  bleeding?: Bleeding;
  water?: number;              // vasos de 250 ml
  steps?: number;
  sleepHours?: number;
  weight?: number;
  waist?: number;
  note?: string;
  travelMode?: boolean;
  careDay?: boolean;            // "Hoy toca cuidarme"
  logged?: boolean;            // registro del día completado
}

export interface Nutrients {
  kcal: number; protein: number; carbs: number; fat: number; fiber: number;
  calcium: number; iron: number; folate: number; omega3: number;
}

export interface MealItem { name: string; grams?: number; group?: 'carb' | 'legume' | 'protein' | 'fat' | 'veg' | 'fruit' | 'dairy' | 'other'; }

export interface Plate { carb: boolean; protein: boolean; fat: boolean; veg: boolean; missing: string[]; tip?: string; }

export interface Meal {
  id?: number;
  date: string;
  slot: MealSlot;
  name: string;
  items: MealItem[];
  nutrients: Nutrients;
  tags: string[];
  plate: Plate;
  vegGrams?: number;
  coffeeMl?: number;
  flaxGrams?: number;
  fromFavorite?: number;
  endoComment?: string;
  feltBad?: string;      // lo que escribe ella si algo le sentó mal
}

export interface Favorite {
  id?: number;
  name: string;
  slot?: MealSlot;
  items: MealItem[];
  nutrients: Nutrients;
  tags: string[];
  vegGrams?: number;
  coffeeMl?: number;
  flaxGrams?: number;
}

export interface Med {
  id?: number;
  name: string;
  dose: string;
  slot: MedSlot;
  time: string;     // 'HH:MM'
  active: boolean;
  pending?: boolean; // "a consultar"
}

export interface MedLog { id?: number; medId: number; date: string; time: string; }

export interface Workout {
  date: string;
  plannedType: string;
  done: boolean;
  feeling?: Feeling;
  poolMeters?: number;
  minutes: number;
  checked?: string[];
  level?: number;
}

export interface Lab { id?: number; date: string; name: string; value: number; unit: string; ref?: string; }

export interface Targets {
  protein: [number, number];
  calcium: number;
  fiber: number;
  vegGrams: number;
  waterGlasses: number;
  flaxGrams: number;
  coffeeMaxMl: number;
  steps: number;
}

export type IvfPhase = 'preparacion' | 'supresion' | 'estimulacion' | 'puncion' | 'transferencia' | 'betaespera';

/** Una línea de la pauta, copiada tal cual la da la clínica. */
export interface IvfMed {
  id?: number;
  drug: string;
  dose: string;          // literal: "150 UI", "1 pluma", "2 comprimidos"
  route: string;         // subcutánea, oral, vaginal…
  time: string;          // HH:MM
  start: string;         // YYYY-MM-DD
  end?: string;          // YYYY-MM-DD, incluido
  note?: string;
  trigger?: boolean;     // inyección desencadenante: hora exacta
}

export interface IvfDose { id?: number; medId: number; date: string; time: string; site?: string; }

export interface Appointment { id?: number; date: string; time?: string; what: string; note?: string; }

export interface Settings {
  periodStarts: string[];
  cycleLength: number;
  hormonalFrom?: string;
  ivfDate?: string;
  ivfPhase?: IvfPhase;
  ivfPhaseStart?: string;
  clinicPhone?: string;
  clinicUrgentPhone?: string;
  /** Ocultar la cuenta atrás de la FIV en la cabecera. */
  hideIvfCountdown?: boolean;
  ivfStimStart?: string;
  programStart?: string;
  suspects: string[];
  targets: Targets;
  geminiKey?: string;
  geminiModel: string;
  openrouterKey?: string;
  lastBackup?: string;
  pendingTests: { name: string; done: boolean }[];
  welcomed?: boolean;
  aiNoticeSeen?: boolean;
  allergies?: string;
  doubts?: string[];
}

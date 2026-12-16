import type { DayLog, Lab, Meal, Med, MedLog, Settings } from '../types';
import { addDays, diffDays } from './dates';
import { dyspLevel } from './registro';
import { IVF_PHASE_LABEL } from './fiv';

export interface ConsultaData { days: DayLog[]; meds: Med[]; logs: MedLog[]; labs: Lab[]; meals?: Meal[]; s: Settings; today: string }

const dm = (d: string) => d.split('-').reverse().slice(0, 2).join('/');
const dmy = (d: string) => d.split('-').reverse().join('/');
const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export function doubtFromMed(m: Med): string {
  return `¿Sigo tomando ${m.name}${m.dose ? ` (${m.dose})` : ''}?`;
}

/** Resumen en texto para llevar a la consulta. Datos, sin juicios ni umbrales. */
export function consultaReport({ days, meds, logs, labs, meals = [], s, today }: ConsultaData): string {
  const from90 = addDays(today, -90), from30 = addDays(today, -29);
  const recent = days.filter(d => d.date >= from90 && d.date <= today);
  const out: string[] = [`Resumen para la consulta · ${dmy(today)}`, ''];

  if (s.allergies?.trim()) out.push(`Alergias: ${s.allergies.trim()}`);
  if (s.ivfPhase) out.push(`Fase del tratamiento: ${IVF_PHASE_LABEL[s.ivfPhase]}${s.ivfPhaseStart ? ` desde el ${dmy(s.ivfPhaseStart)}` : ''}`);

  // Dolor
  const pains = recent.filter(d => d.pain != null).map(d => d.pain!);
  out.push('', 'Dolor (últimos 3 meses)');
  if (pains.length) {
    const avg = Math.round((pains.reduce((a, b) => a + b, 0) / pains.length) * 10) / 10;
    out.push(`- ${plural(pains.length, 'día apuntado', 'días apuntados')}, media ${avg}, máximo ${Math.max(...pains)}`);
    out.push(`- ${plural(pains.filter(p => p >= 5).length, 'día', 'días')} con dolor de 5 o más`);
  } else out.push('- Sin datos');

  // Regla
  const starts = [...s.periodStarts].filter(p => p <= today).sort();
  out.push('', 'Regla');
  if (starts.length) {
    out.push(`- Última regla: ${dmy(starts.at(-1)!)}`);
    const gaps = starts.slice(1).map((p, i) => diffDays(starts[i], p)).slice(-6);
    if (gaps.length) out.push(`- Duración del ciclo: ${gaps.map(g => `${g} días`).join(', ')}`);
  }
  out.push(`- ${plural(recent.filter(d => ['ligero', 'medio', 'abundante'].includes(d.bleeding ?? '')).length, 'día de regla', 'días de regla')} apuntados en 3 meses (${plural(recent.filter(d => d.bleeding === 'abundante').length, 'día abundante', 'días abundantes')})`);

  // Síntomas
  const count = (f: (d: DayLog) => boolean) => recent.filter(f).length;
  const sym: [string, number][] = [
    ['Dolor con la regla (bastante o mucho)', count(d => (d.periodPain ?? 0) >= 2)],
    ['Dolor al ir al baño (bastante o mucho)', count(d => (d.bowelPain ?? 0) >= 2)],
    ['Dolor al orinar (bastante o mucho)', count(d => (d.urinePain ?? 0) >= 2)],
    ['Dolor en las relaciones (bastante o mucho)', count(d => (dyspLevel(d) ?? 0) >= 2)],
    ['Hinchazón (bastante o mucha)', count(d => (d.bloating ?? 0) >= 2)],
    ['Dolor lumbar al levantarme', count(d => !!d.lowBackAM)],
    ['Estrés o ansiedad alto', count(d => d.stress === 3)],
  ];
  const shown = sym.filter(([, n]) => n > 0);
  out.push('', 'Síntomas (últimos 3 meses)');
  out.push(...(shown.length ? shown.map(([l, n]) => `- ${l}: ${plural(n, 'día', 'días')}`) : ['- Sin datos']));

  const bad = meals.filter(m => m.date >= from90 && m.date <= today && m.feltBad?.trim()).sort((a, b) => a.date.localeCompare(b.date));
  if (bad.length) {
    out.push('', 'Comidas que sentaron mal (últimos 3 meses)');
    out.push(...bad.map(m => `- ${dm(m.date)}: ${m.feltBad!.trim()} (${m.name})`));
  }

  // Medicación a demanda
  const onDemand = meds.filter(m => m.slot === 'demanda');
  const daily = meds.filter(m => m.active && m.slot !== 'demanda');
  const recentLogs = logs.filter(l => l.date >= from30 && l.date <= today).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  if (onDemand.length) {
    out.push('', 'Medicación cuando hace falta (últimos 30 días)');
    for (const m of onDemand) {
      const l = recentLogs.filter(x => x.medId === m.id);
      out.push(l.length ? `- ${m.name}: ${plural(l.length, 'toma', 'tomas')} en 30 días, última el ${dm(l.at(-1)!.date)} (${l.map(x => `${dm(x.date)}${x.time ? ' ' + x.time : ''}`).join(', ')})` : `- ${m.name}: ninguna toma apuntada`);
    }
  }

  // Suplementos
  if (daily.length) {
    out.push('', 'Suplementos');
    for (const m of daily) {
      const n = new Set(recentLogs.filter(x => x.medId === m.id).map(x => x.date)).size;
      out.push(m.pending ? `- ${m.name} (${m.dose}): pendiente de consultar` : `- ${m.name} (${m.dose}): apuntado ${n} de los últimos 30 días`);
    }
  }

  // Analíticas
  if (labs.length) {
    out.push('', 'Analíticas (la más reciente de cada una)');
    const last = new Map<string, Lab>();
    for (const l of [...labs].sort((a, b) => a.date.localeCompare(b.date))) last.set(l.name, l);
    for (const l of last.values()) out.push(`- ${l.name}: ${l.value} ${l.unit} (${dmy(l.date)})${l.ref ? ` · ref. ${l.ref}` : ''}`);
  }

  // Dudas
  out.push('', 'Mis dudas');
  out.push(...(s.doubts?.length ? s.doubts.map(d => `- ${d}`) : ['- (ninguna apuntada)']));
  return out.join('\n');
}

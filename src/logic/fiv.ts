import type { Appointment, IvfMed, IvfPhase, Settings } from '../types';
import { diffDays, todayKey } from './dates';

export const IVF_PHASES: IvfPhase[] = ['preparacion', 'supresion', 'estimulacion', 'puncion', 'transferencia', 'betaespera'];
export const IVF_PHASE_LABEL: Record<IvfPhase, string> = {
  preparacion: 'Preparación', supresion: 'Supresión previa', estimulacion: 'Estimulación',
  puncion: 'Punción', transferencia: 'Transferencia', betaespera: 'Betaespera',
};
/** Fases en las que la pauta y la alarma se muestran en Hoy. */
export const ACTIVE_PHASES: IvfPhase[] = ['supresion', 'estimulacion', 'puncion', 'transferencia', 'betaespera'];

export function phaseDay(s: Settings, date: string): number | null {
  if (!s.ivfPhase || !s.ivfPhaseStart || date < s.ivfPhaseStart) return null;
  return diffDays(s.ivfPhaseStart, date) + 1;
}

/** Cabecera de Hoy durante el tratamiento; null fuera de él. */
export function ivfHeader(s: Settings, date: string): string | null {
  if (!s.ivfPhase || s.ivfPhase === 'preparacion') return null;
  const n = phaseDay(s, date);
  if (s.ivfPhase === 'estimulacion') return n ? `Día ${n} de estimulación` : 'Estimulación';
  if (s.ivfPhase === 'betaespera') return n ? `Betaespera · día ${n}` : 'Betaespera';
  return IVF_PHASE_LABEL[s.ivfPhase];
}

export function medsForDate(meds: IvfMed[], date: string): IvfMed[] {
  return meds.filter(m => m.start <= date && (!m.end || date <= m.end)).sort((a, b) => a.time.localeCompare(b.time));
}

export function analgesicNotice(phase: IvfPhase | undefined): string | null {
  return phase && ['estimulacion', 'puncion', 'transferencia', 'betaespera'].includes(phase)
    ? 'Antes de tomar un analgésico, consulta a tu clínica.' : null;
}

export const MISSED_DOSE = 'Si te has saltado una toma, llama a tu clínica ya. No te pongas doble.';
export const BETA_TEXT = 'Los síntomas en la betaespera no dicen si ha funcionado: hay mujeres embarazadas sin ninguno y otras con todos sin estarlo. Mientras tanto, vida tranquila, paseos y lo que te haga bien.';
export const SITES = ['Tripa izquierda', 'Tripa derecha', 'Muslo izquierdo', 'Muslo derecho'];

export interface AlarmInfo { clinicPhone?: string; urgentPhone?: string; today: string[]; now: string[] }

/** Cuándo llamar. Orientativo: lo que diga tu clínica manda. */
export function alarmInfo(s: Settings): AlarmInfo {
  return {
    clinicPhone: s.clinicPhone, urgentPhone: s.clinicUrgentPhone,
    today: [
      'La tripa se hincha mucho y cada día más',
      'Ganas más de 1 kg de un día para otro',
      'Orinas mucho menos de lo normal',
      'Náuseas o vómitos que no paran',
      'Fiebre de 38 °C o más',
      'Dolor que va a más después de la punción',
    ],
    now: [
      'Te cuesta mucho respirar o te duele el pecho',
      'Dolor muy fuerte en la tripa',
      'Sangrado muy abundante',
      'Mareo fuerte o desmayo',
    ],
  };
}

const pad = (n: number) => String(n).padStart(2, '0');
const compact = (d: string) => d.replace(/-/g, '');

function ev(uid: string, date: string, hm: string, summary: string, stamp: string, rrule?: string, minutes = 10): string[] {
  const [h, m] = hm.split(':');
  return [
    'BEGIN:VEVENT', `UID:${uid}@diario-endo`, `DTSTAMP:${stamp}`,
    `DTSTART:${compact(date)}T${pad(+h)}${pad(+m)}00`, `DURATION:PT${minutes}M`, `SUMMARY:${summary}`,
    ...(rrule ? [`RRULE:${rrule}`] : []),
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${summary}`, 'TRIGGER:-PT10M', 'END:VALARM',
    'END:VEVENT',
  ];
}

/** Agenda del tratamiento para el calendario del móvil: sin nombres de fármacos, dosis ni notas. */
export function agendaICS(meds: IvfMed[], appts: Appointment[], today: string = todayKey()): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi diario//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Mi agenda'];
  for (const m of meds) {
    if (!/^\d{1,2}:\d{2}$/.test(m.time)) continue;
    if (m.end && m.end < today) continue;
    const start = m.start < today ? today : m.start;
    // Sin fecha de fin: 60 días; se vuelve a exportar si la pauta sigue.
    const rrule = !m.end ? 'FREQ=DAILY;COUNT=60' : m.end > start ? `FREQ=DAILY;UNTIL=${compact(m.end)}T235959` : undefined;
    lines.push(...ev(`trat-${m.id ?? m.start + m.time}`, start, m.time, m.trigger ? 'Tratamiento (hora exacta)' : 'Tratamiento', stamp, rrule));
  }
  for (const a of appts) lines.push(...ev(`cita-${a.id ?? a.date}`, a.date, a.time && /^\d{1,2}:\d{2}$/.test(a.time) ? a.time : '09:00', 'Cita', stamp, undefined, 60));
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

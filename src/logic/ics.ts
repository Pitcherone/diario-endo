import type { Med, MedSlot, Settings } from '../types';

const SLOT_LABEL: Record<Exclude<MedSlot, 'demanda'>, string> = { desayuno: 'mañana', comida: 'mediodía', cena: 'noche' };

const pad = (n: number) => String(n).padStart(2, '0');
const ymd = (d: Date) => `${d.getFullYear()}${pad(d.getMonth() + 1)}${pad(d.getDate())}`;
const esc = (s: string) => s.replace(/\\/g, '\\\\').replace(/[,;]/g, m => '\\' + m).replace(/\n/g, '\\n');

function event(uid: string, day: Date, hm: string, summary: string, rrule: string, stamp: string, desc = ''): string[] {
  const [h, m] = hm.split(':');
  return [
    'BEGIN:VEVENT',
    `UID:${uid}@diario-endo`,
    `DTSTAMP:${stamp}`,
    `DTSTART:${ymd(day)}T${pad(+h)}${pad(+m)}00`,
    'DURATION:PT10M',
    `SUMMARY:${summary}`,
    ...(desc ? [`DESCRIPTION:${esc(desc)}`] : []),
    `RRULE:${rrule}`,
    'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${summary}`, 'TRIGGER:PT0M', 'END:VALARM',
    'END:VEVENT',
  ];
}

/** Horas "flotantes" (sin zona): Google Calendar las coloca en la hora local del móvil.
 *  Títulos discretos: el calendario puede verse en la pantalla de bloqueo o estar compartido. */
export function buildICS(meds: Med[], _s: Settings, from: Date = new Date()): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi diario//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Mi diario'];
  for (const slot of ['desayuno', 'comida', 'cena'] as const) {
    const list = meds.filter(m => m.active && !m.pending && m.slot === slot && /^\d{1,2}:\d{2}$/.test(m.time));
    if (!list.length) continue;
    const time = list.map(m => m.time.padStart(5, '0')).sort()[0];
    lines.push(...event(`supl-${slot}`, from, time, `Mis suplementos (${SLOT_LABEL[slot]})`, 'FREQ=DAILY', stamp));
  }
  lines.push(...event('registro', from, '21:30', 'Apuntar cómo estoy hoy', 'FREQ=DAILY', stamp));
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

import type { Med, MedSlot, Settings } from '../types';

const SLOT_LABEL: Record<Exclude<MedSlot, 'demanda'>, string> = { desayuno: 'desayuno', comida: 'comida', cena: 'cena' };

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

/** Horas "flotantes" (sin zona): Google Calendar las coloca en la hora local del móvil. */
export function buildICS(meds: Med[], _s: Settings, from: Date = new Date()): string {
  const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Diario Endo//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Diario Endo'];
  for (const slot of ['desayuno', 'comida', 'cena'] as const) {
    const list = meds.filter(m => m.active && !m.pending && m.slot === slot && /^\d{1,2}:\d{2}$/.test(m.time));
    if (!list.length) continue;
    const time = list.map(m => m.time.padStart(5, '0')).sort()[0];
    const names = list.map(m => m.name.replace(/[,;\\\n]/g, ' ')).join('\\, ');
    lines.push(...event(`supl-${slot}`, from, time, `Suplementos ${SLOT_LABEL[slot]}: ${names}`, 'FREQ=DAILY', stamp,
      list.map(m => `${m.name}: ${m.dose}`).join('\n')));
  }
  lines.push(...event('entreno', from, '17:15', 'Entreno de 1 h (mira la sesión en Diario Endo)', 'FREQ=DAILY', stamp));
  lines.push(...event('registro', from, '21:30', 'Registro del día en Diario Endo', 'FREQ=DAILY', stamp));
  lines.push(...event('copia', from, '20:00', 'Copia de seguridad de Diario Endo', 'FREQ=WEEKLY;BYDAY=SU', stamp));
  lines.push('END:VCALENDAR');
  return lines.join('\r\n') + '\r\n';
}

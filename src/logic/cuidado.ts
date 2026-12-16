import { diffDays } from './dates';

/** Mensajes cortos y cálidos para Hoy. Sin "deberías", sin culpa. */
const MESSAGES = [
  'Hoy basta con lo que puedas. Lo demás también cuenta.',
  'Escucharte también es cuidarte.',
  'Un paso pequeño sigue siendo un paso.',
  'Tu cuerpo está haciendo mucho. Trátalo con cariño.',
  'Descansar también es parte del plan.',
  'No hace falta hacerlo perfecto para que sirva.',
  'Respira hondo un momento: lo estás haciendo bien.',
  'Lo que apuntes hoy ayudará a tu equipo médico a conocerte mejor.',
  'Un vaso de agua, un paseo, una buena comida: suma.',
  'Hay días de subir y días de parar. Los dos valen.',
  'Date permiso para ir a tu ritmo.',
  'Cada día que te cuidas, cuenta.',
];

export function dailyMessage(date: string): string {
  let h = 0;
  for (const c of date) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return MESSAGES[h % MESSAGES.length];
}

/** Tras 3 o más días sin apuntar nada, un recibimiento sin reproches. */
export function absenceMessage(lastActive: string | undefined, today: string): string | null {
  if (!lastActive || diffDays(lastActive, today) < 3) return null;
  return 'Qué bien verte. Los días vacíos no cuentan en contra: seguimos desde hoy.';
}

export const PAIN_CARD = {
  title: 'Para un día de dolor',
  steps: [
    'Calor local en la tripa o la zona lumbar, 15–20 min, siempre con una tela entre la piel y la bolsa o la manta.',
    'Postura del niño con un cojín bajo la tripa, o tumbada de lado con una almohada entre las rodillas.',
    '5 min de respiración con la barriga: coge aire en 4 s y suéltalo en 6 s, dejando que la zona de abajo se suelte.',
    'Para el dolor, lo que te haya pautado tu médica.',
  ],
  alarm: 'Si el dolor es muy distinto al habitual, tienes fiebre o sangras mucho, llama a tu clínica o ve a urgencias (112).',
};

export type Equipment = 'ninguno' | 'mancuernas' | 'gomas' | 'banco' | 'fitball' | 'esterilla' | 'piscina';
export type Kind = 'fuerza_sup' | 'fuerza_inf' | 'core' | 'movilidad' | 'cardio_suave' | 'estiramiento' | 'respiracion' | 'agua';

export interface Exercise { id: string; name: string; how: string; equipment: Equipment; kind: Kind; impact: false; }

const e = (id: string, name: string, kind: Kind, equipment: Equipment, how: string): Exercise => ({ id, name, how, kind, equipment, impact: false });

/** Biblioteca sin impacto. Nada de saltos, carrera ni sentadilla profunda con carga. */
export const EXERCISES: Exercise[] = [
  // Tren superior
  e('remo_manc', 'Remo con mancuerna apoyada en banco', 'fuerza_sup', 'mancuernas', 'Rodilla y mano en el banco, espalda recta. Sube el codo pegado al cuerpo y baja despacio.'),
  e('press_banco_manc', 'Press de pecho con mancuernas en banco', 'fuerza_sup', 'mancuernas', 'Tumbada en el banco, pies en el suelo. Empuja hacia arriba sin bloquear codos y baja controlando.'),
  e('press_hombro_sentada', 'Press de hombro sentada', 'fuerza_sup', 'mancuernas', 'Sentada con la espalda apoyada. Empuja por encima de la cabeza sin arquear la zona lumbar.'),
  e('remo_goma', 'Remo con goma', 'fuerza_sup', 'gomas', 'Goma anclada a la altura del pecho. Tira llevando los omóplatos atrás y abajo.'),
  e('face_pull', 'Aperturas posteriores con goma', 'fuerza_sup', 'gomas', 'Brazos al frente, abre la goma hacia los lados juntando escápulas. Bueno para la espalda alta.'),
  e('curl_biceps', 'Curl de bíceps', 'fuerza_sup', 'mancuernas', 'De pie o sentada, codos pegados. Sube y baja despacio.'),
  e('triceps_banco', 'Extensión de tríceps tumbada', 'fuerza_sup', 'mancuernas', 'Tumbada en el banco, codos apuntando al techo. Baja la mancuerna hacia la frente y extiende.'),
  e('flexion_pared', 'Flexiones en pared o en banco', 'fuerza_sup', 'ninguno', 'Manos en la pared o el banco, cuerpo recto. Baja el pecho y empuja.'),
  // Tren inferior (rodilla protegida)
  e('puente_gluteo', 'Puente de glúteo', 'fuerza_inf', 'esterilla', 'Tumbada boca arriba, rodillas dobladas. Sube la cadera apretando glúteos, sin arquear la lumbar.'),
  e('hip_thrust_banco', 'Hip thrust con espalda en banco', 'fuerza_inf', 'mancuernas', 'Espalda alta en el banco, mancuerna sobre la cadera. Sube hasta alinear tronco y muslos.'),
  e('peso_muerto_rumano', 'Peso muerto rumano con mancuernas', 'fuerza_inf', 'mancuernas', 'Rodillas un poco flexionadas, lleva la cadera atrás con la espalda recta y baja hasta media pierna.'),
  e('sentadilla_banco', 'Sentadilla a banco', 'fuerza_inf', 'banco', 'Siéntate y levántate del banco sin dejarte caer. Rodillas en la línea de los pies. Sin peso al principio.'),
  e('step_up_bajo', 'Subida a escalón bajo', 'fuerza_inf', 'banco', 'Escalón o banco bajo. Sube apoyando todo el pie y baja despacio. Si molesta la rodilla, sustituir por puente.'),
  e('abduccion_goma', 'Abducción de cadera con goma', 'fuerza_inf', 'gomas', 'Goma sobre las rodillas, tumbada de lado o de pie. Abre la pierna sin girar la cadera.'),
  e('isquio_fitball', 'Curl de isquios con fitball', 'fuerza_inf', 'fitball', 'Tumbada, talones sobre el fitball. Sube la cadera y acerca la pelota hacia ti.'),
  e('gemelos', 'Elevación de talones', 'fuerza_inf', 'ninguno', 'De pie apoyada en la pared. Sube a puntillas y baja lento.'),
  e('sentadilla_silla', 'Sentadilla a silla', 'fuerza_inf', 'ninguno', 'Siéntate y levántate de una silla sin ayudarte de las manos.'),
  // Core suave (sin presión abdominal fuerte)
  e('bird_dog', 'Bird-dog (cuadrupedia)', 'core', 'esterilla', 'A cuatro patas, estira brazo y pierna contrarios sin mover la cadera. Alterna.'),
  e('dead_bug', 'Dead bug suave', 'core', 'esterilla', 'Boca arriba, brazos al techo y rodillas a 90°. Baja brazo y pierna contrarios sin despegar la lumbar.'),
  e('plancha_lateral_rod', 'Plancha lateral con rodillas', 'core', 'esterilla', 'De lado apoyada en antebrazo y rodillas. Mantén la cadera alta.'),
  e('pallof', 'Press Pallof con goma', 'core', 'gomas', 'Goma anclada a un lado. Empuja al frente sin dejar que te gire.'),
  e('fitball_equilibrio', 'Sentada en fitball con elevación de pie', 'core', 'fitball', 'Sentada en el fitball, levanta un pie unos segundos manteniendo el equilibrio.'),
  // Movilidad / estiramientos / respiración
  e('gato_vaca', 'Gato-vaca', 'movilidad', 'esterilla', 'A cuatro patas, redondea y extiende la espalda despacio con la respiración.'),
  e('rotacion_toracica', 'Rotación torácica en cuadrupedia', 'movilidad', 'esterilla', 'Mano en la nuca, gira el codo hacia el techo y vuelve. Movimiento suave.'),
  e('movilidad_cadera', 'Círculos y balanceo de cadera', 'movilidad', 'ninguno', 'Círculos amplios de cadera y balanceos de pierna apoyada en la pared.'),
  e('fitball_pelvis', 'Movilidad pélvica en fitball', 'movilidad', 'fitball', 'Sentada en el fitball, dibuja círculos y ochos con la pelvis. Alivia la zona lumbar.'),
  e('postura_nino', 'Postura del niño', 'estiramiento', 'esterilla', 'Rodillas abiertas, glúteos a los talones y brazos al frente. Respira hacia la espalda baja.'),
  e('estiramiento_psoas', 'Estiramiento de psoas en caballero', 'estiramiento', 'esterilla', 'Una rodilla en el suelo, avanza la cadera suavemente.'),
  e('estiramiento_isquios', 'Estiramiento de isquios con goma', 'estiramiento', 'gomas', 'Boca arriba, goma en el pie, sube la pierna recta sin forzar.'),
  e('estiramiento_pecho', 'Estiramiento de pecho en pared', 'estiramiento', 'ninguno', 'Antebrazo en el marco de la puerta, gira el cuerpo hacia el lado contrario.'),
  e('resp_diafragmatica', 'Respiración diafragmática', 'respiracion', 'esterilla', 'Tumbada, manos en el abdomen. Inspira 4 s inflando la barriga, espira 6 s. Relaja el suelo pélvico.'),
  // Cardio suave
  e('caminata', 'Caminata a ritmo vivo', 'cardio_suave', 'ninguno', 'Ritmo en el que puedas hablar pero no cantar. Si duele, bajar el ritmo.'),
  e('caminata_suave', 'Caminata suave', 'cardio_suave', 'ninguno', 'Paseo tranquilo, sin prisa.'),
  // Piscina
  e('agua_calentamiento', 'Calentamiento en agua', 'agua', 'piscina', 'Nado muy suave a cualquier estilo o caminar dentro del agua.'),
  e('tabla_patada', 'Patada de crol con tabla', 'agua', 'piscina', 'Tabla al frente, patada desde la cadera, piernas casi rectas.'),
  e('respiracion_crol', 'Ejercicio de respiración lateral', 'agua', 'piscina', 'Con tabla, saca la cara de lado para respirar cada 3 brazadas. Sin prisa.'),
  e('series_crol', 'Series de crol', 'agua', 'piscina', 'Nada los largos indicados a ritmo cómodo, descansando 30–45 s entre cada uno.'),
  e('agua_vuelta_calma', 'Vuelta a la calma en agua', 'agua', 'piscina', 'Nado muy suave de espalda o braza y estiramientos en el bordillo.'),
];

export const byId = (id: string) => EXERCISES.find(x => x.id === id)!;

/** Búsqueda clara para ver cómo se hace cada ejercicio (vídeo en YouTube e imágenes). */
const SEARCH: Record<string, string> = {
  remo_manc: 'remo con mancuerna a una mano apoyada en banco técnica',
  press_banco_manc: 'press de pecho con mancuernas en banco técnica',
  press_hombro_sentada: 'press de hombro sentado con mancuernas técnica',
  remo_goma: 'remo sentado con banda elástica en casa técnica',
  face_pull: 'aperturas posteriores con banda elástica band pull apart',
  curl_biceps: 'curl de bíceps con mancuernas técnica',
  triceps_banco: 'extensión de tríceps tumbado con mancuernas',
  flexion_pared: 'flexiones en pared o inclinadas en banco principiantes',
  puente_gluteo: 'puente de glúteo en el suelo técnica',
  hip_thrust_banco: 'hip thrust con mancuerna espalda en banco en casa',
  peso_muerto_rumano: 'peso muerto rumano con mancuernas técnica',
  sentadilla_banco: 'sentadilla a banco principiantes técnica',
  step_up_bajo: 'subida al banco step up principiantes',
  abduccion_goma: 'abducción de cadera tumbada de lado con banda elástica',
  isquio_fitball: 'curl femoral con fitball',
  gemelos: 'elevación de talones de pie gemelos',
  sentadilla_silla: 'sentadilla a silla principiantes',
  bird_dog: 'bird dog ejercicio en cuadrupedia',
  dead_bug: 'dead bug ejercicio principiantes',
  plancha_lateral_rod: 'plancha lateral con rodillas apoyadas',
  pallof: 'press pallof con banda elástica',
  fitball_equilibrio: 'equilibrio sentada en fitball levantando un pie',
  gato_vaca: 'ejercicio gato vaca movilidad columna',
  rotacion_toracica: 'rotación torácica en cuadrupedia mano en la nuca',
  movilidad_cadera: 'movilidad de cadera de pie círculos',
  fitball_pelvis: 'movilidad pélvica sentada en fitball círculos',
  postura_nino: 'postura del niño yoga',
  estiramiento_psoas: 'estiramiento de psoas de rodillas',
  estiramiento_isquios: 'estiramiento de isquiotibiales tumbado con banda elástica',
  estiramiento_pecho: 'estiramiento de pectoral en el marco de la puerta',
  resp_diafragmatica: 'respiración diafragmática tumbada',
  tabla_patada: 'patada de crol con tabla técnica',
  respiracion_crol: 'ejercicio respiración lateral crol con tabla',
  series_crol: 'técnica de crol para principiantes',
};

export function mediaFor(id: string): { video: string; images: string } | null {
  const q = SEARCH[id];
  if (!q) return null;
  const e = encodeURIComponent(q);
  return { video: `https://www.youtube.com/results?search_query=${e}`, images: `https://www.google.com/search?tbm=isch&q=${e}` };
}

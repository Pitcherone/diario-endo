export type Equipment = 'ninguno' | 'mancuernas' | 'gomas' | 'banco' | 'fitball' | 'esterilla' | 'piscina';
export type Kind = 'fuerza_sup' | 'fuerza_inf' | 'core' | 'movilidad' | 'cardio_suave' | 'estiramiento' | 'respiracion' | 'agua';

export interface Exercise { id: string; name: string; how: string; stop: string; equipment: Equipment; kind: Kind; impact: false; }

const STOP_FUERZA = 'Para si notas dolor en la pelvis o la tripa, pinchazos o te falta el aire.';
const STOP_SUAVE = 'Para si duele en vez de aliviar.';
const STOP_AGUA = 'Sal del agua si notas dolor en la pelvis, mareo o mucho cansancio.';

const e = (id: string, name: string, kind: Kind, equipment: Equipment, how: string, stop?: string): Exercise => ({
  id, name, how, kind, equipment, impact: false,
  stop: stop ?? (kind === 'agua' ? STOP_AGUA : kind === 'fuerza_sup' || kind === 'fuerza_inf' || kind === 'core' ? STOP_FUERZA : STOP_SUAVE),
});

/** Biblioteca sin impacto ni presión abdominal fuerte. Lo que te haya enseñado tu fisio manda sobre estos textos. */
export const EXERCISES: Exercise[] = [
  // Tren superior
  e('remo_manc', 'Remo con mancuerna apoyada en el banco', 'fuerza_sup', 'mancuernas', 'Rodilla y mano en el banco, espalda recta. Sube el codo pegado al cuerpo y baja despacio.'),
  e('press_banco_manc', 'Empujar las mancuernas hacia arriba tumbada (press de pecho)', 'fuerza_sup', 'mancuernas', 'Tumbada en el banco, pies en el suelo. Empuja hacia arriba sin bloquear codos y baja controlando.'),
  e('press_hombro_sentada', 'Subir las mancuernas por encima de la cabeza, sentada', 'fuerza_sup', 'mancuernas', 'Sentada con la espalda apoyada. Empuja hacia arriba sin arquear la zona lumbar.'),
  e('remo_goma', 'Tirar de la goma hacia ti (remo)', 'fuerza_sup', 'gomas', 'Goma anclada a la altura del pecho. Tira llevando los hombros atrás y abajo.'),
  e('face_pull', 'Abrir la goma con los brazos al frente', 'fuerza_sup', 'gomas', 'Brazos al frente, abre la goma hacia los lados juntando las escápulas. Bueno para la espalda alta.'),
  e('curl_biceps', 'Doblar los codos con mancuernas (bíceps)', 'fuerza_sup', 'mancuernas', 'De pie o sentada, codos pegados. Sube y baja despacio.'),
  e('triceps_banco', 'Estirar los brazos tumbada (tríceps)', 'fuerza_sup', 'mancuernas', 'Tumbada en el banco, codos apuntando al techo. Baja la mancuerna hacia la frente y estira.'),
  e('flexion_pared', 'Flexiones en la pared o en el banco', 'fuerza_sup', 'ninguno', 'Manos en la pared o el banco, cuerpo recto. Baja el pecho y empuja.'),
  // Tren inferior (rodilla protegida)
  e('puente_gluteo', 'Subir la cadera tumbada', 'fuerza_inf', 'esterilla', 'Tumbada boca arriba, rodillas dobladas y pies en el suelo. Suelta el aire y sube la cadera despacio, sin apretar fuerte los glúteos ni arquear la zona lumbar. Baja vértebra a vértebra.'),
  e('peso_muerto_rumano', 'Bisagra de cadera con mancuernas (peso muerto rumano)', 'fuerza_inf', 'mancuernas', 'Rodillas un poco dobladas, lleva la cadera atrás con la espalda recta y baja hasta media pierna.', 'Para si notas tirón en la zona lumbar o dolor en la pelvis.'),
  e('sentadilla_banco', 'Sentarse y levantarse del banco', 'fuerza_inf', 'banco', 'Siéntate y levántate del banco sin dejarte caer. Rodillas en la línea de los pies. Sin peso al principio.', 'Para si molesta la rodilla o la pelvis.'),
  e('step_up_bajo', 'Subir a un escalón bajo', 'fuerza_inf', 'banco', 'Escalón o banco bajo. Sube apoyando todo el pie y baja despacio.', 'Si molesta la rodilla, cámbialo por subir la cadera tumbada.'),
  e('abduccion_goma', 'Abrir la pierna con la goma, tumbada de lado', 'fuerza_inf', 'gomas', 'Goma sobre las rodillas, tumbada de lado. Abre la pierna de arriba sin girar la cadera.'),
  e('isquio_fitball', 'Acercar el fitball con los talones', 'fuerza_inf', 'fitball', 'Tumbada, talones sobre el fitball. Sube un poco la cadera y acerca la pelota hacia ti.'),
  e('gemelos', 'Ponerse de puntillas', 'fuerza_inf', 'ninguno', 'De pie apoyada en la pared. Sube a puntillas y baja lento.'),
  e('sentadilla_silla', 'Sentarse y levantarse de una silla', 'fuerza_inf', 'ninguno', 'Siéntate y levántate de una silla sin ayudarte de las manos.'),
  // Core suave (solo en movilidad, versión suave)
  e('bird_dog', 'Brazo y pierna contrarios a cuatro patas', 'core', 'esterilla', 'A cuatro patas, estira un brazo y la pierna contraria sin mover la cadera. Alterna. Respira tranquila.'),
  e('dead_bug', 'Brazo y pierna contrarios tumbada boca arriba', 'core', 'esterilla', 'Boca arriba, rodillas dobladas a 90°. Desliza un talón hacia delante y el brazo contrario atrás sin despegar la zona lumbar. Versión suave: solo el talón.'),
  // Movilidad / estiramientos / respiración
  e('gato_vaca', 'Redondear y estirar la espalda a cuatro patas (gato-vaca)', 'movilidad', 'esterilla', 'A cuatro patas, redondea y estira la espalda despacio siguiendo la respiración.'),
  e('rotacion_toracica', 'Girar el codo hacia el techo a cuatro patas', 'movilidad', 'esterilla', 'Mano en la nuca, gira el codo hacia el techo y vuelve. Movimiento suave.'),
  e('movilidad_cadera', 'Círculos y balanceo de cadera', 'movilidad', 'ninguno', 'Círculos amplios de cadera y balanceos de pierna apoyada en la pared.'),
  e('fitball_pelvis', 'Círculos con la pelvis sentada en el fitball', 'movilidad', 'fitball', 'Sentada en el fitball, dibuja círculos y ochos con la pelvis. Alivia la zona lumbar.'),
  e('mariposa_tumbada', 'Mariposa tumbada', 'movilidad', 'esterilla', 'Boca arriba, junta las plantas de los pies y deja caer las rodillas hacia los lados. Pon un cojín debajo de cada rodilla si tira. Respira hacia la barriga.'),
  e('rotacion_tumbada', 'Rotación suave tumbada', 'movilidad', 'esterilla', 'Boca arriba, rodillas dobladas y juntas. Déjalas caer despacio hacia un lado y luego al otro, con los hombros en el suelo.'),
  e('postura_nino', 'Postura del niño', 'estiramiento', 'esterilla', 'Rodillas abiertas, glúteos hacia los talones y brazos al frente. Un cojín bajo la tripa si te alivia. Respira hacia la espalda baja.'),
  e('estiramiento_psoas', 'Estirar la parte de delante de la cadera, de rodillas', 'estiramiento', 'esterilla', 'Una rodilla en el suelo, avanza la cadera suavemente.'),
  e('estiramiento_isquios', 'Estirar la parte de atrás de la pierna con la goma', 'estiramiento', 'gomas', 'Boca arriba, goma en el pie, sube la pierna recta sin forzar.'),
  e('estiramiento_pecho', 'Estirar el pecho en el marco de la puerta', 'estiramiento', 'ninguno', 'Antebrazo en el marco de la puerta, gira el cuerpo hacia el lado contrario.'),
  e('resp_diafragmatica', 'Respirar con la barriga', 'respiracion', 'esterilla', 'Tumbada, manos en la tripa. Coge aire 4 s inflando la barriga y suéltalo en 6 s.'),
  e('descenso_suelo_pelvico', 'Soltar el suelo pélvico (descenso)', 'respiracion', 'esterilla', 'Tumbada o sentada cómoda. Al coger aire, deja que la zona de abajo se ablande y baje, como al empezar a hacer pis. Sin empujar ni apretar.', 'Para si notas dolor; aquí no hay que apretar nada.'),
  // Cardio suave
  e('caminata', 'Caminata a ritmo vivo', 'cardio_suave', 'ninguno', 'Ritmo en el que puedas hablar pero no cantar.', 'Si duele, baja el ritmo o vuelve a casa paseando.'),
  e('caminata_suave', 'Paseo tranquilo', 'cardio_suave', 'ninguno', 'Paseo tranquilo, sin prisa.'),
  // Piscina
  e('agua_calentamiento', 'Calentamiento en el agua', 'agua', 'piscina', 'Nado muy suave a cualquier estilo o caminar dentro del agua.'),
  e('tabla_patada', 'Patada de crol con tabla', 'agua', 'piscina', 'Tabla al frente, patada desde la cadera, piernas casi rectas.'),
  e('respiracion_crol', 'Respirar de lado con la tabla', 'agua', 'piscina', 'Con tabla, saca la cara de lado para respirar cada 3 brazadas. Sin prisa.'),
  e('series_crol', 'Largos de crol', 'agua', 'piscina', 'Nada los largos indicados a ritmo cómodo, descansando 30–45 s entre cada uno.'),
  e('agua_vuelta_calma', 'Vuelta a la calma en el agua', 'agua', 'piscina', 'Nado muy suave de espalda o braza y estiramientos en el bordillo.'),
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
  puente_gluteo: 'puente de glúteo suave en el suelo principiantes',
  mariposa_tumbada: 'mariposa tumbada supta baddha konasana con cojines',
  rotacion_tumbada: 'rotación de rodillas tumbada boca arriba suave',
  descenso_suelo_pelvico: 'relajación del suelo pélvico respiración',
  peso_muerto_rumano: 'peso muerto rumano con mancuernas técnica',
  sentadilla_banco: 'sentadilla a banco principiantes técnica',
  step_up_bajo: 'subida al banco step up principiantes',
  abduccion_goma: 'abducción de cadera tumbada de lado con banda elástica',
  isquio_fitball: 'curl femoral con fitball',
  gemelos: 'elevación de talones de pie gemelos',
  sentadilla_silla: 'sentadilla a silla principiantes',
  bird_dog: 'bird dog ejercicio en cuadrupedia',
  dead_bug: 'dead bug suave deslizando talón principiantes',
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

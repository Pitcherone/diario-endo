/** Dibujos sencillos de cada ejercicio (figura de líneas, inicio → final). Se generan aquí: sin imágenes externas. */
type Pt = [number, number];

type Prop =
  | { t: 'bench' | 'box'; x: number; y: number; w: number }
  | { t: 'chair'; x: number; y: number; w: number }
  | { t: 'ball'; x: number; y: number; r: number }
  | { t: 'db' | 'board' | 'pillow'; at: Pt }
  | { t: 'band' | 'arrow'; a: Pt; b: Pt }
  | { t: 'wall'; x: number }
  | { t: 'water'; y: number }
  | { t: 'belly'; a: Pt; b: Pt; h: number };

export interface Pose {
  H: Pt; N: Pt; P: Pt; S?: Pt;
  E: Pt; W: Pt; K: Pt; F: Pt; T?: Pt;
  E2?: Pt; W2?: Pt; K2?: Pt; F2?: Pt; T2?: Pt;
  props?: Prop[];
  floor?: boolean;
  cap?: string;
}
export interface Figure { frames: Pose[] }

const DARK = '#8e4459', LIGHT = '#dcb3bf', PROP = '#cdb9a8';
const n = (v: number) => Math.round(v * 10) / 10;
const line = (a: Pt, b: Pt, c: string, w: number, extra = '') =>
  `<line x1="${n(a[0])}" y1="${n(a[1])}" x2="${n(b[0])}" y2="${n(b[1])}" stroke="${c}" stroke-width="${w}" stroke-linecap="round"${extra}/>`;

function prop(p: Prop): string {
  switch (p.t) {
    case 'bench': return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="4" rx="1" fill="${PROP}"/>` + line([p.x + 3, p.y + 4], [p.x + 3, 60], PROP, 2) + line([p.x + p.w - 3, p.y + 4], [p.x + p.w - 3, 60], PROP, 2);
    case 'box': return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="${60 - p.y}" rx="1" fill="${PROP}"/>`;
    case 'chair': return `<rect x="${p.x}" y="${p.y}" width="${p.w}" height="3" rx="1" fill="${PROP}"/>` + line([p.x + 2, p.y + 3], [p.x + 2, 60], PROP, 2) + line([p.x + p.w - 2, p.y + 3], [p.x + p.w - 2, 60], PROP, 2) + line([p.x + 1, p.y - 20], [p.x + 1, p.y], PROP, 2.5);
    case 'ball': return `<circle cx="${p.x}" cy="${p.y}" r="${p.r}" fill="#efd3db" stroke="${LIGHT}"/>`;
    case 'db': return `<rect x="${n(p.at[0] - 4)}" y="${n(p.at[1] - 1.5)}" width="8" height="3" rx="1" fill="#555"/>`;
    case 'board': return `<rect x="${n(p.at[0] - 2)}" y="${n(p.at[1] - 1.5)}" width="12" height="3" rx="1.5" fill="#f2c14e"/>`;
    case 'pillow': return `<ellipse cx="${p.at[0]}" cy="${p.at[1]}" rx="6" ry="2.6" fill="#e8e0f0"/>`;
    case 'band': return line(p.a, p.b, '#3d8a5a', 1.4);
    case 'wall': return line([p.x, -8], [p.x, 60], '#bbb', 2);
    case 'water': return `<rect x="0" y="${p.y}" width="100" height="${64 - p.y}" fill="#dcedf6"/>` + line([0, p.y], [100, p.y], '#9cc7de', 1);
    case 'belly': {
      const m: Pt = [(p.a[0] + p.b[0]) / 2, Math.min(p.a[1], p.b[1]) - p.h];
      return `<path d="M${p.a[0]} ${p.a[1]} Q${m[0]} ${n(m[1] - p.h)} ${p.b[0]} ${p.b[1]}" fill="#f3dde3" stroke="${DARK}" stroke-width="1.5"/>`;
    }
    case 'arrow': {
      const [ax, ay] = p.a, [bx, by] = p.b, ang = Math.atan2(by - ay, bx - ax), L = 3;
      const h1: Pt = [bx - L * Math.cos(ang - 0.5), by - L * Math.sin(ang - 0.5)], h2: Pt = [bx - L * Math.cos(ang + 0.5), by - L * Math.sin(ang + 0.5)];
      return line(p.a, p.b, '#d08a2c', 1.4) + line(p.b, h1, '#d08a2c', 1.4) + line(p.b, h2, '#d08a2c', 1.4);
    }
  }
}

export function figureSvg(f: Pose): string {
  const E2 = f.E2 ?? f.E, W2 = f.W2 ?? f.W, K2 = f.K2 ?? f.K, F2 = f.F2 ?? f.F;
  const T2 = f.T2 ?? (f.F2 ? undefined : f.T);
  const parts: string[] = [];
  if (f.floor !== false) parts.push(line([0, 60.8], [100, 60.8], '#d8cfc8', 1.2));
  const back = (f.props ?? []).filter(p => p.t !== 'db' && p.t !== 'band' && p.t !== 'arrow' && p.t !== 'board');
  const front = (f.props ?? []).filter(p => !back.includes(p));
  parts.push(...back.map(prop));
  // Brazo y pierna del otro lado, más claros
  parts.push(line(f.N, E2, LIGHT, 3), line(E2, W2, LIGHT, 3), line(f.P, K2, LIGHT, 3.2), line(K2, F2, LIGHT, 3.2));
  if (T2) parts.push(line(F2, T2, LIGHT, 2.6));
  // Tronco (con curva si hay S), piernas, brazos y cabeza
  parts.push(f.S
    ? `<path d="M${f.N[0]} ${f.N[1]} Q${f.S[0]} ${f.S[1]} ${f.P[0]} ${f.P[1]}" fill="none" stroke="${DARK}" stroke-width="3.8" stroke-linecap="round"/>`
    : line(f.N, f.P, DARK, 3.8));
  parts.push(line(f.P, f.K, DARK, 3.2), line(f.K, f.F, DARK, 3.2));
  if (f.T) parts.push(line(f.F, f.T, DARK, 2.6));
  parts.push(line(f.N, f.E, DARK, 3), line(f.E, f.W, DARK, 3));
  parts.push(`<circle cx="${f.H[0]}" cy="${f.H[1]}" r="4.6" fill="${DARK}"/>`);
  parts.push(...front.map(prop));
  return `<svg viewBox="0 -8 100 72" xmlns="http://www.w3.org/2000/svg" role="img">${parts.join('')}</svg>`;
}

// ---------- Posturas base ----------
const STAND: Pose = { H: [50, 10], N: [50, 17], P: [50, 35], E: [50, 26], W: [50, 34], K: [50, 47], F: [50, 60], T: [55, 60] };
const SUP: Pose = { H: [14, 54], N: [22, 57], P: [45, 57], E: [32, 58], W: [40, 59], K: [57, 45], F: [66, 59], T: [71, 59] };
const QUAD: Pose = { H: [75, 36], N: [67, 40], P: [40, 40], E: [67, 50], W: [67, 60], K: [40, 60], F: [24, 60] };
const SWIM: Pose = { floor: false, H: [80, 31], N: [72, 33], P: [46, 33], K: [33, 33], F: [20, 31], K2: [33, 35], F2: [20, 38], E: [82, 31], W: [92, 32], E2: [62, 38], W2: [52, 37], props: [{ t: 'water', y: 30 }] };
const on = (p: Pose, x: Partial<Pose>): Pose => ({ ...p, ...x });

const BENCH_REMO: Prop = { t: 'bench', x: 20, y: 42, w: 50 };
const BENCH_PRESS: Prop = { t: 'bench', x: 12, y: 44, w: 50 };
const PRESS: Pose = { H: [16, 39], N: [24, 42], P: [50, 42], K: [60, 46], F: [62, 60], T: [67, 60], E: [28, 47], W: [28, 38] };
const SQUAT_A: Pose = { H: [52, 10], N: [51, 17], P: [48, 35], K: [50, 47], F: [50, 60], T: [55, 60], E: [58, 21], W: [66, 21] };
const SQUAT_B: Pose = { H: [57, 19], N: [52, 25], P: [38, 40], K: [54, 40], F: [52, 60], T: [57, 60], E: [61, 28], W: [70, 28] };
const RESP_A: Pose = on(SUP, { E: [30, 59], W: [35, 46], props: [{ t: 'belly', a: [26, 56], b: [44, 56], h: 5 }] });
const RESP_B: Pose = on(SUP, { E: [30, 59], W: [35, 54], props: [{ t: 'belly', a: [26, 56], b: [44, 56], h: 1 }] });
const WALK: Pose = { H: [52, 10], N: [51, 17], P: [50, 35], K: [55, 47], F: [60, 60], T: [65, 60], K2: [46, 48], F2: [39, 59], T2: [44, 60], E: [46, 25], W: [43, 33], E2: [55, 25], W2: [59, 32] };
const KICK: Pose = on(SWIM, { E: [82, 32], W: [90, 33], E2: [82, 33], W2: [90, 34], props: [{ t: 'water', y: 30 }, { t: 'board', at: [91, 33] }] });

export const FIGURES: Record<string, Figure> = {
  remo_manc: { frames: [
    { H: [77, 30], N: [69, 33], P: [40, 33], E2: [72, 37], W2: [74, 42], K2: [36, 42], F2: [24, 42], K: [46, 47], F: [46, 60], T: [51, 60], E: [69, 41], W: [69, 49], props: [BENCH_REMO, { t: 'db', at: [69, 49] }] },
    { H: [77, 30], N: [69, 33], P: [40, 33], E2: [72, 37], W2: [74, 42], K2: [36, 42], F2: [24, 42], K: [46, 47], F: [46, 60], T: [51, 60], E: [60, 28], W: [64, 36], props: [BENCH_REMO, { t: 'db', at: [64, 36] }] },
  ] },
  press_banco_manc: { frames: [
    on(PRESS, { props: [BENCH_PRESS, { t: 'db', at: [28, 38] }] }),
    on(PRESS, { E: [27, 31], W: [27, 23], props: [BENCH_PRESS, { t: 'db', at: [27, 23] }] }),
  ] },
  press_hombro_sentada: { frames: [
    { H: [42, 13], N: [41, 20], P: [40, 38], K: [55, 39], F: [56, 60], T: [61, 60], E: [45, 28], W: [47, 19], props: [{ t: 'chair', x: 34, y: 40, w: 20 }, { t: 'db', at: [47, 19] }] },
    { H: [42, 13], N: [41, 20], P: [40, 38], K: [55, 39], F: [56, 60], T: [61, 60], E: [44, 10], W: [44, 1], props: [{ t: 'chair', x: 34, y: 40, w: 20 }, { t: 'db', at: [44, 1] }] },
  ] },
  remo_goma: { frames: [
    on(STAND, { E: [58, 18], W: [67, 19], props: [{ t: 'wall', x: 94 }, { t: 'band', a: [94, 19], b: [67, 19] }] }),
    on(STAND, { E: [40, 20], W: [49, 20], props: [{ t: 'wall', x: 94 }, { t: 'band', a: [94, 19], b: [49, 20] }] }),
  ] },
  face_pull: { frames: [
    { H: [50, 9], N: [50, 16], P: [50, 35], K: [46, 47], F: [45, 60], K2: [54, 47], F2: [55, 60], E: [44, 22], W: [47, 20], E2: [56, 22], W2: [53, 20], props: [{ t: 'band', a: [47, 20], b: [53, 20] }], cap: 'De frente: brazos delante' },
    { H: [50, 9], N: [50, 16], P: [50, 35], K: [46, 47], F: [45, 60], K2: [54, 47], F2: [55, 60], E: [37, 17], W: [26, 17], E2: [63, 17], W2: [74, 17], props: [{ t: 'band', a: [26, 17], b: [74, 17] }], cap: 'Abre la goma' },
  ] },
  curl_biceps: { frames: [
    on(STAND, { W: [52, 35], props: [{ t: 'db', at: [52, 35] }] }),
    on(STAND, { W: [55, 18], props: [{ t: 'db', at: [55, 18] }] }),
  ] },
  triceps_banco: { frames: [
    on(PRESS, { E: [29, 26], W: [19, 32], props: [BENCH_PRESS, { t: 'db', at: [19, 32] }] }),
    on(PRESS, { E: [29, 26], W: [29, 16], props: [BENCH_PRESS, { t: 'db', at: [29, 16] }] }),
  ] },
  flexion_pared: { frames: [
    { F: [30, 60], T: [35, 60], K: [40, 50], P: [49, 40], N: [64, 24], H: [69, 19], E: [73, 28], W: [82, 25], props: [{ t: 'wall', x: 83 }] },
    { F: [30, 60], T: [35, 60], K: [41, 50], P: [53, 39], N: [71, 22], H: [76, 17], E: [74, 31], W: [82, 25], props: [{ t: 'wall', x: 83 }] },
  ] },
  puente_gluteo: { frames: [
    SUP,
    on(SUP, { H: [15, 54], N: [23, 56], P: [46, 44], K: [60, 38], E: [32, 57], W: [40, 59], cap: 'Sube despacio, sin apretar' }),
  ] },
  peso_muerto_rumano: { frames: [
    on(STAND, { props: [{ t: 'db', at: [50, 34] }] }),
    { H: [74, 23], N: [67, 26], P: [43, 36], K: [49, 48], F: [50, 60], T: [55, 60], E: [67, 34], W: [67, 42], props: [{ t: 'db', at: [67, 42] }], cap: 'Cadera atrás, espalda recta' },
  ] },
  sentadilla_banco: { frames: [
    on(SQUAT_A, { props: [{ t: 'box', x: 22, y: 41, w: 22 }] }),
    on(SQUAT_B, { props: [{ t: 'box', x: 22, y: 41, w: 22 }] }),
  ] },
  step_up_bajo: { frames: [
    { H: [45, 10], N: [45, 17], P: [46, 35], K2: [45, 47], F2: [45, 60], T2: [50, 60], K: [55, 38], F: [61, 50], T: [66, 50], E: [45, 26], W: [45, 34], props: [{ t: 'box', x: 56, y: 50, w: 22 }] },
    { H: [64, 0], N: [64, 7], P: [64, 25], K: [64, 37], F: [64, 50], T: [69, 50], K2: [60, 37], F2: [55, 47], E: [64, 16], W: [64, 24], props: [{ t: 'box', x: 56, y: 50, w: 22 }] },
  ] },
  abduccion_goma: { frames: [
    { H: [13, 51], N: [21, 54], P: [46, 54], K: [63, 55], F: [81, 56], K2: [63, 57], F2: [81, 58], E2: [14, 59], W2: [9, 51], E: [32, 50], W: [38, 57], props: [{ t: 'band', a: [63, 55], b: [63, 57] }], cap: 'Tumbada de lado' },
    { H: [13, 51], N: [21, 54], P: [46, 54], K: [61, 48], F: [78, 41], K2: [63, 57], F2: [81, 58], E2: [14, 59], W2: [9, 51], E: [32, 50], W: [38, 57], props: [{ t: 'band', a: [61, 48], b: [63, 57] }], cap: 'Abre la pierna de arriba' },
  ] },
  isquio_fitball: { frames: [
    { H: [14, 54], N: [22, 57], P: [44, 55], K: [57, 50], F: [68, 42], E: [32, 58], W: [40, 59], props: [{ t: 'ball', x: 74, y: 50, r: 10 }] },
    { H: [15, 54], N: [23, 56], P: [42, 46], K: [50, 36], F: [56, 42], E: [32, 58], W: [40, 59], props: [{ t: 'ball', x: 62, y: 50, r: 10 }] },
  ] },
  gemelos: { frames: [
    on(STAND, { E: [57, 20], W: [63, 20], props: [{ t: 'wall', x: 64 }] }),
    { H: [50, 5], N: [50, 12], P: [50, 30], K: [50, 42], F: [50, 55], T: [55, 60], E: [57, 16], W: [63, 16], props: [{ t: 'wall', x: 64 }], cap: 'De puntillas' },
  ] },
  sentadilla_silla: { frames: [
    on(SQUAT_A, { props: [{ t: 'chair', x: 24, y: 41, w: 18 }] }),
    on(SQUAT_B, { props: [{ t: 'chair', x: 24, y: 41, w: 18 }] }),
  ] },
  bird_dog: { frames: [
    QUAD,
    on(QUAD, { E: [77, 38], W: [87, 37], E2: [67, 50], W2: [67, 60], K2: [28, 40], F2: [14, 40], cap: 'Brazo y pierna contrarios' }),
  ] },
  dead_bug: { frames: [
    { H: [14, 54], N: [22, 57], P: [45, 57], K: [46, 43], F: [58, 43], E: [23, 47], W: [24, 38] },
    { H: [14, 54], N: [22, 57], P: [45, 57], K: [58, 55], F: [72, 58], K2: [46, 43], F2: [58, 43], E: [23, 47], W: [24, 38], E2: [15, 52], W2: [7, 56], cap: 'Desliza un talón' },
  ] },
  gato_vaca: { frames: [
    on(QUAD, { S: [53, 30], H: [72, 46], cap: 'Redondea la espalda' }),
    on(QUAD, { S: [53, 47], H: [76, 33], cap: 'Estírala' }),
  ] },
  rotacion_toracica: { frames: [
    on(QUAD, { E: [62, 47], W: [69, 36], E2: [67, 50], W2: [67, 60], cap: 'Mano en la nuca' }),
    on(QUAD, { H: [74, 35], E: [60, 28], W: [68, 35], E2: [67, 50], W2: [67, 60], cap: 'Codo hacia el techo' }),
  ] },
  movilidad_cadera: { frames: [
    on(STAND, { E2: [43, 22], W2: [36, 22], K: [57, 45], F: [64, 57], T: [68, 55], K2: [50, 47], F2: [50, 60], T2: [55, 60], props: [{ t: 'wall', x: 35 }] }),
    on(STAND, { E2: [43, 22], W2: [36, 22], K: [44, 46], F: [38, 57], T: [42, 59], K2: [50, 47], F2: [50, 60], T2: [55, 60], props: [{ t: 'wall', x: 35 }] }),
  ] },
  fitball_pelvis: { frames: [
    { H: [48, 15], N: [47, 22], P: [48, 39], K: [61, 41], F: [62, 60], T: [67, 60], E: [43, 29], W: [46, 36], props: [{ t: 'ball', x: 44, y: 50, r: 10 }], cap: 'Pelvis adelante' },
    { H: [45, 15], N: [45, 22], P: [42, 40], K: [59, 42], F: [62, 60], T: [67, 60], E: [41, 29], W: [43, 37], props: [{ t: 'ball', x: 44, y: 50, r: 10 }], cap: 'Pelvis atrás (y en círculos)' },
  ] },
  mariposa_tumbada: { frames: [
    { floor: false, H: [13, 32], N: [22, 32], P: [48, 32], K: [64, 26], F: [72, 31], K2: [64, 38], F2: [72, 33], E: [30, 25], W: [38, 29], E2: [30, 39], W2: [38, 35], cap: 'Vista desde arriba' },
    { floor: false, H: [13, 32], N: [22, 32], P: [48, 32], K: [60, 15], F: [70, 31], K2: [60, 49], F2: [70, 33], E: [30, 25], W: [38, 29], E2: [30, 39], W2: [38, 35], props: [{ t: 'pillow', at: [60, 11] }, { t: 'pillow', at: [60, 53] }], cap: 'Rodillas a los lados (cojines si tira)' },
  ] },
  rotacion_tumbada: { frames: [
    on(SUP, { cap: 'Rodillas juntas' }),
    on(SUP, { K: [58, 54], K2: [58, 51], props: [{ t: 'arrow', a: [56, 42], b: [60, 50] }], cap: 'Déjalas caer a un lado' }),
  ] },
  postura_nino: { frames: [
    { H: [66, 55], N: [59, 51], P: [34, 49], K: [50, 59], F: [28, 59], E: [72, 57], W: [84, 59], props: [{ t: 'pillow', at: [47, 55] }], cap: 'Glúteos a los talones, cojín bajo la tripa si alivia' },
  ] },
  estiramiento_psoas: { frames: [
    { H: [51, 16], N: [50, 23], P: [48, 41], K: [62, 46], F: [63, 60], T: [68, 60], K2: [38, 59], F2: [24, 59], E: [56, 32], W: [61, 42] },
    { H: [57, 17], N: [56, 24], P: [55, 42], K: [68, 47], F: [64, 60], T: [69, 60], K2: [41, 59], F2: [27, 59], E: [61, 33], W: [66, 43], cap: 'Avanza la cadera suave' },
  ] },
  estiramiento_isquios: { frames: [
    { H: [14, 54], N: [22, 57], P: [45, 57], K: [56, 46], F: [66, 35], K2: [60, 58], F2: [76, 58], E: [30, 48], W: [36, 42], props: [{ t: 'band', a: [36, 42], b: [67, 34] }] },
    { H: [14, 54], N: [22, 57], P: [45, 57], K: [49, 44], F: [52, 30], K2: [60, 58], F2: [76, 58], E: [30, 47], W: [36, 40], props: [{ t: 'band', a: [36, 40], b: [53, 29] }], cap: 'Sube sin forzar' },
  ] },
  estiramiento_pecho: { frames: [
    on(STAND, { H: [53, 10], N: [51, 17], E: [40, 18], W: [40, 8], E2: [54, 26], W2: [56, 33], props: [{ t: 'wall', x: 39 }], cap: 'Antebrazo en el marco, gira hacia el otro lado' }),
  ] },
  resp_diafragmatica: { frames: [on(RESP_A, { cap: 'Coge aire 4 s: sube la barriga' }), on(RESP_B, { cap: 'Suéltalo en 6 s' })] },
  descenso_suelo_pelvico: { frames: [
    on(RESP_A, { props: [...RESP_A.props!, { t: 'arrow', a: [47, 50], b: [47, 56] }], cap: 'Al coger aire, la zona de abajo se ablanda y baja' }),
    on(RESP_B, { cap: 'Suelta el aire sin apretar nada' }),
  ] },
  caminata: { frames: [WALK] },
  caminata_suave: { frames: [WALK] },
  agua_calentamiento: { frames: [SWIM] },
  tabla_patada: { frames: [KICK] },
  respiracion_crol: { frames: [on(KICK, { H: [80, 27], cap: 'Saca la cara de lado para respirar' })] },
  series_crol: { frames: [SWIM] },
  agua_vuelta_calma: { frames: [SWIM] },
};

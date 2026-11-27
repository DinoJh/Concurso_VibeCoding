// Datos referenciales del Lago Titicaca (Puno, Perú).
// Coordenadas de muelles: proporcionadas por el equipo (verificadas en campo/OSM).
// Waypoints de rutas: aproximados sobre agua para la simulación (no son cartas náuticas).

export const LAKE_CENTER = [-15.76, -69.84];

export const PORTS = [
  { id: 'puno', name: 'Puerto Muelle de Puno', pos: [-15.8353, -70.0148], dicapi: true, kind: 'Principal' },
  { id: 'kalapajra', name: 'Muelle Kalapajra', pos: [-15.8193, -69.9888], dicapi: false, kind: 'Comunal' },
  { id: 'uros', name: 'Islas Flotantes de los Uros', pos: [-15.8189, -69.9695], dicapi: false, kind: 'Isla' },
  { id: 'taq_chilcano', name: 'Taquile – Puerto Chilcano', pos: [-15.7688, -69.6917], dicapi: true, kind: 'Isla' },
  { id: 'taq_huayllano', name: 'Taquile – Muelle Huayllano', pos: [-15.7816, -69.6775], dicapi: false, kind: 'Isla' },
  { id: 'amantani', name: 'Amantaní – Desembarcadero Principal', pos: [-15.6534, -69.7185], dicapi: true, kind: 'Isla' },
  { id: 'incatiana', name: 'Amantaní – Incatiana', pos: [-15.6591, -69.7253], dicapi: false, kind: 'Isla' },
  { id: 'llachon', name: 'Llachón, Capachica', pos: [-15.7229, -69.7839], dicapi: false, kind: 'Rural turístico' },
  { id: 'chifron', name: 'Chifrón, Capachica', pos: [-15.6349, -69.8141], dicapi: false, kind: 'Artesanal' },
  { id: 'luquina', name: 'Luquina Chico, Chucuito', pos: [-15.7993, -69.8028], dicapi: false, kind: 'Comunal' },
  { id: 'ccotos', name: "Ccotos / Teq'es (Capachica)", pos: [-15.668, -69.795], dicapi: false, kind: 'Artesanal referencial', hotspot: true },
];

export const portById = (id) => PORTS.find((p) => p.id === id);

// Rutas: origen → destino con waypoints intermedios sobre el agua, duración real (min)
const W = {
  bahia: [-15.829, -69.995],
  uros: [-15.818, -69.968],
  canalUros: [-15.808, -69.935],
  bahiaExt: [-15.785, -69.875],
  estrecho: [-15.772, -69.81],
  abierto: [-15.768, -69.765],
  esteCapachica: [-15.735, -69.745],
  norte: [-15.69, -69.735],
};

export const ROUTES = [
  { id: 'puno-uros', from: 'puno', to: 'uros', via: [W.bahia], min: 30 },
  { id: 'kalapajra-uros', from: 'kalapajra', to: 'uros', via: [], min: 15 },
  { id: 'puno-taquile', from: 'puno', to: 'taq_chilcano', via: [W.bahia, W.uros, W.canalUros, W.bahiaExt, W.estrecho, W.abierto], min: 180 },
  { id: 'puno-amantani', from: 'puno', to: 'amantani', via: [W.bahia, W.uros, W.canalUros, W.bahiaExt, W.estrecho, W.abierto, W.esteCapachica, W.norte], min: 200 },
  { id: 'ccotos-amantani', from: 'ccotos', to: 'incatiana', via: [[-15.652, -69.792], [-15.649, -69.752]], min: 40 },
  { id: 'llachon-amantani', from: 'llachon', to: 'amantani', via: [[-15.736, -69.768], W.esteCapachica, W.norte], min: 45 },
  { id: 'llachon-taquile', from: 'llachon', to: 'taq_huayllano', via: [[-15.738, -69.768], [-15.765, -69.72]], min: 50 },
  { id: 'chifron-amantani', from: 'chifron', to: 'amantani', via: [[-15.628, -69.79], [-15.64, -69.745]], min: 40 },
  { id: 'luquina-taquile', from: 'luquina', to: 'taq_huayllano', via: [[-15.786, -69.795], [-15.78, -69.74]], min: 45 },
  { id: 'amantani-taquile', from: 'amantani', to: 'taq_chilcano', via: [[-15.665, -69.705], [-15.71, -69.70]], min: 40 },
];

export const routeById = (id) => ROUTES.find((r) => r.id === id);
export const routePath = (r) => [portById(r.from).pos, ...r.via, portById(r.to).pos];

// Catálogo DEMO de embarcaciones (matrículas ficticias con formato referencial)
export const BOATS = [
  { mat: 'PU-21045-TU', name: 'Kantuta del Titicaca', len: 14, pax: 40, kg: 4200, formal: true, type: 'Lancha colectiva' },
  { mat: 'PU-18733-TU', name: 'Inti Wayra', len: 12, pax: 30, kg: 3200, formal: true, type: 'Lancha turística' },
  { mat: 'PU-30512-TU', name: 'Mallku Express', len: 9, pax: 18, kg: 1900, formal: true, type: 'Lancha rápida' },
  { mat: 'PU-09981-PE', name: 'Totora Qhana', len: 7, pax: 10, kg: 1000, formal: true, type: 'Bote a motor' },
  { mat: 'PU-11220-PE', name: 'Willka Uta', len: 6.5, pax: 8, kg: 800, formal: true, type: 'Bote comunal' },
  { mat: 'SIN-MAT-01', name: '(sin nombre) fibra 5 m', len: 5, pax: 6, kg: 550, formal: false, type: 'Bote artesanal' },
  { mat: 'SIN-MAT-02', name: 'Qutañ Wawa', len: 5.5, pax: 7, kg: 600, formal: false, type: 'Bote artesanal' },
];

export const boatByMat = (m) => BOATS.find((b) => b.mat.toLowerCase() === String(m).toLowerCase());

export const FARES = [
  { key: 'colectiva', price: 'S/ 15–25', perLeg: true, sched: 'Ida 07:30–08:00 · retorno Amantaní 14:15' },
  { key: 'fullday', price: 'USD 30–42 (~S/ 115–160)', sched: 'Zarpe 07:40–08:00 · retorno 15:30–16:00' },
  { key: 'vivencial', price: 'USD 50–60 (~S/ 190–230)', sched: 'D1 07:45–08:15 · D2 retorno 15:00–15:30' },
  { key: 'mediodia', price: 'USD 10–25 (~S/ 38–95)', sched: 'Mañana 08:00–09:00 · tarde 14:00–16:00' },
];

export const FEES = [
  ['Muelle Puno', 'S/ 10'],
  ['Uros', 'S/ 20'],
  ['Taquile', 'S/ 10–15'],
  ['Amantaní', 'S/ 10'],
  ['Balsa de totora', 'S/ 15'],
];

export const LINKS = {
  dicapi: 'https://www.dicapi.mil.pe/estado-de-puertos',
  senamhi: 'https://www.gob.pe/institucion/senamhi/campa%C3%B1as/3831-avisos-meteorologicos',
  observatorio: 'https://observatorio.senamhi.gob.pe',
  mincetur: 'https://www.datosabiertos.gob.pe/dataset/inventario-nacional-de-recursos-tur%C3%ADsticos',
};

// ---- Nivel del lago (REFERENCIAL / DEMO) ----
// Nivel promedio histórico aprox. del Titicaca ~3809.5 msnm. Serie mensual ilustrativa basada en el
// descenso reportado por SENAMHI/Andina (oct. 2026); validar con la estación limnimétrica de SENAMHI.
export const LAKE = {
  ref: 3809.5,
  months: [
    ['Nov', 3808.95], ['Dic', 3808.88], ['Ene', 3808.98], ['Feb', 3809.15], ['Mar', 3809.32], ['Abr', 3809.3],
    ['May', 3809.18], ['Jun', 3809.05], ['Jul', 3808.92], ['Ago', 3808.8], ['Sep', 3808.68], ['Oct', 3808.55],
  ],
};
// Profundidad referencial (m) del canal/acceso de cada muelle con el nivel promedio
export const PORT_DEPTH = { puno: 2.9, kalapajra: 1.9, uros: 1.95, taq_chilcano: 4.0, taq_huayllano: 2.7, amantani: 4.0, incatiana: 2.5, llachon: 2.4, chifron: 2.0, luquina: 2.1, ccotos: 1.8 };
// Calado aproximado según eslora
export const draftOf = (b) => Math.round((0.25 + b.len * 0.06) * 100) / 100;

// Usuarios de DEMOSTRACIÓN (solo para la demo del concurso; no es autenticación real)
export const DEMO_USERS = {
  pasajero: { pass: 'pasajero123', role: 'client', name: 'Ana Mamani' },
  operador: { pass: 'operador123', role: 'operator', name: 'Capitán Quispe' },
};

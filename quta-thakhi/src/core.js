// Núcleo: clima en vivo, cálculo de riesgo y sincronización en tiempo real entre pestañas.
import { boatByMat, routeById, LAKE, PORT_DEPTH, draftOf } from './data.js';

/* ---------------- CLIMA (Open-Meteo, sin API key) ---------------- */
const METEO =
  'https://api.open-meteo.com/v1/forecast?latitude=-15.8189&longitude=-69.9695&current=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code&hourly=wind_speed_10m,wind_gusts_10m&wind_speed_unit=kmh&timezone=America%2FLima&forecast_days=1';

// Respaldo: patrón típico del Titicaca (viento sube por la tarde)
const FALLBACK_HOURLY = [6,5,5,4,4,5,6,8,10,12,15,18,22,26,30,33,31,26,20,15,11,9,8,7];

export const weather = { live: false, temp: 12, wind: 14, gusts: 22, dir: 90, hourly: FALLBACK_HOURLY.map((w) => ({ w, g: Math.round(w * 1.45) })), override: null };

export async function loadWeather() {
  try {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 6000);
    const r = await fetch(METEO, { signal: ctrl.signal });
    const j = await r.json();
    weather.temp = j.current.temperature_2m;
    weather.wind = j.current.wind_speed_10m;
    weather.gusts = j.current.wind_gusts_10m;
    weather.dir = j.current.wind_direction_10m;
    weather.hourly = j.hourly.wind_speed_10m.slice(0, 24).map((w, i) => ({ w, g: j.hourly.wind_gusts_10m[i] }));
    weather.live = true;
  } catch {
    weather.live = false;
  }
  return weather;
}

export const effWind = () => (weather.override ? weather.override : { wind: weather.wind, gusts: weather.gusts });

export function levelOf(wind, gusts) {
  if (wind >= 35 || gusts >= 45) return 'red';
  if (wind >= 20 || gusts >= 30) return 'amber';
  return 'green';
}
export const currentLevel = () => { const e = effWind(); return levelOf(e.wind, e.gusts); };

/* ---------------- RIESGO DE CARGA ---------------- */
// Peso promedio por pasajero (incluye equipaje de mano): 75 kg
export function assessLoad(boat, pax, cargoKg, routeId) {
  const total = pax * 75 + Number(cargoKg || 0);
  const ratio = total / boat.kg;
  const paxOver = pax > boat.pax;
  const lvl = currentLevel();
  const small = boat.len < 6;
  let risk = 'ok';
  const reasons = [];
  if (ratio > 1 || paxOver) { risk = 'crit'; reasons.push(paxOver ? `Pasajeros ${pax}/${boat.pax}` : `Carga ${Math.round(ratio * 100)}%`); }
  if (small && lvl === 'red') { risk = 'crit'; reasons.push('Bote < 6 m con viento ROJO'); }
  if (small && lvl === 'amber' && ratio > 0.7) { risk = 'crit'; reasons.push('Bote < 6 m cargado + oleaje'); }
  if (risk !== 'crit') {
    if (ratio > 0.85) { risk = 'warn'; reasons.push(`Carga alta ${Math.round(ratio * 100)}%`); }
    if (lvl === 'amber' || lvl === 'red') { risk = 'warn'; reasons.push(`Viento ${lvl === 'red' ? 'ROJO' : 'ÁMBAR'}`); }
  }
  let draft = null;
  if (routeId) {
    draft = draftCheck(boat, routeId);
    if (draft.level === 'crit') { risk = risk === 'crit' ? 'crit' : 'warn'; reasons.push(`Riesgo de varar: calado ${draft.draft} m vs. ${draft.depth.toFixed(2)} m de fondo`); }
    else if (draft.level === 'warn' && risk === 'ok') { risk = 'warn'; reasons.push(`Poca profundidad: ${draft.depth.toFixed(2)} m (calado ${draft.draft} m)`); }
  }
  if (!boat.formal) reasons.push('Sin matrícula / informal');
  return { total, ratio, risk, reasons, lvl, small, draft };
}

/* ---------------- ESTADO COMPARTIDO EN TIEMPO REAL ---------------- */
// BroadcastChannel sincroniza al instante dos ventanas (Pasajero / Operador) sin servidor;
// localStorage persiste las travesías si se recarga la página.
const KEY = 'qt_trips_v1';
const ch = 'BroadcastChannel' in window ? new BroadcastChannel('quta-thakhi') : null;
const listeners = new Set();

export let trips = [];
try { trips = JSON.parse(localStorage.getItem(KEY) || '[]'); } catch { trips = []; }

function persist(broadcast = true) {
  try { localStorage.setItem(KEY, JSON.stringify(trips)); } catch {}
  if (broadcast && ch) ch.postMessage({ type: 'trips', trips });
  listeners.forEach((fn) => fn(trips));
}
if (ch) ch.onmessage = (e) => {
  if (e.data?.type === 'trips') { trips = e.data.trips; listeners.forEach((fn) => fn(trips)); }
  if (e.data?.type === 'lake') { lake.delta = e.data.delta; listeners.forEach((fn) => fn(trips)); }
  if (e.data?.type === 'override') { weather.override = e.data.override; listeners.forEach((fn) => fn(trips)); }
};
export const onTrips = (fn) => listeners.add(fn);

/* ---------------- NIVEL DEL LAGO ---------------- */
export const lake = { delta: 0 }; // ajuste de demo (m) sobre el último dato
export const lakeLevel = () => LAKE.months[LAKE.months.length - 1][1] + lake.delta;
export const lakeDiff = () => lakeLevel() - LAKE.ref; // negativo = por debajo del promedio
export const depthAt = (portId) => Math.max(0, (PORT_DEPTH[portId] ?? 3) + lakeDiff());
export function portNav(portId) {
  const d = depthAt(portId);
  return d < 0.6 ? 'closed' : d < 1.1 ? 'shallow' : 'ok';
}
export function setLakeDelta(d) {
  lake.delta = d;
  if (ch) ch.postMessage({ type: 'lake', delta: d });
  listeners.forEach((fn) => fn(trips));
}
// Riesgo de varar: compara el calado con la profundidad de los muelles de la ruta
export function draftCheck(boat, routeId) {
  const r = routeById(routeId);
  const draft = draftOf(boat);
  const worst = [r.from, r.to].map((id) => ({ id, d: depthAt(id) })).sort((a, b) => a.d - b.d)[0];
  const margin = worst.d - draft;
  return { draft, depth: worst.d, port: worst.id, level: margin < 0.1 ? 'crit' : margin < 0.4 ? 'warn' : 'ok' };
}

export function setOverride(o) {
  weather.override = o;
  if (ch) ch.postMessage({ type: 'override', override: o });
  listeners.forEach((fn) => fn(trips));
}

// Simulación: 1 minuto real de viaje = 0.5 s de demo (mín. 25 s, máx. 70 s)
export const demoDuration = (min) => Math.min(70, Math.max(25, min * 0.5)) * 1000;

export function addTrip({ mat, routeId, pax, cargo, vests }) {
  const boat = boatByMat(mat);
  const route = routeById(routeId);
  const a = assessLoad(boat, pax, cargo, routeId);
  const now = Date.now();
  // Si el riesgo es crítico (o informal sin chalecos con viento), la simulación hunde la embarcación a mitad de ruta.
  const willSink = a.risk === 'crit' || (!boat.formal && !vests && a.lvl !== 'green');
  const trip = {
    id: 'T' + now.toString(36).toUpperCase().slice(-5),
    mat, boatName: boat.name, formal: boat.formal, len: boat.len,
    routeId, pax: Number(pax), cargo: Number(cargo), vests: !!vests,
    risk: a.risk, reasons: a.reasons, ratio: a.ratio,
    start: now, dur: demoDuration(route.min), realMin: route.min,
    etaClock: new Date(now + route.min * 60000).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' }),
    sinkAt: willSink ? 0.38 + Math.random() * 0.2 : null,
    status: 'sailing', delayed: false,
  };
  trips = [trip, ...trips].slice(0, 25);
  persist();
  return trip;
}

export function updateTrip(id, patch) {
  trips = trips.map((t) => (t.id === id ? { ...t, ...patch } : t));
  persist();
}
export function clearTrips() { trips = []; persist(); }

// Evalúa el estado de cada travesía según el tiempo transcurrido.
export function tick() {
  const now = Date.now();
  let changed = false;
  trips = trips.map((tr) => {
    if (tr.status === 'arrived' || tr.status === 'sunk') return tr;
    const p = (now - tr.start) / tr.dur;
    if (tr.sinkAt != null && p >= tr.sinkAt) { changed = true; return { ...tr, status: 'sunk', sunkTime: now }; }
    if (tr.delayed && tr.status !== 'delayed') { changed = true; return { ...tr, status: 'delayed' }; }
    if (p >= 1 && tr.status === 'sailing') { changed = true; return { ...tr, status: 'pending', arriveTime: now }; }
    if (tr.status === 'pending' && now - tr.arriveTime > 20000) { changed = true; return { ...tr, status: 'delayed' }; }
    return tr;
  });
  if (changed) persist();
  return changed;
}

export const progressOf = (tr, now = Date.now()) => {
  if (tr.status === 'sunk') return tr.sinkAt;
  if (tr.delayed) return Math.min(0.92, (now - tr.start) / tr.dur);
  return Math.min(1, (now - tr.start) / tr.dur);
};

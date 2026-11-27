// Núcleo: clima en vivo, riesgo, nivel del lago y estado compartido en tiempo real
// (flota certificada, zarpes publicados, boletos y travesías).
import { boatByMat, routeById, LAKE, PORT_DEPTH, draftOf } from './data.js';

/* ---------------- CLIMA (Open-Meteo, sin API key) ---------------- */
const METEO =
  'https://api.open-meteo.com/v1/forecast?latitude=-15.8189&longitude=-69.9695&current=temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code&hourly=wind_speed_10m,wind_gusts_10m&wind_speed_unit=kmh&timezone=America%2FLima&forecast_days=3';
const FALLBACK_HOURLY = [6,5,5,4,4,5,6,8,10,12,15,18,22,26,30,33,31,26,20,15,11,9,8,7];

export const weather = { live: false, temp: 12, wind: 14, gusts: 22, hourly: [...FALLBACK_HOURLY, ...FALLBACK_HOURLY, ...FALLBACK_HOURLY].map((w) => ({ w, g: Math.round(w * 1.45) })), override: null };

export async function loadWeather() {
  try {
    const ctrl = new AbortController();
    setTimeout(() => ctrl.abort(), 6000);
    const j = await (await fetch(METEO, { signal: ctrl.signal })).json();
    Object.assign(weather, {
      temp: j.current.temperature_2m, wind: j.current.wind_speed_10m, gusts: j.current.wind_gusts_10m,
      hourly: j.hourly.wind_speed_10m.slice(0, 72).map((w, i) => ({ w, g: j.hourly.wind_gusts_10m[i] })), live: true,
    });
  } catch { weather.live = false; }
  return weather;
}
export const effWind = () => weather.override || { wind: weather.wind, gusts: weather.gusts };
export function levelOf(wind, gusts) {
  if (wind >= 35 || gusts >= 45) return 'red';
  if (wind >= 20 || gusts >= 30) return 'amber';
  return 'green';
}
export const currentLevel = () => { const e = effWind(); return levelOf(e.wind, e.gusts); };
// Viento pronosticado para una fecha/hora (hasta 3 días). La demo de viento forzado tiene prioridad.
export function windAt(when) {
  if (weather.override || !when) return effWind();
  const start = new Date(); start.setHours(0, 0, 0, 0);
  const h = weather.hourly[Math.floor((when - start) / 3.6e6)];
  return h ? { wind: h.w, gusts: h.g } : effWind();
}
export const levelAt = (when) => { const e = windAt(when); return levelOf(e.wind, e.gusts); };

/* ---------------- NIVEL DEL LAGO ---------------- */
export const lake = { delta: 0 };
export const lakeLevel = () => LAKE.months[LAKE.months.length - 1][1] + lake.delta;
export const lakeDiff = () => lakeLevel() - LAKE.ref;
export const depthAt = (id) => Math.max(0, (PORT_DEPTH[id] ?? 3) + lakeDiff());
export const portNav = (id) => { const d = depthAt(id); return d < 0.6 ? 'closed' : d < 1.1 ? 'shallow' : 'ok'; };
export function draftCheck(boat, routeId) {
  const r = routeById(routeId);
  const draft = draftOf(boat);
  const worst = [r.from, r.to].map((id) => ({ id, d: depthAt(id) })).sort((a, b) => a.d - b.d)[0];
  const m = worst.d - draft;
  return { draft, depth: worst.d, level: m < 0.1 ? 'crit' : m < 0.4 ? 'warn' : 'ok' };
}

/* ---------------- EVALUACIÓN DE SEGURIDAD ---------------- */
// 5 pruebas: matrícula, chalecos, carga, viento según eslora, calado vs. profundidad
export function assess(boat, pax, cargoKg, routeId, vests, when) {
  const total = pax * 75 + Number(cargoKg || 0);
  const ratio = total / boat.kg;
  const lvl = levelAt(when);
  const small = boat.len < 6;
  const draft = draftCheck(boat, routeId);
  const tests = [
    { k: 'tMat', ok: boat.formal ? 'ok' : 'crit' },
    { k: 'tVest', ok: vests ? 'ok' : 'crit' },
    { k: 'tLoad', ok: ratio > 1 || pax > boat.pax ? 'crit' : ratio > 0.85 ? 'warn' : 'ok', v: Math.round(ratio * 100) + '%' },
    { k: 'tWind', ok: small && (lvl === 'red' || (lvl === 'amber' && ratio > 0.7)) ? 'crit' : lvl === 'red' ? 'crit' : lvl === 'amber' ? 'warn' : 'ok' },
    { k: 'tDraft', ok: draft.level, v: `${draft.draft} / ${draft.depth.toFixed(1)} m` },
  ];
  const risk = tests.some((x) => x.ok === 'crit') ? 'crit' : tests.some((x) => x.ok === 'warn') ? 'warn' : 'ok';
  // Hundimiento físico: sobrecarga u oleaje sobre bote pequeño/cargado
  const sinks = tests[2].ok === 'crit' || tests[3].ok === 'crit' || (tests[1].ok === 'crit' && lvl !== 'green');
  return { total, ratio, risk, tests, lvl, small, sinks };
}

/* ---------------- ESTADO COMPARTIDO EN TIEMPO REAL ---------------- */
// BroadcastChannel sincroniza al instante Pasajero y Operador (sin servidor); localStorage persiste.
const KEY = 'qt_state_v2';
const ch = 'BroadcastChannel' in window ? new BroadcastChannel('quta-thakhi-v2') : null;
const listeners = new Set();
export let S = { trips: [], fleet: {}, tickets: [] };
try { S = { ...S, ...JSON.parse(localStorage.getItem(KEY) || '{}') }; } catch {}

const emit = () => listeners.forEach((fn) => fn(S));
function commit() {
  try { localStorage.setItem(KEY, JSON.stringify(S)); } catch {}
  if (ch) ch.postMessage({ type: 'state', S });
  emit();
}
if (ch) ch.onmessage = (e) => {
  const d = e.data || {};
  if (d.type === 'state') S = d.S;
  if (d.type === 'override') weather.override = d.override;
  if (d.type === 'lake') lake.delta = d.delta;
  emit();
};
export const onChange = (fn) => listeners.add(fn);
export function setOverride(o) { weather.override = o; if (ch) ch.postMessage({ type: 'override', override: o }); emit(); }
export function setLakeDelta(d) { lake.delta = d; if (ch) ch.postMessage({ type: 'lake', delta: d }); emit(); }
export function resetAll() { S = { trips: [], fleet: {}, tickets: [] }; commit(); }

export const fleetOf = (mat) => S.fleet[mat] || { status: 'new' };

/* ---------------- SATURACIÓN DE RUTAS (riesgo de choque) ---------------- */
// Dos viajes comparten corredor si salen o llegan al mismo muelle, o ambos cruzan la bahía de Puno.
const WINDOW = 30 * 60000; // ±30 min
function shareCorridor(a, b) {
  const ra = routeById(a), rb = routeById(b);
  const pa = [ra.from, ra.to], pb = [rb.from, rb.to];
  return pa.some((p) => pb.includes(p)) || (pa.includes('puno') && pb.includes('puno'));
}
export function conflicts(routeId, when, mat) {
  return Object.entries(S.fleet)
    .filter(([m, f]) => m !== mat && f.when && ['approved', 'production', 'sailing', 'testing'].includes(f.status))
    .filter(([, f]) => Math.abs(f.when - when) < WINDOW && shareCorridor(routeId, f.routeId))
    .map(([m, f]) => ({ mat: m, when: f.when, routeId: f.routeId }));
}
// Busca la hora más cercana sin cruces y sin viento rojo (pasos de 30 min, hasta ±4 h, horario 06–17 h)
export function suggestSlot(routeId, when, mat) {
  for (let k = 1; k <= 8; k++) for (const s of [1, -1]) {
    const w = when + s * k * WINDOW;
    const h = new Date(w).getHours();
    if (h < 6 || h > 16) continue;
    if (!conflicts(routeId, w, mat).length && levelAt(w) !== 'red') return w;
  }
  return null;
}
export const fmtWhen = (ms) => new Date(ms).toLocaleString('es-PE', { weekday: 'short', day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
const clock = (ms) => new Date(ms).toLocaleTimeString('es-PE', { hour: '2-digit', minute: '2-digit' });

// 1) PRUEBA: simulación de travesía. Si no cumple estándares, se hunde a mitad de ruta.
export function startTest({ mat, routeId, pax, cargo, vests, when }) {
  const boat = boatByMat(mat);
  when = when || Date.now();
  const a = assess(boat, Number(pax), Number(cargo), routeId, vests, when);
  const route = routeById(routeId);
  const now = Date.now();
  const trip = {
    id: 'P' + now.toString(36).toUpperCase().slice(-5), kind: 'test', mat, boatName: boat.name, routeId,
    pax: Number(pax), cargo: Number(cargo), vests: !!vests, risk: a.risk, tests: a.tests, ratio: a.ratio, when,
    start: now, dur: Math.min(20, Math.max(10, route.min * 0.12)) * 1000,
    sinkAt: a.sinks ? 0.4 + Math.random() * 0.2 : null, status: 'sailing', etaClock: clock(now + route.min * 60000),
  };
  S.trips = [trip, ...S.trips].slice(0, 30);
  S.fleet[mat] = { status: 'testing', routeId, when };
  commit();
  return trip;
}

// 2) PRODUCCIÓN: el operador publica un barco aprobado → el pasajero lo ve y compra.
export function publish(mat, price) {
  const f = fleetOf(mat);
  S.fleet[mat] = { ...f, status: 'production', time: fmtWhen(f.when), price: Number(price), sold: 0 };
  commit();
}
export function unpublish(mat) { S.fleet[mat] = { ...fleetOf(mat), status: 'approved' }; commit(); }

// 3) BOLETOS
export function buyTicket(mat, qty, name) {
  const f = fleetOf(mat);
  const boat = boatByMat(mat);
  const left = boat.pax - (f.sold || 0);
  qty = Math.max(1, Math.min(Number(qty) || 1, left));
  if (f.status !== 'production' || left <= 0) return null;
  const tk = { id: 'QT-' + Math.random().toString(36).slice(2, 7).toUpperCase(), mat, routeId: f.routeId, time: f.time, price: f.price, qty, name: name || 'Pasajero', tripId: null, at: Date.now() };
  S.fleet[mat] = { ...f, sold: (f.sold || 0) + qty };
  S.tickets = [tk, ...S.tickets];
  commit();
  return tk;
}

// 4) ZARPE REAL: solo barcos en producción; se vuelve a evaluar el clima en el momento.
export function departLive(mat) {
  const f = fleetOf(mat);
  const boat = boatByMat(mat);
  const route = routeById(f.routeId);
  const a = assess(boat, Math.max(1, f.sold || 0), f.cargo || 0, f.routeId, true);
  if (a.risk === 'crit') return { blocked: true, a };
  const now = Date.now();
  const trip = {
    id: 'V' + now.toString(36).toUpperCase().slice(-5), kind: 'live', mat, boatName: boat.name, routeId: f.routeId,
    pax: f.sold || 0, cargo: 0, vests: true, risk: a.risk, tests: a.tests, ratio: a.ratio,
    start: now, dur: Math.min(45, Math.max(20, route.min * 0.25)) * 1000, sinkAt: null, status: 'sailing',
    etaClock: clock(now + route.min * 60000),
  };
  S.trips = [trip, ...S.trips].slice(0, 30);
  S.tickets = S.tickets.map((tk) => (tk.mat === mat && !tk.tripId ? { ...tk, tripId: trip.id } : tk));
  S.fleet[mat] = { ...f, status: 'sailing', tripId: trip.id };
  commit();
  return { trip };
}

export function confirmArrival(tripId) {
  const tr = S.trips.find((x) => x.id === tripId);
  S.trips = S.trips.map((x) => (x.id === tripId ? { ...x, status: 'arrived', arrivedAt: Date.now(), delayed: false } : x));
  if (tr && tr.kind === 'live') S.fleet[tr.mat] = { ...fleetOf(tr.mat), status: 'production', sold: 0, tripId: null };
  commit();
}
export function delayTrip(id) { S.trips = S.trips.map((x) => (x.id === id ? { ...x, delayed: true } : x)); commit(); }

export function tick() {
  const now = Date.now();
  let changed = false;
  S.trips = S.trips.map((tr) => {
    if (tr.status === 'arrived' || tr.status === 'sunk') return tr;
    const p = (now - tr.start) / tr.dur;
    if (tr.sinkAt != null && p >= tr.sinkAt) {
      changed = true;
      if (tr.kind === 'test') S.fleet[tr.mat] = { status: 'failed', routeId: tr.routeId, test: tr };
      return { ...tr, status: 'sunk', sunkTime: now };
    }
    if (tr.delayed && tr.status !== 'delayed') { changed = true; return { ...tr, status: 'delayed' }; }
    if (p >= 1 && tr.status === 'sailing') {
      changed = true;
      if (tr.kind === 'test') { // prueba superada
        S.fleet[tr.mat] = { status: tr.risk === 'crit' ? 'failed' : 'approved', routeId: tr.routeId, cargo: tr.cargo, when: tr.when, test: tr };
        return { ...tr, status: 'arrived', arrivedAt: now };
      }
      return { ...tr, status: 'pending', arriveTime: now };
    }
    if (tr.status === 'pending' && now - tr.arriveTime > 20000) { changed = true; return { ...tr, status: 'delayed' }; }
    return tr;
  });
  if (changed) commit();
}
export const progressOf = (tr, now = Date.now()) => {
  if (tr.status === 'sunk') return tr.sinkAt;
  if (tr.status === 'arrived') return 1;
  if (tr.delayed) return Math.min(0.92, (now - tr.start) / tr.dur);
  return Math.min(1, (now - tr.start) / tr.dur);
};

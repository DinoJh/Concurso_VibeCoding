import 'leaflet/dist/leaflet.css';
import './style.css';
import L from 'leaflet';
import { PORTS, ROUTES, BOATS, FARES, FEES, LINKS, LAKE_CENTER, portById, routeById, routePath, boatByMat, LAKE, draftOf } from './data.js';
import { t, getLang, setLang } from './i18n.js';
import { weather, loadWeather, effWind, levelOf, currentLevel, assessLoad, trips as initialTrips, onTrips, addTrip, updateTrip, clearTrips, tick, progressOf, setOverride } from './core.js';
import * as core from './core.js';

const $ = (s, r = document) => r.querySelector(s);
const params = new URLSearchParams(location.search);
let role = params.get('rol') === 'operador' ? 'operator' : 'client';
const form = { mat: BOATS[0].mat, routeId: 'puno-taquile', pax: 20, cargo: 300, vests: true };
const checks = [false, false, false, false];

/* ================= LAYOUT ================= */
document.querySelector('#app').innerHTML = `
  <header class="top">
    <div class="brand">
      <svg viewBox="0 0 40 40" class="logo" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="none" stroke="currentColor" stroke-width="2"/><path d="M6 24c4-3 8-3 12 0s8 3 12 0 6-2 6-2" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/><path d="M13 21l7-11 7 11z" fill="currentColor"/></svg>
      <div><h1>Quta Thakhi <span>Titicaca</span></h1><p id="tagline"></p></div>
    </div>
    <div class="controls">
      <div class="seg" id="roleSeg"><button data-role="client"></button><button data-role="operator"></button></div>
      <div class="seg lang" id="langSeg">${['es', 'en', 'qu', 'ay'].map((l) => `<button data-lang="${l}">${l.toUpperCase()}</button>`).join('')}</div>
      <button class="demo-btn" id="demoBtn" title="Lanza 4 travesías: 3 seguras y 1 sobrecargada que naufraga">▶ Demo</button>
      <button class="sos-btn" id="sosBtn">⚠ <span></span></button>
    </div>
  </header>
  <div class="aguayo"></div>
  <main class="grid">
    <aside class="panel" id="panel"></aside>
    <section class="mapwrap">
      <div id="map"></div>
      <div class="legend" id="legend"></div>
      <div class="wxchip" id="wxchip"></div>
      <div class="stats" id="stats"></div>
    </section>
  </main>
  <div class="modal" id="modal" hidden></div>
  <div class="alertbar" id="alertbar" hidden></div>
`;

/* ================= MAPA ================= */
const map = L.map('map', { zoomControl: true, attributionControl: true }).setView(LAKE_CENTER, 11);
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', {
  attribution: 'Imagery &copy; Esri, Maxar, Earthstar Geographics', maxZoom: 18, className: 'sat',
}).addTo(map);
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}', {
  attribution: '&copy; Esri', maxZoom: 18, opacity: 0.8,
}).addTo(map);
map.fitBounds(L.latLngBounds(PORTS.map((p) => p.pos)).pad(0.08));

ROUTES.forEach((r) => L.polyline(routePath(r), { color: '#7dd3fc', weight: 1.5, opacity: 0.35, dashArray: '4 6' }).addTo(map));

const portIcon = (p) => L.divIcon({
  className: '', iconSize: [26, 26], iconAnchor: [13, 13],
  html: `<div class="port ${p.dicapi ? 'dicapi' : 'rural'} ${p.hotspot ? 'hot' : ''} nav-${core.portNav(p.id)}">${p.dicapi ? '⚓' : '!'}</div>`,
});
const portMarkers = [];
const refreshPorts = () => portMarkers.forEach(([p, m]) => m.setIcon(portIcon(p)));
PORTS.forEach((p) => {
  const m = L.marker(p.pos, { icon: portIcon(p) }).addTo(map);
  portMarkers.push([p, m]);
  m.bindPopup(() => portPopup(p), { className: 'qt-pop', maxWidth: 280 });
});

function portPopup(p) {
  const routes = ROUTES.filter((r) => r.from === p.id || r.to === p.id);
  const active = core.trips.filter((tr) => { const r = routeById(tr.routeId); return (r.from === p.id || r.to === p.id) && tr.status !== 'arrived'; });
  const lvl = currentLevel();
  const risk = !p.dicapi && lvl !== 'green' ? 'red' : !p.dicapi || lvl !== 'green' ? 'amber' : 'green';
  return `<div class="pp"><b>${p.name}</b>
    <div class="tag ${p.dicapi ? 'ok' : 'warn'}">${p.dicapi ? '⚓ ' + t('dicapiPort') : '⚠ ' + t('ruralPort')}</div>
    ${p.hotspot ? `<div class="tag crit">Naufragio 19/09/2026 · 3:30 p. m.</div>` : ''}
    <div class="muted">🌊 ${t('depth')}: <b>${core.depthAt(p.id).toFixed(2)} m</b> · <span class="navtag ${core.portNav(p.id)}">${t('nav_' + core.portNav(p.id))}</span></div>
    <div class="dot-row"><span class="dot ${risk}"></span>${t(risk === 'green' ? 'green' : risk === 'amber' ? 'amber' : 'red')}</div>
    <div class="muted">${t('route')}: ${routes.map((r) => `${portById(r.from).name.split(' –')[0].split(',')[0]} → ${portById(r.to).name.split(' –')[0].split(',')[0]} (${r.min} min)`).join('<br>') || '—'}</div>
    <div class="muted">${t('trips')}: <b>${active.length}</b> ${active.map((a) => `<br>• ${a.boatName} · ${t('st_' + a.status)}`).join('')}</div></div>`;
}

/* ---- Embarcaciones animadas ---- */
const boatLayers = new Map(); // id -> {marker, trail}
const segCache = new Map();
function pathInfo(routeId) {
  if (segCache.has(routeId)) return segCache.get(routeId);
  const pts = routePath(routeById(routeId));
  const d = [0];
  for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
  const info = { pts, d, total: d[d.length - 1] };
  segCache.set(routeId, info);
  return info;
}
function pointAt(routeId, p) {
  const { pts, d, total } = pathInfo(routeId);
  const target = Math.max(0, Math.min(1, p)) * total;
  let i = 1;
  while (i < d.length - 1 && d[i] < target) i++;
  const f = (target - d[i - 1]) / (d[i] - d[i - 1] || 1);
  const a = pts[i - 1], b = pts[i];
  const pos = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  const ang = (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI; // 0 = norte
  const done = pts.slice(0, i).concat([pos]);
  return { pos, ang, done };
}
const boatColor = (tr) => (tr.status === 'sunk' ? '#ef4444' : tr.status === 'arrived' ? '#22c55e' : tr.status === 'delayed' ? '#f97316' : tr.risk === 'crit' ? '#ef4444' : tr.risk === 'warn' ? '#f59e0b' : '#38bdf8');
const boatHTML = (tr, ang) => `
  <div class="boat ${tr.status}" style="--c:${boatColor(tr)}">
    <div class="ripple"></div><div class="ripple r2"></div>
    <div class="hull" style="transform:rotate(${ang}deg)">
      <svg viewBox="0 0 24 40"><path d="M12 1 C20 10 21 24 19 38 L5 38 C3 24 4 10 12 1Z" fill="var(--c)" stroke="#0b1220" stroke-width="1.5"/><rect x="8" y="17" width="8" height="10" rx="2" fill="#0b1220" opacity=".55"/></svg>
    </div>
    <div class="bubbles"><i></i><i></i><i></i><i></i></div>
    <div class="blabel">${tr.boatName.slice(0, 16)}${!tr.formal ? ' ⚠' : ''}</div>
  </div>`;

function renderBoats() {
  const now = Date.now();
  const live = new Set();
  core.trips.forEach((tr) => {
    if (tr.status === 'arrived' && now - (tr.arrivedAt || 0) > 15000) return;
    if (tr.status === 'sunk' && now - tr.sunkTime > 60000) return;
    live.add(tr.id);
    const { pos, ang, done } = pointAt(tr.routeId, progressOf(tr, now));
    let L_ = boatLayers.get(tr.id);
    const key = tr.status + tr.risk;
    if (!L_) {
      const trail = L.polyline(done, { color: boatColor(tr), weight: 3, opacity: 0.8 }).addTo(map);
      const marker = L.marker(pos, { icon: L.divIcon({ className: '', iconSize: [40, 40], iconAnchor: [20, 20], html: boatHTML(tr, ang) }), zIndexOffset: 1000 }).addTo(map);
      marker.on('click', () => showTrip(tr.id));
      L_ = { marker, trail, key, ang };
      boatLayers.set(tr.id, L_);
    } else {
      if (tr.status !== 'sunk') { L_.marker.setLatLng(pos); L_.trail.setLatLngs(done); }
      if (L_.key !== key) {
        L_.marker.setIcon(L.divIcon({ className: '', iconSize: [40, 40], iconAnchor: [20, 20], html: boatHTML(tr, ang) }));
        L_.trail.setStyle({ color: boatColor(tr) });
        L_.key = key;
      } else if (tr.status !== 'sunk') {
        const h = L_.marker.getElement()?.querySelector('.hull');
        if (h) h.style.transform = `rotate(${ang}deg)`;
      }
    }
  });
  for (const [id, l] of boatLayers) if (!live.has(id)) { map.removeLayer(l.marker); map.removeLayer(l.trail); boatLayers.delete(id); }
}

function showTrip(id) {
  const tr = core.trips.find((x) => x.id === id);
  if (!tr) return;
  const r = routeById(tr.routeId);
  openModal(`<h3>${tr.boatName} <small>${tr.mat}</small></h3>
    <p>${portById(r.from).name} → ${portById(r.to).name}</p>
    <p><span class="pill ${tr.status}">${t('st_' + tr.status)}</span> <span class="pill risk-${tr.risk}">${t(tr.risk)}</span></p>
    <p>${t('pax')}: ${tr.pax} · ${t('cargo')}: ${tr.cargo} · ${t('load')}: ${Math.round(tr.ratio * 100)}% · ${tr.vests ? '🦺 ✔' : '🦺 ✖'}</p>
    ${tr.reasons.length ? `<ul class="reasons">${tr.reasons.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}`);
}

/* ================= PANEL ================= */
function wxCard(compact = false) {
  const e = effWind();
  const lvl = levelOf(e.wind, e.gusts);
  const hours = weather.hourly;
  const nowH = new Date().getHours();
  const max = Math.max(50, ...hours.map((h) => h.g));
  const bars = hours.map((h, i) => {
    const l = levelOf(h.w, h.g);
    const hh = (h.g / max) * 70, hw = (h.w / max) * 70;
    return `<g transform="translate(${i * 12 + 2},0)">
      <rect x="0" y="${80 - hh}" width="9" height="${hh}" rx="2" class="gbar ${l}"/>
      <rect x="2" y="${80 - hw}" width="5" height="${hw}" rx="1.5" class="wbar ${l}"/>
      ${i === nowH ? `<rect x="-1.5" y="2" width="12" height="80" class="nowbox" rx="3"/>` : ''}
      ${i % 3 === 0 ? `<text x="4.5" y="94" text-anchor="middle">${i}h</text>` : ''}</g>`;
  }).join('');
  return `<section class="card wx ${lvl}">
    <div class="card-h"><h2>${t('weather')}</h2><span class="src ${weather.live ? 'on' : 'off'}">${weather.override ? 'DEMO' : t(weather.live ? 'live' : 'fallback')}</span></div>
    <div class="sema">
      <div class="lights"><i class="g"></i><i class="a"></i><i class="r"></i></div>
      <div><div class="lvl">${t(lvl)}</div>
        <div class="nums"><div><b>${Math.round(e.wind)}</b><small>km/h ${t('wind')}</small></div><div><b>${Math.round(e.gusts)}</b><small>km/h ${t('gusts')}</small></div><div><b>${Math.round(weather.temp)}°</b><small>${t('temp')}</small></div></div>
      </div>
    </div>
    ${compact ? '' : `<h3>${t('timeline')}</h3>
    <svg class="timeline" viewBox="0 0 290 100" preserveAspectRatio="none">
      <rect x="${14 * 12}" y="0" width="${36}" height="82" class="riskwin"/>${bars}
    </svg>
    <p class="note warnnote">⛵ ${t('riskWindow')}: 14:00–17:00 · ${t('smallBoatWarn')}</p>
    <div class="links"><a href="${LINKS.dicapi}" target="_blank" rel="noopener">DICAPI · Estado de puertos ↗</a><a href="${LINKS.senamhi}" target="_blank" rel="noopener">SENAMHI · Avisos ↗</a><a href="${LINKS.observatorio}" target="_blank" rel="noopener">Observatorio ↗</a></div>`}
    <div class="demo-row"><small>${t('demoWind')}:</small>
      <button data-ov="">Real</button><button data-ov="green">🟢</button><button data-ov="amber">🟡</button><button data-ov="red">🔴</button></div>
  </section>`;
}

function lakeBody() {
  const lvl = core.lakeLevel(), diff = core.lakeDiff();
  const vals = LAKE.months.map((m, i) => (i === LAKE.months.length - 1 ? lvl : m[1]));
  const lo = Math.min(...vals, LAKE.ref) - 0.15, hi = Math.max(...vals, LAKE.ref) + 0.15;
  const x = (i) => 8 + i * (274 / (vals.length - 1));
  const y = (v) => 62 - ((v - lo) / (hi - lo)) * 54;
  const line = vals.map((v, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
  const area = `${line} L${x(vals.length - 1)},64 L8,64 Z`;
  const shallow = PORTS.filter((p) => core.portNav(p.id) !== 'ok');
  return `<div class="lake-top">
      <div><b class="lake-num">${lvl.toFixed(2)}</b><small> msnm</small></div>
      <div class="lake-diff ${diff < -0.6 ? 'bad' : diff < -0.3 ? 'warn' : 'ok'}">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff * 100).toFixed(0)} cm ${t('vsAvg')}</div>
    </div>
    <svg class="lakechart" viewBox="0 0 290 78" preserveAspectRatio="none">
      <defs><linearGradient id="lg1" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#38bdf8" stop-opacity=".55"/><stop offset="1" stop-color="#38bdf8" stop-opacity="0"/></linearGradient></defs>
      <line x1="8" x2="282" y1="${y(LAKE.ref)}" y2="${y(LAKE.ref)}" class="refline"/>
      <text x="282" y="${y(LAKE.ref) - 3}" text-anchor="end" class="reftxt">${t('avg')} ${LAKE.ref}</text>
      <path d="${area}" fill="url(#lg1)"/><path d="${line}" class="lakeline"/>
      <circle cx="${x(vals.length - 1)}" cy="${y(lvl)}" r="3.5" class="lakedot"/>
      ${LAKE.months.map((m, i) => (i % 2 === 1 ? `<text x="${x(i)}" y="76" text-anchor="middle">${m[0]}</text>` : '')).join('')}
    </svg>
    <div class="navlist">${shallow.length ? shallow.map((p) => `<span class="navtag ${core.portNav(p.id)}">${p.name.split(' –').pop().split(',')[0]} · ${core.depthAt(p.id).toFixed(1)} m · ${t('nav_' + core.portNav(p.id))}</span>`).join('') : `<span class="navtag ok">✔ ${t('nav_ok')}</span>`}</div>`;
}
function lakeCard() {
  return `<section class="card lake"><div class="card-h"><h2>🌊 ${t('lake')}</h2><span class="src off">${core.lake.delta ? 'DEMO' : 'REF. SENAMHI'}</span></div>
    <div id="lakeBody">${lakeBody()}</div>
    <div class="demo-row"><small>${t('lakeDemo')}:</small><input type="range" data-lake min="-1.2" max="0.6" step="0.05" value="${core.lake.delta}"/><b id="lakeDeltaTxt">${core.lake.delta > 0 ? '+' : ''}${core.lake.delta.toFixed(2)} m</b></div>
    <p class="note">${t('lakeNote')}</p></section>`;
}
const renderLake = () => { const b = $('#lakeBody'); if (b) b.innerHTML = lakeBody(); const d = $('#lakeDeltaTxt'); if (d) d.textContent = `${core.lake.delta > 0 ? '+' : ''}${core.lake.delta.toFixed(2)} m`; };

const tripRow = (tr, opActions) => {
  const r = routeById(tr.routeId);
  const pct = Math.round(progressOf(tr) * 100);
  return `<div class="trip ${tr.status}" data-trip="${tr.id}">
    <div class="trip-top"><b>${tr.boatName}</b> <span class="pill ${tr.status}">${t('st_' + tr.status)}</span></div>
    <div class="muted">${portById(r.from).name.split(' –')[0].split(',')[0]} → ${portById(r.to).name.split(',')[0]} · ${t('eta')} ${tr.etaClock} · ${tr.pax} pax · ${tr.cargo} kg</div>
    <div class="bar"><i style="width:${pct}%"></i></div>
    ${tr.risk === 'crit' || !tr.formal ? `<div class="flag">⚠ ${[!tr.formal ? 'Informal' : '', ...tr.reasons.filter((x) => !x.startsWith('Sin'))].filter(Boolean).join(' · ')}</div>` : ''}
    ${opActions && tr.status !== 'arrived' && tr.status !== 'sunk' ? `<div class="acts">
      <button class="ok-btn" data-act="confirm">✔ ${t('confirm')}</button>
      <button data-act="delay">⏱ ${t('delay')}</button>
      <button class="sos-mini" data-act="sos">⚠ ${t('sos')}</button></div>` : ''}
  </div>`;
};

function tripsHTML(op) {
  const list = core.trips.filter((x) => op || x.status !== 'arrived' || Date.now() - (x.arrivedAt || 0) < 60000);
  return list.length ? list.map((tr) => tripRow(tr, op)).join('') : `<p class="muted empty">${t('noTrips')}</p>`;
}

function clientPanel() {
  return `${wxCard()}
  ${lakeCard()}
  <section class="card"><div class="card-h"><h2>${t('trips')}</h2><span class="src on">● LIVE</span></div><div id="tripList">${tripsHTML(false)}</div></section>
  <section class="card"><h2>${t('verify')}</h2>
    <form id="verifyForm" class="row"><input id="verifyIn" list="matList" placeholder="${t('verifyPh')}"/><button>${t('search')}</button></form>
    <datalist id="matList">${BOATS.map((b) => `<option value="${b.mat}">${b.name}</option>`).join('')}</datalist>
    <div id="verifyOut"></div></section>
  <section class="card"><h2>${t('checklist')}</h2>
    <div class="checks">${[1, 2, 3, 4].map((i) => `<label class="ck ${checks[i - 1] ? 'on' : ''}"><input type="checkbox" data-ck="${i - 1}" ${checks[i - 1] ? 'checked' : ''}/><span class="num">${i}</span>${['🦺', '📄', '⚖️', '🌬️'][i - 1]} ${t('ck' + i)}</label>`).join('')}</div>
    ${checks.every(Boolean) ? `<p class="okmsg">✔ ${t('ckOk')}</p>` : ''}</section>
  <section class="card"><h2>${t('fares')}</h2>
    <div class="fares">${FARES.map((f) => `<div class="fare ${f.key === 'colectiva' ? 'cheap' : ''}"><b>${t(f.key)}</b><span class="price">${f.price}${f.perLeg ? ' / tramo' : ''}</span><small>${f.sched}</small></div>`).join('')}</div>
    <h3>${t('fees')}</h3><div class="fees">${FEES.map(([a, b]) => `<span>${a} <b>${b}</b></span>`).join('')}</div>
    <p class="note">ℹ ${t('refNote')}</p></section>
  <section class="card dim"><h2>${t('sources')}</h2><p class="note">${t('dataNote')}</p>
    <div class="links"><a href="${LINKS.mincetur}" target="_blank" rel="noopener">MINCETUR Datos Abiertos ↗</a></div></section>`;
}

function operatorPanel() {
  return `${wxCard(true)}
  <section class="card"><h2>${t('calc')} · ${t('register')}</h2>
    <form id="opForm" class="opform">
      <label>${t('boat')}<select name="mat">${BOATS.map((b) => `<option value="${b.mat}" ${b.mat === form.mat ? 'selected' : ''}>${b.formal ? '' : '⚠ '}${b.name} · ${b.mat} · ${b.len} m</option>`).join('')}</select></label>
      <label>${t('route')}<select name="routeId">${ROUTES.map((r) => `<option value="${r.id}" ${r.id === form.routeId ? 'selected' : ''}>${portById(r.from).name.split(' –')[0]} → ${portById(r.to).name} (${r.min} min)</option>`).join('')}</select></label>
      <div class="two"><label>${t('pax')}<input name="pax" type="number" min="0" max="80" value="${form.pax}"/></label>
      <label>${t('cargo')}<input name="cargo" type="number" min="0" step="50" value="${form.cargo}"/></label></div>
      <label class="ckline"><input type="checkbox" name="vests" ${form.vests ? 'checked' : ''}/> 🦺 ${t('vests')}</label>
      <div id="assess"></div>
    </form></section>
  ${lakeCard()}
  <section class="card"><div class="card-h"><h2>${t('monitor')}</h2><button class="link-btn" id="clearBtn">${t('clear')}</button></div><div id="monitorList">${tripsHTML(true)}</div></section>`;
}

function renderAssess() {
  const el = $('#assess');
  if (!el) return;
  const boat = boatByMat(form.mat);
  const a = assessLoad(boat, Number(form.pax), Number(form.cargo), form.routeId);
  const pct = Math.round(a.ratio * 100);
  const noVests = !form.vests;
  el.innerHTML = `
    <div class="gauge risk-${a.risk}">
      <div class="g-top"><span>${t('load')}: <b>${a.total} kg</b> / ${boat.kg} kg · ${form.pax}/${boat.pax} pax</span><b>${pct}%</b></div>
      <div class="g-bar"><i style="width:${Math.min(100, pct)}%"></i>${pct > 100 ? '<em></em>' : ''}</div>
      <div class="verdict">${a.risk === 'crit' ? '⛔ ' : a.risk === 'warn' ? '⚠ ' : '✔ '}${t(a.risk)}</div>
      ${a.reasons.length ? `<ul class="reasons">${a.reasons.map((x) => `<li>${x}</li>`).join('')}</ul>` : ''}
      ${a.small ? `<p class="note warnnote">${t('smallBoatWarn')}</p>` : ''}
    </div>
    <div class="row">
      <button type="button" id="departBtn" class="primary" ${a.risk === 'crit' || noVests ? 'disabled' : ''}>⛵ ${t('depart')}</button>
      ${a.risk === 'crit' || noVests ? `<button type="button" id="forceBtn" class="danger">☠ ${t('departAnyway')}</button>` : ''}
    </div>`;
}

function renderPanel() {
  $('#panel').innerHTML = role === 'client' ? clientPanel() : operatorPanel();
  renderAssess();
}

function renderLists() {
  const a = $('#tripList'); if (a) a.innerHTML = tripsHTML(false);
  const b = $('#monitorList'); if (b) b.innerHTML = tripsHTML(true);
}

function renderChrome() {
  document.documentElement.lang = getLang();
  $('#tagline').textContent = t('tagline');
  $('#roleSeg').querySelectorAll('button').forEach((b) => { b.textContent = b.dataset.role === 'client' ? '🧳 ' + t('client') : '⚓ ' + t('operator'); b.classList.toggle('on', b.dataset.role === role); });
  $('#langSeg').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.lang === getLang()));
  $('#sosBtn span').textContent = t('emergency');
  document.body.dataset.role = role;
  $('#legend').innerHTML = `<span><i class="lg dicapi">⚓</i>${t('dicapiPort')}</span><span><i class="lg rural">!</i>${t('ruralPort')}</span><span><i class="lg lgboat"></i>${t('st_sailing')}</span><span><i class="lg lgsunk"></i>${t('st_sunk')}</span>`;
  renderWxChip();
}
function renderStats() {
  const c = (st) => core.trips.filter((x) => st.includes(x.status)).length;
  $('#stats').innerHTML = `<div><b>${c(['sailing', 'pending'])}</b><small>${t('st_sailing')}</small></div>
    <div class="s-ok"><b>${c(['arrived'])}</b><small>${t('st_arrived')}</small></div>
    <div class="s-warn"><b>${c(['delayed'])}</b><small>${t('st_delayed')}</small></div>
    <div class="s-bad"><b>${c(['sunk'])}</b><small>${t('st_sunk')}</small></div>`;
}
function runDemo() {
  clearTrips(); $("#alertbar").hidden = true;
  const plan = [
    { mat: 'PU-21045-TU', routeId: 'puno-taquile', pax: 28, cargo: 400, vests: true },
    { mat: 'PU-18733-TU', routeId: 'puno-uros', pax: 18, cargo: 150, vests: true },
    { mat: 'PU-09981-PE', routeId: 'llachon-amantani', pax: 6, cargo: 120, vests: true },
    { mat: 'SIN-MAT-01', routeId: 'ccotos-amantani', pax: 6, cargo: 400, vests: false },
  ];
  plan.forEach((p, i) => setTimeout(() => addTrip(p), i * 1500));
  map.flyToBounds(L.latLngBounds(PORTS.map((p) => p.pos)).pad(0.05), { duration: 1 });
}
function renderWxChip() {
  const e = effWind(); const lvl = levelOf(e.wind, e.gusts);
  $('#wxchip').className = 'wxchip ' + lvl;
  $('#wxchip').innerHTML = `<i></i>${t(lvl)} · ${Math.round(e.wind)}/${Math.round(e.gusts)} km/h`;
  document.body.dataset.wx = lvl;
}
const renderAll = () => { renderChrome(); renderPanel(); };

/* ================= MODALES Y ALERTAS ================= */
function openModal(html) {
  const m = $('#modal');
  m.innerHTML = `<div class="sheet">${html}<button class="close" data-close>${t('close')}</button></div>`;
  m.hidden = false;
}
function emergencyModal(tr) {
  const extra = tr ? `<div class="em-trip">🚨 ${tr.boatName} (${tr.mat}) · ${portById(routeById(tr.routeId).from).name} → ${portById(routeById(tr.routeId).to).name} · ${tr.pax} pax</div>` : '';
  openModal(`<h3 class="em-h">⚠ ${t('emTitle')}</h3>${extra}
    <ol class="em-steps"><li>${t('em1')}</li><li>${t('em2')}</li><li>${t('em3')}</li><li>${t('em4')}</li></ol>
    <div class="em-calls"><a href="tel:105" class="call">📞 Policía 105</a><a href="${LINKS.dicapi}" target="_blank" rel="noopener" class="call alt">⚓ Capitanía de Puerto de Puno (DICAPI) ↗</a></div>`);
}
function flashAlert(tr) {
  const a = $('#alertbar');
  a.innerHTML = `🚨 ${t('sinkAlert')} — <b>${tr.boatName}</b> (${tr.reasons.join(' · ') || 'riesgo'}) <button id="alertSos">${t('emergency')}</button><button id="alertX">✕</button>`;
  a.hidden = false;
  a.dataset.trip = tr.id;
  document.body.classList.add('shake');
  setTimeout(() => document.body.classList.remove('shake'), 900);
  const { pos } = pointAt(tr.routeId, tr.sinkAt);
  map.flyTo(pos, 12, { duration: 1.2 });
}

/* ================= EVENTOS ================= */
document.addEventListener('click', (e) => {
  const b = e.target.closest('button, [data-close]');
  if (e.target.id === 'modal' || e.target.closest('[data-close]')) { $('#modal').hidden = true; return; }
  if (!b) return;
  if (b.dataset.role) { role = b.dataset.role; history.replaceState(null, '', role === 'operator' ? '?rol=operador' : '?'); renderAll(); setTimeout(() => map.invalidateSize(), 50); }
  else if (b.dataset.lang) { setLang(b.dataset.lang); renderAll(); }
  else if (b.id === 'sosBtn') emergencyModal();
  else if (b.id === 'demoBtn') runDemo();
  else if (b.dataset.ov !== undefined) {
    const o = { green: { wind: 9, gusts: 15 }, amber: { wind: 26, gusts: 38 }, red: { wind: 42, gusts: 58 } }[b.dataset.ov] || null;
    setOverride(o); renderPanel(); renderWxChip();
  }
  else if (b.id === 'departBtn' || b.id === 'forceBtn') {
    const tr = addTrip(form);
    const { pos } = pointAt(tr.routeId, 0);
    map.flyTo(pos, 11, { duration: 0.8 });
  }
  else if (b.id === 'clearBtn') clearTrips();
  else if (b.id === 'alertSos') emergencyModal(core.trips.find((x) => x.id === $('#alertbar').dataset.trip));
  else if (b.id === 'alertX') $('#alertbar').hidden = true;
  else if (b.dataset.act) {
    const id = b.closest('[data-trip]').dataset.trip;
    if (b.dataset.act === 'confirm') updateTrip(id, { status: 'arrived', arrivedAt: Date.now(), delayed: false });
    if (b.dataset.act === 'delay') updateTrip(id, { delayed: true });
    if (b.dataset.act === 'sos') emergencyModal(core.trips.find((x) => x.id === id));
  }
});
document.addEventListener('click', (e) => {
  const row = e.target.closest('.trip');
  if (row && !e.target.closest('button')) showTrip(row.dataset.trip);
});
document.addEventListener('change', (e) => {
  if (e.target.dataset.ck !== undefined) { checks[e.target.dataset.ck] = e.target.checked; renderPanel(); }
});
document.addEventListener('input', (e) => {
  if (e.target.dataset.lake !== undefined) { core.setLakeDelta(Number(e.target.value)); return; }
  const f = e.target.closest('#opForm');
  if (!f) return;
  const { name, type, checked, value } = e.target;
  form[name] = type === 'checkbox' ? checked : value;
  renderAssess();
});
document.addEventListener('submit', (e) => {
  if (e.target.id !== 'verifyForm') return;
  e.preventDefault();
  const q = $('#verifyIn').value.trim();
  const b = boatByMat(q) || BOATS.find((x) => x.name.toLowerCase().includes(q.toLowerCase()) && q);
  $('#verifyOut').innerHTML = !q ? '' : !b
    ? `<div class="vres bad">⛔ ${t('notFound')}</div>`
    : `<div class="vres ${b.formal ? 'good' : 'bad'}"><b>${b.formal ? '✔' : '⛔'} ${t(b.formal ? 'formal' : 'informal')}</b><br>${b.name} · ${b.mat}<br>${b.type} · ${b.len} m · ${b.pax} pax · ${b.kg} kg</div>`;
});

/* ================= CICLO EN VIVO ================= */
let prevStatus = new Map(core.trips.map((x) => [x.id, x.status]));
onTrips(() => {
  core.trips.forEach((x) => { if (x.status === 'sunk' && prevStatus.get(x.id) !== 'sunk' && prevStatus.has(x.id)) flashAlert(x); });
  // nuevos viajes que llegan ya hundidos desde otra ventana
  prevStatus = new Map(core.trips.map((x) => [x.id, x.status]));
  renderLists(); renderWxChip(); renderStats(); renderLake(); refreshPorts();
  if (role === 'operator') renderAssess();
});



setInterval(() => { tick(); renderBoats(); }, 100);
setInterval(renderLists, 1000);

renderAll(); renderStats();
loadWeather().then(() => { renderPanel(); renderWxChip(); });
setInterval(() => loadWeather().then(() => { if (role === 'client') renderPanel(); renderWxChip(); }), 10 * 60 * 1000);

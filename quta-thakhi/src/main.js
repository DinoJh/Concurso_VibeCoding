import 'leaflet/dist/leaflet.css';
import './style.css';
import L from 'leaflet';
import { PORTS, ROUTES, BOATS, FEES, LINKS, LAKE_CENTER, portById, routeById, routePath, boatByMat, DEMO_USERS } from './data.js';
import { t, getLang, setLang } from './i18n.js';
import * as core from './core.js';

const $ = (s, r = document) => r.querySelector(s);
// Sesión por pestaña (sessionStorage): permite Pasajero y Operador en dos ventanas a la vez
let session = null;
try { session = JSON.parse(sessionStorage.getItem('qt_session') || 'null'); } catch {}
let role = session ? session.role : 'client';
const nextHour = () => { const d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); return d; };
const toLocal = (d) => new Date(d - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
const form = { mat: BOATS[0].mat, routeId: 'puno-taquile', pax: 25, cargo: 300, vests: true, when: toLocal(nextHour()) };
const whenMs = () => new Date(form.when).getTime();
const short = (id) => portById(id).name.split(' –').pop().split(',')[0].replace('Islas Flotantes de los ', '').replace('Puerto Muelle de ', '');
const routeTxt = (rid) => { const r = routeById(rid); return `${short(r.from)} → ${short(r.to)}`; };
const ICON = { ok: '✓', warn: '!', crit: '✕' };
// Configuración de prueba sugerida por barco (5 cumplen, 2 informales sobrecargados se hunden)
const PRESETS = {
  'PU-21045-TU': { routeId: 'puno-taquile', pax: 25, cargo: 300, vests: true },
  'PU-18733-TU': { routeId: 'puno-amantani', pax: 22, cargo: 200, vests: true },
  'PU-30512-TU': { routeId: 'puno-uros', pax: 12, cargo: 100, vests: true },
  'PU-09981-PE': { routeId: 'llachon-amantani', pax: 6, cargo: 120, vests: true },
  'PU-11220-PE': { routeId: 'luquina-taquile', pax: 6, cargo: 100, vests: true },
  'SIN-MAT-01': { routeId: 'ccotos-amantani', pax: 6, cargo: 400, vests: false },
  'SIN-MAT-02': { routeId: 'chifron-amantani', pax: 7, cargo: 250, vests: false },
};
const EXAMPLES = { ok: 'PU-21045-TU', sink: 'SIN-MAT-01' };
const selected = new Set();

/* ================= LAYOUT ================= */
$('#app').innerHTML = `
  <header class="top">
    <div class="brand">
      <svg viewBox="0 0 40 40" class="logo" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="currentColor"/><path d="M7 25c4-3 8-3 12 0s8 3 13 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M14 22l7-12 6 12z" fill="#fff"/></svg>
      <div><h1>Quta Thakhi</h1><p id="tagline"></p></div>
    </div>
    <div class="controls">
      <div class="userchip" id="userchip"></div>
      <div class="seg lang" id="langSeg">${['es', 'en', 'qu', 'ay'].map((l) => `<button data-lang="${l}">${l.toUpperCase()}</button>`).join('')}</div>
      <button class="demo-btn op-only" id="demoBtn">▶ Demo</button>
      <button class="sos-btn" id="sosBtn">SOS</button>
    </div>
  </header>
  <main class="grid">
    <aside class="panel" id="panel"></aside>
    <section class="mapwrap"><div id="map"></div><div class="stats op-only" id="stats"></div><div class="legend" id="legend"></div></section>
  </main>
  <div class="modal" id="modal" hidden></div>
  <div class="alertbar" id="alertbar" hidden></div>
  <div class="login" id="login" ${session ? 'hidden' : ''}>
    <div id="loginBg"></div><div class="login-veil"></div>
    <svg class="waves" viewBox="0 0 1440 200" preserveAspectRatio="none"><path class="w1" d="M0 120 C240 70 480 170 720 120 S1200 70 1440 120 V200 H0Z"/><path class="w2" d="M0 150 C240 110 480 190 720 150 S1200 110 1440 150 V200 H0Z"/></svg>
    <div class="login-hero"><h2>Quta Thakhi <span>Titicaca</span></h2><p>Ruta segura por el lago · Wamp'u · Wampu</p>
      <ul><li>🛡 Barcos probados y certificados</li><li>🎫 Boletos en línea</li><li>🌬 Clima y nivel del lago en vivo</li></ul></div>
    <form class="login-card" id="loginForm">
      <svg viewBox="0 0 40 40" class="login-logo" aria-hidden="true"><circle cx="20" cy="20" r="19" fill="currentColor"/><path d="M7 25c4-3 8-3 12 0s8 3 13 0" fill="none" stroke="#fff" stroke-width="2.6" stroke-linecap="round"/><path d="M14 22l7-12 6 12z" fill="#fff"/></svg>
      <h1>Quta Thakhi</h1><p class="muted" id="loginTag"></p>
      <label><span id="lUser"></span><input name="user" autocomplete="username" required/></label>
      <label><span id="lPass"></span><input name="pass" type="password" autocomplete="current-password" required/></label>
      <div class="login-err" id="loginErr" hidden></div>
      <button class="btn primary wide" id="loginBtn"></button>
      <div class="login-roles"><span>🎫 <b id="lr1"></b></span><span>⚓ <b id="lr2"></b></span></div>
    </form>
  </div>`;

/* ================= MAPA ================= */
const map = L.map('map', { zoomControl: true }).setView(LAKE_CENTER, 11);
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { attribution: 'Imagery &copy; Esri, Maxar', maxZoom: 18, className: 'sat' }).addTo(map);
map.fitBounds(L.latLngBounds(PORTS.map((p) => p.pos)).pad(0.06));
const routeLayer = L.layerGroup().addTo(map);
function drawRoutes() {
  routeLayer.clearLayers();
  const ids = role === 'operator' ? ROUTES.map((r) => r.id) : [...new Set(Object.values(core.S.fleet).filter((f) => f.status === 'production' || f.status === 'sailing').map((f) => f.routeId))];
  ids.forEach((id) => L.polyline(routePath(routeById(id)), { color: '#ffffff', weight: 2, opacity: 0.55, dashArray: '2 7' }).addTo(routeLayer));
}
const portIcon = (p) => L.divIcon({ className: '', iconSize: [24, 24], iconAnchor: [12, 12], html: `<div class="port ${p.dicapi ? 'dicapi' : 'rural'} ${p.hotspot ? 'hot' : ''} nav-${core.portNav(p.id)}">${p.dicapi ? '⚓' : '!'}</div>` });
const portMarkers = PORTS.map((p) => {
  const m = L.marker(p.pos, { icon: portIcon(p) }).addTo(map);
  m.bindTooltip(p.name, { direction: 'top', offset: [0, -10], className: 'qt-tip' });
  m.bindPopup(() => `<b>${p.name}</b><br><span class="tag ${p.dicapi ? 'ok' : 'warn'}">${p.dicapi ? '⚓ ' + t('dicapiPort') : '! ' + t('ruralPort')}</span><br>🌊 ${core.depthAt(p.id).toFixed(1)} m · ${t('nav_' + core.portNav(p.id))}`, { className: 'qt-pop' });
  return [p, m];
});
// Fondo del login: imagen satelital real del Lago Titicaca (Esri World Imagery)
const bgMap = L.map('loginBg', { zoomControl: false, attributionControl: false, dragging: false, scrollWheelZoom: false, doubleClickZoom: false, boxZoom: false, keyboard: false, touchZoom: false }).setView([-15.74, -69.84], 11);
L.tileLayer('https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}', { maxZoom: 18 }).addTo(bgMap);
const refreshPorts = () => portMarkers.forEach(([p, m]) => m.setIcon(portIcon(p)));

/* ---- barcos animados ---- */
const boatLayers = new Map();
const segCache = new Map();
function pathInfo(id) {
  if (!segCache.has(id)) {
    const pts = routePath(routeById(id)); const d = [0];
    for (let i = 1; i < pts.length; i++) d.push(d[i - 1] + Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]));
    segCache.set(id, { pts, d, total: d[d.length - 1] });
  }
  return segCache.get(id);
}
function pointAt(id, p) {
  const { pts, d, total } = pathInfo(id);
  const target = Math.max(0, Math.min(1, p)) * total;
  let i = 1; while (i < d.length - 1 && d[i] < target) i++;
  const f = (target - d[i - 1]) / (d[i] - d[i - 1] || 1);
  const a = pts[i - 1], b = pts[i];
  const pos = [a[0] + (b[0] - a[0]) * f, a[1] + (b[1] - a[1]) * f];
  return { pos, ang: (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI, done: pts.slice(0, i).concat([pos]) };
}
const boatColor = (tr) => (tr.status === 'sunk' ? '#e5484d' : tr.status === 'arrived' ? '#2fb67c' : tr.status === 'delayed' ? '#f0883e' : tr.kind === 'test' ? '#9ee3ec' : '#12b5d6');
const boatHTML = (tr, ang) => `<div class="boat ${tr.status}" style="--c:${boatColor(tr)}"><div class="ripple"></div><div class="ripple r2"></div>
  <div class="hull" style="transform:rotate(${ang}deg)"><svg viewBox="0 0 24 40"><path d="M12 1 C20 10 21 24 19 38 L5 38 C3 24 4 10 12 1Z" fill="var(--c)" stroke="#fff" stroke-width="2"/><rect x="8" y="17" width="8" height="10" rx="2" fill="#0b2a3c" opacity=".45"/></svg></div>
  <div class="bubbles"><i></i><i></i><i></i><i></i></div><div class="blabel">${tr.kind === 'test' ? '🧪 ' : ''}${tr.boatName.slice(0, 16)}</div></div>`;
const visibleTrips = () => (role === 'operator' ? core.S.trips : core.S.trips.filter((tr) => tr.kind === 'live' && core.S.tickets.some((k) => k.tripId === tr.id)));
function renderBoats() {
  const now = Date.now(); const live = new Set();
  visibleTrips().forEach((tr) => {
    if (tr.status === 'arrived' && now - (tr.arrivedAt || 0) > 8000) return;
    if (tr.status === 'sunk' && now - tr.sunkTime > 45000) return;
    live.add(tr.id);
    const { pos, ang, done } = pointAt(tr.routeId, core.progressOf(tr, now));
    let l = boatLayers.get(tr.id); const key = tr.status;
    const icon = () => L.divIcon({ className: '', iconSize: [40, 40], iconAnchor: [20, 20], html: boatHTML(tr, ang) });
    if (!l) {
      l = { trail: L.polyline(done, { color: boatColor(tr), weight: 3, opacity: 0.9 }).addTo(map), marker: L.marker(pos, { icon: icon(), zIndexOffset: 1000 }).addTo(map), key };
      boatLayers.set(tr.id, l);
    } else {
      if (tr.status !== 'sunk') { l.marker.setLatLng(pos); l.trail.setLatLngs(done); const h = l.marker.getElement()?.querySelector('.hull'); if (h) h.style.transform = `rotate(${ang}deg)`; }
      if (l.key !== key) { l.marker.setIcon(icon()); l.trail.setStyle({ color: boatColor(tr) }); l.key = key; }
    }
  });
  for (const [id, l] of boatLayers) if (!live.has(id)) { map.removeLayer(l.marker); map.removeLayer(l.trail); boatLayers.delete(id); }
}

/* ================= COMPONENTES ================= */
function weatherHero(compact) {
  const e = core.effWind(); const lvl = core.levelOf(e.wind, e.gusts);
  const icon = { green: '☀️', amber: '🌬️', red: '⛈️' }[lvl];
  const hours = core.weather.hourly; const nowH = new Date().getHours();
  const strip = hours.slice(6, 19).map((h, i) => `<i class="${core.levelOf(h.w, h.g)} ${i + 6 === nowH ? 'now' : ''}" title="${i + 6}h · ${Math.round(h.w)} km/h"><span>${i + 6}</span></i>`).join('');
  return `<section class="hero ${lvl}">
    <div class="hero-main"><div class="hero-ico">${icon}</div><div><div class="hero-lvl">${t('w_' + lvl)}</div><div class="hero-sub">💨 ${Math.round(e.wind)} km/h · 🌡 ${Math.round(core.weather.temp)}°C</div></div></div>
    ${compact ? '' : `<div class="strip">${strip}</div><div class="hint">${t('bestHour')}</div>`}
    ${role === 'operator' ? `<div class="demo-row"><small>${t('demoWind')}</small><button data-ov="">${core.weather.live ? 'Live' : 'Ref'}</button><button data-ov="green">🟢</button><button data-ov="amber">🟡</button><button data-ov="red">🔴</button></div>` : ''}
  </section>`;
}

/* ---- PASAJERO ---- */
function clientPanel() {
  const avail = BOATS.filter((b) => core.fleetOf(b.mat).status === 'production');
  const mine = core.S.tickets;
  return `${weatherHero(false)}
  <h2 class="sec">${t('available')}</h2>
  <div id="availList">${avail.length ? avail.map(availCard).join('') : `<div class="empty">⛵ ${t('noAvail')}</div>`}</div>
  ${mine.length ? `<h2 class="sec">${t('myTickets')}</h2><div id="ticketList">${mine.map(ticketCard).join('')}</div>` : ''}
  <details class="more"><summary>${t('feesTitle')}</summary><div class="fees">${FEES.map(([a, b]) => `<span>${a} <b>${b}</b></span>`).join('')}</div><p class="note">${t('refNote')}</p></details>`;
}
function availCard(b) {
  const f = core.fleetOf(b.mat); const left = b.pax - (f.sold || 0);
  return `<article class="trip-card">
    <div class="tc-top"><div><div class="tc-route">${routeTxt(f.routeId)}</div><div class="tc-boat">${b.name} · ${b.type}</div></div><div class="tc-time">${f.time}</div></div>
    <div class="tc-mid"><button class="badge safe" data-cert="${b.mat}">🛡 ${t('certified')}</button><span class="seats ${left < 5 ? 'low' : ''}">👤 ${left} ${t('seats')}</span></div>
    <div class="tc-bot"><div class="price">S/ ${f.price}</div><button class="btn primary" data-buy="${b.mat}" ${left <= 0 ? 'disabled' : ''}>${left <= 0 ? t('soldOut') : t('buy')}</button></div>
  </article>`;
}
function ticketCard(tk) {
  const tr = core.S.trips.find((x) => x.id === tk.tripId);
  const st = !tr ? 'waiting' : tr.status;
  const pct = tr ? Math.round(core.progressOf(tr) * 100) : 0;
  return `<article class="ticket st-${st}" data-ticket="${tk.id}">
    <div class="tk-l"><div class="tc-route">${routeTxt(tk.routeId)}</div><div class="tc-boat">${boatByMat(tk.mat).name} · ${tk.time} · ${tk.qty} 👤</div>
      <div class="tk-st">${t('tk_' + st)}</div>${tr ? `<div class="bar"><i style="width:${pct}%"></i></div>` : ''}</div>
    <div class="tk-r">${qr(tk.id)}<small>${tk.id}</small></div></article>`;
}
function qr(seed) { // código visual tipo QR (demo)
  let h = 0; for (const c of seed) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  let cells = '';
  const finder = (x, y) => { for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) if (!(i === 1 && j === 1)) cells += `<rect x="${x + i}" y="${y + j}" width="1" height="1"/>`; };
  finder(0, 0); finder(6, 0); finder(0, 6);
  for (let y = 0; y < 9; y++) for (let x = 0; x < 9; x++) {
    if ((x < 3 && y < 3) || (x > 5 && y < 3) || (x < 3 && y > 5)) continue;
    h = (h * 1103515245 + 12345) >>> 0;
    if ((h >>> 16) & 1) cells += `<rect x="${x}" y="${y}" width="1" height="1"/>`;
  }
  return `<svg viewBox="-1 -1 11 11" class="qr">${cells}</svg>`;
}

/* ---- OPERADOR ---- */
function testChips(tests) {
  return `<div class="chips">${tests.map((x) => `<span class="chip ${x.ok}">${ICON[x.ok]} ${t(x.k)}${x.v ? ` <b>${x.v}</b>` : ''}</span>`).join('')}</div>`;
}
function operatorPanel() {
  return `${weatherHero(true)}
  <section class="card"><h2><span class="step">1</span>${t('stepTest')}</h2>
    <form id="opForm" class="opform">
      <label>${t('boat')}<select name="mat">${BOATS.map((b) => `<option value="${b.mat}" ${b.mat === form.mat ? 'selected' : ''}>${b.formal ? '' : '⚠ '}${b.name} · ${b.len} m</option>`).join('')}</select></label>
      <label>${t('route')}<select name="routeId">${ROUTES.map((r) => `<option value="${r.id}" ${r.id === form.routeId ? 'selected' : ''}>${routeTxt(r.id)} · ${r.min} min</option>`).join('')}</select></label>
      <label>📅 ${t('when')}<input name="when" type="datetime-local" value="${form.when}"/></label>
      <div class="two"><label>👤 ${t('pax')}<input name="pax" type="number" min="1" max="80" value="${form.pax}"/></label><label>📦 ${t('cargo')}<input name="cargo" type="number" min="0" step="50" value="${form.cargo}"/></label></div>
      <label class="ckline"><input type="checkbox" name="vests" ${form.vests ? 'checked' : ''}/> 🦺 ${t('vests')}</label>
      <div id="assess"></div>
    </form></section>
  <section class="card"><h2><span class="step">2</span>${t('stepFleet')}</h2>
    <div class="multi"><button class="btn ghost" id="selAll">☑ ${t('selAll')}</button><button class="btn primary" id="testSel">▶ ${t('testSel')} (<span id="selN">${selected.size}</span>)</button></div><div id="fleetList">${fleetHTML()}</div></section>
  <section class="card"><h2><span class="step">3</span>${t('stepLive')}</h2><div id="liveList">${liveHTML()}</div></section>
  <section class="card"><h2>🌊 ${t('lake')}</h2><div id="lakeBody">${lakeBody()}</div>
    <div class="demo-row"><small>${t('lakeDemo')}</small><input type="range" data-lake min="-1.2" max="0.6" step="0.05" value="${core.lake.delta}"/></div></section>`;
}
function renderAssess() {
  const el = $('#assess'); if (!el) return;
  const b = boatByMat(form.mat); const w = whenMs(); const a = core.assess(b, Number(form.pax), Number(form.cargo), form.routeId, form.vests, w);
  const cf = core.conflicts(form.routeId, w, form.mat); const sug = cf.length ? core.suggestSlot(form.routeId, w, form.mat) : null;
  const ew = core.windAt(w);
  const pct = Math.round(a.ratio * 100);
  el.innerHTML = `<div class="gauge risk-${a.risk}"><div class="g-top"><span>${a.total} / ${b.kg} kg</span><b>${pct}%</b></div>
    <div class="g-bar"><i style="width:${Math.min(100, pct)}%"></i></div>${testChips(a.tests)}
    <div class="verdict">${t('v_' + a.risk)}</div><div class="muted">📅 ${core.fmtWhen(w)} · 💨 ${Math.round(ew.wind)} km/h</div></div>
    ${cf.length ? `<div class="satur"><b>⚠ ${t('saturated')}</b><div>${cf.map((c) => `${boatByMat(c.mat).name} · ${routeTxt(c.routeId)} · ${core.fmtWhen(c.when)}`).join('<br>')}</div>
      ${sug ? `<button type="button" class="btn ok" data-sug="${sug}">🕒 ${t('useSlot')} ${core.fmtWhen(sug)}</button>` : ''}</div>` : ''}
    <button type="button" class="btn primary wide" id="testBtn">▶ ${t('simulate')}</button>`;
}
const FS = { new: '○', testing: '🧪', approved: '✓', failed: '✕', production: '●', sailing: '⛵' };
function fleetHTML() {
  return BOATS.map((b) => {
    const f = core.fleetOf(b.mat);
    let act = '';
    if (f.status === 'approved') act = `<div class="pubrow"><span class="muted">${routeTxt(f.routeId)} · 📅 ${f.when ? core.fmtWhen(f.when) : ''}</span>S/ <input data-price="${b.mat}" type="number" value="${b.pax > 20 ? 25 : 20}" min="5"/><button class="btn primary" data-pub="${b.mat}">${t('publish')}</button></div>`;
    if (f.status === 'production') act = `<div class="pubrow"><span class="muted">${routeTxt(f.routeId)} · ${f.time} · S/ ${f.price} · ${f.sold || 0}/${b.pax} 👤</span><button class="btn primary" data-depart="${b.mat}">⛵ ${t('depart')}</button><button class="btn ghost" data-unpub="${b.mat}">${t('unpublish')}</button></div>`;
    if (f.status === 'failed') act = `<div class="muted fail">✕ ${t('failedMsg')}</div>`;
    const canSel = !['testing', 'production', 'sailing'].includes(f.status);
    return `<div class="fleet-row fs-${f.status}"><div class="fr-top">${canSel ? `<input type="checkbox" class="sel" data-sel="${b.mat}" ${selected.has(b.mat) ? 'checked' : ''}/>` : '<span class="sel-sp"></span>'}<span class="fs-ico">${FS[f.status]}</span><div class="fr-name"><b>${b.name}</b><small>${b.mat} · ${b.len} m · ${b.pax} 👤</small></div><span class="fs-tag">${t('fs_' + f.status)}</span></div>${f.test ? testChips(f.test.tests) : ''}${act}</div>`;
  }).join('');
}
function liveHTML() {
  const list = core.S.trips.filter((x) => x.kind === 'live' && x.status !== 'arrived');
  return list.length ? list.map((tr) => `<div class="live-row st-${tr.status}"><div class="lr-info"><b>${tr.boatName}</b> · ${routeTxt(tr.routeId)} · ${tr.pax} 👤<div class="bar"><i style="width:${Math.round(core.progressOf(tr) * 100)}%"></i></div><small>${t('tk_' + tr.status)}</small></div>
    <div class="acts"><button class="btn ok" data-arr="${tr.id}">✓ ${t('confirm')}</button><button class="btn ghost" data-delay="${tr.id}">⏱</button><button class="btn danger" data-sos="${tr.id}">SOS</button></div></div>`).join('') : `<div class="empty small">${t('noLive')}</div>`;
}
function lakeBody() {
  const lvl = core.lakeLevel(), diff = core.lakeDiff();
  const bad = PORTS.filter((p) => core.portNav(p.id) !== 'ok');
  return `<div class="lake-top"><b class="lake-num">${lvl.toFixed(2)} <small>msnm</small></b><span class="lake-diff">${diff >= 0 ? '▲' : '▼'} ${Math.abs(diff * 100).toFixed(0)} cm</span></div>
  <div class="chips">${bad.map((p) => `<span class="chip ${core.portNav(p.id) === 'closed' ? 'crit' : 'warn'}">${short(p.id)} ${core.depthAt(p.id).toFixed(1)} m</span>`).join('') || `<span class="chip ok">✓ ${t('nav_ok')}</span>`}</div>`;
}

/* ================= RENDER ================= */
function renderPanel() { $('#panel').innerHTML = role === 'client' ? clientPanel() : operatorPanel(); renderAssess(); }
function renderDynamic() {
  if (role === 'client') {
    if ($('#modal').hidden || !$('#buyForm')) { const y = $('#panel').scrollTop; $('#panel').innerHTML = clientPanel(); $('#panel').scrollTop = y; }
  } else {
    const f = $('#fleetList'); const ae = document.activeElement; if (f && !(f.contains(ae) && ae.matches('select, input[type=number]'))) f.innerHTML = fleetHTML();
    const n = $('#selN'); if (n) n.textContent = selected.size;
    const l = $('#liveList'); if (l) l.innerHTML = liveHTML();
    const k = $('#lakeBody'); if (k) k.innerHTML = lakeBody();
    const h = $('.hero'); if (h) h.outerHTML = weatherHero(true);
    renderStats();
  }
}
function renderStats() {
  const tr = core.S.trips; const c = (fn) => tr.filter(fn).length;
  $('#stats').innerHTML = `<div><b>${c((x) => x.kind === 'test' && x.status === 'sailing')}</b><small>🧪 ${t('testsNow')}</small></div><div class="s-ok"><b>${Object.values(core.S.fleet).filter((f) => ['approved', 'production', 'sailing'].includes(f.status)).length}</b><small>✓ ${t('fs_approved')}</small></div><div class="s-bad"><b>${c((x) => x.status === 'sunk')}</b><small>✕ ${t('sunkCount')}</small></div>`;
}
function renderChrome() {
  document.documentElement.lang = getLang();
  document.body.dataset.role = role;
  $('#tagline').textContent = t('tagline');
  $('#userchip').innerHTML = session ? `<span>${role === 'client' ? '🎫' : '⚓'} <b>${session.name}</b> · ${t(role === 'client' ? 'client' : 'operator')}</span><button id="logoutBtn">${t('logout')}</button>` : '';
  $('#loginTag').textContent = t('tagline'); $('#lUser').textContent = t('user'); $('#lPass').textContent = t('pass');
  $('#loginBtn').textContent = t('login'); $('#lr1').textContent = t('client'); $('#lr2').textContent = t('operator');
  $('#langSeg').querySelectorAll('button').forEach((b) => b.classList.toggle('on', b.dataset.lang === getLang()));
  $('#legend').innerHTML = `<span><i class="lg dicapi">⚓</i>${t('dicapiPort')}</span><span><i class="lg rural">!</i>${t('ruralPort')}</span>`;
}
const renderAll = () => { renderChrome(); renderPanel(); drawRoutes(); renderStats(); };

/* ================= MODALES ================= */
function openModal(html) { const m = $('#modal'); m.innerHTML = `<div class="sheet">${html}<button class="btn ghost wide" data-close>${t('close')}</button></div>`; m.hidden = false; }
const checkIcons = () => `<div class="checkicons"><span>🦺<small>${t('ck1')}</small></span><span>📄<small>${t('ck2')}</small></span><span>⚖️<small>${t('ck3')}</small></span><span>🕒<small>${t('ck4')}</small></span></div>`;
function buyModal(mat) {
  const b = boatByMat(mat); const f = core.fleetOf(mat);
  openModal(`<h3>${routeTxt(f.routeId)}</h3><p class="muted">${b.name} · ${f.time} · S/ ${f.price}</p>
    <form id="buyForm" data-mat="${mat}" class="opform"><label>${t('yourName')}<input name="name" required placeholder="Ana Mamani"/></label>
    <label>${t('howMany')}<input name="qty" type="number" min="1" max="${b.pax - (f.sold || 0)}" value="1"/></label>
    <button class="btn primary wide">${t('confirmBuy')}</button></form>`);
}
function certModal(mat) {
  const f = core.fleetOf(mat); const b = boatByMat(mat);
  openModal(`<h3>🛡 ${t('certified')}</h3><p class="muted">${b.name} · ${b.mat} · ${b.len} m</p>${f.test ? testChips(f.test.tests) : ''}<p class="note">${t('certNote')}</p>${checkIcons()}`);
}
function emergencyModal(tr) {
  openModal(`<h3 class="em-h">SOS · ${t('emTitle')}</h3>${tr ? `<div class="em-trip">${tr.boatName} · ${routeTxt(tr.routeId)} · ${tr.pax} 👤</div>` : ''}
    <ol class="em-steps"><li>${t('em1')}</li><li>${t('em3')}</li></ol>
    <a href="tel:105" class="call">📞 Policía 105</a><a href="${LINKS.dicapi}" target="_blank" rel="noopener" class="call alt">⚓ Capitanía de Puerto · DICAPI</a>`);
}
function flashAlert(tr) {
  const a = $('#alertbar');
  a.innerHTML = `<span>⚠ ${tr.kind === 'test' ? t('sinkTest') : t('sinkAlert')} — <b>${tr.boatName}</b></span><button id="alertSos">SOS</button><button id="alertX">✕</button>`;
  a.hidden = false; a.dataset.trip = tr.id;
  map.flyTo(pointAt(tr.routeId, tr.sinkAt).pos, 12, { duration: 1.2 });
  setTimeout(() => { a.hidden = true; }, 9000);
}

/* ================= EVENTOS ================= */
document.addEventListener('click', (e) => {
  if (e.target.id === 'modal' || e.target.closest('[data-close]')) { $('#modal').hidden = true; renderDynamic(); return; }
  const b = e.target.closest('button'); if (!b) return;
  const d = b.dataset;
  if (b.id === 'logoutBtn') { session = null; try { sessionStorage.removeItem('qt_session'); } catch {} $('#login').hidden = false; renderChrome(); }
  else if (d.lang) { setLang(d.lang); renderAll(); }
  else if (b.id === 'sosBtn') emergencyModal();
  else if (b.id === 'demoBtn') runDemo();
  else if (d.ov !== undefined) core.setOverride({ green: { wind: 9, gusts: 15 }, amber: { wind: 26, gusts: 38 }, red: { wind: 42, gusts: 58 } }[d.ov] || null);
  else if (b.id === 'selAll') { const all = BOATS.filter((x) => !['testing', 'production', 'sailing'].includes(core.fleetOf(x.mat).status)).map((x) => x.mat); const on = all.every((m) => selected.has(m)); all.forEach((m) => (on ? selected.delete(m) : selected.add(m))); renderDynamic(); }
  else if (b.id === 'testSel') testMany([...selected]);
  else if (b.id === 'testBtn') { const tr = core.startTest({ ...form, when: whenMs() }); map.flyToBounds(L.latLngBounds(routePath(routeById(tr.routeId))).pad(0.3), { duration: 0.8 }); }
  else if (d.pub) core.publish(d.pub, $(`[data-price="${d.pub}"]`).value);
  else if (d.sug) { form.when = toLocal(new Date(Number(d.sug))); renderPanel(); }
  else if (d.unpub) core.unpublish(d.unpub);
  else if (d.depart) { const r = core.departLive(d.depart); if (r.blocked) openModal(`<h3 class="em-h">⛔ ${t('v_crit')}</h3>${testChips(r.a.tests)}`); }
  else if (d.arr) core.confirmArrival(d.arr);
  else if (d.delay) core.delayTrip(d.delay);
  else if (d.sos) emergencyModal(core.S.trips.find((x) => x.id === d.sos));
  else if (d.buy) buyModal(d.buy);
  else if (d.cert) certModal(d.cert);
  else if (b.id === 'alertSos') emergencyModal(core.S.trips.find((x) => x.id === $('#alertbar').dataset.trip));
  else if (b.id === 'alertX') $('#alertbar').hidden = true;
});
document.addEventListener('change', (e) => {
  const m = e.target.dataset.sel; if (!m) return;
  e.target.checked ? selected.add(m) : selected.delete(m);
  const n = $('#selN'); if (n) n.textContent = selected.size;
});
document.addEventListener('input', (e) => {
  if (e.target.dataset.lake !== undefined) { core.setLakeDelta(Number(e.target.value)); return; }
  if (!e.target.closest('#opForm')) return;
  const { name, type, checked, value } = e.target; form[name] = type === 'checkbox' ? checked : value; renderAssess();
});
document.addEventListener('submit', (e) => {
  if (e.target.id === 'loginForm') {
    e.preventDefault();
    const fd = new FormData(e.target); const u = DEMO_USERS[String(fd.get('user')).trim().toLowerCase()];
    if (!u || u.pass !== fd.get('pass')) { const er = $('#loginErr'); er.textContent = t('loginErr'); er.hidden = false; return; }
    session = { role: u.role, name: u.name }; role = u.role;
    try { sessionStorage.setItem('qt_session', JSON.stringify(session)); } catch {}
    e.target.reset(); $('#loginErr').hidden = true; $('#login').hidden = true;
    renderAll(); setTimeout(() => map.invalidateSize(), 50);
    return;
  }
  if (e.target.id !== 'buyForm') return;
  e.preventDefault();
  const fd = new FormData(e.target); const tk = core.buyTicket(e.target.dataset.mat, fd.get('qty'), fd.get('name'));
  if (tk) openModal(`<div class="ticket big"><div class="tk-l"><div class="okbig">✓ ${t('bought')}</div><div class="tc-route">${routeTxt(tk.routeId)}</div><div class="tc-boat">${boatByMat(tk.mat).name} · ${tk.time} · ${tk.qty} 👤 · S/ ${tk.price * tk.qty}</div><div class="muted">${tk.name}</div></div><div class="tk-r">${qr(tk.id)}<small>${tk.id}</small></div></div>${checkIcons()}`);
});

// Prueba simultánea de varios barcos (cada uno con su configuración sugerida)
function testMany(mats) {
  if (!mats.length) return;
  const w = whenMs(); mats.forEach((mat, i) => setTimeout(() => core.startTest({ mat, ...PRESETS[mat], when: w }), i * 400));
  selected.clear();
  map.flyToBounds(L.latLngBounds(PORTS.map((p) => p.pos)).pad(0.05), { duration: 1 });
}
function runDemo() {
  core.resetAll(); $('#alertbar').hidden = true;
  testMany(BOATS.map((b) => b.mat));
}

/* ================= CICLO EN VIVO ================= */
let prev = new Map(core.S.trips.map((x) => [x.id, x.status]));
let lastFleet = '';
core.onChange(() => {
  visibleTrips().forEach((x) => { if (x.status === 'sunk' && prev.has(x.id) && prev.get(x.id) !== 'sunk') flashAlert(x); });
  prev = new Map(core.S.trips.map((x) => [x.id, x.status]));
  renderDynamic(); refreshPorts();
  if (role === 'operator') renderAssess();
  const k = JSON.stringify(core.S.fleet); if (k !== lastFleet) { lastFleet = k; drawRoutes(); }
});
setInterval(() => { core.tick(); renderBoats(); }, 100);
setInterval(() => {
  if (role === 'client' && core.S.tickets.some((k) => k.tripId) && $('#modal').hidden) renderDynamic();
  else if (role === 'operator') { const l = $('#liveList'); if (l) l.innerHTML = liveHTML(); }
}, 1000);
renderAll();
core.loadWeather().then(renderPanel);

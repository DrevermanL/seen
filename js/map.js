// Kaart (plat, Miller-projectie) en wereldbol (orthografisch), beide op <canvas>.
/* global d3 */
import { D, loadRegions, loadCities, loadAirports } from './data.js';
import { state, isVisited, isWish, isHome, cityVisited } from './store.js';
import { themeById } from './themes.js';

// ---- Miller-projectie: bijna hoekgetrouw zoals Mercator, maar polen blijven eindig ----
function millerRaw(l, p) { return [l, 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * p))]; }
millerRaw.invert = (x, y) => [x, 2.5 * Math.atan(Math.exp(0.8 * y)) - 0.625 * Math.PI];
export const miller = () => d3.geoProjection(millerRaw);

const BW = 1000;                       // breedte van de wereld in basis-eenheden
const BH = 2 * 1.25 * Math.log(Math.tan(Math.PI / 4 + 0.4 * Math.PI / 2)) * BW / (2 * Math.PI);
const baseProj = miller().scale(BW / (2 * Math.PI)).translate([BW / 2, BH / 2]);
const basePath = d3.geoPath(baseProj);
const hitCtx = document.createElement('canvas').getContext('2d');

export function readColors() {
  const th = themeById(state.settings.mapTheme);
  if (th.id !== 'auto') return { ...th };
  const cs = getComputedStyle(document.documentElement);
  const v = n => cs.getPropertyValue(n).trim();
  return {
    sea: v('--map-sea'), land: v('--map-land'), border: v('--map-border'), coast: v('--map-coast'),
    visited: v('--visited'), visitedSoft: v('--visited-soft'), wish: v('--wish'), home: v('--home'),
    region: v('--region'), ink: v('--ink'), ink2: v('--ink-2'), bg: v('--bg'), halo: v('--map-halo'),
    grat: v('--map-grat'), glow: v('--globe-glow'), space: v('--globe-space'),
  };
}

function prepare(f) {
  if (f._p) return f;
  f._p = new Path2D(basePath(f) || '');
  f._b = basePath.bounds(f);
  // Hoofdgebied (grootste polygoon) voor inzoomen; Frankrijk zonder overzeese gebieden enz.
  let main = f;
  if (f.geometry && f.geometry.type === 'MultiPolygon') {
    let best = -1;
    for (const coords of f.geometry.coordinates) {
      const g = { type: 'Polygon', coordinates: coords };
      const a = d3.geoArea(g);
      if (a > best) { best = a; main = g; }
    }
  }
  f._mb = basePath.bounds(main);
  f._mc = d3.geoCentroid(main);
  return f;
}
const meshPath = m => new Path2D(basePath(m) || '');
const inView = (b, v) => !(b[1][0] < v[0] || b[0][0] > v[2] || b[1][1] < v[1] || b[0][1] > v[3]);

export class MapView {
  constructor(canvas, handlers) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.h = handlers;                  // {onCountry(cc), onRegion(f), onCity(city)}
    this.mode = state.settings.view === 'globe' ? 'globe' : 'flat';
    this.layer = 'countries';
    this.selected = null;
    this.t = d3.zoomIdentity;
    this.rot = [-10, -30, 0];           // wereldbol-rotatie (Europa in beeld)
    this.R = 0;                          // straal wereldbol (0 = nog niet gezet)
    this.pulses = [];
    this.drawnCities = [];
    this.C = readColors();

    for (const f of D.world.features) prepare(f);
    this.borders = meshPath(D.world.borders);
    this.coast = meshPath(D.world.coast);
    this.grat = meshPath(d3.geoGraticule10());
    this.globeFeatures = D.world.features;

    this.setupFlatZoom();
    this.setupPointers();
    new ResizeObserver(() => this.resize()).observe(canvas);
    this.resize(true);
  }

  // ---------- afmetingen ----------
  resize(first) {
    const r = this.canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    const dpr = Math.min(devicePixelRatio || 1, 2.5);
    this.W = r.width; this.H = r.height; this.dpr = dpr;
    this.canvas.width = Math.round(r.width * dpr);
    this.canvas.height = Math.round(r.height * dpr);
    const fit = Math.min(this.W / BW, this.H / BH);
    this.minK = fit * 0.9;
    this.zoom.scaleExtent([this.minK, 120]).extent([[0, 0], [this.W, this.H]])
      .translateExtent([[-BW * 0.1, -BH * 0.15], [BW * 1.1, BH * 1.1]]);
    this.R0 = Math.min(this.W, this.H) * 0.42;
    if (!this.R) this.R = this.R0;
    if (first) {
      // Start: Europa/Afrika groot in beeld, zoals je op een telefoon verwacht
      const k = Math.max(fit, (this.H * 0.9) / (BH * 0.55));
      const [cx, cy] = baseProj([15, 30]);
      this.sel().call(this.zoom.transform, d3.zoomIdentity.translate(this.W / 2 - k * cx, this.H * 0.45 - k * cy).scale(k));
    } else {
      this.sel().call(this.zoom.transform, this.t);
    }
    this.draw();
  }
  sel() { return d3.select(this.canvas); }

  setupFlatZoom() {
    this.zoom = d3.zoom()
      .filter(e => this.mode === 'flat' && (!e.ctrlKey || e.type === 'wheel') && !e.button)
      .on('zoom', e => {
        this.t = e.transform;
        if (this.t.k > 2.2 && !D.regions) this.ensureRegions();
        this.request();
      });
    this.sel().call(this.zoom).on('dblclick.zoom', null);
  }

  // ---------- aanraken: tikken (beide modi) en draaien/knijpen (wereldbol) ----------
  setupPointers() {
    const c = this.canvas;
    const pts = new Map();
    let down = null, gesture = null, vel = [0, 0], lastMove = 0;
    c.addEventListener('pointerdown', e => {
      pts.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (pts.size === 1) down = { x: e.offsetX, y: e.offsetY, t: performance.now(), moved: false };
      else down = null;
      if (this.mode !== 'globe') return;
      c.setPointerCapture(e.pointerId);
      cancelAnimationFrame(this.spin);
      if (pts.size === 1) gesture = { type: 'rot', x: e.offsetX, y: e.offsetY, rot: this.rot.slice() };
      else if (pts.size === 2) {
        const [a, b] = [...pts.values()];
        gesture = { type: 'pinch', d: Math.hypot(a[0] - b[0], a[1] - b[1]), R: this.R };
      }
    });
    c.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      const prev = pts.get(e.pointerId);
      pts.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (down && Math.hypot(e.offsetX - down.x, e.offsetY - down.y) > 8) down.moved = true;
      if (this.mode !== 'globe' || !gesture) return;
      if (gesture.type === 'rot' && pts.size === 1) {
        const k = 57.3 / this.R;
        this.rot = [gesture.rot[0] + (e.offsetX - gesture.x) * k,
          Math.max(-85, Math.min(85, gesture.rot[1] - (e.offsetY - gesture.y) * k)), 0];
        const now = performance.now();
        const dt = Math.max(1, now - lastMove);
        vel = [(e.offsetX - prev[0]) * k / dt, -(e.offsetY - prev[1]) * k / dt];
        lastMove = now;
        this.request();
      } else if (gesture.type === 'pinch' && pts.size === 2) {
        const [a, b] = [...pts.values()];
        this.setR(gesture.R * Math.hypot(a[0] - b[0], a[1] - b[1]) / gesture.d);
      }
    });
    const up = e => {
      if (!pts.has(e.pointerId)) return;
      pts.delete(e.pointerId);
      if (down && !down.moved && performance.now() - down.t < 600 && e.type === 'pointerup') this.tap(e.offsetX, e.offsetY);
      down = null;
      if (this.mode !== 'globe') return;
      if (pts.size === 1) { // van knijpen terug naar draaien
        const [p] = [...pts.values()];
        gesture = { type: 'rot', x: p[0], y: p[1], rot: this.rot.slice() };
      } else if (pts.size === 0) {
        gesture = null;
        if (performance.now() - lastMove < 60 && Math.hypot(...vel) > 0.02) this.inertia(vel);
      }
    };
    c.addEventListener('pointerup', up);
    c.addEventListener('pointercancel', up);
    c.addEventListener('wheel', e => {
      if (this.mode !== 'globe') return;
      e.preventDefault();
      this.setR(this.R * Math.exp(-e.deltaY * 0.0015));
    }, { passive: false });
  }
  setR(R) { this.R = Math.max(this.R0 * 0.8, Math.min(this.R0 * 14, R)); this.request(); }
  inertia(v) {
    let [vx, vy] = v, last = performance.now();
    const step = now => {
      const dt = now - last; last = now;
      vx *= Math.pow(0.994, dt); vy *= Math.pow(0.994, dt);
      this.rot = [this.rot[0] + vx * dt, Math.max(-85, Math.min(85, this.rot[1] + vy * dt)), 0];
      this.draw();
      if (Math.hypot(vx, vy) > 0.004) this.spin = requestAnimationFrame(step);
    };
    this.spin = requestAnimationFrame(step);
  }

  // ---------- modus & laag ----------
  setMode(m) {
    if (m === this.mode) return;
    this.mode = m;
    if (m === 'globe') {
      // draai de bol naar wat je op de platte kaart bekeek
      const [lon, lat] = baseProj.invert([(this.W / 2 - this.t.x) / this.t.k, (this.H / 2 - this.t.y) / this.t.k]);
      this.rot = [-lon, Math.max(-60, Math.min(60, -lat)), 0];
      this.R = this.R0;   // altijd eerst de hele bol laten zien
    }
    this.draw();
  }
  async setLayer(l) {
    this.layer = l;
    if (l === 'regions') await this.ensureRegions();
    if (l === 'cities') await this.ensureCities();
    this.request();
  }
  async ensureRegions() {
    if (this._regionsLoading) return this._regionsLoading;
    this._regionsLoading = loadRegions().then(R => {
      for (const f of R.features) prepare(f);
      this.regionMesh = meshPath(R.mesh);
      this.request();
    });
    return this._regionsLoading;
  }
  async ensureCities() {
    const Cs = await loadCities();
    if (!this._citiesPrepared) {
      for (const c of Cs.list) c._b = baseProj([c.lon, c.lat]);
      this._citiesPrepared = true;
    }
    this.request();
  }
  select(cc) { this.selected = cc; this.request(); }
  refreshColors() { this.C = readColors(); this.draw(); }
  pulse(lonlat) {
    this.pulses.push({ ll: lonlat, t0: performance.now() });
    const loop = () => { this.draw(); if (this.pulses.length) requestAnimationFrame(loop); };
    requestAnimationFrame(loop);
  }

  // ---------- naar een land / plek vliegen ----------
  flyTo(cc, { sheet = true } = {}) {
    const f = D.world.byId.get(cc);
    if (!f) { const c = D.byId.get(cc); if (c) this.flyToPoint(c.ll[1], c.ll[0], 4); return; }
    if (this.mode === 'globe') return this.rotateTo(f._mc, this.R);
    const [[x0, y0], [x1, y1]] = f._mb;
    const availH = sheet ? this.H * 0.5 : this.H * 0.85;
    const k = Math.max(this.minK, Math.min(40, 0.7 * Math.min(this.W / Math.max(x1 - x0, 1), availH / Math.max(y1 - y0, 1))));
    const cy = sheet ? this.H * 0.28 : this.H / 2;
    const t = d3.zoomIdentity.translate(this.W / 2 - k * (x0 + x1) / 2, cy - k * (y0 + y1) / 2).scale(k);
    this.sel().transition().duration(750).ease(d3.easeCubicInOut).call(this.zoom.transform, t);
  }
  // Schuif de kaart iets op als het aangetikte land straks onder het paneel zou verdwijnen.
  reveal(cc, covered) {
    const f = D.world.byId.get(cc);
    if (!f) return;
    const freeH = this.H - covered;
    if (this.mode === 'globe') {
      const p = this.globeProj()(f._mc);
      if (p && p[1] > freeH - 20) this.rotateTo(f._mc, this.R);
      return;
    }
    const [bx, by] = baseProj(f._mc);
    const y = by * this.t.k + this.t.y, x = bx * this.t.k + this.t.x;
    if (y < freeH - 30 && y > 70 && x > 0 && x < this.W) return;
    const t = d3.zoomIdentity.translate(this.t.x + (this.W / 2 - x), this.t.y + (freeH * 0.55 - y)).scale(this.t.k);
    this.sel().transition().duration(500).ease(d3.easeCubicOut).call(this.zoom.transform, t);
  }
  flyToRegion(f) {
    prepare(f);
    if (this.mode === 'globe') return this.rotateTo(f._mc, Math.max(this.R, this.R0 * 4));
    const [[x0, y0], [x1, y1]] = f._mb;
    const k = Math.max(this.minK, Math.min(120, 0.6 * Math.min(this.W / Math.max(x1 - x0, 0.01), (this.H * 0.45) / Math.max(y1 - y0, 0.01))));
    const t = d3.zoomIdentity.translate(this.W / 2 - k * (x0 + x1) / 2, this.H * 0.28 - k * (y0 + y1) / 2).scale(k);
    this.sel().transition().duration(750).ease(d3.easeCubicInOut).call(this.zoom.transform, t);
  }
  flyToPoint(lon, lat, k = 12) {
    if (this.mode === 'globe') return this.rotateTo([lon, lat], Math.max(this.R, this.R0 * 3));
    const [x, y] = baseProj([lon, lat]);
    const t = d3.zoomIdentity.translate(this.W / 2 - k * x, this.H * 0.3 - k * y).scale(k);
    this.sel().transition().duration(750).ease(d3.easeCubicInOut).call(this.zoom.transform, t);
  }
  rotateTo([lon, lat], R) {
    cancelAnimationFrame(this.spin);
    const r0 = this.rot.slice(), R0 = this.R;
    let target = [-lon, -lat * 0.8 - 8, 0];      // iets boven het midden: het paneel bedekt de onderkant
    target[0] = r0[0] + ((((target[0] - r0[0]) % 360) + 540) % 360 - 180);
    const ir = d3.interpolate(r0, target), iR = d3.interpolate(R0, R);
    const start = performance.now();
    const step = now => {
      const p = d3.easeCubicInOut(Math.min(1, (now - start) / 800));
      this.rot = ir(p); this.R = iR(p); this.draw();
      if (p < 1) this.spin = requestAnimationFrame(step);
    };
    this.spin = requestAnimationFrame(step);
  }

  // ---------- tikken ----------
  tap(x, y) {
    if (this.mode === 'globe') return this.tapGlobe(x, y);
    const bx = (x - this.t.x) / this.t.k, by = (y - this.t.y) / this.t.k;
    if (this.layer === 'cities') {
      const c = this.nearestCity(x, y);
      if (c) return this.h.onCity(c);
    }
    const f = this.hitFlat(D.world.features, bx, by, 10 / this.t.k);
    if (!f) return;
    if (this.layer === 'regions' && D.regions) {
      const list = D.regions.byCountry.get(f.id) || [];
      const r = this.hitFlat(list, bx, by, 0);
      if (r) return this.h.onRegion(r);
    }
    this.h.onCountry(f.id);
  }
  hitFlat(features, bx, by, slop) {
    for (const f of features) {
      const b = f._b;
      if (bx < b[0][0] || bx > b[1][0] || by < b[0][1] || by > b[1][1]) continue;
      if (hitCtx.isPointInPath(f._p, bx, by)) return f;
    }
    if (!slop) return null;
    // kleine landen (Monaco, eilandstaten): kies het kleinste land in de buurt
    let best = null, bestA = Infinity;
    for (const f of features) {
      const b = f._b;
      if (bx < b[0][0] - slop || bx > b[1][0] + slop || by < b[0][1] - slop || by > b[1][1] + slop) continue;
      const a = (b[1][0] - b[0][0]) * (b[1][1] - b[0][1]);
      if (a < bestA && a < slop * slop * 16) { bestA = a; best = f; }
    }
    return best;
  }
  tapGlobe(x, y) {
    const proj = this.globeProj();
    const p = proj.invert([x, y]);
    if (!p || isNaN(p[0]) || d3.geoDistance(p, [-this.rot[0], -this.rot[1]]) > Math.PI / 2) return;
    if (this.layer === 'cities') { const c = this.nearestCity(x, y); if (c) return this.h.onCity(c); }
    const f = D.world.features.find(g => d3.geoContains(g, p));
    if (!f) return;
    if (this.layer === 'regions' && D.regions) {
      const r = (D.regions.byCountry.get(f.id) || []).find(g => d3.geoContains(g, p));
      if (r) return this.h.onRegion(r);
    }
    this.h.onCountry(f.id);
  }
  nearestCity(x, y) {
    let best = null, bd = 22;
    for (const [c, sx, sy] of this.drawnCities) {
      const d = Math.hypot(sx - x, sy - y);
      if (d < bd) { bd = d; best = c; }
    }
    return best;
  }

  // ---------- tekenen ----------
  request() {
    if (this._raf) return;
    this._raf = requestAnimationFrame(() => { this._raf = 0; this.draw(); });
  }
  fillFor(cc) {
    const C = this.C;
    if (this.layer === 'regions') {
      // landen zonder toeristische zones (Luxemburg, Zwitserland...) tellen als geheel: bezocht = helemaal gekleurd
      if (isVisited(cc)) return D.byId.get(cc)?.r ? C.visitedSoft : C.region;
      return isWish(cc) ? C.wish + '55' : C.land;
    }
    if (isHome(cc)) return C.home;
    if (isVisited(cc)) return this.layer === 'cities' ? C.visitedSoft : C.visited;
    if (isWish(cc)) return C.wish;
    return C.land;
  }
  draw() {
    if (!this.W) return;
    if (this.mode === 'globe') this.drawGlobe(); else this.drawFlat();
  }

  drawFlat() {
    const { ctx, C, dpr } = this;
    const { k, x, y } = this.t;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.sea;
    ctx.fillRect(0, 0, this.W, this.H);
    const view = [-x / k, -y / k, (this.W - x) / k, (this.H - y) / k];
    ctx.setTransform(dpr * k, 0, 0, dpr * k, dpr * x, dpr * y);

    ctx.strokeStyle = C.grat; ctx.lineWidth = 0.6 / k; ctx.stroke(this.grat);

    for (const f of D.world.features) {
      if (!inView(f._b, view)) continue;
      ctx.fillStyle = this.fillFor(f.id);
      ctx.fill(f._p);
    }
    if (D.regions && this.regionMesh) {
      if (this.layer === 'regions') {
        ctx.fillStyle = C.region;
        for (const id in state.regions) {
          const f = D.regions.byId.get(id);
          if (f && inView(f._b, view)) ctx.fill(f._p);
        }
      }
      if (k > 1.6 || this.layer === 'regions') {
        ctx.globalAlpha = this.layer === 'regions' ? 0.9 : Math.min(0.7, (k - 1.6) / 3);
        ctx.strokeStyle = C.border; ctx.lineWidth = 0.45 / k;
        ctx.stroke(this.regionMesh);
        ctx.globalAlpha = 1;
      }
    }
    ctx.strokeStyle = C.border; ctx.lineWidth = 0.9 / k; ctx.stroke(this.borders);
    ctx.strokeStyle = C.coast; ctx.lineWidth = 0.8 / k; ctx.stroke(this.coast);

    if (this.selected) {
      const f = D.world.byId.get(this.selected);
      if (f) { ctx.strokeStyle = C.ink; ctx.lineWidth = 2.2 / k; ctx.lineJoin = 'round'; ctx.stroke(f._p); }
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const project = ll => { const p = baseProj(ll); return [p[0] * k + x, p[1] * k + y]; };
    this.drawCitiesAndLabels(project, view, k);
    this.drawPulses(project);
  }

  globeProj() {
    return d3.geoOrthographic().scale(this.R).translate([this.W / 2, this.H / 2 - this.H * 0.02])
      .rotate(this.rot).clipAngle(90).precision(0.6);
  }
  drawGlobe() {
    const { ctx, C, dpr } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.space;
    ctx.fillRect(0, 0, this.W, this.H);
    const proj = this.globeProj();
    const path = d3.geoPath(proj, ctx);
    const [cx, cy] = proj.translate(), R = this.R;

    // gloed rond de bol
    const g = ctx.createRadialGradient(cx, cy, R * 0.9, cx, cy, R * 1.25);
    g.addColorStop(0, C.glow); g.addColorStop(1, 'transparent');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(cx, cy, R * 1.25, 0, 7); ctx.fill();

    ctx.beginPath(); path({ type: 'Sphere' }); ctx.fillStyle = C.sea; ctx.fill();
    ctx.beginPath(); path(d3.geoGraticule10()); ctx.strokeStyle = C.grat; ctx.lineWidth = 0.6; ctx.stroke();

    // landen per kleur bundelen = snel
    const groups = new Map();
    for (const f of D.world.features) {
      const col = this.fillFor(f.id);
      if (!groups.has(col)) groups.set(col, []);
      groups.get(col).push(f);
    }
    for (const [col, fs] of groups) {
      ctx.beginPath(); for (const f of fs) path(f);
      ctx.fillStyle = col; ctx.fill();
    }
    if (D.regions && this.layer === 'regions') {
      ctx.beginPath();
      for (const id in state.regions) { const f = D.regions.byId.get(id); if (f) path(f); }
      ctx.fillStyle = C.region; ctx.fill();
      if (this.regionMesh) { ctx.beginPath(); path(D.regions.mesh); ctx.strokeStyle = C.border; ctx.lineWidth = 0.4; ctx.stroke(); }
    }
    ctx.beginPath(); path(D.world.borders); ctx.strokeStyle = C.border; ctx.lineWidth = 0.7; ctx.stroke();
    ctx.beginPath(); path(D.world.coast); ctx.strokeStyle = C.coast; ctx.lineWidth = 0.7; ctx.stroke();
    if (this.selected) {
      const f = D.world.byId.get(this.selected);
      if (f) { ctx.beginPath(); path(f); ctx.strokeStyle = C.ink; ctx.lineWidth = 2; ctx.stroke(); }
    }
    // schaduw aan de rand voor diepte
    const sh = ctx.createRadialGradient(cx - R * 0.3, cy - R * 0.35, R * 0.2, cx, cy, R);
    sh.addColorStop(0, 'rgba(255,255,255,0.06)'); sh.addColorStop(0.75, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,0.28)');
    ctx.beginPath(); ctx.arc(cx, cy, R, 0, 7); ctx.fillStyle = sh; ctx.fill();

    const center = [-this.rot[0], -this.rot[1]];
    const project = ll => d3.geoDistance(ll, center) < Math.PI / 2 - 0.02 ? proj(ll) : null;
    const zk = (this.R / this.R0) * 2;
    this.drawCitiesAndLabels(project, null, zk);
    this.drawPulses(project);
  }

  drawCitiesAndLabels(project, view, k) {
    const { ctx, C } = this;
    this.drawnCities = [];
    const occupied = [];
    const free = (x, y, w, h) => {
      for (const o of occupied) if (x < o[0] + o[2] && x + w > o[0] && y < o[1] + o[3] && y + h > o[1]) return false;
      occupied.push([x, y, w, h]); return true;
    };
    ctx.textBaseline = 'middle';

    // steden
    const showAll = this.layer === 'cities' && D.cities;
    const minPop = k < 1.5 ? 3e6 : k < 3 ? 8e5 : k < 6 ? 2e5 : k < 12 ? 6e4 : 0;
    const list = [];
    if (showAll) {
      for (const c of D.cities.list) {
        if (!(c.p >= minPop || (c.cap && k > 1.5) || cityVisited(c.id))) continue;
        if (view && (c._b[0] < view[0] || c._b[0] > view[2] || c._b[1] < view[1] || c._b[1] > view[3])) continue;
        list.push(c);
      }
    } else if (D.cities) {
      for (const id in state.cities) { const c = D.cities.byId.get(id); if (c) list.push(c); }
    } else if (Object.keys(state.cities).length) {
      this.ensureCities();
    }
    ctx.font = '600 11px system-ui, sans-serif';
    // ontwarren: per vakje van ~34px alleen de grootste stad (lijst staat op inwoners), bezochte altijd
    const cell = 34, taken = new Set();
    for (const c of list) {
      const p = project([c.lon, c.lat]);
      if (!p) continue;
      const on = cityVisited(c.id);
      if (showAll && !on) {
        const key = Math.floor(p[0] / cell) + ',' + Math.floor(p[1] / cell);
        if (taken.has(key)) continue;
        taken.add(key);
      }
      const r = on ? 4.2 : 3;
      ctx.beginPath(); ctx.arc(p[0], p[1], r + 1.6, 0, 7); ctx.fillStyle = C.halo; ctx.fill();
      ctx.beginPath(); ctx.arc(p[0], p[1], r, 0, 7);
      if (on) { ctx.fillStyle = C.ink; ctx.fill(); } else { ctx.strokeStyle = C.ink; ctx.lineWidth = 1.4; ctx.stroke(); }
      this.drawnCities.push([c, p[0], p[1]]);
      if ((showAll && k >= 2.5) || (on && k >= 3)) {
        const w = ctx.measureText(c.n).width;
        if (free(p[0] + 6, p[1] - 7, w + 4, 14)) this.label(c.n, p[0] + 7, p[1], 'left');
      }
    }

    // vliegvelden waar je geland bent: klein ruitje met code
    const apIds = Object.keys(state.airports);
    if (apIds.length && !D.airports) loadAirports().then(() => this.request());
    if (apIds.length && D.airports && k >= 1.5) {
      ctx.font = '700 10px ui-monospace, Consolas, monospace';
      for (const id of apIds) {
        const a = D.airports.byId.get(id);
        const p = a && project([a.lon, a.lat]);
        if (!p) continue;
        ctx.save(); ctx.translate(p[0], p[1]); ctx.rotate(Math.PI / 4);
        ctx.fillStyle = C.halo; ctx.fillRect(-5.5, -5.5, 11, 11);
        ctx.fillStyle = C.wish; ctx.fillRect(-3.8, -3.8, 7.6, 7.6);
        ctx.restore();
        if (k >= 4) {
          const w = ctx.measureText(id).width;
          if (free(p[0] + 7, p[1] - 7, w + 4, 14)) this.label(id, p[0] + 8, p[1], 'left');
        }
      }
    }

    // landnamen
    if (this.layer !== 'cities' || k > 4) {
      ctx.font = '600 11.5px system-ui, sans-serif';
      const scale = this.mode === 'globe' ? this.R / (BW / (2 * Math.PI)) : k;
      for (const f of D.world.features) {
        const w = (f._mb[1][0] - f._mb[0][0]) * scale;
        if (w < 64) continue;
        const c = D.byId.get(f.id);
        const p = project(f._mc);
        if (!p) continue;
        if (view && (p[0] < -50 || p[0] > this.W + 50 || p[1] < -20 || p[1] > this.H + 20)) continue;
        const tw = ctx.measureText(c.n).width;
        if (tw > w * 1.15) continue;
        if (free(p[0] - tw / 2 - 2, p[1] - 8, tw + 4, 16)) this.label(c.n, p[0], p[1], 'center', true);
      }
    }
  }
  label(text, x, y, align, soft) {
    const { ctx, C } = this;
    ctx.textAlign = align;
    ctx.lineWidth = 3; ctx.strokeStyle = C.halo; ctx.lineJoin = 'round';
    ctx.strokeText(text, x, y);
    ctx.fillStyle = soft ? C.ink2 : C.ink;
    ctx.fillText(text, x, y);
  }
  drawPulses(project) {
    const now = performance.now();
    this.pulses = this.pulses.filter(p => now - p.t0 < 700);
    for (const p of this.pulses) {
      const s = project(p.ll); if (!s) continue;
      const q = (now - p.t0) / 700;
      this.ctx.beginPath(); this.ctx.arc(s[0], s[1], 8 + q * 46, 0, 7);
      this.ctx.strokeStyle = this.C.visited; this.ctx.globalAlpha = 1 - q; this.ctx.lineWidth = 3;
      this.ctx.stroke(); this.ctx.globalAlpha = 1;
    }
  }
}

// ---------- statische wereldkaart (paspoort & deelkaart) ----------
export function drawStaticWorld(ctx, x, y, w, h, colors) {
  const proj = miller().fitExtent([[x, y], [x + w, y + h]], { type: 'Sphere' });
  // Antarctica weglaten op de kleine kaart: neemt veel ruimte en zegt weinig
  const feats = D.world.features.filter(f => f.id !== 'AQ');
  const fc = { type: 'FeatureCollection', features: feats };
  proj.fitExtent([[x, y], [x + w, y + h]], fc);
  const path = d3.geoPath(proj, ctx);
  const groups = new Map();
  for (const f of feats) {
    const col = isHome(f.id) ? colors.home : isVisited(f.id) ? colors.visited : isWish(f.id) ? colors.wish : colors.land;
    if (!groups.has(col)) groups.set(col, []);
    groups.get(col).push(f);
  }
  for (const [col, fs] of groups) { ctx.beginPath(); for (const f of fs) path(f); ctx.fillStyle = col; ctx.fill(); }
  if (colors.border) {
    ctx.beginPath(); path(D.world.borders); ctx.strokeStyle = colors.border; ctx.lineWidth = Math.max(0.4, w / 1400); ctx.stroke();
  }
}

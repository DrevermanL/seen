// Paneel dat omhoog schuift als je op een land tikt.
/* global d3 */
import { D, CONTINENT_NAME, loadRegions, loadCities, loadAirports, norm } from './data.js';
import * as S from './store.js';
import { miller, readColors } from './map.js';

const regionName = id => (id && D.regions?.byId.get(id)?.properties.n) || '';
function largestPolygon(f) {
  if (f.geometry.type !== 'MultiPolygon') return f.geometry;
  let best = null, a = -1;
  for (const coords of f.geometry.coordinates) {
    const g = { type: 'Polygon', coordinates: coords }, s = d3.geoArea(g);
    if (s > a) { a = s; best = g; }
  }
  return best;
}
import { icon, esc, html, toast, dialog, haptic, fmtRange, nf, today, tripDays, TRANSPORT, TRANSPORT_NAME } from './ui.js';

export class Sheet {
  constructor(el, map, onClose) {
    this.el = el;
    this.map = map;
    this.onClose = onClose;
    this.body = el.querySelector('.sheet-body');
    this.cc = null;
    this.pos = 'closed';
    this.ui = {};
    this.setupDrag();
    S.onChange(e => { if (this.cc && e.type !== 'note' && e.type !== 'settings') this.render(); });
    this.body.addEventListener('click', e => this.click(e));
    this.body.addEventListener('input', e => this.input(e));
  }

  // ---------- openen / sluiten / slepen ----------
  open(cc, { full = false, focusCity = null } = {}) {
    if (cc !== this.cc) { this.ui = {}; this.body.scrollTop = 0; }
    this.cc = cc;
    this.ui.focusCity = focusCity;
    this.render();
    this.snap(full ? 'full' : (this.pos === 'full' ? 'full' : 'peek'));
    loadRegions().then(() => this.cc === cc && this.render());
    loadCities().then(() => this.cc === cc && this.render());
    loadAirports().then(() => this.cc === cc && this.render());
  }
  close() {
    this.snap('closed');
    this.cc = null;
    this.onClose && this.onClose();
  }
  offsets() {
    const H = this.el.offsetHeight;
    const peek = Math.min(390, Math.max(300, (this.el.parentElement.offsetHeight) * 0.5));
    return { full: 0, peek: H - peek, closed: H + 20 };
  }
  coveredPx() { const o = this.offsets(); return this.el.offsetHeight - o[this.pos === 'closed' ? 'peek' : this.pos]; }
  snap(pos) {
    this.pos = pos;
    this.el.classList.toggle('open', pos !== 'closed');
    this.el.classList.toggle('full', pos === 'full');
    this.el.style.transition = '';
    this.el.style.transform = `translateY(${this.offsets()[pos]}px)`;
  }
  setupDrag() {
    const grip = this.el.querySelector('.sheet-grip');
    let start = null;
    const down = e => {
      if (e.target.closest('button, input, textarea, a, select, label')) return;
      start = { y: e.clientY, base: this.offsets()[this.pos], t: performance.now(), id: e.pointerId, moved: false };
    };
    const move = e => {
      if (!start || e.pointerId !== start.id) return;
      const dy = e.clientY - start.y;
      if (!start.moved && Math.abs(dy) < 8) return;
      if (!start.moved) {
        if (this.pos === 'full' && dy < 0) { start = null; return; } // gewoon scrollen
        start.moved = true;
        try { this.el.setPointerCapture(e.pointerId); } catch { /* al losgelaten */ }
      }
      this.el.style.transition = 'none';
      this.el.style.transform = `translateY(${Math.max(0, start.base + dy)}px)`;
    };
    const up = e => {
      if (!start || e.pointerId !== start.id) return;
      const s = start; start = null;
      if (!s.moved) return;
      const dy = e.clientY - s.y, v = dy / Math.max(1, performance.now() - s.t);
      const o = this.offsets(), cur = s.base + dy;
      let target;
      if (v > 0.6) target = this.pos === 'full' ? 'peek' : 'closed';
      else if (v < -0.6) target = 'full';
      else target = ['full', 'peek', 'closed'].reduce((a, b) => Math.abs(o[b] - cur) < Math.abs(o[a] - cur) ? b : a);
      if (target === 'closed') this.close(); else this.snap(target);
    };
    grip.addEventListener('pointerdown', down);
    this.body.addEventListener('pointerdown', e => {
      // in 'peek' sleep je het hele paneel; in 'full' alleen via de kop
      if (this.pos === 'peek' || e.target.closest('.sh-head')) down(e);
    });
    // op window luisteren: de vinger mag buiten het paneel komen tijdens het slepen
    addEventListener('pointermove', move);
    addEventListener('pointerup', up);
    addEventListener('pointercancel', up);
    addEventListener('resize', () => this.pos !== 'closed' && this.snap(this.pos));
  }

  // ---------- tekenen ----------
  render() {
    const cc = this.cc;
    const c = D.byId.get(cc);
    if (!c) return;
    const st = S.country(cc);
    const visited = S.isVisited(cc);
    const scroll = this.body.scrollTop;
    const focusId = document.activeElement && this.body.contains(document.activeElement) ? document.activeElement.id : null;

    const regions = D.regions ? (D.regions.byCountry.get(cc) || []) : null;
    const regOn = regions ? regions.filter(r => S.regionVisited(r.id)).length : Object.values(S.state.regions).filter(x => x === cc).length;
    const trips = S.state.trips.filter(t => t.cc === cc).sort((a, b) => (b.from || '').localeCompare(a.from || ''));
    const meta = [CONTINENT_NAME[c.c], c.cap && `hoofdstad ${c.cap}`, c.u ? 'VN-lid' : 'gebied'].filter(Boolean).join(' · ');

    this.body.innerHTML = `
      <header class="sh-head">
        <div class="sh-flag">${c.f}</div>
        <div class="sh-title"><h2>${esc(c.n)}</h2><p>${esc(meta)}</p></div>
        <button class="icon-btn" data-a="close" aria-label="Sluiten">${icon('x', 20)}</button>
      </header>
      <div class="status-row">
        <button class="status ${visited ? 'on' : ''}" data-a="visited">${icon('check', 18)}<span>${visited ? 'Bezocht' : 'Stempel'}</span></button>
        <button class="status wish ${st.w ? 'on' : ''}" data-a="wish">${icon('heart', 18)}<span>Wil ik heen</span></button>
        <button class="status home ${st.h ? 'on' : ''}" data-a="home" aria-label="Thuisland">${icon('home', 18)}<span>Thuis</span></button>
      </div>
      ${visited ? `<div class="rating" role="group" aria-label="Beoordeling"><span>Hoe vond je het?</span>
        ${[1, 2, 3, 4, 5].map(i => `<button data-a="rate" data-v="${i}" class="${(st.rate || 0) >= i ? 'on' : ''}" aria-label="${i} sterren">${icon('star', 22)}</button>`).join('')}</div>` : ''}

      <section class="sh-sec">
        <div class="sec-head"><h3>Reizen</h3><button class="link-btn" data-a="add-trip">${icon('plus', 16)} Reis toevoegen</button></div>
        ${trips.length ? `<ul class="trip-list">${trips.map(t => `
          <li><button class="trip-row" data-a="edit-trip" data-id="${t.id}">
            ${t.how ? `<span class="trip-how">${icon(t.how, 18)}</span>` : ''}
            <span class="trip-main"><span class="trip-date">${esc(fmtRange(t.from, t.to))}${t.from > today() ? ' <em class="soon">gepland</em>' : ''}</span>
            <span class="trip-note">${esc([tripDays(t) && `${tripDays(t)} ${tripDays(t) === 1 ? 'dag' : 'dagen'}`, t.place, t.note].filter(Boolean).join(' · '))}</span></span>
            ${icon('chevron', 16)}</button></li>`).join('')}</ul>`
        : `<p class="muted small">Leg vast wanneer je hier was. Dan komt het in je tijdlijn.</p>`}
      </section>

      ${c.r > 0 ? this.regionsHTML(cc, regions, regOn, c) : ''}
      ${this.citiesHTML(cc)}
      ${this.airportsHTML(cc)}

      <section class="sh-sec">
        <div class="sec-head"><h3>Notities</h3><span class="muted small">alleen voor jou</span></div>
        <textarea id="sh-note" rows="3" placeholder="Wat wil je onthouden? Eten, mensen, plekken…">${esc(st.note || '')}</textarea>
      </section>
      <p class="facts muted small">${c.a ? `Oppervlakte ${nf(c.a)} km²` : ''}${c.r ? ` · ${c.r} regio's` : ''}</p>`;

    this.drawMiniMap();
    this.body.scrollTop = scroll;
    if (focusId) { const f = document.getElementById(focusId); if (f) { f.focus(); if (f.setSelectionRange) f.setSelectionRange(f.value.length, f.value.length); } }
  }

  regionsHTML(cc, regions, regOn, c) {
    const total = c.r;
    const pct = Math.round(regOn / total * 100);
    let list = '';
    if (regions) {
      const q = norm(this.ui.rq || '');
      let shown = q ? regions.filter(r => norm(r.properties.n).includes(q)) : regions;
      const many = shown.length > 10 && !this.ui.allRegions && !q;
      if (many) shown = shown.slice(0, 8);
      list = `
        ${regions.length > 12 ? `<input id="sh-rq" class="mini-search" type="search" placeholder="Zoek regio" value="${esc(this.ui.rq || '')}">` : ''}
        <ul class="check-list">${shown.map(r => `
          <li><label><input type="checkbox" data-a="region" data-id="${esc(r.id)}" ${S.regionVisited(r.id) ? 'checked' : ''}>
          <span class="box">${icon('check', 14)}</span><span>${esc(r.properties.n)}</span></label></li>`).join('')}</ul>
        ${many ? `<button class="link-btn" data-a="all-regions">Toon alle ${regions.length}</button>` : ''}
        <div class="row-btns"><button class="btn small ghost" data-a="regions-all">Alles</button><button class="btn small ghost" data-a="regions-none">Geen</button></div>`;
    } else list = '<p class="muted small">Regio\'s laden…</p>';
    return `<section class="sh-sec">
      <div class="sec-head"><h3>Regio's</h3><span class="muted small">tik op de kaart om af te vinken</span></div>
      ${regions && regions.length > 1 ? '<canvas class="mini-map" aria-label="Kaart van de regio\'s"></canvas>' : ''}
      <div class="reg-score"><span><b>${regOn}</b> / ${total} regio's</span><span><b>${pct}%</b> verkend</span></div>
      <div class="bar"><i style="width:${pct}%"></i></div>${list}</section>`;
  }

  // Kaartje van het land met zijn regio's; tikken vinkt een regio aan of uit.
  drawMiniMap() {
    const cv = this.body.querySelector('.mini-map');
    if (!cv || !D.regions) return;
    const regs = D.regions.byCountry.get(this.cc) || [];
    const main = D.world.byId.get(this.cc);
    const w = cv.clientWidth, h = Math.round(Math.min(300, w * 0.8)), dpr = Math.min(devicePixelRatio || 1, 2.5);
    cv.style.height = h + 'px'; cv.width = w * dpr; cv.height = h * dpr;
    // inzoomen op het hoofdgebied (geen overzeese stukjes)
    const focus = main && main._mb ? { type: 'Feature', geometry: largestPolygon(main) } : { type: 'FeatureCollection', features: regs };
    const proj = miller().fitExtent([[8, 8], [w - 8, h - 8]], focus);
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const path = d3.geoPath(proj, ctx);
    const C = readColors();
    ctx.fillStyle = C.sea; ctx.fillRect(0, 0, w, h);
    for (const r of regs) {
      ctx.beginPath(); path(r);
      ctx.fillStyle = S.regionVisited(r.id) ? C.region : C.land; ctx.fill();
      ctx.strokeStyle = C.border; ctx.lineWidth = 0.8; ctx.stroke();
    }
    cv.onclick = e => {
      const p = proj.invert([e.offsetX, e.offsetY]);
      const r = p && regs.find(g => d3.geoContains(g, p));
      if (!r) return;
      const on = !S.regionVisited(r.id);
      S.setRegion(r.id, this.cc, on); haptic(on ? 14 : 8);
      toast(`${r.properties.n} ${on ? '✓' : 'uitgevinkt'}`);
    };
  }

  airportsHTML(cc) {
    const mine = Object.keys(S.state.airports).filter(id => S.state.airports[id] === cc);
    if (!D.airports) return '';
    const all = D.airports.byCountry.get(cc) || [];
    if (!all.length) return '';
    const shown = this.ui.allAirports ? all : all.slice(0, 5);
    return `<section class="sh-sec">
      <div class="sec-head"><h3>Vliegvelden</h3><span class="count">${mine.length}</span></div>
      <ul class="check-list">${shown.map(a => `
        <li><label><input type="checkbox" data-a="airport" data-id="${a.id}" ${S.airportVisited(a.id) ? 'checked' : ''}>
        <span class="box">${icon('check', 14)}</span><span class="iata">${a.id}</span><span class="cl-text">${esc(a.n)}<small>${esc(a.city || '')}</small></span></label></li>`).join('')}</ul>
      ${all.length > shown.length ? `<button class="link-btn" data-a="all-airports">Toon alle ${all.length}</button>` : ''}
    </section>`;
  }

  citiesHTML(cc) {
    const mine = Object.keys(S.state.cities).filter(id => S.state.cities[id] === cc);
    if (!D.cities) return `<section class="sh-sec"><div class="sec-head"><h3>Steden</h3><span class="count">${mine.length}</span></div><p class="muted small">Steden laden…</p></section>`;
    const all = D.cities.byCountry.get(cc) || [];
    const q = norm(this.ui.cq || '');
    let shown = q ? all.filter(x => norm(x.n).includes(q)).slice(0, 30) : all.slice(0, 8);
    const focus = this.ui.focusCity && D.cities.byId.get(this.ui.focusCity);
    if (focus && !shown.includes(focus)) shown = [focus, ...shown];
    const chips = mine.map(id => D.cities.byId.get(id)).filter(Boolean)
      .map(x => `<button class="city-chip" data-a="city" data-id="${x.id}">${esc(x.n)} ${icon('x', 14)}</button>`).join('');
    return `<section class="sh-sec">
      <div class="sec-head"><h3>Steden</h3><span class="count">${mine.length}</span></div>
      ${chips ? `<div class="chips">${chips}</div>` : ''}
      ${all.length ? `<input id="sh-cq" class="mini-search" type="search" placeholder="Zoek stad in ${esc(D.byId.get(cc).n)}" value="${esc(this.ui.cq || '')}">
      <ul class="check-list">${shown.map(x => `
        <li class="${focus === x ? 'focus' : ''}"><label><input type="checkbox" data-a="city" data-id="${x.id}" ${S.cityVisited(x.id) ? 'checked' : ''}>
        <span class="box">${icon('check', 14)}</span><span class="cl-text">${esc(x.n)}${x.cap ? ' <em>hoofdstad</em>' : ''}
        <small>${esc(regionName(x.r))}</small></span></label></li>`).join('')}</ul>`
      : '<p class="muted small">Geen steden bekend voor dit gebied.</p>'}
    </section>`;
  }

  // ---------- acties ----------
  async click(e) {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const cc = this.cc, c = D.byId.get(cc), a = b.dataset.a;
    if (b.type === 'checkbox') return; // via 'input'
    switch (a) {
      case 'close': return this.close();
      case 'visited': {
        const was = S.isVisited(cc);
        if (was && S.isHome(cc)) { S.setHome(cc, false); S.setVisited(cc, false); toast(`${c.n} is niet meer je thuisland`); return; }
        if (was) {
          const regs = Object.keys(S.state.regions).filter(id => S.state.regions[id] === cc);
          const cits = Object.keys(S.state.cities).filter(id => S.state.cities[id] === cc);
          if (regs.length || cits.length) {
            const wipe = await dialog({
              title: `${c.n} uitvinken?`,
              body: `Je hebt hier ${regs.length} regio's en ${cits.length} steden gemarkeerd. Wil je die ook wissen?`,
              ok: 'Ook wissen', cancel: 'Bewaren',
            });
            if (wipe) { S.setRegions(regs, cc, false); for (const id of cits) S.setCity(id, cc, false); }
          }
          S.setVisited(cc, false);
          toast(`${c.n} uitgevinkt`, { label: 'Ongedaan maken', run: () => S.setVisited(cc, true) });
        } else {
          S.setVisited(cc, true);
          haptic(18);
          this.map.pulse(D.world.byId.get(cc)?._mc || [c.ll[1], c.ll[0]]);
          toast(`${c.f} ${c.n} gestempeld`, { label: 'Ongedaan maken', run: () => S.setVisited(cc, false) });
        }
        return;
      }
      case 'wish': return S.setWish(cc, !S.isWish(cc));
      case 'home': {
        const on = !S.isHome(cc);
        S.setHome(cc, on);
        if (on) toast(`${c.n} is je thuisland`);
        return;
      }
      case 'rate': { const v = +b.dataset.v; return S.setRating(cc, (S.country(cc).rate === v) ? 0 : v); }
      case 'add-trip': return editTrip({ cc });
      case 'edit-trip': return editTrip(S.state.trips.find(t => t.id === b.dataset.id));
      case 'all-regions': this.ui.allRegions = true; return this.render();
      case 'regions-all':
      case 'regions-none': {
        const list = (D.regions?.byCountry.get(cc) || []).map(r => r.id);
        return S.setRegions(list, cc, a === 'regions-all');
      }
      case 'city': return S.setCity(b.dataset.id, cc, !S.cityVisited(b.dataset.id));
      case 'all-airports': this.ui.allAirports = true; return this.render();
    }
  }
  input(e) {
    const t = e.target;
    if (t.id === 'sh-note') { S.setNote(this.cc, t.value); return; }
    if (t.id === 'sh-rq') { this.ui.rq = t.value; return this.render(); }
    if (t.id === 'sh-cq') { this.ui.cq = t.value; return this.render(); }
    if (t.dataset.a === 'region') return S.setRegion(t.dataset.id, this.cc, t.checked);
    if (t.dataset.a === 'city') return S.setCity(t.dataset.id, this.cc, t.checked, D.cities?.byId.get(t.dataset.id)?.r);
    if (t.dataset.a === 'airport') return S.setAirport(t.dataset.id, this.cc, t.checked);
  }
}

// ---------- reis toevoegen / bewerken (ook gebruikt vanuit de tijdlijn) ----------
export async function editTrip(trip) {
  const isNew = !trip.id;
  const c = D.byId.get(trip.cc);
  const asDate = d => (d && d.length === 7 ? d + '-01' : d || '');
  const places = (D.cities?.byCountry.get(trip.cc) || []).slice(0, 60);
  const form = html(`<form class="form" onsubmit="return false">
    <div class="form-row">
      <label>Van<input type="date" name="from" value="${esc(asDate(trip.from) || today())}" required></label>
      <label>Tot<input type="date" name="to" value="${esc(asDate(trip.to))}"></label>
    </div>
    <fieldset class="how"><legend>Hoe reisde je?</legend>
      ${TRANSPORT.map(([k, l]) => `<label class="how-opt"><input type="radio" name="how" value="${k}" ${trip.how === k ? 'checked' : ''}>
        <span>${icon(k, 20)}<small>${l}</small></span></label>`).join('')}
    </fieldset>
    <label><span>Plaats <span class="muted">(optioneel)</span></span><input type="text" name="place" maxlength="60" list="trip-places"
      placeholder="Bijv. ${esc(places[0]?.n || 'de hoofdstad')}" value="${esc(trip.place || '')}"></label>
    <datalist id="trip-places">${places.map(p => `<option value="${esc(p.n)}">`).join('')}</datalist>
    <label>Notitie<input type="text" name="note" maxlength="140" placeholder="Bijv. verjaardagstrip met Sam" value="${esc(trip.note || '')}"></label>
    ${isNew ? '' : `<button type="button" class="link-btn danger" data-del>${icon('trash', 16)} Reis verwijderen</button>`}
  </form>`);
  // tik nogmaals op het gekozen vervoer om het weer leeg te maken
  form.querySelectorAll('.how-opt input').forEach(r => r.addEventListener('click', () => {
    if (r.dataset.was === '1') { r.checked = false; r.dataset.was = ''; }
    else { form.querySelectorAll('.how-opt input').forEach(x => { x.dataset.was = ''; }); r.dataset.was = '1'; }
  }));
  const pre = form.querySelector('.how-opt input:checked');
  if (pre) pre.dataset.was = '1';
  let deleted = false;
  const del = form.querySelector('[data-del]');
  const pending = dialog({ title: `${c.f} ${isNew ? 'Reis naar' : 'Reis:'} ${c.n}`, content: form, ok: 'Opslaan' });
  if (del) del.onclick = () => { deleted = true; S.deleteTrip(trip.id); form.closest('.modal-back').click(); toast('Reis verwijderd'); };
  const ok = await pending;
  if (!ok || deleted) return;
  const fd = new FormData(form);
  let from = fd.get('from') || '', to = fd.get('to') || '';
  if (to && from && to < from) [from, to] = [to, from];
  if (to === from) to = '';
  S.saveTrip({
    ...trip, from, to, how: fd.get('how') || '',
    place: (fd.get('place') || '').trim(), note: (fd.get('note') || '').trim(),
  });
  toast(isNew ? (from > today() ? `Reis naar ${c.n} gepland` : `Reis naar ${c.n} opgeslagen`) : 'Reis bijgewerkt');
}

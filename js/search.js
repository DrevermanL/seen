// Zoekscherm: landen, regio's en steden. Ook gebruikt als "kies een land".
import { D, CONTINENT_NAME, loadRegions, loadCities, loadAirports, norm } from './data.js';
import * as S from './store.js';
import { icon, esc, $ } from './ui.js';

const el = () => $('#search');
let ctx = null;

export function openSearch(opts) {
  // opts: {pick:bool, title, onCountry(cc), onRegion(f), onCity(c), onClose}
  ctx = opts;
  const root = el();
  root.innerHTML = `
    <div class="search-bar">
      <button class="icon-btn" data-a="back" aria-label="Terug">${icon('x', 22)}</button>
      <input id="search-input" type="search" autocomplete="off" enterkeyhint="search"
        placeholder="${opts.pick ? 'Zoek een land' : 'Zoek land, regio of stad'}">
    </div>
    ${opts.title ? `<p class="search-title">${esc(opts.title)}</p>` : ''}
    <div class="search-results"></div>`;
  root.classList.add('show');
  const input = $('#search-input');
  input.addEventListener('input', () => results(input.value));
  setTimeout(() => input.focus(), 60);
  results('');
  if (!opts.pick) {
    loadRegions().then(() => results(input.value));
    loadCities().then(() => results(input.value));
    loadAirports().then(() => results(input.value));
  }
  root.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    const a = b.dataset.a;
    if (a === 'back') return closeSearch('user');
    if (a === 'country') { const cb = ctx.onCountry; closeSearch('pick'); return cb(b.dataset.id); }
    if (a === 'region-toggle') {
      const f = D.regions.byId.get(b.dataset.id);
      S.setRegion(f.id, f.properties.c, !S.regionVisited(f.id));
      return results(input.value);
    }
    if (a === 'city-toggle') {
      const c = D.cities.byId.get(b.dataset.id);
      S.setCity(c.id, c.c, !S.cityVisited(c.id), c.r);
      return results(input.value);
    }
    if (a === 'airport-toggle') {
      const ap = D.airports.byId.get(b.dataset.id);
      S.setAirport(ap.id, ap.c, !S.airportVisited(ap.id));
      return results(input.value);
    }
    if (a === 'region') { const cb = ctx.onRegion; closeSearch('pick'); return cb(D.regions.byId.get(b.dataset.id)); }
    if (a === 'city') { const cb = ctx.onCity; closeSearch('pick'); return cb(D.cities.byId.get(b.dataset.id)); }
  };
}

export function closeSearch(how) {   // how: 'user' | 'back' | 'pick'
  const root = el();
  if (!root.classList.contains('show')) return;
  root.classList.remove('show');
  document.activeElement && document.activeElement.blur();
  const c = ctx; ctx = null;
  if (c && c.onClose) c.onClose(how);
}
export const searchOpen = () => el().classList.contains('show');

function results(q) {
  const box = el().querySelector('.search-results');
  const n = norm(q.trim());
  const check = on => `<span class="tick ${on ? 'on' : ''}">${icon('check', 16)}</span>`;
  if (!n) {
    box.innerHTML = ctx.pick ? '<p class="muted pad">Typ de naam van een land.</p>'
      : `<p class="muted pad">Zoek op naam, in het Nederlands of Engels. Bijvoorbeeld <i>Japan</i>, <i>Toscane</i> of <i>Lissabon</i>.</p>`;
    return;
  }
  const countries = D.countries
    .map(c => ({ c, s: score(n, norm(c.n)) ?? score(n, norm(c.e)) }))
    .filter(x => x.s != null).sort((a, b) => a.s - b.s).slice(0, ctx.pick ? 20 : 6).map(x => x.c);
  let html = '';
  if (countries.length) {
    html += `<h4>Landen</h4><ul class="res">${countries.map(c => `
      <li><button class="res-row" data-a="country" data-id="${c.id}"><span class="res-flag">${c.f}</span>
      <span class="res-text"><b>${esc(c.n)}</b><small>${CONTINENT_NAME[c.c]}${c.n !== c.e ? ' · ' + esc(c.e) : ''}</small></span>
      ${S.isVisited(c.id) ? check(true) : ''}</button></li>`).join('')}</ul>`;
  }
  if (!ctx.pick && D.regions && n.length >= 2) {
    const regs = [];
    for (const f of D.regions.features) {
      const s = score(n, norm(f.properties.n));
      if (s != null) regs.push({ f, s });
    }
    regs.sort((a, b) => a.s - b.s);
    if (regs.length) {
      html += `<h4>Regio's</h4><ul class="res">${regs.slice(0, 6).map(({ f }) => {
        const c = D.byId.get(f.properties.c);
        return `<li class="res-split"><button class="res-row" data-a="region" data-id="${esc(f.id)}"><span class="res-flag">${c.f}</span>
          <span class="res-text"><b>${esc(f.properties.n)}</b><small>Regio in ${esc(c.n)}</small></span></button>
          <button class="res-check" data-a="region-toggle" data-id="${esc(f.id)}" aria-label="Geweest">${check(S.regionVisited(f.id))}</button></li>`;
      }).join('')}</ul>`;
    }
  }
  if (!ctx.pick && D.cities && n.length >= 2) {
    const cs = [];
    for (const x of D.cities.list) {
      const a = score(n, norm(x.n)), b = x.e ? score(n, norm(x.e)) : null;
      const s = a == null ? b : b == null ? a : Math.min(a, b);
      if (s != null) cs.push({ x, s });
      if (cs.length > 300) break;
    }
    cs.sort((a, b) => a.s - b.s || b.x.p - a.x.p);
    if (cs.length) {
      html += `<h4>Steden</h4><ul class="res">${cs.slice(0, 8).map(({ x }) => {
        const c = D.byId.get(x.c);
        const reg = x.r && D.regions?.byId.get(x.r)?.properties.n;
        return `<li class="res-split"><button class="res-row" data-a="city" data-id="${x.id}"><span class="res-flag">${c.f}</span>
          <span class="res-text"><b>${esc(x.n)}</b><small>${x.cap ? 'Hoofdstad · ' : ''}${esc([reg, c.n].filter(Boolean).join(', '))}</small></span></button>
          <button class="res-check" data-a="city-toggle" data-id="${x.id}" aria-label="Geweest">${check(S.cityVisited(x.id))}</button></li>`;
      }).join('')}</ul>`;
    }
  }
  if (!ctx.pick && D.airports && n.length >= 2) {
    const up = q.trim().toUpperCase();
    const aps = D.airports.list.filter(a => a.id === up || (n.length >= 3 && (norm(a.n).includes(n) || norm(a.city || '').startsWith(n))))
      .sort((a, b) => (b.id === up) - (a.id === up) || b.big - a.big).slice(0, 5);
    if (aps.length) {
      html += `<h4>Vliegvelden</h4><ul class="res">${aps.map(a => {
        const c = D.byId.get(a.c);
        return `<li class="res-split"><div class="res-row"><span class="res-flag">${c.f}</span>
          <span class="res-text"><b><span class="iata">${a.id}</span> ${esc(a.n)}</b><small>${esc([a.city, c.n].filter(Boolean).join(', '))}</small></span></div>
          <button class="res-check" data-a="airport-toggle" data-id="${a.id}" aria-label="Geland">${check(S.airportVisited(a.id))}</button></li>`;
      }).join('')}</ul>`;
    }
  }
  box.innerHTML = html || `<p class="muted pad">Niets gevonden voor “${esc(q)}”.</p>`;
}

// lager = beter; null = geen treffer
function score(q, name) {
  if (name === q) return 0;
  if (name.startsWith(q)) return 1;
  const i = name.indexOf(' ' + q);
  if (i >= 0) return 2;
  if (name.includes(q)) return 3;
  return null;
}

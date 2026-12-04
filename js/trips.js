// Tab "Reizen": tijdlijn (gepland + afgelopen), wensenlijst en vliegvelden.
import { D, CONTINENT_NAME, loadAirports, norm } from './data.js';
import * as S from './store.js';
import { editTrip } from './sheet.js';
import { icon, esc, fmtRange, toast, haptic, tripDays, today, TRANSPORT_NAME } from './ui.js';

let tab = 'timeline';
let apMode = 'popular', apCountry = '', apQuery = '';

// Drukste/bekendste vliegvelden (eigen selectie), met de Nederlandse en Belgische erbij
const POPULAR = ['AMS', 'EIN', 'RTM', 'GRQ', 'MST', 'BRU', 'CRL', 'DUS', 'CGN', 'LHR', 'LGW', 'CDG', 'ORY', 'FRA', 'MUC', 'BER',
  'MAD', 'BCN', 'PMI', 'AGP', 'ALC', 'LIS', 'FAO', 'FCO', 'MXP', 'ATH', 'IST', 'AYT', 'CPH', 'OSL', 'ARN', 'HEL', 'ZRH', 'VIE',
  'DUB', 'DXB', 'DOH', 'JFK', 'EWR', 'LAX', 'SFO', 'ORD', 'ATL', 'MIA', 'YYZ', 'MEX', 'CUN', 'GRU', 'EZE', 'BOG', 'CUR', 'AUA',
  'JNB', 'CPT', 'CAI', 'RAK', 'NBO', 'BKK', 'SIN', 'KUL', 'HKG', 'ICN', 'HND', 'NRT', 'PEK', 'PVG', 'DEL', 'BOM', 'DPS', 'SYD', 'MEL', 'AKL'];

export function renderTrips(root, ctx) {
  const now = today();
  const trips = [...S.state.trips];
  const upcoming = trips.filter(t => t.from && t.from > now).sort((a, b) => a.from.localeCompare(b.from));
  const past = trips.filter(t => !t.from || t.from <= now).sort((a, b) => (b.from || '0').localeCompare(a.from || '0'));
  const wish = D.countries.filter(c => S.isWish(c.id) && !S.isVisited(c.id));
  const wishDone = D.countries.filter(c => S.isWish(c.id) && S.isVisited(c.id));
  const apCount = Object.keys(S.state.airports).length;
  if (tab === 'airports' && !D.airports) loadAirports().then(() => renderTrips(root, ctx));

  root.innerHTML = `
    <header class="page-head"><h1>Reizen</h1>
      ${tab !== 'airports' ? `<button class="btn primary small" data-a="add">${icon('plus', 18)} ${tab === 'timeline' ? 'Reis' : 'Wens'}</button>` : ''}</header>
    <div class="seg wide three" role="tablist">
      <button role="tab" class="${tab === 'timeline' ? 'on' : ''}" data-tab="timeline">Tijdlijn <span>${trips.length}</span></button>
      <button role="tab" class="${tab === 'wish' ? 'on' : ''}" data-tab="wish">Wensen <span>${wish.length}</span></button>
      <button role="tab" class="${tab === 'airports' ? 'on' : ''}" data-tab="airports">Vliegvelden <span>${apCount}</span></button>
    </div>
    ${tab === 'timeline' ? timeline(upcoming, past) : tab === 'wish' ? wishlist(wish, wishDone) : airports()}`;

  root.onclick = async e => {
    const t = e.target.closest('[data-tab]');
    if (t) { tab = t.dataset.tab; return renderTrips(root, ctx); }
    const m = e.target.closest('[data-ap]');
    if (m) { apMode = m.dataset.ap; return renderTrips(root, ctx); }
    const b = e.target.closest('[data-a]');
    if (!b || b.type === 'checkbox') return;
    const cc = b.dataset.cc;
    switch (b.dataset.a) {
      case 'add': {
        const pick = await ctx.pickCountry(tab === 'timeline' ? 'Waar ga je heen of was je?' : 'Waar wil je heen?');
        if (!pick) return;
        if (tab === 'timeline') editTrip({ cc: pick });
        else { S.setWish(pick, true); toast(`${D.byId.get(pick).n} op je wensenlijst`); }
        return;
      }
      case 'trip': return editTrip(S.state.trips.find(x => x.id === b.dataset.id));
      case 'open': return ctx.onCountry(cc);
      case 'been': {
        S.setVisited(cc, true); haptic(18);
        const c = D.byId.get(cc);
        return toast(`${c.f} ${c.n} gestempeld`, { label: 'Ongedaan maken', run: () => S.setVisited(cc, false) });
      }
      case 'unwish': {
        S.setWish(cc, false);
        return toast('Van je wensenlijst gehaald', { label: 'Ongedaan maken', run: () => S.setWish(cc, true) });
      }
    }
  };
  root.onchange = e => {
    const t = e.target;
    if (t.dataset.a === 'airport') {
      const a = D.airports.byId.get(t.dataset.id);
      S.setAirport(a.id, a.c, t.checked);
      if (t.checked) { haptic(12); toast(`${a.id} ${a.city || a.n} ✓`); }
    }
    if (t.id === 'ap-country') { apCountry = t.value; renderTrips(root, ctx); }
  };
  const q = root.querySelector('#ap-q');
  if (q) q.oninput = () => {
    apQuery = q.value;
    root.querySelector('.ap-results').innerHTML = airportResults();
  };
}

// ---------- tijdlijn ----------
function tripCard(t) {
  const c = D.byId.get(t.cc) || { f: '', n: t.cc };
  const days = tripDays(t);
  return `<li><button class="tl-item" data-a="trip" data-id="${t.id}">
    <span class="tl-flag">${c.f}</span>
    <span class="tl-text">
      <span class="tl-top"><span>${icon('calendar', 13)} ${esc(fmtRange(t.from, t.to))}</span>${days ? `<span class="dur">${days} ${days === 1 ? 'dag' : 'dagen'}</span>` : ''}</span>
      ${t.how ? `<span class="tl-how">${icon(t.how, 14)} ${TRANSPORT_NAME[t.how] || ''}</span>` : ''}
      <b>${esc(t.place ? `${t.place}, ${c.n}` : c.n)}</b>
      ${t.note ? `<small>${icon('note', 13)} ${esc(t.note)}</small>` : ''}
    </span>${icon('chevron', 16)}</button></li>`;
}

function timeline(upcoming, past) {
  if (!upcoming.length && !past.length) {
    return `<div class="empty">${icon('route', 40)}<h3>Nog geen reizen</h3>
      <p>Leg je reizen vast met datum, vervoer en plaats. Ook toekomstige reizen: die komen onder "Gepland".</p>
      <button class="btn primary" data-a="add">${icon('plus', 18)} Eerste reis toevoegen</button></div>`;
  }
  let out = '';
  if (upcoming.length) {
    const next = upcoming[0];
    const d = Math.round((Date.parse(next.from) - Date.parse(today())) / 864e5);
    out += `<section class="year"><div class="year-head"><h2>Gepland</h2>
      <span>${d === 1 ? 'morgen' : `nog ${d} dagen`} tot ${esc(D.byId.get(next.cc)?.n || '')}</span></div>
      <ol class="tl upcoming">${upcoming.map(tripCard).join('')}</ol></section>`;
  }
  const groups = new Map();
  for (const t of past) {
    const y = (t.from || '').slice(0, 4) || 'Zonder datum';
    if (!groups.has(y)) groups.set(y, []);
    groups.get(y).push(t);
  }
  out += [...groups].map(([y, list]) => {
    const countries = new Set(list.map(t => t.cc)).size;
    const days = list.reduce((s, t) => s + (tripDays(t) || 0), 0);
    return `<section class="year">
      <div class="year-head"><h2>${esc(y)}</h2><span>${list.length} ${list.length === 1 ? 'reis' : 'reizen'} · ${countries} ${countries === 1 ? 'land' : 'landen'}${days ? ` · ${days} dagen` : ''}</span></div>
      <ol class="tl">${list.map(tripCard).join('')}</ol></section>`;
  }).join('');
  return out;
}

// ---------- wensenlijst ----------
function wishlist(wish, done) {
  if (!wish.length && !done.length) {
    return `<div class="empty">${icon('heart', 40)}<h3>Je wensenlijst is leeg</h3>
      <p>Zet landen op je lijst waar je nog heen wilt. Ze krijgen een eigen kleur op de kaart.</p>
      <button class="btn primary" data-a="add">${icon('plus', 18)} Land toevoegen</button></div>`;
  }
  const row = (c, isDone) => `<li class="wish-row">
    <button class="wish-main" data-a="open" data-cc="${c.id}"><span class="tl-flag">${c.f}</span>
      <span class="tl-text"><b>${esc(c.n)}</b><small>${CONTINENT_NAME[c.c]}${c.cap ? ' · ' + esc(c.cap) : ''}</small></span></button>
    ${isDone ? `<span class="done-tag">${icon('check', 14)} gelukt</span>`
      : `<button class="icon-btn accent" data-a="been" data-cc="${c.id}" aria-label="Geweest">${icon('check', 20)}</button>`}
    <button class="icon-btn" data-a="unwish" data-cc="${c.id}" aria-label="Verwijderen">${icon('x', 18)}</button></li>`;
  return `<ul class="wish-list">${wish.map(c => row(c, false)).join('')}</ul>
    ${done.length ? `<h3 class="group">Al geweest <span class="muted">${done.length}</span></h3>
    <ul class="wish-list done">${done.map(c => row(c, true)).join('')}</ul>` : ''}`;
}

// ---------- vliegvelden ----------
function airports() {
  if (!D.airports) return '<p class="muted pad">Vliegvelden laden…</p>';
  const withAp = D.countries.filter(c => D.airports.byCountry.has(c.id));
  return `<input id="ap-q" class="mini-search" type="search" placeholder="Zoek op code, naam of stad (bv. AMS)" value="${esc(apQuery)}">
    <div class="seg ap-seg"><button class="${apMode === 'popular' ? 'on' : ''}" data-ap="popular">Populair</button>
      <button class="${apMode === 'country' ? 'on' : ''}" data-ap="country">Per land</button></div>
    ${apMode === 'country' ? `<select id="ap-country" class="mini-search">
      <option value="">Kies een land…</option>${withAp.map(c => `<option value="${c.id}" ${apCountry === c.id ? 'selected' : ''}>${c.f} ${esc(c.n)}</option>`).join('')}</select>` : ''}
    <div class="ap-results">${airportResults()}</div>`;
}

function airportRow(a) {
  const c = D.byId.get(a.c);
  return `<li><label class="ap-row"><span class="ap-flag">${c?.f || ''}</span>
    <span class="ap-text"><b><span class="iata">${a.id}</span> ${esc(a.n)}</b><small>${esc([a.city, c?.n].filter(Boolean).join(', '))}</small></span>
    <input type="checkbox" data-a="airport" data-id="${a.id}" ${S.airportVisited(a.id) ? 'checked' : ''}>
    <span class="ap-check">${icon('check', 16)}</span></label></li>`;
}

function airportResults() {
  const q = norm(apQuery.trim());
  let list;
  if (q) {
    const up = apQuery.trim().toUpperCase();
    list = D.airports.list.filter(a => a.id === up || norm(a.n).includes(q) || norm(a.city || '').includes(q)
      || norm(D.byId.get(a.c)?.n || '').includes(q));
    list.sort((a, b) => (b.id === up) - (a.id === up) || b.big - a.big);
    list = list.slice(0, 40);
  } else if (apMode === 'country') {
    list = apCountry ? D.airports.byCountry.get(apCountry) || [] : [];
    if (!apCountry) return '<p class="muted pad">Kies een land om de vliegvelden te zien.</p>';
  } else {
    list = POPULAR.map(id => D.airports.byId.get(id)).filter(Boolean);
  }
  const mine = Object.keys(S.state.airports).map(id => D.airports.byId.get(id)).filter(Boolean);
  return `${!q && apMode === 'popular' && mine.length ? `<h3 class="group">Jouw vliegvelden <span class="muted">${mine.length}</span></h3>
      <ul class="ap-list">${mine.map(airportRow).join('')}</ul><h3 class="group">Populair</h3>` : ''}
    ${list.length ? `<ul class="ap-list">${list.map(airportRow).join('')}</ul>` : '<p class="muted pad">Geen vliegveld gevonden.</p>'}`;
}

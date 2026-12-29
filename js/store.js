// Alle gegevens van de gebruiker. Blijft op de telefoon (localStorage) — geen account, geen server.
import { today } from './ui.js';
const KEY = 'seen:v1';

const fresh = () => ({
  v: 1,
  countries: {},   // cc -> {v:1 bezocht, w:1 wil ik heen, l:1 gewoond, h:1 thuisland, note, rate}
  cities: {},      // stad-id  -> landcode
  airports: {},    // IATA-code -> landcode
  trips: [],       // {id, cc, from:'2024-03-02', to:'2024-03-09', how:'plane', place, note}
  friends: {},     // vriend-id -> {id, n, t, c:[landcodes], k:[stad-ids], h, a, added}
  settings: { theme: 'auto', count: 'un', name: '', view: 'flat', mapTheme: 'auto', ukParts: '1' },
});

export const state = load();
const listeners = new Set();

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) return migrate(JSON.parse(raw));
  } catch (e) { console.warn('Opslag niet leesbaar', e); }
  return fresh();
}

function migrate(old) {
  const base = fresh();
  const { regions, ...s } = old;   // regio's bestaan niet meer (sinds 1.3.0): weglaten
  return {
    ...base, ...s,
    settings: { ...base.settings, ...(s.settings || {}), ...(s.settings?.count === 'un195' ? { count: 'un' } : {}) },
    countries: s.countries || {}, cities: s.cities || {}, airports: s.airports || {}, trips: s.trips || [], friends: s.friends || {},
  };
}

let saveTimer = 0;
function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(() => {
    try { localStorage.setItem(KEY, JSON.stringify(state)); }
    catch (e) { console.error('Opslaan mislukt', e); }
  }, 150);
}
// Zeker opslaan als de app naar de achtergrond gaat
addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden') {
    clearTimeout(saveTimer);
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch { /* vol of geblokkeerd */ }
  }
});

export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(what) { save(); for (const fn of listeners) fn(what); }

// ---- landen ----
export const country = cc => state.countries[cc] || {};
export const isVisited = cc => !!(state.countries[cc] && (state.countries[cc].v || state.countries[cc].h || state.countries[cc].l));
export const isLived = cc => !!(state.countries[cc] && (state.countries[cc].l || state.countries[cc].h));
export const isWish = cc => !!(state.countries[cc] && state.countries[cc].w);
export const isHome = cc => !!(state.countries[cc] && state.countries[cc].h);

function patchCountry(cc, patch) {
  const cur = { ...(state.countries[cc] || {}), ...patch };
  for (const k of Object.keys(cur)) if (cur[k] === 0 || cur[k] === '' || cur[k] == null) delete cur[k];
  if (Object.keys(cur).length) state.countries[cc] = cur; else delete state.countries[cc];
}

export function setVisited(cc, on) {
  // Steden van het land blijven bewaard, zodat per ongeluk uitvinken niets wist.
  patchCountry(cc, { v: on ? 1 : 0 });
  emit({ type: 'country', cc });
}
export function setWish(cc, on) { patchCountry(cc, { w: on ? 1 : 0 }); emit({ type: 'country', cc }); }
export function setHome(cc, on) {
  if (on) for (const k of Object.keys(state.countries)) if (state.countries[k].h) patchCountry(k, { h: 0 });
  patchCountry(cc, { h: on ? 1 : 0 });
  emit({ type: 'country', cc });
}
export function setLived(cc, on) {
  patchCountry(cc, on ? { l: 1, v: 1 } : { l: 0 });
  emit({ type: 'country', cc });
}
// VK als 1 of 4 landen: je vinkjes meenemen naar de andere indeling.
const UK = ['XE', 'XS', 'XW', 'XN'];
export function syncUK(on) {
  const c = state.countries, has = (cc, k) => !!(c[cc] && c[cc][k]);
  let changed = false;
  for (const k of ['v', 'l', 'w']) {
    if (on && has('GB', k) && !UK.some(p => has(p, k))) { patchCountry('XE', { [k]: 1 }); changed = true; }
    if (!on && UK.some(p => has(p, k)) && !has('GB', k)) { patchCountry('GB', { [k]: 1 }); changed = true; }
  }
  // notitie meenemen, anders is hij na het wisselen nergens meer te zien
  const [from, to] = on ? ['GB', 'XE'] : ['XE', 'GB'];
  if (has(from, 'note') && !has(to, 'note')) {
    const { note } = c[from];
    patchCountry(from, { note: '' }); patchCountry(to, { note }); changed = true;
  }
  if (on && has('GB', 'h')) { patchCountry('GB', { h: 0, v: 1 }); patchCountry('XE', { h: 1 }); changed = true; }
  if (!on && UK.some(p => has(p, 'h'))) { for (const p of UK) if (has(p, 'h')) patchCountry(p, { h: 0, v: 1 }); patchCountry('GB', { h: 1 }); changed = true; }
  if (changed) save();
}
// Steden/vliegvelden aan het juiste land koppelen (na wisselen van VK-indeling).
export function remapPlaces(key, countryOf) {
  let n = 0;
  for (const id of Object.keys(state[key])) {
    const cc = countryOf(id);
    if (!cc || cc === state[key][id]) continue;
    state[key][id] = cc; n++;
    // een bezochte stad zet zijn land op bezocht (Edinburgh -> Schotland); een vliegveld niet
    if (key === 'cities' && !isVisited(cc)) patchCountry(cc, { v: 1 });
  }
  if (n) emit({ type: key });
}
export function setNote(cc, note) { patchCountry(cc, { note }); emit({ type: 'note', cc }); }
export function setRating(cc, rate) { patchCountry(cc, { rate }); emit({ type: 'country', cc }); }

// ---- steden (zetten het land automatisch op bezocht) ----
export const cityVisited = id => !!state.cities[id];
export function setCity(id, cc, on) {
  if (on) {
    state.cities[id] = cc;
    if (!isVisited(cc)) patchCountry(cc, { v: 1 });
  } else delete state.cities[id];
  emit({ type: 'city', cc, id });
}
export const airportVisited = id => !!state.airports[id];
export function setAirport(id, cc, on) {
  // bewust NIET het land afvinken: een overstap in Dubai is nog geen bezoek aan de Emiraten
  if (on) state.airports[id] = cc; else delete state.airports[id];
  emit({ type: 'airport', cc, id });
}

// ---- reizen ----
export function saveTrip(trip) {
  if (!trip.id) trip.id = Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const i = state.trips.findIndex(t => t.id === trip.id);
  if (i >= 0) state.trips[i] = trip; else state.trips.push(trip);
  // een geplande reis (in de toekomst) stempelt het land nog niet
  if (!isVisited(trip.cc) && (!trip.from || trip.from <= today())) patchCountry(trip.cc, { v: 1 });
  emit({ type: 'trip', cc: trip.cc });
  return trip;
}
export function deleteTrip(id) {
  const t = state.trips.find(x => x.id === id);
  state.trips = state.trips.filter(x => x.id !== id);
  emit({ type: 'trip', cc: t && t.cc });
}

// ---- instellingen ----
// ---- vrienden ----
// Eigen willekeurige id: zo herkent de app van je vriend een bijgewerkte link van jou.
export function myId() {
  if (!state.settings.uid) {
    const r = (crypto.randomUUID ? crypto.randomUUID() : Math.random().toString(36).slice(2) + Date.now().toString(36));
    state.settings.uid = r.replace(/-/g, '').slice(0, 16);
    save();
  }
  return state.settings.uid;
}
export function saveFriend(f) { state.friends[f.id] = f; emit({ type: 'friends' }); }
export function deleteFriend(id) { delete state.friends[id]; emit({ type: 'friends' }); }

export function setSetting(k, v) { state.settings[k] = v; emit({ type: 'settings', key: k }); }

// ---- back-up ----
export function exportData() {
  return JSON.stringify({ app: 'seen', exported: new Date().toISOString(), data: state }, null, 1);
}
export function importData(text) {
  const obj = JSON.parse(text);
  const data = obj && (obj.app === 'seen' || obj.app === 'stempel') ? obj.data : null;
  if (!data || typeof data.countries !== 'object') throw new Error('Dit is geen Seen-back-up.');
  const m = migrate(data);
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, m);
  emit({ type: 'all' });
}
export function resetAll() {
  const f = fresh();
  f.settings = { ...state.settings };
  for (const k of Object.keys(state)) delete state[k];
  Object.assign(state, f);
  emit({ type: 'all' });
}

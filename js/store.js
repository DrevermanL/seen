// Alle gegevens van de gebruiker. Blijft op de telefoon (localStorage) — geen account, geen server.
import { today } from './ui.js';
const KEY = 'seen:v1';

const fresh = () => ({
  v: 1,
  countries: {},   // cc -> {v:1 bezocht, w:1 wil ik heen, h:1 thuisland, note, rate}
  regions: {},     // regio-id -> landcode
  cities: {},      // stad-id  -> landcode
  airports: {},    // IATA-code -> landcode
  trips: [],       // {id, cc, from:'2024-03-02', to:'2024-03-09', how:'plane', place, note}
  settings: { theme: 'auto', count: 'un', name: '', view: 'flat', mapTheme: 'auto' },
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

function migrate(s) {
  const base = fresh();
  return {
    ...base, ...s,
    settings: { ...base.settings, ...(s.settings || {}) },
    countries: s.countries || {}, regions: s.regions || {}, cities: s.cities || {}, airports: s.airports || {}, trips: s.trips || [],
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
export const isVisited = cc => !!(state.countries[cc] && (state.countries[cc].v || state.countries[cc].h));
export const isWish = cc => !!(state.countries[cc] && state.countries[cc].w);
export const isHome = cc => !!(state.countries[cc] && state.countries[cc].h);

function patchCountry(cc, patch) {
  const cur = { ...(state.countries[cc] || {}), ...patch };
  for (const k of Object.keys(cur)) if (cur[k] === 0 || cur[k] === '' || cur[k] == null) delete cur[k];
  if (Object.keys(cur).length) state.countries[cc] = cur; else delete state.countries[cc];
}

export function setVisited(cc, on) {
  // Regio's/steden van het land blijven bewaard, zodat per ongeluk uitvinken niets wist.
  patchCountry(cc, { v: on ? 1 : 0 });
  emit({ type: 'country', cc });
}
export function setWish(cc, on) { patchCountry(cc, { w: on ? 1 : 0 }); emit({ type: 'country', cc }); }
export function setHome(cc, on) {
  if (on) for (const k of Object.keys(state.countries)) if (state.countries[k].h) patchCountry(k, { h: 0 });
  patchCountry(cc, { h: on ? 1 : 0 });
  emit({ type: 'country', cc });
}
export function setNote(cc, note) { patchCountry(cc, { note }); emit({ type: 'note', cc }); }
export function setRating(cc, rate) { patchCountry(cc, { rate }); emit({ type: 'country', cc }); }

// ---- regio's & steden (zetten het land automatisch op bezocht) ----
export const regionVisited = id => !!state.regions[id];
export function setRegion(id, cc, on) {
  if (on) { state.regions[id] = cc; if (!isVisited(cc)) patchCountry(cc, { v: 1 }); }
  else delete state.regions[id];
  emit({ type: 'region', cc, id });
}
export function setRegions(ids, cc, on) {
  for (const id of ids) { if (on) state.regions[id] = cc; else delete state.regions[id]; }
  if (on && ids.length && !isVisited(cc)) patchCountry(cc, { v: 1 });
  emit({ type: 'region', cc });
}
// Regio-indeling veranderd (bijv. Franse departementen -> regio's): onbekende id's opruimen.
export function pruneRegions(valid) {
  const gone = Object.keys(state.regions).filter(id => !valid.has(id));
  for (const id of gone) delete state.regions[id];
  if (gone.length) emit({ type: 'region' });
}
export const cityVisited = id => !!state.cities[id];
// regionId: de regio waar de stad in ligt; die wordt dan ook afgevinkt (niet weer uitgevinkt)
export function setCity(id, cc, on, regionId) {
  if (on) {
    state.cities[id] = cc;
    if (!isVisited(cc)) patchCountry(cc, { v: 1 });
    if (regionId) state.regions[regionId] = cc;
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

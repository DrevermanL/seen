// Laadt en indexeert de kaartdata. Alles komt uit /data en wordt door de service worker offline bewaard.
/* global topojson */

export const CONTINENTS = [
  { id: 'EU', n: 'Europa' },
  { id: 'AS', n: 'Azië' },
  { id: 'AF', n: 'Afrika' },
  { id: 'NA', n: 'Noord-Amerika' },
  { id: 'SA', n: 'Zuid-Amerika' },
  { id: 'OC', n: 'Oceanië' },
  { id: 'AN', n: 'Antarctica' },
];
export const CONTINENT_NAME = Object.fromEntries(CONTINENTS.map(c => [c.id, c.n]));
// Landen op twee continenten: zo ingedeeld als in been (keuze van de gebruiker). Bij twee telt het land voor allebei.
const CONT_FIX = { AZ: ['AS'], CY: ['EU'], EG: ['AF'], GE: ['EU'], KZ: ['AS'], RU: ['EU', 'AS'], TR: ['EU', 'AS'] };
export const contsOf = c => c.cs || [c.c];
export const contName = c => contsOf(c).map(k => CONTINENT_NAME[k]).join(' & ');

export const D = {
  countries: [],          // [{id,n,e,f,c,u,cap,a,ll,r}]
  byId: new Map(),
  world: null,            // {features, mesh, topo}
  cities: null,           // {list, byId, byCountry}
  airports: null,         // {list, byId, byCountry}
  worldArea: 0,
  ukParts: false,         // VK als 4 landen (Engeland, Schotland, Wales, Noord-Ierland)
};
// Wordt aangeroepen zodra steden/vliegvelden geladen zijn (app.js koppelt hier de opslag aan).
export const hooks = { cities: null, airports: null };
export const UK_PARTS = ['XE', 'XS', 'XW', 'XN'];

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

export async function loadCore({ ukParts = false } = {}) {
  const [countries, topo] = await Promise.all([
    getJSON('data/countries.json'),
    getJSON('data/world.topo.json'),
  ]);
  D.ukParts = ukParts && !!topo.objects.gbparts;
  for (const c of countries) {
    if (CONT_FIX[c.id]) { c.cs = CONT_FIX[c.id]; c.c = c.cs[0]; }
    D.byId.set(c.id, c);
  }
  // Delen van het VK staan altijd in byId (voor links van vrienden), maar tellen alleen mee als je dat kiest
  D.countries = countries.filter(c => D.ukParts ? c.id !== 'GB' : !c.s);
  D.worldArea = D.countries.reduce((s, c) => s + (c.c === 'AN' ? 0 : c.a), 0);
  const obj = topo.objects.countries;
  let features = topojson.feature(topo, obj).features;
  for (const f of features) f.id = f.properties.id;
  let borders = topojson.mesh(topo, obj, (a, b) => a !== b);
  if (D.ukParts) {
    const parts = topojson.feature(topo, topo.objects.gbparts).features;
    for (const f of parts) f.id = f.properties.id;
    features = features.filter(f => f.id !== 'GB').concat(parts);
    const inner = topojson.mesh(topo, topo.objects.gbparts, (a, b) => a !== b);
    borders = { type: 'MultiLineString', coordinates: [...borders.coordinates, ...inner.coordinates] };
  }
  D.world = {
    topo,
    features,
    byId: new Map(features.map(f => [f.id, f])),
    borders,
    coast: topojson.mesh(topo, obj, (a, b) => a === b),
  };
}

// Landcodes van een vriend of reis omzetten naar de indeling die jij gebruikt (VK als 1 of 4 landen).
export function normCodes(list) {
  const set = new Set(list);
  if (D.ukParts) {
    if (set.has('GB') && !UK_PARTS.some(p => set.has(p))) set.add('XE');
    set.delete('GB');
  } else {
    if (UK_PARTS.some(p => set.has(p))) set.add('GB');
    for (const p of UK_PARTS) set.delete(p);
  }
  return [...set];
}


let citiesPromise = null;
export function loadCities() {
  if (D.cities) return Promise.resolve(D.cities);
  if (!citiesPromise) {
    citiesPromise = getJSON('data/cities.json').then(rows => {
      const list = rows.map(([id, n, c, lat, lon, p, cap, e, s]) => ({ id: String(id), n, c: D.ukParts && s ? s : c, lat, lon, p, cap, e }));
      const byId = new Map(list.map(x => [x.id, x]));
      const byCountry = new Map();
      for (const x of list) {
        if (!byCountry.has(x.c)) byCountry.set(x.c, []);
        byCountry.get(x.c).push(x);
      }
      D.cities = { list, byId, byCountry };
      if (hooks.cities) hooks.cities();
      return D.cities;
    });
  }
  return citiesPromise;
}

let airportsPromise = null;
export function loadAirports() {
  if (D.airports) return Promise.resolve(D.airports);
  if (!airportsPromise) {
    airportsPromise = getJSON('data/airports.json').then(rows => {
      const list = rows.map(([id, n, city, c, lat, lon, big, s]) => ({ id, n, city, c: D.ukParts && s ? s : c, lat, lon, big }));
      const byCountry = new Map();
      for (const a of list) {
        if (!byCountry.has(a.c)) byCountry.set(a.c, []);
        byCountry.get(a.c).push(a);
      }
      D.airports = { list, byId: new Map(list.map(a => [a.id, a])), byCountry };
      if (hooks.airports) hooks.airports();
      return D.airports;
    });
  }
  return airportsPromise;
}

// Zoeken zonder accenten/hoofdletters
export const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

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

export const D = {
  countries: [],          // [{id,n,e,f,c,u,cap,a,ll,r}]
  byId: new Map(),
  world: null,            // {features, mesh, topo}
  regions: null,          // {features, byId, byCountry, mesh}
  cities: null,           // {list, byId, byCountry}
  airports: null,         // {list, byId, byCountry}
  worldArea: 0,
};

async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
}

export async function loadCore() {
  const [countries, topo] = await Promise.all([
    getJSON('data/countries.json'),
    getJSON('data/world.topo.json'),
  ]);
  D.countries = countries;
  for (const c of countries) D.byId.set(c.id, c);
  D.worldArea = countries.reduce((s, c) => s + (c.c === 'AN' ? 0 : c.a), 0);
  const obj = topo.objects.countries;
  const features = topojson.feature(topo, obj).features;
  for (const f of features) f.id = f.properties.id;
  D.world = {
    topo,
    features,
    byId: new Map(features.map(f => [f.id, f])),
    borders: topojson.mesh(topo, obj, (a, b) => a !== b),
    coast: topojson.mesh(topo, obj, (a, b) => a === b),
  };
}

let regionsPromise = null;
export function loadRegions() {
  if (D.regions) return Promise.resolve(D.regions);
  if (!regionsPromise) {
    regionsPromise = getJSON('data/regions.topo.json').then(topo => {
      const obj = topo.objects.regions;
      const features = topojson.feature(topo, obj).features;
      const byId = new Map();
      const byCountry = new Map();
      for (const f of features) {
        f.id = f.properties.id;
        f.properties.n = f.properties.n || '?';
        byId.set(f.id, f);
        const cc = f.properties.c;
        if (!byCountry.has(cc)) byCountry.set(cc, []);
        byCountry.get(cc).push(f);
      }
      for (const list of byCountry.values()) list.sort((a, b) => a.properties.n.localeCompare(b.properties.n, 'nl'));
      D.regions = {
        features, byId, byCountry,
        // alleen grenzen tussen regio's binnen hetzelfde land
        mesh: topojson.mesh(topo, obj, (a, b) => a !== b && a.properties.c === b.properties.c),
      };
      return D.regions;
    });
  }
  return regionsPromise;
}

let citiesPromise = null;
export function loadCities() {
  if (D.cities) return Promise.resolve(D.cities);
  if (!citiesPromise) {
    citiesPromise = getJSON('data/cities.json').then(rows => {
      const list = rows.map(([id, n, c, lat, lon, p, cap, r, e]) => ({ id: String(id), n, c, lat, lon, p, cap, r, e }));
      const byId = new Map(list.map(x => [x.id, x]));
      const byCountry = new Map();
      for (const x of list) {
        if (!byCountry.has(x.c)) byCountry.set(x.c, []);
        byCountry.get(x.c).push(x);
      }
      D.cities = { list, byId, byCountry };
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
      const list = rows.map(([id, n, city, c, lat, lon, big]) => ({ id, n, city, c, lat, lon, big }));
      const byCountry = new Map();
      for (const a of list) {
        if (!byCountry.has(a.c)) byCountry.set(a.c, []);
        byCountry.get(a.c).push(a);
      }
      D.airports = { list, byId: new Map(list.map(a => [a.id, a])), byCountry };
      return D.airports;
    });
  }
  return airportsPromise;
}

// Zoeken zonder accenten/hoofdletters
export const norm = s => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

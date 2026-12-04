import { D, CONTINENTS } from './data.js';
import { state, isVisited } from './store.js';
import { today, tripDays } from './ui.js';

export function computeStats() {
  const mode = state.settings.count; // 'un' | 'all'
  const counted = c => mode === 'all' || c.u;
  const visited = D.countries.filter(c => isVisited(c.id));
  const totalCounted = D.countries.filter(counted).length;
  const visitedCounted = visited.filter(counted).length;

  const perContinent = {};
  for (const k of CONTINENTS) perContinent[k.id] = { v: 0, t: 0, any: 0 };
  for (const c of D.countries) {
    const pc = perContinent[c.c];
    if (counted(c)) pc.t++;
    if (isVisited(c.id)) { pc.any++; if (counted(c)) pc.v++; }
  }
  const continents = CONTINENTS.filter(k => perContinent[k.id].any > 0).length;

  const area = visited.reduce((s, c) => s + (c.c === 'AN' ? 0 : c.a), 0);
  const regionIds = Object.keys(state.regions);
  const cityIds = Object.keys(state.cities);
  let capitals = null;
  if (D.cities) capitals = cityIds.filter(id => D.cities.byId.get(id)?.cap).length;

  const now = today();
  const past = state.trips.filter(t => !t.from || t.from <= now);
  const years = new Set(past.map(t => (t.from || '').slice(0, 4)).filter(Boolean));
  const days = past.reduce((s, t) => s + (tripDays(t) || 0), 0);

  return {
    mode,
    visited,
    count: visitedCounted,
    total: totalCounted,
    unCount: visited.filter(c => c.u).length,
    allCount: visited.length,
    pct: totalCounted ? visitedCounted / totalCounted : 0,
    areaPct: D.worldArea ? area / D.worldArea : 0,
    continents,
    perContinent,
    regions: regionIds.length,
    regionsTotal: D.countries.reduce((s, c) => s + (c.r || 0), 0),
    cities: cityIds.length,
    capitals,
    trips: past.length,
    upcoming: state.trips.length - past.length,
    days,
    years: years.size,
    airports: Object.keys(state.airports).length,
    wish: D.countries.filter(c => state.countries[c.id]?.w && !isVisited(c.id)).length,
    home: D.countries.find(c => state.countries[c.id]?.h) || null,
  };
}

// Prestaties: elke stempel heeft een doel en een voortgang.
// icon verwijst naar een symbool in ui.js (ICONS), ink naar een stempelkleur.
export function achievements(s) {
  const cont = id => s.perContinent[id];
  const list = [
    { id: 'c1', g: 'Landen', t: 'Eerste stempel', d: 'Je eerste land', cur: s.allCount, goal: 1, icon: 'stamp', ink: 1 },
    { id: 'c5', g: 'Landen', t: 'Op pad', d: '5 landen', cur: s.allCount, goal: 5, icon: 'backpack', ink: 1 },
    { id: 'c10', g: 'Landen', t: 'Avonturier', d: '10 landen', cur: s.allCount, goal: 10, icon: 'compass', ink: 1 },
    { id: 'c25', g: 'Landen', t: 'Wereldburger', d: '25 landen', cur: s.allCount, goal: 25, icon: 'globe', ink: 1 },
    { id: 'c50', g: 'Landen', t: 'Globetrotter', d: '50 landen', cur: s.allCount, goal: 50, icon: 'plane', ink: 1 },
    { id: 'c100', g: 'Landen', t: 'Eeuwclub', d: '100 landen', cur: s.allCount, goal: 100, icon: 'crown', ink: 1 },
    { id: 'un', g: 'Landen', t: 'Alle VN-landen', d: 'Alle 193 VN-lidstaten', cur: s.unCount, goal: 193, icon: 'trophy', ink: 1 },

    { id: 'k2', g: 'Werelddelen', t: 'Overzee', d: '2 continenten', cur: s.continents, goal: 2, icon: 'ship', ink: 2 },
    { id: 'k5', g: 'Werelddelen', t: 'Vijf werelddelen', d: '5 continenten', cur: s.continents, goal: 5, icon: 'globe', ink: 2 },
    { id: 'k7', g: 'Werelddelen', t: 'Van pool tot pool', d: 'Alle 7 continenten', cur: s.continents, goal: 7, icon: 'penguin', ink: 2 },
    ...[['EU', 'Heel Europa'], ['AS', 'Heel Azië'], ['AF', 'Heel Afrika'], ['NA', 'Heel Noord-Amerika'],
      ['SA', 'Heel Zuid-Amerika'], ['OC', 'Heel Oceanië']].map(([id, t]) => (
      { id: 'all' + id, g: 'Werelddelen', t, d: `Alle landen van ${t.slice(5)}`, cur: cont(id).v, goal: cont(id).t, icon: 'flag', ink: 2 })),

    { id: 'r10', g: 'Regio\'s & steden', t: 'Streekkenner', d: '10 regio\'s', cur: s.regions, goal: 10, icon: 'mountain', ink: 3 },
    { id: 'r50', g: 'Regio\'s & steden', t: 'Grenzeloos', d: '50 regio\'s', cur: s.regions, goal: 50, icon: 'map', ink: 3 },
    { id: 'r250', g: 'Regio\'s & steden', t: 'Cartograaf', d: '250 regio\'s', cur: s.regions, goal: 250, icon: 'map', ink: 3 },
    { id: 's10', g: 'Regio\'s & steden', t: 'Stedentripper', d: '10 steden', cur: s.cities, goal: 10, icon: 'city', ink: 3 },
    { id: 's50', g: 'Regio\'s & steden', t: 'Metropoliet', d: '50 steden', cur: s.cities, goal: 50, icon: 'city', ink: 3 },
    { id: 'cap10', g: 'Regio\'s & steden', t: 'Hoofdstedenjager', d: '10 hoofdsteden', cur: s.capitals ?? 0, goal: 10, icon: 'star', ink: 3 },

    { id: 'a10', g: 'Overig', t: 'Een tiende', d: '10% van het wereldoppervlak', cur: Math.floor(s.areaPct * 100), goal: 10, icon: 'pie', ink: 4 },
    { id: 'a25', g: 'Overig', t: 'Kwart van de wereld', d: '25% van het wereldoppervlak', cur: Math.floor(s.areaPct * 100), goal: 25, icon: 'pie', ink: 4 },
    { id: 'home', g: 'Overig', t: 'Thuisbasis', d: 'Kies je thuisland', cur: s.home ? 1 : 0, goal: 1, icon: 'home', ink: 4 },
    { id: 'p5', g: 'Overig', t: 'Gate-hopper', d: '5 vliegvelden', cur: s.airports, goal: 5, icon: 'plane', ink: 4 },
    { id: 'p25', g: 'Overig', t: 'Frequent flyer', d: '25 vliegvelden', cur: s.airports, goal: 25, icon: 'plane', ink: 4 },
    { id: 't10', g: 'Overig', t: 'Vaste reiziger', d: '10 reizen vastgelegd', cur: s.trips, goal: 10, icon: 'suitcase', ink: 4 },
    { id: 'd30', g: 'Overig', t: 'Maand onderweg', d: '30 reisdagen', cur: s.days, goal: 30, icon: 'calendar', ink: 4 },
    { id: 'd365', g: 'Overig', t: 'Jaar onderweg', d: '365 reisdagen', cur: s.days, goal: 365, icon: 'calendar', ink: 4 },
    { id: 'y5', g: 'Overig', t: 'Vijf reisjaren', d: 'Reizen in 5 verschillende jaren', cur: s.years, goal: 5, icon: 'calendar', ink: 4 },
  ];
  for (const a of list) { a.done = a.goal > 0 && a.cur >= a.goal; a.cur = Math.min(a.cur, a.goal); }
  return list;
}

export const pctText = p => {
  const v = p * 100;
  return (v > 0 && v < 1 ? v.toFixed(1) : Math.round(v)).toString().replace('.', ',') + '%';
};

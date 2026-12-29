import { D, CONTINENTS, contsOf } from './data.js';
import { state, isVisited, isLived } from './store.js';
import { today, tripDays } from './ui.js';

// Telling zoals been: 'un' = 195 VN-landen (193 lidstaten + Vaticaanstad en Palestina), 'all' = alle gebieden.
// Met het VK als 4 landen tellen Engeland, Schotland, Wales en Noord-Ierland bij "alle gebieden" los,
// maar bij de VN-landen samen als één land: het VK is bezocht zodra je in een van de vier was.
const UK = ['XE', 'XS', 'XW', 'XN'];
export const isUN = c => (!!c.u && !c.s) || c.id === 'VA' || c.id === 'PS';
export const unList = () => [...D.byId.values()].filter(isUN);
const base = mode => (mode === 'all' ? D.countries : unList());
const seen = has => c => (c.id === 'GB' && D.ukParts ? UK.some(has) : has(c.id));
export const modeLabel = m => (m === 'all' ? 'alle gebieden' : 'VN-landen');

export function computeStats() {
  const mode = state.settings.count; // 'un' | 'all'
  const visited = D.countries.filter(c => isVisited(c.id));
  const was = seen(isVisited);
  const list = base(mode);
  const totalCounted = list.length;
  const visitedCounted = list.filter(was).length;
  const un = unList();

  const perContinent = {};
  for (const k of CONTINENTS) perContinent[k.id] = { v: 0, t: 0, any: 0 };
  for (const c of list) for (const k of contsOf(c)) { perContinent[k].t++; if (was(c)) perContinent[k].v++; }
  for (const c of visited) for (const k of contsOf(c)) perContinent[k].any++;
  const continents = CONTINENTS.filter(k => perContinent[k.id].any > 0).length;

  const area = visited.reduce((s, c) => s + (c.c === 'AN' ? 0 : c.a), 0);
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
    unCount: un.filter(was).length,
    unTotal: un.length,
    lived: D.countries.filter(c => isLived(c.id)).length,
    livedAbroad: D.countries.filter(c => isLived(c.id) && !state.countries[c.id]?.h).length,
    allCount: visited.length,
    pct: totalCounted ? visitedCounted / totalCounted : 0,
    areaPct: D.worldArea ? area / D.worldArea : 0,
    continents,
    perContinent,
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

// Kerncijfers voor een willekeurige lijst landen (voor vrienden), met dezelfde telling als je eigen paspoort.
export function statsFor(ccs) {
  const set = new Set(ccs);
  const visited = D.countries.filter(c => set.has(c.id));
  const list = base(state.settings.count);
  const total = list.length;
  const count = list.filter(seen(cc => set.has(cc))).length;
  const area = visited.reduce((s, c) => s + (c.c === 'AN' ? 0 : c.a), 0);
  return {
    count, total, pct: total ? count / total : 0, allCount: visited.length,
    continents: new Set(visited.flatMap(contsOf)).size,
    areaPct: D.worldArea ? area / D.worldArea : 0,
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
    { id: 'un', g: 'Landen', t: 'Alle VN-landen', d: `Alle ${s.unTotal} VN-landen`, cur: s.unCount, goal: s.unTotal, icon: 'trophy', ink: 1 },

    { id: 'k2', g: 'Werelddelen', t: 'Overzee', d: '2 continenten', cur: s.continents, goal: 2, icon: 'ship', ink: 2 },
    { id: 'k5', g: 'Werelddelen', t: 'Vijf werelddelen', d: '5 continenten', cur: s.continents, goal: 5, icon: 'globe', ink: 2 },
    { id: 'k7', g: 'Werelddelen', t: 'Van pool tot pool', d: 'Alle 7 continenten', cur: s.continents, goal: 7, icon: 'penguin', ink: 2 },
    ...[['EU', 'Heel Europa'], ['AS', 'Heel Azië'], ['AF', 'Heel Afrika'], ['NA', 'Heel Noord-Amerika'],
      ['SA', 'Heel Zuid-Amerika'], ['OC', 'Heel Oceanië']].map(([id, t]) => (
      { id: 'all' + id, g: 'Werelddelen', t, d: `Alle landen van ${t.slice(5)}`, cur: cont(id).v, goal: cont(id).t, icon: 'flag', ink: 2 })),

    { id: 's5', g: 'Steden', t: 'Stadsmus', d: '5 steden', cur: s.cities, goal: 5, icon: 'city', ink: 3 },
    { id: 's10', g: 'Steden', t: 'Stedentripper', d: '10 steden', cur: s.cities, goal: 10, icon: 'city', ink: 3 },
    { id: 's50', g: 'Steden', t: 'Metropoliet', d: '50 steden', cur: s.cities, goal: 50, icon: 'city', ink: 3 },
    { id: 's100', g: 'Steden', t: 'Stedenverzamelaar', d: '100 steden', cur: s.cities, goal: 100, icon: 'map', ink: 3 },
    { id: 'cap10', g: 'Steden', t: 'Hoofdstedenjager', d: '10 hoofdsteden', cur: s.capitals ?? 0, goal: 10, icon: 'star', ink: 3 },
    { id: 'cap25', g: 'Steden', t: 'Hoofdstedenkenner', d: '25 hoofdsteden', cur: s.capitals ?? 0, goal: 25, icon: 'star', ink: 3 },

    { id: 'a10', g: 'Overig', t: 'Een tiende', d: '10% van het wereldoppervlak', cur: Math.floor(s.areaPct * 100), goal: 10, icon: 'pie', ink: 4 },
    { id: 'a25', g: 'Overig', t: 'Kwart van de wereld', d: '25% van het wereldoppervlak', cur: Math.floor(s.areaPct * 100), goal: 25, icon: 'pie', ink: 4 },
    { id: 'expat', g: 'Overig', t: 'Expat', d: 'In het buitenland gewoond', cur: s.livedAbroad, goal: 1, icon: 'pin', ink: 4 },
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

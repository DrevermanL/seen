import { D, loadCore, hooks } from './data.js';
import { openQuickAdd } from './quickadd.js';
import * as S from './store.js';
import { MapView } from './map.js';
import { Sheet } from './sheet.js';
import { renderPassport } from './passport.js';
import { renderTrips } from './trips.js';
import { renderMore } from './more.js';
import { renderFriends, openFriend, handleIncoming } from './friends.js';
import { openSearch, closeSearch, searchOpen } from './search.js';
import { openShare } from './share.js';
import { computeStats, pctText } from './stats.js';
import { icon, toast, haptic, $, $$ } from './ui.js';

let map, sheet, current = 'map';
const dirty = new Set();

// ---------- thema ----------
const dark = matchMedia('(prefers-color-scheme: dark)');
function applyTheme() {
  const t = S.state.settings.theme;
  const mode = t === 'auto' ? (dark.matches ? 'dark' : 'light') : t;
  document.documentElement.dataset.theme = mode;
  $('meta[name="theme-color"]').content = getComputedStyle(document.documentElement).getPropertyValue('--bg').trim();
  if (map) map.refreshColors();
}
dark.addEventListener('change', () => { applyTheme(); markAll(); });
applyTheme();

// ---------- Android-terugknop: sluit eerst paneel/zoeken ----------
let ignorePop = 0;   // terugstappen die de app zelf doet, niet de gebruiker
function pushLayer(name) { if (history.state?.layer !== name) history.pushState({ layer: name }, ''); }
function popLayer(name) { if (history.state?.layer === name) { ignorePop++; history.back(); } }
addEventListener('popstate', () => {
  if (ignorePop) { ignorePop--; return; }
  if (searchOpen()) return closeSearch('back');
  if (sheet && sheet.cc) { sheet.close(); return; }
  if (current !== 'map') showView('map', false);
});

// ---------- tabs ----------
const views = {
  passport: () => renderPassport($('#view-passport'), { onCountry: openCountry, onShare: openShare }),
  trips: () => renderTrips($('#view-trips'), { onCountry: openCountry, pickCountry }),
  friends: () => renderFriends($('#view-friends')),
  more: () => renderMore($('#view-more')),
};
function showView(name, push = true) {
  if (name === current && name !== 'map') { $(`#view-${name}`).scrollTo({ top: 0, behavior: 'smooth' }); return; }
  const prev = current;
  current = name;
  for (const v of $$('.view')) v.classList.toggle('active', v.id === `view-${name}`);
  for (const b of $$('.tabs button')) b.classList.toggle('on', b.dataset.view === name);
  if (views[name] && (dirty.has(name) || !$(`#view-${name}`).childElementCount)) { dirty.delete(name); views[name](); }
  if (name === 'map') map.resize();
  if (push && prev === 'map' && name !== 'map') {
    if (history.state?.layer === 'sheet') history.replaceState({ layer: 'tab' }, '');
    else history.pushState({ layer: 'tab' }, '');
  }
  else if (name === 'map' && push) popLayer('tab');
}
function markAll() {
  for (const k of Object.keys(views)) dirty.add(k);
  if (views[current]) { dirty.delete(current); views[current](); }
}

// ---------- land openen (vanuit kaart, zoeken, paspoort, wensenlijst) ----------
// De geschiedenis-stap van een tabblad of zoekscherm wordt hergebruikt voor het paneel,
// zodat de terugknop daarna gewoon het paneel sluit.
function openCountry(cc, opts = {}) {
  if (current !== 'map') showView('map', false);
  map.select(cc);
  sheet.open(cc, opts);
  if (['tab', 'search'].includes(history.state?.layer)) history.replaceState({ layer: 'sheet' }, '');
  else pushLayer('sheet');
  if (opts.fly !== false) map.flyTo(cc);
}

function pickCountry(title) {
  return new Promise(resolve => {
    pushLayer('search');
    openSearch({
      pick: true, title,
      onCountry: cc => { popLayer('search'); resolve(cc); },
      onClose: how => { if (how === 'user') popLayer('search'); if (how !== 'pick') resolve(null); },
    });
  });
}

function startSearch() {
  pushLayer('search');
  openSearch({
    onCountry: cc => openCountry(cc),
    onCity: c => {
      openCountry(c.c, { fly: false, focusCity: c.id });
      map.flyToPoint(c.lon, c.lat, 14);
    },
    onClose: how => { if (how === 'user') popLayer('search'); },
  });
}

// ---------- kaartbediening ----------
function setLayer(l) {
  for (const b of $$('#layer-seg button')) b.classList.toggle('on', b.dataset.layer === l);
  map.setLayer(l);
  const hint = { cities: 'Tik op een stad om hem af te vinken' }[l];
  if (hint) toast(hint);
}
function setMode(m) {
  map.setMode(m);
  $('#mode-btn').innerHTML = icon(m === 'globe' ? 'flat' : 'globe', 22);
  $('#mode-btn').setAttribute('aria-label', m === 'globe' ? 'Platte kaart' : 'Wereldbol');
}
function updateCounter() {
  const s = computeStats();
  $('#map-counter').innerHTML = `<b>${s.count}</b> ${s.mode === 'all' ? 'gebieden' : 'landen'} · ${pctText(s.pct)}`;
  $('#map-hint').classList.toggle('show', s.allCount === 0);
}

// ---------- opstarten ----------
async function boot() {
  try {
    await loadCore({ ukParts: !!S.state.settings.ukParts });
    S.syncUK(D.ukParts);
    hooks.cities = () => S.remapPlaces('cities', id => D.cities.byId.get(id)?.c);
    hooks.airports = () => S.remapPlaces('airports', id => D.airports.byId.get(id)?.c);
  } catch (e) {
    $('#splash').innerHTML = `<p>De kaart kon niet laden.<br><small>${e.message}</small></p><button class="btn primary" onclick="location.reload()">Opnieuw</button>`;
    return;
  }
  map = new MapView($('#map'), {
    onCountry: cc => {
      haptic(8);
      map.select(cc);
      sheet.open(cc);
      pushLayer('sheet');
      map.reveal(cc, sheet.coveredPx());
    },
    onCity: c => {
      const on = !S.cityVisited(c.id);
      S.setCity(c.id, c.c, on); haptic(on ? 14 : 8);
      if (on) map.pulse([c.lon, c.lat]);
      toast(`${c.n} ${on ? '✓' : 'uitgevinkt'}`, { label: 'Ongedaan maken', run: () => S.setCity(c.id, c.c, !on) });
    },
  });
  let keepHistory = false;
  sheet = new Sheet($('#sheet'), map, () => { map.select(null); if (!keepHistory) popLayer('sheet'); });
  if (map.mode === 'globe') setMode('globe'); else setMode('flat');

  $('#open-search').onclick = startSearch;
  $('#add-btn').onclick = () => openQuickAdd();
  $('#mode-btn').onclick = () => setMode(map.mode === 'globe' ? 'flat' : 'globe');
  $('#layer-seg').onclick = e => { const b = e.target.closest('[data-layer]'); if (b) setLayer(b.dataset.layer); };
  $('#locate-btn').onclick = () => {
    const home = D.countries.find(c => S.isHome(c.id));
    if (home) map.flyTo(home.id, { sheet: false }); else toast('Kies eerst je thuisland: tik op het land en dan op Thuis');
  };
  for (const b of $$('.tabs button')) b.onclick = () => {
    if (sheet.cc && b.dataset.view !== 'map') { keepHistory = true; sheet.close(); keepHistory = false; }
    showView(b.dataset.view);
  };

  S.onChange(e => {
    map.request();
    updateCounter();
    if (e.type === 'settings' && e.key === 'theme') applyTheme();
    if (e.type === 'settings' && e.key === 'mapTheme') map.refreshColors();
    if (e.type === 'note') return;
    for (const k of Object.keys(views)) if (k !== current) dirty.add(k);
    if (views[current] && !(current === 'more' && e.type === 'settings')) views[current]();
  });
  updateCounter();
  $('#splash').classList.add('hide');
  setTimeout(() => $('#splash').remove(), 500);

  if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});

  // vriendenlink geopend (bij opstarten, of terwijl de app al open was)
  const incoming = () => handleIncoming(id => { showView('friends'); openFriend(id); });
  incoming();
  addEventListener('hashchange', incoming);
}

// ---------- offline (service worker) ----------
// Lokaal ontwikkelen (localhost) zonder cache, tenzij ?sw=1 om de offline-modus te testen.
const devHost = ['localhost', '127.0.0.1'].includes(location.hostname) && !location.search.includes('sw=1');
if ('serviceWorker' in navigator && location.protocol !== 'file:' && !devHost) {
  // Nieuwe versie klaar: melding (10 s). Ook bij opstarten als er al een klaarstaat, zodat je hem niet mist.
  const offerUpdate = w => toast('Nieuwe versie klaar', { label: 'Vernieuwen', ms: 10000, run: () => w.postMessage('skip') });
  navigator.serviceWorker.register('sw.js').then(reg => {
    if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
    reg.addEventListener('updatefound', () => {
      const nw = reg.installing;
      nw && nw.addEventListener('statechange', () => {
        if (nw.state === 'installed' && navigator.serviceWorker.controller) offerUpdate(nw);
      });
    });
    // Op Android blijft de app vaak op de achtergrond open: bij terugkomen even op updates kijken.
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
  }).catch(e => console.warn('SW', e));
  let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!reloaded) { reloaded = true; location.reload(); } });
}

boot();

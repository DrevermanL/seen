// Vrienden: deel je reiskaart als link (bijv. via WhatsApp). Wie de link opent, krijgt jou in zijn
// vriendenlijst en kan vergelijken. Er is geen server: de gegevens zitten in de link zelf en
// blijven daarna alleen op de telefoon van je vriend. Na een nieuwe reis deel je de link opnieuw.
import { D, loadCities, normCodes } from './data.js';
import * as S from './store.js';
import { statsFor, pctText } from './stats.js';
import { drawStaticWorld, readColors } from './map.js';
import { icon, esc, html, toast, dialog, haptic, nf, today, fmtMonth, $ } from './ui.js';

const PREFIX = '#vriend=';
const MAX_CITIES = 400;

// ---------- coderen: JSON -> deflate -> base64url (korte link) ----------
async function pack(obj) {
  const stream = new Blob([JSON.stringify(obj)]).stream().pipeThrough(new CompressionStream('deflate-raw'));
  const buf = new Uint8Array(await new Response(stream).arrayBuffer());
  let bin = '';
  for (const b of buf) bin += String.fromCharCode(b);
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
async function unpack(code) {
  const b64 = code.replace(/-/g, '+').replace(/_/g, '/');
  const bin = atob(b64 + '='.repeat((4 - (b64.length % 4)) % 4));
  const bytes = Uint8Array.from(bin, ch => ch.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return JSON.parse(await new Response(stream).text());
}

const myCountries = () => D.countries.filter(c => S.isVisited(c.id)).map(c => c.id);

function myCard() {
  const st = S.state;
  return {
    v: 1,
    id: S.myId(),
    n: st.settings.name.trim().slice(0, 40),
    t: today(),
    c: myCountries().join(''),
    k: Object.keys(st.cities).slice(0, MAX_CITIES).map(id => (+id).toString(36)).join('.'),
    h: D.countries.find(c => S.isHome(c.id))?.id || '',
    a: Object.keys(st.airports).length,
  };
}

// Alles uit een link wordt gecontroleerd: alleen bekende landcodes, korte teksten.
function parseCard(o) {
  if (!o || o.v !== 1 || typeof o.id !== 'string' || !o.id || o.id.length > 40) throw new Error('ongeldig');
  const c = [];
  for (let i = 0; i + 1 < String(o.c || '').length; i += 2) {
    const cc = o.c.slice(i, i + 2);
    if (D.byId.has(cc) && !c.includes(cc)) c.push(cc);
  }
  const k = String(o.k || '').split('.').filter(Boolean).slice(0, MAX_CITIES).map(x => String(parseInt(x, 36))).filter(x => /^\d+$/.test(x));
  return {
    id: o.id,
    n: String(o.n || 'Vriend').slice(0, 40) || 'Vriend',
    t: /^\d{4}-\d{2}-\d{2}$/.test(o.t) ? o.t : today(),
    c, k,
    h: D.byId.has(o.h) ? o.h : '',
    a: Math.max(0, Math.min(9999, +o.a || 0)),
  };
}

// ---------- jouw kaart delen ----------
async function askName() {
  const input = html('<input class="mini-search" type="text" maxlength="40" placeholder="Je voornaam" autocomplete="given-name">');
  setTimeout(() => input.focus(), 80);
  const ok = await dialog({ title: 'Hoe heet je?', body: 'Je vrienden zien deze naam in hun lijst.', ok: 'Verder', content: input });
  const name = input.value.trim();
  if (ok && name) S.setSetting('name', name);
  return ok && name;
}

export async function shareMyCard() {
  if (!S.state.settings.name.trim() && !(await askName())) return;
  if (!('CompressionStream' in window)) { toast('Je browser kan geen deel-link maken'); return; }
  const card = myCard();
  const url = location.origin + location.pathname + PREFIX + await pack(card);
  const s = statsFor(myCountries());
  const text = `${card.n} op Seen: ${s.allCount} ${s.allCount === 1 ? 'land' : 'landen'}, ${pctText(s.pct)} van de wereld. Open de link om mijn reiskaart te zien en me als vriend toe te voegen.`;
  if (navigator.share) {
    try { await navigator.share({ title: 'Mijn reiskaart', text, url }); }
    catch (e) { if (e.name !== 'AbortError') copy(text + '\n' + url); }
  } else copy(text + '\n' + url);
}
async function copy(t) {
  try { await navigator.clipboard.writeText(t); toast('Link gekopieerd: plak hem in WhatsApp'); }
  catch { toast('Kopiëren lukte niet'); }
}

// ---------- een vriendenlink openen ----------
export async function handleIncoming(onAdded) {
  if (!location.hash.startsWith(PREFIX)) return;
  const code = location.hash.slice(PREFIX.length);
  history.replaceState(history.state, '', location.pathname + location.search);
  let f;
  try { f = parseCard(await unpack(code)); }
  catch { toast('Deze vriendenlink werkt niet (onvolledig gekopieerd?)'); return; }
  if (f.id === S.myId()) { toast('Dit is je eigen reiskaart-link'); return; }
  const old = S.state.friends[f.id];
  const s = statsFor(normCodes(f.c));
  const ok = await dialog({
    title: old ? `${f.n} bijwerken?` : `${f.n} toevoegen als vriend?`,
    body: `${s.allCount} ${s.allCount === 1 ? 'land' : 'landen'} · ${pctText(s.pct)} van de wereld · bijgewerkt ${fmtMonth(f.t)}`
      + (old ? ` (was ${statsFor(normCodes(old.c)).allCount} landen)` : ''),
    ok: old ? 'Bijwerken' : 'Toevoegen',
  });
  if (!ok) return;
  S.saveFriend({ ...f, added: old?.added || today() });
  haptic(16);
  toast(old ? `${f.n} is bijgewerkt` : `${f.n} staat in je vriendenlijst`);
  onAdded && onAdded(f.id);
}

// ---------- tabblad Vrienden: ranglijst ----------
export function renderFriends(root) {
  const friends = Object.values(S.state.friends);
  const meName = S.state.settings.name.trim();
  const rows = [
    { id: 'me', n: meName || 'Jij', me: true, s: statsFor(myCountries()) },
    ...friends.map(f => ({ ...f, s: statsFor(normCodes(f.c)) })),
  ].sort((a, b) => b.s.count - a.s.count || b.s.areaPct - a.s.areaPct || a.me - b.me);

  root.innerHTML = `
    <header class="page-head"><h1>Vrienden</h1>
      <button class="btn primary small" data-a="share">${icon('share', 18)} Deel je kaart</button></header>
    ${friends.length ? '' : `<div class="card install">
      <div class="install-ic">${icon('users', 26)}</div>
      <div><h2>Vergelijk met vrienden</h2>
      <p class="muted small">Stuur je vrienden je reiskaart-link, bijvoorbeeld via WhatsApp. Sturen zij jou hun link, dan staan ze hier.
      Je ziet dan waar ze zijn geweest en wie de meeste wereld heeft ontdekt.</p></div></div>`}
    <h3 class="group">Ranglijst <span class="muted">% van de wereld</span></h3>
    <ol class="fr-list">${rows.map((r, i) => `
      <li><button class="fr-row ${r.me ? 'me' : ''}" data-a="${r.me ? 'share' : 'friend'}" data-id="${esc(r.id)}">
        <span class="fr-rank">${i + 1}</span>
        <span class="fr-av" style="--h:${hue(r.me ? S.myId() : r.id)}">${esc(initial(r.n))}</span>
        <span class="fr-main"><b>${esc(r.n)}${r.me ? ' <em>jij</em>' : ''}</b>
          <small>${r.s.allCount} ${r.s.allCount === 1 ? 'land' : 'landen'} · ${r.s.continents}/7 continenten${r.me ? '' : ` · ${esc(fmtMonth(r.t))}`}</small>
          <span class="bar"><i style="width:${Math.max(1, r.s.pct * 100).toFixed(1)}%"></i></span></span>
        <span class="fr-pct">${pctText(r.s.pct)}</span>
      </button></li>`).join('')}</ol>
    <p class="muted small fr-note">Je vrienden zien alleen wat jij deelt: je naam, landen, steden en thuisland. Na een nieuwe reis deel je je link opnieuw, dan kunnen zij je bijwerken.</p>`;

  root.onclick = e => {
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'share') return shareMyCard();
    if (b.dataset.a === 'friend') return openFriend(b.dataset.id);
  };
}

// ---------- één vriend: vergelijken ----------
export function openFriend(id) {
  const f = S.state.friends[id];
  if (!f) return;
  const mine = new Set(myCountries());
  const codes = normCodes(f.c).filter(cc => D.countries.some(c => c.id === cc));
  const theirs = new Set(codes);
  const both = codes.filter(cc => mine.has(cc));
  const onlyThem = codes.filter(cc => !mine.has(cc));
  const onlyMe = [...mine].filter(cc => !theirs.has(cc));
  const s = statsFor(codes);
  const me = statsFor([...mine]);
  const C = readColors();
  const COL = { both: C.visited, them: C.wish, me: C.home };
  const flags = ids => ids.map(cc => D.byId.get(cc)).filter(Boolean).sort((a, b) => a.n.localeCompare(b.n, 'nl'))
    .map(c => `<span class="fr-flag">${c.f} ${esc(c.n)}</span>`).join('');
  // vergelijkingstabel: wie wint er per regel?
  const rows = [
    ['Landen', me.allCount, s.allCount, String],
    ['Continenten', me.continents, s.continents, String],
    ['% van de wereld', me.pct, s.pct, pctText],
    ['Oppervlak', me.areaPct, s.areaPct, pctText],
    ['Steden', Object.keys(S.state.cities).length, f.k.length, nf],
    ['Vliegvelden', Object.keys(S.state.airports).length, f.a, nf],
  ];
  const cell = (v, other, fmt) => `<td class="${v > other ? 'win' : ''}">${fmt(v)}</td>`;
  const home = f.h && D.byId.get(f.h);

  const el = html(`<div class="modal-back"><div class="modal fr-modal" role="dialog" aria-modal="true">
    <header class="fr-head"><span class="fr-av big" style="--h:${hue(id)}">${esc(initial(f.n))}</span>
      <div><h3>${esc(f.n)}</h3><p class="muted small">Bijgewerkt ${esc(fmtMonth(f.t))}${home ? ` · thuis in ${home.f} ${esc(home.n)}` : ''}</p></div>
      <button class="icon-btn" data-a="close" aria-label="Sluiten">${icon('x', 20)}</button></header>
    <table class="fr-table"><thead><tr><th>Overzicht</th><th>Jij</th><th>${esc(f.n)}</th></tr></thead>
      <tbody>${rows.map(([l, a, b, fmt]) => `<tr><th>${l}</th>${cell(a, b, fmt)}${cell(b, a, fmt)}</tr>`).join('')}</tbody></table>
    <canvas class="fr-map" aria-label="Kaart: waar ${esc(f.n)} en jij zijn geweest"></canvas>
    <div class="fr-legend">
      <span><i style="background:${COL.both}"></i>Allebei (${both.length})</span>
      <span><i style="background:${COL.them}"></i>Alleen ${esc(f.n)} (${onlyThem.length})</span>
      <span><i style="background:${COL.me}"></i>Alleen jij (${onlyMe.length})</span>
    </div>
    ${onlyThem.length ? `<h3 class="group">Waar ${esc(f.n)} was en jij nog niet</h3><div class="fr-flags">${flags(onlyThem)}</div>` : ''}
    ${onlyMe.length ? `<h3 class="group">Waar jij was en ${esc(f.n)} nog niet</h3><div class="fr-flags">${flags(onlyMe)}</div>` : ''}
    ${both.length ? `<h3 class="group">Allebei geweest</h3><div class="fr-flags">${flags(both)}</div>` : ''}
    <div class="modal-actions">
      <button class="btn ghost fr-del" data-a="delete">${icon('trash', 18)} Verwijderen</button>
      <button class="btn primary" data-a="close">Sluiten</button>
    </div></div></div>`);

  const close = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 200); };
  el.addEventListener('click', async e => {
    if (e.target === el || e.target.closest('[data-a="close"]')) return close();
    if (e.target.closest('[data-a="delete"]')) {
      const ok = await dialog({ title: `${f.n} verwijderen?`, body: 'Je kunt diegene later weer toevoegen via een nieuwe link.', ok: 'Verwijderen', danger: true });
      if (ok) { S.deleteFriend(id); close(); toast(`${f.n} verwijderd`); }
    }
  });
  $('#modal-root').append(el);
  requestAnimationFrame(() => el.classList.add('show'));

  // kaart: kleuren per land, plus de steden van je vriend als stipjes
  const cv = el.querySelector('.fr-map');
  const draw = () => {
    const w = cv.clientWidth, h = Math.round(w * 0.52), dpr = Math.min(devicePixelRatio || 1, 2.5);
    cv.style.height = h + 'px'; cv.width = w * dpr; cv.height = h * dpr;
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = C.sea; ctx.fillRect(0, 0, w, h);
    const proj = drawStaticWorld(ctx, 4, 4, w - 8, h - 8, { land: C.land, border: C.border },
      cc => theirs.has(cc) ? (mine.has(cc) ? COL.both : COL.them) : (mine.has(cc) ? COL.me : C.land));
    if (D.cities && f.k.length) {
      ctx.fillStyle = C.ink;
      for (const cid of f.k) {
        const c = D.cities.byId.get(cid);
        if (!c) continue;
        const p = proj([c.lon, c.lat]);
        if (p) { ctx.beginPath(); ctx.arc(p[0], p[1], 1.8, 0, 7); ctx.fill(); }
      }
    }
  };
  requestAnimationFrame(draw);
  if (!D.cities && f.k.length) loadCities().then(() => el.isConnected && draw());
}

// ---------- in het landpaneel: welke vrienden waren hier ook? ----------
export function friendsIn(cc) {
  return Object.values(S.state.friends).filter(f => f.c.includes(cc)).map(f => f.n);
}

function initial(n) { return (n.trim()[0] || '?').toUpperCase(); }
function hue(id) { let h = 0; for (const ch of String(id)) h = (h * 31 + ch.charCodeAt(0)) % 360; return h; }

// Tab "Paspoort": je score, werelddelen, stempels (prestaties) en bezochte landen.
import { D, CONTINENTS, loadCities, contsOf } from './data.js';
import { state, setSetting } from './store.js';
import { computeStats, achievements, pctText, modeLabel as labelOf } from './stats.js';
import { drawStaticWorld } from './map.js';
import { icon, esc, nf, ICONS } from './ui.js';

export function renderPassport(root, { onCountry, onShare }) {
  if (!D.cities && Object.keys(state.cities).length) loadCities().then(() => renderPassport(root, { onCountry, onShare }));
  const s = computeStats();
  const ach = achievements(s);
  const done = ach.filter(a => a.done).length;
  const modeLabel = labelOf(s.mode);
  const name = state.settings.name.trim();
  const mrz = `P<SEEN<<${(name || 'REIZIGER').toUpperCase().replace(/[^A-Z]/g, '<')}`.padEnd(44, '<').slice(0, 44);
  const mrz2 = `${String(s.allCount).padStart(3, '0')}<${String(s.continents)}<${String(s.airports).padStart(4, '0')}<${String(s.cities).padStart(4, '0')}<${new Date().getFullYear()}`.padEnd(44, '<');

  root.innerHTML = `
    <header class="page-head"><h1>Paspoort</h1>
      <button class="btn primary small" data-a="share">${icon('share', 18)} Delen</button></header>

    <article class="pp-card">
      <div class="pp-top"><span>Paspoort · Passport</span><span>${esc(name || '')}</span></div>
      <div class="pp-main">
        <button class="pp-big" data-a="cycle" aria-label="Wissel telling">
          <b>${s.count}</b><span>/ ${s.total}</span>
          <small>${modeLabel} bezocht ${icon('chevron', 12)}</small>
        </button>
        ${ring(s.pct)}
      </div>
      <canvas class="pp-map" aria-label="Wereldkaart met je bezochte landen"></canvas>
      <div class="pp-mrz" aria-hidden="true">${esc(mrz)}<br>${esc(mrz2)}</div>
    </article>

    <div class="tiles">
      ${tile('Landen', s.allCount, s.lived ? `${s.lived} gewoond` : `van ${D.countries.length}`)}
      ${tile('Continenten', s.continents, 'van 7')}
      ${tile('Wereld', pctText(s.areaPct), 'van het land')}
      ${tile('Steden', s.cities, 'bezocht')}
      ${tile('Hoofdsteden', s.capitals ?? '–', `van ${s.unTotal}`)}
      ${tile('Vliegvelden', s.airports, 'geland')}
      ${tile('Reizen', s.trips, s.upcoming ? `+${s.upcoming} gepland` : (s.years ? `in ${s.years} jaar` : 'vastgelegd'))}
      ${tile('Reisdagen', nf(s.days), 'onderweg')}
      ${tile('Wensen', s.wish, 'nog te gaan')}
    </div>

    <section class="card">
      <h2>Werelddelen</h2>
      <ul class="cont-list">${CONTINENTS.map(k => {
        const p = s.perContinent[k.id];
        const t = k.id === 'AN' ? null : p.t;
        const pct = t ? p.v / t : (p.any ? 1 : 0);
        return `<li><span class="cont-name">${k.n}</span>
          <span class="bar"><i style="width:${Math.round(pct * 100)}%"></i></span>
          <span class="cont-num">${t ? `${p.v}/${t}` : (p.any ? 'bezocht' : '–')}</span></li>`;
      }).join('')}</ul>
    </section>

    <section class="card">
      <div class="sec-head"><h2>Stempels</h2><span class="count">${done} / ${ach.length}</span></div>
      ${[...new Set(ach.map(a => a.g))].map(g => `<h3 class="group">${g}</h3>
        <div class="stamps">${ach.filter(a => a.g === g).map(stamp).join('')}</div>`).join('')}
    </section>

    <section class="card">
      <h2>Bezochte landen</h2>
      ${s.visited.length ? CONTINENTS.map(k => {
        const list = s.visited.filter(c => contsOf(c).includes(k.id));
        if (!list.length) return '';
        return `<h3 class="group">${k.n} <span class="muted">${list.length}</span></h3><div class="flag-chips">
          ${list.map(c => `<button class="flag-chip" data-cc="${c.id}"><span>${c.f}</span>${esc(c.n)}</button>`).join('')}</div>`;
      }).join('') : `<p class="muted">Nog geen landen. Ga naar de kaart en tik op een land om je eerste stempel te zetten.</p>`}
    </section>`;

  root.onclick = e => {
    const b = e.target.closest('[data-a], [data-cc]');
    if (!b) return;
    if (b.dataset.cc) return onCountry(b.dataset.cc);
    if (b.dataset.a === 'share') return onShare();
    if (b.dataset.a === 'cycle') return setSetting('count', state.settings.count === 'all' ? 'un' : 'all');
  };

  const cv = root.querySelector('.pp-map');
  requestAnimationFrame(() => {
    const w = cv.clientWidth, h = Math.round(w * 0.5), dpr = Math.min(devicePixelRatio || 1, 2.5);
    cv.style.height = h + 'px';
    cv.width = w * dpr; cv.height = h * dpr;
    const ctx = cv.getContext('2d');
    ctx.scale(dpr, dpr);
    // vaste kleuren: de paspoortkaart is in beide thema's donkergroen
    drawStaticWorld(ctx, 0, 0, w, h, {
      land: 'rgba(255,255,255,0.16)', visited: '#7FE3C8', wish: '#FFB08A', home: '#C3D0FF', lived: '#F2C45A', border: 'rgba(10,51,64,0.55)',
    });
  });
}

const tile = (label, value, sub) => `<div class="tile"><b>${value}</b><span>${label}</span><small>${sub}</small></div>`;

function ring(p) {
  const r = 26, c = 2 * Math.PI * r;
  return `<div class="pp-ring"><svg viewBox="0 0 64 64" width="72" height="72">
    <circle cx="32" cy="32" r="${r}" class="track"/>
    <circle cx="32" cy="32" r="${r}" class="fill" stroke-dasharray="${(p * c).toFixed(1)} ${c.toFixed(1)}" transform="rotate(-90 32 32)"/>
    </svg><span>${pctText(p)}</span></div>`;
}

// Stempel als SVG: tekst in een boog, icoon in het midden, licht scheef als een echte stempel.
function stamp(a) {
  let h = 0; for (const ch of a.id) h = (h * 31 + ch.charCodeAt(0)) | 0;
  const rot = a.done ? ((Math.abs(h) % 17) - 8) : 0;
  const pr = a.goal ? a.cur / a.goal : 0;
  const C = 2 * Math.PI * 46;
  const id = 'arc-' + a.id;
  const title = a.t.toUpperCase();
  return `<div class="stamp ${a.done ? 'done' : ''} ink${a.ink}" title="${esc(a.d)}">
    <svg viewBox="0 0 100 100" style="transform:rotate(${rot}deg)" aria-hidden="true">
      <defs><path id="${id}" d="M 19 52 A 31 31 0 0 1 81 52"/></defs>
      <circle cx="50" cy="50" r="46" class="o"/>
      ${a.done ? '' : `<circle cx="50" cy="50" r="46" class="prog" stroke-dasharray="${(pr * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/>`}
      <circle cx="50" cy="50" r="39" class="i"/>
      <text class="arc"><textPath href="#${id}" startOffset="50%" text-anchor="middle" textLength="${Math.min(88, title.length * 6.4)}" lengthAdjust="spacingAndGlyphs">${esc(title)}</textPath></text>
      <g transform="translate(37 42) scale(1.08)" class="g"><path d="${ICONS[a.icon] || ICONS.stamp}"/></g>
      <text x="50" y="80" class="foot">${a.done ? '★ ★ ★' : `${a.cur}/${a.goal}`}</text>
    </svg>
    <b>${esc(a.t)}</b><small>${esc(a.d)}</small></div>`;
}

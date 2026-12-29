// Snel landen afvinken: één lijst met alle landen, filter per werelddeel en zoeken.
// Handig als je net begint en in één keer al je landen wilt aanvinken.
import { D, CONTINENTS, norm, contsOf } from './data.js';
import * as S from './store.js';
import { icon, esc, html, haptic, $ } from './ui.js';

let cont = 'all';

export function openQuickAdd() {
  let q = '';
  const el = html(`<div class="modal-back"><div class="modal qa-modal" role="dialog" aria-modal="true" aria-label="Landen afvinken">
    <header class="qa-head"><div><h3>Landen afvinken</h3><p class="muted small qa-count"></p></div>
      <button class="btn primary small" data-a="close">Klaar</button></header>
    <input class="mini-search qa-q" type="search" placeholder="Zoek een land" autocomplete="off">
    <div class="qa-conts">${[['all', 'Alle'], ...CONTINENTS.map(k => [k.id, k.n])].map(([id, n]) =>
      `<button class="qa-chip ${cont === id ? 'on' : ''}" data-c="${id}">${n}</button>`).join('')}</div>
    <ul class="check-list qa-list"></ul></div></div>`);
  const list = el.querySelector('.qa-list');
  const count = el.querySelector('.qa-count');

  const draw = () => {
    const n = norm(q);
    const rows = D.countries.filter(c => (cont === 'all' || contsOf(c).includes(cont)) && (!n || norm(c.n).includes(n) || norm(c.e || '').includes(n)));
    list.innerHTML = rows.map(c => `<li><label><input type="checkbox" data-cc="${c.id}" ${S.isVisited(c.id) ? 'checked' : ''}>
      <span class="box">${icon('check', 14)}</span><span class="qa-flag">${c.f}</span>
      <span class="cl-text">${esc(c.n)}${c.u || c.s || c.id === 'VA' || c.id === 'PS' ? '' : ' <em>gebied</em>'}</span></label></li>`).join('')
      || '<li class="muted small qa-none">Geen land gevonden.</li>';
    updateCount();
  };
  const updateCount = () => {
    const v = D.countries.filter(c => S.isVisited(c.id)).length;
    count.textContent = `${v} ${v === 1 ? 'land' : 'landen'} bezocht`;
  };

  const close = () => { el.classList.remove('show'); setTimeout(() => el.remove(), 200); };
  el.addEventListener('click', e => {
    if (e.target === el || e.target.closest('[data-a="close"]')) return close();
    const chip = e.target.closest('[data-c]');
    if (chip) {
      cont = chip.dataset.c;
      for (const b of el.querySelectorAll('.qa-chip')) b.classList.toggle('on', b === chip);
      list.scrollTop = 0;
      draw();
    }
  });
  el.addEventListener('change', e => {
    const cc = e.target.dataset.cc;
    if (!cc) return;
    S.setVisited(cc, e.target.checked);
    if (e.target.checked) haptic(10);
    updateCount();
  });
  el.querySelector('.qa-q').addEventListener('input', e => { q = e.target.value; draw(); });

  $('#modal-root').append(el);
  draw();
  requestAnimationFrame(() => el.classList.add('show'));
}

// Kleine UI-hulpjes: iconen, elementen maken, meldingen en dialogen.

const P = {
  map: 'M3 6.5 9 4l6 2.5L21 4v13.5L15 20l-6-2.5L3 20z M9 4v13.5 M15 6.5V20',
  passport: 'M6 3h11a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6z M12 8a3.2 3.2 0 1 0 0 6.4A3.2 3.2 0 0 0 12 8z M8.8 11.2h6.4 M12 8c-1 1-1 5.4 0 6.4 M12 8c1 1 1 5.4 0 6.4 M9.5 17.5h5',
  route: 'M6 19a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M18 9a2 2 0 1 0 0-4 2 2 0 0 0 0 4z M8 17h7.5a3 3 0 0 0 0-6h-7a3 3 0 0 1 0-6H16',
  more: 'M4 7h9 M17 7h3 M4 17h3 M11 17h9 M15 5v4 M9 15v4',
  search: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14z M20 20l-4-4',
  x: 'M6 6l12 12 M18 6 6 18',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  star: 'M12 3.5l2.6 5.3 5.9.9-4.3 4.1 1 5.8-5.2-2.7-5.2 2.7 1-5.8-4.3-4.1 5.9-.9z',
  heart: 'M12 20s-7.5-4.4-7.5-10A4.3 4.3 0 0 1 12 7.4 4.3 4.3 0 0 1 19.5 10c0 5.6-7.5 10-7.5 10z',
  home: 'M4 11l8-6.5 8 6.5 M6 9.5V20h12V9.5 M10 20v-5h4v5',
  plus: 'M12 5v14 M5 12h14',
  share: 'M12 4v11 M7.5 8.5 12 4l4.5 4.5 M5 13v5.5A1.5 1.5 0 0 0 6.5 20h11a1.5 1.5 0 0 0 1.5-1.5V13',
  download: 'M12 4v11 M7.5 10.5 12 15l4.5-4.5 M5 19h14',
  upload: 'M12 15V4 M7.5 8.5 12 4l4.5 4.5 M5 19h14',
  trash: 'M5 7h14 M10 7V5h4v2 M7 7l1 13h8l1-13 M10.5 11v5.5 M13.5 11v5.5',
  globe: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M3 12h18 M12 3c-3 3-3 15 0 18 M12 3c3 3 3 15 0 18',
  flat: 'M3 5h18v14H3z M3 12h18 M9 5c-1.5 2-1.5 12 0 14 M15 5c1.5 2 1.5 12 0 14',
  pin: 'M12 21s-6.5-6-6.5-11a6.5 6.5 0 0 1 13 0c0 5-6.5 11-6.5 11z M12 12.2a2.2 2.2 0 1 0 0-4.4 2.2 2.2 0 0 0 0 4.4z',
  city: 'M3 21h18 M5 21V9l5-3v15 M10 21V4l6 3v14 M16 21v-9h3.5v9 M7 12h1 M7 15h1 M12.5 9h1 M12.5 12h1 M12.5 15h1',
  mountain: 'M3 19l6.5-11 4 6.5 2.5-3.5L21 19z M8 12.5l1.5 1.5L11 12',
  flag: 'M6 21V4 M6 4.5c4-2 6 2 12 0v8c-6 2-8-2-12 0',
  plane: 'M10.5 20l1.5-6.5L5 11V9l7.5 1.5L15 4h2l-1 7 4.5 1.5V14L16 13.5 14.5 20z',
  compass: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M15.5 8.5l-2 5-5 2 2-5z',
  backpack: 'M7 9a5 5 0 0 1 10 0v11H7z M9.5 5V3.5h5V5 M7 13h10 M10 13v3h4v-3',
  crown: 'M4 18h16 M4.5 15.5 3.5 7l5 4L12 5l3.5 6 5-4-1 8.5z',
  trophy: 'M8 4h8v5a4 4 0 0 1-8 0z M8 6H5a3 3 0 0 0 3 4 M16 6h3a3 3 0 0 1-3 4 M12 13v4 M8.5 20h7 M9.5 17h5',
  ship: 'M4 15l1.5 4.5h13L20 15z M6 15V10h12v5 M12 10V4 M12 4l5 3.5h-5',
  penguin: 'M12 3.5c-3 0-4.5 3-4.5 6.5 0 4 1 6.5 1 8.5s-1 2-1 2.5h9c0-.5-1-.5-1-2.5s1-4.5 1-8.5c0-3.5-1.5-6.5-4.5-6.5z M10.5 8h.01 M13.5 8h.01 M11 10.5h2l-1 1.2z M9.5 13c-1 1-1 4 0 5 M14.5 13c1 1 1 4 0 5',
  suitcase: 'M4 8h16v11H4z M9 8V5.5h6V8 M8 8v11 M16 8v11',
  calendar: 'M4 6h16v14H4z M4 10h16 M8.5 4v4 M15.5 4v4 M8 14h2 M12 14h2 M8 17h2',
  pie: 'M12 3v9h9 M20.5 14.5A9 9 0 1 1 9.5 3.4',
  stamp: 'M9 12h6 M10 12V8.5a2 2 0 1 1 4 0V12 M5 15h14v3H5z M7 21h10',
  layers: 'M12 4l9 5-9 5-9-5z M3 14l9 5 9-5',
  edit: 'M4 20h4l11-11-4-4L4 16z M13.5 6.5l4 4',
  chevron: 'M9 6l6 6-6 6',
  note: 'M5 4h14v16H5z M8.5 9h7 M8.5 12.5h7 M8.5 16h4',
  sun: 'M12 16.5a4.5 4.5 0 1 0 0-9 4.5 4.5 0 0 0 0 9z M12 2.5v2 M12 19.5v2 M2.5 12h2 M19.5 12h2 M5.3 5.3l1.4 1.4 M17.3 17.3l1.4 1.4 M5.3 18.7l1.4-1.4 M17.3 6.7l1.4-1.4',
  info: 'M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 11v6 M12 7.5h.01',
  train: 'M7 4h10a2 2 0 0 1 2 2v9a3 3 0 0 1-3 3H8a3 3 0 0 1-3-3V6a2 2 0 0 1 2-2z M5 11h14 M9 15h.01 M15 15h.01 M8 18l-2 3 M16 18l2 3',
  car: 'M5 16V12l2-5h10l2 5v4z M3 16h18v2H3z M7.5 16v3 M16.5 16v3 M8 13.5h.01 M16 13.5h.01 M7 12h10',
  bus: 'M6 4h12a1 1 0 0 1 1 1v12H5V5a1 1 0 0 1 1-1z M5 11h14 M8 17v3 M16 17v3 M8.5 14h.01 M15.5 14h.01',
  bike: 'M6 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M18 18a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M6 15l4-7h5l3 7 M9 8h3 M12 15l2.5-7',
  dots: 'M6 12h.01 M12 12h.01 M18 12h.01',
  users: 'M15 19v-1.5a3.5 3.5 0 0 0-3.5-3.5h-5A3.5 3.5 0 0 0 3 17.5V19 M9 11a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7z M21 19v-1.5a3.5 3.5 0 0 0-2.6-3.4 M15.5 4.2a3.5 3.5 0 0 1 0 6.6',
};

export const TRANSPORT = [
  ['plane', 'Vliegtuig'], ['train', 'Trein'], ['car', 'Auto'], ['bus', 'Bus'], ['ship', 'Boot'], ['bike', 'Fiets'], ['dots', 'Anders'],
];
export const TRANSPORT_NAME = Object.fromEntries(TRANSPORT);
export const ICONS = P;

export function icon(name, size = 22, extra = '') {
  return `<svg class="ic ${extra}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${P[name] || ''}"/></svg>`;
}

export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export function html(str) {
  const t = document.createElement('template');
  t.innerHTML = str.trim();
  return t.content.firstElementChild;
}

// ---- melding onderin, met optionele actie (bv. "Ongedaan maken") ----
let toastTimer = 0;
export function toast(msg, action) {
  const el = $('#toast');
  el.innerHTML = `<span>${esc(msg)}</span>` + (action ? `<button>${esc(action.label)}</button>` : '');
  if (action) el.querySelector('button').onclick = () => { el.classList.remove('show'); action.run(); };
  el.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => el.classList.remove('show'), action ? (action.ms || 4000) : 2200);
}

// ---- dialoog ----
export function dialog({ title, body = '', ok = 'Oké', cancel = 'Annuleren', danger = false, content }) {
  return new Promise(resolve => {
    const root = $('#modal-root');
    const el = html(`<div class="modal-back"><div class="modal" role="dialog" aria-modal="true">
      <h3>${esc(title)}</h3>${body ? `<p>${esc(body)}</p>` : ''}<div class="modal-content"></div>
      <div class="modal-actions">${cancel ? `<button class="btn ghost" data-r="0">${esc(cancel)}</button>` : ''}
      <button class="btn ${danger ? 'danger' : 'primary'}" data-r="1">${esc(ok)}</button></div></div></div>`);
    if (content) el.querySelector('.modal-content').append(content);
    const close = r => { el.classList.remove('show'); setTimeout(() => el.remove(), 180); resolve(r); };
    el.addEventListener('click', e => {
      if (e.target === el) close(false);
      const b = e.target.closest('[data-r]');
      if (b) close(b.dataset.r === '1');
    });
    root.append(el);
    requestAnimationFrame(() => el.classList.add('show'));
  });
}

export function haptic(ms = 12) { try { navigator.vibrate && navigator.vibrate(ms); } catch { /* geen trilfunctie */ } }

const MONTHS = ['jan', 'feb', 'mrt', 'apr', 'mei', 'jun', 'jul', 'aug', 'sep', 'okt', 'nov', 'dec'];
// Datums: 'JJJJ-MM-DD' (nieuw) of 'JJJJ-MM' (oudere reizen)
export function fmtMonth(d) {
  if (!d) return '';
  const [y, m, day] = d.split('-');
  return [day && +day, m && MONTHS[+m - 1], y].filter(Boolean).join(' ');
}
export function fmtRange(from, to) {
  if (!from) return 'Datum onbekend';
  if (!to || to === from) return fmtMonth(from);
  const [y1, m1, d1] = from.split('-'), [y2, m2, d2] = to.split('-');
  if (y1 === y2 && m1 === m2 && d1 && d2) return `${+d1}–${+d2} ${MONTHS[+m1 - 1]} ${y1}`;
  if (y1 === y2) return `${fmtMonth(from).replace(' ' + y1, '')} – ${fmtMonth(to)}`;
  return `${fmtMonth(from)} – ${fmtMonth(to)}`;
}
// aantal dagen (incl. begin- en einddag); null als het niet te zeggen is
export function tripDays(t) {
  if (!t.from || t.from.length < 10) return null;
  const end = t.to && t.to.length >= 10 ? t.to : t.from;
  return Math.round((Date.parse(end) - Date.parse(t.from)) / 864e5) + 1;
}
export const today = () => {
  const d = new Date(), p = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};
export const nf = n => n.toLocaleString('nl-NL');

// Deelkaart: een mooie afbeelding van je reiskaart voor WhatsApp, Instagram enz.
import { D, CONTINENTS } from './data.js';
import { state } from './store.js';
import { computeStats, pctText, modeLabel } from './stats.js';
import { drawStaticWorld } from './map.js';
import { html, icon, toast, $ } from './ui.js';

const W = 1080, H = 1350;
const COL = {
  bg1: '#0E1A24', bg2: '#132B30', ink: '#F4EFE6', ink2: '#9FB3B8', land: '#2A3B47', visited: '#3CCBA8',
  wish: '#FF8B5E', home: '#8FA8FF', border: '#0E1A24', line: 'rgba(244,239,230,0.14)',
};

export async function makeShareImage() {
  try { await document.fonts.load('700 100px Fraunces'); } catch { /* standaardletter */ }
  const s = computeStats();
  const cv = document.createElement('canvas');
  cv.width = W; cv.height = H;
  const ctx = cv.getContext('2d');

  const g = ctx.createLinearGradient(0, 0, W, H);
  g.addColorStop(0, COL.bg1); g.addColorStop(1, COL.bg2);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, H);
  // zachte gloed
  const r = ctx.createRadialGradient(W * 0.85, 120, 0, W * 0.85, 120, 600);
  r.addColorStop(0, 'rgba(60,203,168,0.20)'); r.addColorStop(1, 'rgba(60,203,168,0)');
  ctx.fillStyle = r; ctx.fillRect(0, 0, W, H);

  const P = 80;
  // logo (het app-icoon zelf)
  try {
    const img = new Image(); img.src = 'icons/icon-192.png'; await img.decode();
    ctx.save(); roundRect(ctx, P, 78, 46, 46, 11); ctx.clip(); ctx.drawImage(img, P, 78, 46, 46); ctx.restore();
  } catch { /* zonder logo */ }
  ctx.fillStyle = COL.ink; ctx.font = '700 34px Fraunces, Georgia, serif'; ctx.textBaseline = 'middle';
  ctx.fillText('Seen', P + 62, 101);
  ctx.fillStyle = COL.ink2; ctx.font = '500 26px system-ui, sans-serif'; ctx.textAlign = 'right';
  ctx.fillText(new Date().toLocaleDateString('nl-NL', { month: 'long', year: 'numeric' }), W - P, 101);
  ctx.textAlign = 'left';

  const name = state.settings.name.trim();
  ctx.fillStyle = COL.ink2; ctx.font = '600 30px system-ui, sans-serif'; ctx.textBaseline = 'alphabetic';
  ctx.fillText(name ? `De reiskaart van ${name}` : 'Mijn reiskaart', P, 225);

  ctx.fillStyle = COL.ink; ctx.font = '800 210px Fraunces, Georgia, serif';
  const big = String(s.allCount);
  ctx.fillText(big, P - 8, 420);
  const bw = ctx.measureText(big).width;
  ctx.font = '700 46px Fraunces, Georgia, serif';
  ctx.fillText(s.allCount === 1 ? 'land' : 'landen', P + bw + 22, 350);
  ctx.fillStyle = COL.ink2; ctx.font = '500 32px system-ui, sans-serif';
  ctx.fillText('bezocht', P + bw + 24, 400);

  // kaart
  drawStaticWorld(ctx, P - 20, 470, W - 2 * P + 40, 470, COL);

  // voortgangsbalk wereld
  const by = 990;
  ctx.fillStyle = COL.ink2; ctx.font = '600 26px system-ui, sans-serif';
  ctx.fillText(`${pctText(s.areaPct)} van het wereldoppervlak`, P, by);
  ctx.textAlign = 'right';
  ctx.fillText(`${s.count} van ${s.total} ${modeLabel(s.mode)}`, W - P, by);
  ctx.textAlign = 'left';
  roundRect(ctx, P, by + 22, W - 2 * P, 14, 7); ctx.fillStyle = COL.line; ctx.fill();
  roundRect(ctx, P, by + 22, Math.max(14, (W - 2 * P) * s.pct), 14, 7); ctx.fillStyle = COL.visited; ctx.fill();

  // vier cijfers
  const boxes = [
    [s.continents + '/7', 'continenten'], [String(s.cities), s.cities === 1 ? 'stad' : 'steden'],
    [String(s.airports), s.airports === 1 ? 'vliegveld' : 'vliegvelden'], [String(s.trips), s.trips === 1 ? 'reis' : 'reizen'],
  ];
  const gap = 20, bwid = (W - 2 * P - gap * 3) / 4, top = 1080;
  boxes.forEach(([v, l], i) => {
    const x = P + i * (bwid + gap);
    roundRect(ctx, x, top, bwid, 150, 26); ctx.fillStyle = 'rgba(244,239,230,0.06)'; ctx.fill();
    ctx.strokeStyle = COL.line; ctx.lineWidth = 2; ctx.stroke();
    ctx.fillStyle = COL.ink; ctx.font = '700 58px Fraunces, Georgia, serif'; ctx.textAlign = 'center';
    ctx.fillText(v, x + bwid / 2, top + 82);
    ctx.fillStyle = COL.ink2; ctx.font = '600 24px system-ui, sans-serif';
    ctx.fillText(l, x + bwid / 2, top + 122);
    ctx.textAlign = 'left';
  });

  // continentstippen onderaan
  ctx.font = '600 22px system-ui, sans-serif';
  let cx = P;
  for (const k of CONTINENTS) {
    const on = s.perContinent[k.id].any > 0;
    ctx.beginPath(); ctx.arc(cx + 8, 1286, 8, 0, 7);
    ctx.fillStyle = on ? COL.visited : COL.line; ctx.fill();
    ctx.fillStyle = on ? COL.ink : COL.ink2;
    ctx.fillText(k.n, cx + 24, 1294);
    cx += 24 + ctx.measureText(k.n).width + 26;
  }

  return new Promise(res => cv.toBlob(b => res(b), 'image/png'));
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
export async function openShare() {
  toast('Deelkaart maken…');
  const blob = await makeShareImage();
  const url = URL.createObjectURL(blob);
  const file = new File([blob], 'seen-reiskaart.png', { type: 'image/png' });
  const canShare = navigator.canShare && navigator.canShare({ files: [file] });
  const el = html(`<div class="modal-back share-back"><div class="modal share-modal">
    <img src="${url}" alt="Je deelkaart">
    <div class="modal-actions">
      <button class="btn ghost" data-a="close">Sluiten</button>
      <a class="btn ghost" href="${url}" download="seen-reiskaart.png">${icon('download', 18)} Opslaan</a>
      ${canShare ? `<button class="btn primary" data-a="share">${icon('share', 18)} Delen</button>` : ''}
    </div></div></div>`);
  const close = () => { el.classList.remove('show'); setTimeout(() => { el.remove(); URL.revokeObjectURL(url); }, 200); };
  el.addEventListener('click', async e => {
    if (e.target === el || e.target.closest('[data-a="close"]')) return close();
    if (e.target.closest('[data-a="share"]')) {
      try { await navigator.share({ files: [file], title: 'Mijn reiskaart' }); }
      catch (err) { if (err.name !== 'AbortError') toast('Delen lukte niet — gebruik Opslaan'); }
    }
  });
  $('#toast').classList.remove('show');
  $('#modal-root').append(el);
  requestAnimationFrame(() => el.classList.add('show'));
}

// Tab "Meer": weergave, back-up en info.
import * as S from './store.js';
import { icon, esc, dialog, toast } from './ui.js';
import { MAP_THEMES } from './themes.js';
import { D } from './data.js';
import { unList } from './stats.js';

export const APP_VERSION = '1.4.1';
let installEvent = null;
addEventListener('beforeinstallprompt', e => { e.preventDefault(); installEvent = e; });
const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone;

export function renderMore(root) {
  const st = S.state.settings;
  const seg = (key, opts) => `<div class="seg">${opts.map(([v, l]) =>
    `<button class="${(st[key] ?? '') === v ? 'on' : ''}" data-set="${key}" data-v="${v}">${l}</button>`).join('')}</div>`;
  const last = st.lastBackup ? new Date(st.lastBackup).toLocaleDateString('nl-NL', { day: 'numeric', month: 'long', year: 'numeric' }) : null;

  root.innerHTML = `
    <header class="page-head"><h1>Meer</h1></header>

    ${standalone() ? '' : `<section class="card install">
      <div class="install-ic">${icon('download', 26)}</div>
      <div><h2>Zet Seen op je startscherm</h2>
      <p class="muted">Dan opent hij als echte app, zonder adresbalk, en werkt hij ook zonder internet.</p>
      ${installEvent ? `<button class="btn primary" data-a="install">Installeren</button>`
        : `<p class="small">Chrome: tik op <b>⋮</b> rechtsboven → <b>App installeren</b> of <b>Toevoegen aan startscherm</b>.</p>`}</div>
    </section>`}

    <section class="card">
      <h2>Weergave</h2>
      <div class="set-row"><span>Thema</span>${seg('theme', [['auto', 'Auto'], ['light', 'Licht'], ['dark', 'Donker']])}</div>

      <h3 class="group">Kaartthema</h3>
      <div class="themes">${MAP_THEMES.map(t => {
        const sw = t.id === 'auto' ? ['var(--map-sea)', 'var(--map-land)', 'var(--visited)', 'var(--wish)', 'var(--home)']
          : [t.sea, t.land, t.visited, t.wish, t.home];
        return `<button class="theme-opt ${(st.mapTheme || 'auto') === t.id ? 'on' : ''}" data-set="mapTheme" data-v="${t.id}">
          <div class="theme-sw">${sw.map(c => `<i style="background:${c}"></i>`).join('')}</div>
          <span>${t.n}${(st.mapTheme || 'auto') === t.id ? icon('check', 16) : ''}</span></button>`;
      }).join('')}</div>
      <div class="set-row"><span>Kaart bij opstarten</span>${seg('view', [['flat', 'Plat'], ['globe', 'Wereldbol']])}</div>
      <label class="set-field"><span>Je naam <span class="muted">(voor je paspoort en deelkaart)</span></span>
        <input id="set-name" type="text" maxlength="30" value="${esc(st.name)}" placeholder="Optioneel"></label>
    </section>

    <section class="card">
      <h2>Landen tellen</h2>
      <div class="seg wide">${[['un', `VN-landen (${unList().length})`], ['all', `Alles (${D.countries.length})`]].map(([v, l]) =>
        `<button class="${st.count === v ? 'on' : ''}" data-set="count" data-v="${v}">${l}</button>`).join('')}</div>
      <p class="muted small">VN-landen: de 193 lidstaten plus Vaticaanstad en Palestina, net als in been.
      Alles: ook gebieden als Groenland, Taiwan, Aruba en Kosovo.</p>
      <div class="set-row"><span>Verenigd Koninkrijk</span>${seg('ukParts', [['', 'Eén land'], ['1', '4 landen']])}</div>
      <p class="muted small">4 landen: Engeland, Schotland, Wales en Noord-Ierland tellen apart (zoals je in been had). De app start dan even opnieuw.</p>
      <p class="muted small">Landen op twee continenten tellen zoals in been: Rusland en Turkije bij Europa én Azië, Georgië en Cyprus bij Europa,
      Azerbeidzjan en Kazachstan bij Azië, Egypte bij Afrika.</p>
    </section>

    <section class="card">
      <h2>Je gegevens</h2>
      <p class="muted small">Alles staat alleen op deze telefoon: geen account, geen reclame, niets wordt verstuurd.
      Maak af en toe een back-up, bijvoorbeeld als je een nieuwe telefoon krijgt.</p>
      <div class="list-btns">
        <button class="list-btn" data-a="backup">${icon('download', 20)}<span><b>Back-up maken</b><small>${last ? `Laatste: ${last}` : 'Nog nooit gemaakt'}</small></span></button>
        <label class="list-btn">${icon('upload', 20)}<span><b>Back-up terugzetten</b><small>Kies een eerder bewaard bestand</small></span>
          <input type="file" accept="application/json,.json" id="restore" hidden></label>
        <button class="list-btn danger" data-a="reset">${icon('trash', 20)}<span><b>Alles wissen</b><small>Begin opnieuw met een lege kaart</small></span></button>
      </div>
    </section>

    <section class="card about">
      <h2>Over Seen</h2>
      <p class="muted small">Versie ${APP_VERSION}. Je eigen reiskaart: landen en steden afvinken, reizen bijhouden en stempels verdienen.</p>
      <p class="muted small">Kaartdata: <a href="https://www.naturalearthdata.com" target="_blank" rel="noopener">Natural Earth</a> (publiek domein).
      Landeninfo: <a href="https://github.com/mledoze/countries" target="_blank" rel="noopener">mledoze/countries</a> (ODbL).
      Steden: <a href="https://www.geonames.org" target="_blank" rel="noopener">GeoNames</a> (CC BY 4.0).
      Vliegvelden: <a href="https://ourairports.com" target="_blank" rel="noopener">OurAirports</a> (publiek domein).
      Grenzen volgen Natural Earth en zeggen niets over politieke standpunten.</p>
    </section>`;

  root.onclick = async e => {
    const s = e.target.closest('[data-set]');
    if (s) {
      if (s.dataset.set === 'ukParts') {
        if ((st.ukParts || '') === s.dataset.v) return;
        S.setSetting('ukParts', s.dataset.v);
        toast('Even opnieuw starten…');
        return setTimeout(() => location.reload(), 500);
      }
      S.setSetting(s.dataset.set, s.dataset.v); return renderMore(root);
    }
    const b = e.target.closest('[data-a]');
    if (!b) return;
    if (b.dataset.a === 'install' && installEvent) {
      installEvent.prompt();
      await installEvent.userChoice.catch(() => null);
      installEvent = null; return renderMore(root);
    }
    if (b.dataset.a === 'backup') return backup(root);
    if (b.dataset.a === 'reset') {
      const ok = await dialog({ title: 'Alles wissen?', body: 'Al je landen, steden, reizen en notities worden gewist. Dit kun je niet ongedaan maken, tenzij je een back-up hebt.', ok: 'Alles wissen', danger: true });
      if (ok) { S.resetAll(); toast('Alles gewist'); renderMore(root); }
    }
  };
  root.querySelector('#set-name').addEventListener('change', e => S.setSetting('name', e.target.value.trim()));
  root.querySelector('#restore').addEventListener('change', async e => {
    const f = e.target.files[0];
    e.target.value = '';
    if (!f) return;
    try {
      const text = await f.text();
      const ok = await dialog({ title: 'Back-up terugzetten?', body: 'Wat nu in de app staat wordt vervangen door de back-up.', ok: 'Terugzetten' });
      if (!ok) return;
      S.importData(text);
      // opnieuw starten: dan wordt ook een oudere back-up omgezet (VK als 1 of 4 landen)
      toast('Back-up teruggezet, even opnieuw starten…');
      setTimeout(() => location.reload(), 700);
    } catch (err) {
      dialog({ title: 'Dat lukte niet', body: err.message || 'Het bestand is niet leesbaar.', cancel: null });
    }
  });
}

function backup(root) {
  const blob = new Blob([S.exportData()], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = `seen-backup-${new Date().toISOString().slice(0, 10)}.json`;
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  S.setSetting('lastBackup', Date.now());
  toast('Back-up opgeslagen in je Downloads');
  renderMore(root);
}

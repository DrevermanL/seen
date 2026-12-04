// Maakt logo-varianten met echte landvormen (uit data/world.topo.json).
// Gebruik: node tools/make_logo.cjs <map met node_modules (@resvg/resvg-js)> <uitvoermap>
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const root = path.join(__dirname, '..');
const d3 = require(path.join(root, 'vendor/d3.min.js'));
const topojson = require(path.join(root, 'vendor/topojson-client.min.js'));
const { Resvg } = createRequire(process.argv[2] + '/')('@resvg/resvg-js');
const out = process.argv[3];

const topo = JSON.parse(fs.readFileSync(path.join(root, 'data/world.topo.json'), 'utf8'));
const land = topojson.merge(topo, topo.objects.countries.geometries.filter(g => g.properties.id !== 'AQ'));
const landAll = topojson.merge(topo, topo.objects.countries.geometries);
const sphere = { type: 'Sphere' };

const CREAM = '#F4EFE6', CORAL = '#FF8B5E', DEEP = '#0B5F52', DARK = '#073F37';
const BG = `<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#13977D"/><stop offset="1" stop-color="#0A4547"/></linearGradient>`;
const EYE = 'M52 256 C 138 116, 374 116, 460 256 C 374 396, 138 396, 52 256 Z';

function globe(cx, cy, r, rot) {
  const p = d3.geoOrthographic().scale(r).translate([cx, cy]).rotate(rot).clipAngle(90).precision(0.3);
  const g = d3.geoPath(p).digits(1);
  return {
    land: g(landAll),
    grat: g(d3.geoGraticule().step([30, 30])()),
    pin: p([5, 52]),      // Nederland
  };
}

// 1: oog, iris = wereldbol met continenten (Europa/Afrika)
function v1() {
  const G = globe(256, 256, 100, [-12, -22]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${BG}
  <radialGradient id="shine" cx="0.35" cy="0.3" r="0.8"><stop offset="0" stop-color="#fff" stop-opacity="0.22"/>
  <stop offset="0.55" stop-color="#fff" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity="0.28"/></radialGradient></defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/><g id="art">
  <path d="${EYE}" fill="${CREAM}"/>
  <circle cx="256" cy="256" r="100" fill="${DEEP}"/>
  <path d="${G.grat}" fill="none" stroke="#2C8577" stroke-width="2"/>
  <path d="${G.land}" fill="#A6E4D2"/>
  <circle cx="256" cy="256" r="100" fill="url(#shine)"/>
  <circle cx="256" cy="256" r="100" fill="none" stroke="${DARK}" stroke-width="9"/>
  <circle cx="${G.pin[0].toFixed(1)}" cy="${G.pin[1].toFixed(1)}" r="13" fill="${CORAL}" stroke="${CREAM}" stroke-width="5"/>
  </g></svg>`;
}

// 2: oogomtrek, grote wereldbol als iris (meer wereld zichtbaar)
function v2() {
  const G = globe(256, 256, 118, [-12, -22]);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${BG}<clipPath id="eye"><path d="${EYE}"/></clipPath></defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/><g id="art">
  <path d="${EYE}" fill="${CREAM}"/>
  <g clip-path="url(#eye)">
    <circle cx="256" cy="256" r="118" fill="${DEEP}"/>
    <path d="${G.grat}" fill="none" stroke="#2C8577" stroke-width="2"/>
    <path d="${G.land}" fill="${CREAM}"/>
  </g>
  <path d="${EYE}" fill="none" stroke="${CREAM}" stroke-width="14" stroke-linejoin="round"/>
  <circle cx="${G.pin[0].toFixed(1)}" cy="${G.pin[1].toFixed(1)}" r="14" fill="${CORAL}" stroke="${CREAM}" stroke-width="5"/>
  </g></svg>`;
}

// 3: het oogwit is een wereldkaart, met een kleine iris/pupil in het midden
function v3() {
  const p = d3.geoNaturalEarth1().fitExtent([[40, 150], [472, 362]], land);
  const g = d3.geoPath(p).digits(1);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512"><defs>${BG}<clipPath id="eye"><path d="${EYE}"/></clipPath></defs>
  <rect width="512" height="512" rx="112" fill="url(#bg)"/><g id="art">
  <path d="${EYE}" fill="${CREAM}"/>
  <g clip-path="url(#eye)"><path d="${g(land)}" fill="#7FBFAF"/></g>
  <circle cx="256" cy="256" r="58" fill="${DEEP}" stroke="${CREAM}" stroke-width="8"/>
  <circle cx="256" cy="256" r="26" fill="${DARK}"/>
  <circle cx="276" cy="236" r="12" fill="${CORAL}"/>
  </g></svg>`;
}

const variants = { 1: v1(), 2: v2(), 3: v3() };
const inner = (s, k) => s.replace(/^<svg[^>]*>/, '').replace(/<\/svg>$/, '')
  .replace(/id="(bg|eye|shine)"/g, `id="$1${k}"`).replace(/url\(#(bg|eye|shine)\)/g, `url(#$1${k})`);
let sheet = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1560 760"><rect width="1560" height="760" fill="#F3EEE4"/>';
Object.entries(variants).forEach(([k, svg], i) => {
  fs.writeFileSync(path.join(out, `logo-${k}.svg`), svg);
  const x = 40 + i * 510;
  sheet += `<g transform="translate(${x} 40) scale(0.9)">${inner(svg, 'L' + k)}</g>`;
  sheet += `<g transform="translate(${x + 120} 540) scale(0.25)">${inner(svg, 'S' + k)}</g>`;
  sheet += `<text x="${x + 230}" y="740" font-family="Arial" font-size="40" font-weight="700" fill="#1B2430" text-anchor="middle">${k}</text>`;
});
sheet += '</svg>';
fs.writeFileSync(path.join(out, 'compare2.png'), new Resvg(sheet, { fitTo: { mode: 'width', value: 1560 } }).render().asPng());
// 'apply=N' als 3e argument: variant N wordt het app-icoon (daarna make_icons.mjs draaien).
// Gekozen door de gebruiker: variant 3 (wereldkaart als oogwit).
const apply = /^apply=(\d)$/.exec(process.argv[4] || '');
if (apply) fs.writeFileSync(path.join(root, 'icons/icon.svg'), variants[apply[1]]);
console.log('ok', Object.values(variants).map(s => s.length));

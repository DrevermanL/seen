// Maakt de PNG-iconen uit icons/icon.svg.  Gebruik: node tools/make_icons.mjs <pad-naar-@resvg/resvg-js>
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const require = createRequire(process.argv[2] + '/');
const { Resvg } = require('@resvg/resvg-js');
const svg = readFileSync(join(root, 'icons/icon.svg'), 'utf8');
// maskable: achtergrond tot in de hoeken (Android knipt zelf de vorm), tekening iets kleiner
// zodat hij binnen de veilige cirkel valt
const maskable = svg.replace('rx="112"', 'rx="0"')
  .replace('<g id="art">', '<g id="art" transform="translate(256 256) scale(0.84) translate(-256 -256)">');

const out = (src, size, name) => {
  const png = new Resvg(src, { fitTo: { mode: 'width', value: size } }).render().asPng();
  writeFileSync(join(root, 'icons', name), png);
  console.log(name, png.length, 'bytes');
};
out(svg, 192, 'icon-192.png');
out(svg, 512, 'icon-512.png');
out(maskable, 512, 'maskable-512.png');
out(maskable, 192, 'maskable-192.png');

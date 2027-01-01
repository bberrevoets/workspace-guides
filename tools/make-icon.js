// Makes media/icon.png (256 x 256) from media/icon.svg. The Marketplace takes a PNG only, never an SVG.
// Run: npm run icon
const fs = require('node:fs');
const path = require('node:path');
const { Resvg } = require('@resvg/resvg-js');

const media = path.join(__dirname, '..', 'media');
const svg = fs.readFileSync(path.join(media, 'icon.svg'), 'utf8');
const png = new Resvg(svg, { fitTo: { mode: 'width', value: 256 } }).render().asPng();
fs.writeFileSync(path.join(media, 'icon.png'), png);
console.log(`media/icon.png written: 256 x 256, ${png.length} bytes`);

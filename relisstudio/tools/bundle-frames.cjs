'use strict';
// Optional maintainer command. The emitted classic scripts load offline over file://.
const fs = require('node:fs');
const path = require('node:path');
const mappings = {
  r: 'R.webp', hr: 'HR.webp', sr: 'SR.webp', ssr: 'SSR.webp', ur: 'UR.webp',
  pie: 'Pie.webp', xross: 'Xcross.webp', infinity: 'Infinity.webp', logo: 'logo.webp'
};
const source = process.argv[2];
if (!source) throw Error('Usage: node tools/bundle-frames.cjs <folder containing the frame WebPs and logo.webp>');
const dest = path.join(__dirname, '..', 'assets', 'frames');
const assets = Object.entries(mappings).map(([id, name]) => {
  const data = fs.readFileSync(path.join(source, name));
  if (data.toString('ascii', 0, 4) !== 'RIFF' || data.toString('ascii', 8, 12) !== 'WEBP') throw Error(`${name} is not a WebP image.`);
  const value = `data:image/webp;base64,${data.toString('base64')}`;
  return [id, `// Generated offline asset wrapper for ${name}.\n(globalThis.RelisRaster ||= Object.create(null)).${id} = ${JSON.stringify(value)};\n`];
});
fs.mkdirSync(dest, { recursive: true });
for (const [id, script] of assets) fs.writeFileSync(path.join(dest, `${id}.js`), script);

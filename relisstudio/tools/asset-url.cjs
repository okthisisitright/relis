'use strict';
const fs = require('node:fs');
const path = require('node:path');
const types = { '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.svg': 'image/svg+xml',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf' };
const file = process.argv[2];
const type = file && types[path.extname(file).toLowerCase()];
if (!type) { console.error('Usage: node tools/asset-url.cjs <PNG|JPEG|WebP|SVG|WOFF|WOFF2|TTF|OTF>'); process.exitCode = 1; }
else process.stdout.write(`data:${type};base64,${fs.readFileSync(file).toString('base64')}\n`);

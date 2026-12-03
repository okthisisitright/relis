'use strict';
// Dev-only integration tests. No browser dependency ships with Studio.
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const os = require('node:os');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { extract } = require('../engine/png.js');

const root = path.resolve(__dirname, '..');
const reports = process.env.RELIS_EVIDENCE_DIR;
const config = { args: ['--disable-background-networking', '--disable-gpu'], ...(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {}) };
const baseURL = pathToFileURL(path.join(root, 'index.html')).href;
const violations = [];
const note = (message) => console.log(`✓ ${message}`);

async function loaded(context, url = baseURL) {
  const page = await context.newPage();
  page.setDefaultTimeout(8000);
  page.on('pageerror', (error) => violations.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') violations.push(message.text()); });
  page.on('request', (request) => { if (/^(?:https?|wss?):/i.test(request.url())) violations.push(`Unexpected request: ${request.url()}`); });
  await page.goto(url);
  await page.locator('#workspace[aria-busy=false]').waitFor();
  await page.locator('#proof').waitFor();
  await frame(page);
  return page;
}
const frame = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const getPixels = (page, points) => page.locator('#card').evaluate((canvas, coords) => coords.map(([x, y]) => [...canvas.getContext('2d').getImageData(x, y, 1, 1).data]), points);
async function shot(page, name, options = {}) {
  if (reports) { await frame(page); await page.screenshot({ path: path.join(reports, `${name}.png`), ...options }); }
}
async function download(page, id) {
  const available = page.waitForEvent('download');
  await page.locator(id).click();
  const received = await available;
  return { name: received.suggestedFilename(), buffer: await fs.readFile(await received.path()) };
}
async function fixture(page, type) {
  const data = await page.evaluate((type) => {
    const canvas = document.createElement('canvas'); canvas.width = 512; canvas.height = 392;
    const c = canvas.getContext('2d');
    c.fillStyle = 'rgb(27,197,75)'; c.fillRect(0, 0, 512, 392);
    c.clearRect(248, 187, 16, 18);
    return canvas.toDataURL(type).split(',')[1];
  }, type);
  return Buffer.from(data, 'base64');
}

async function fullFlow(context, page) {
  const el = (id) => page.locator(`#${id}`);
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  assert.equal(await el('field-name').inputValue(), 'Ash Meridian');
  assert(await page.evaluate(() => document.fonts.check('650 25px "Studio Sans"')));
  assert.equal(await el('card').evaluate((c) => `${c.width}×${c.height}`), '1500×2100');
  await shot(page, 'night');
  await el('theme').click(); assert.equal(await page.locator('html').getAttribute('data-theme'), 'paper');
  await shot(page, 'paper'); await el('theme').click();
  await el('zoom-in').click(); assert.equal(await el('zoom-fit').innerText(), '125%');
  await el('zoom-out').click(); assert.equal(await el('zoom-fit').innerText(), 'Fit');
  await el('zoom-out').click(); await el('zoom-fit').click(); assert.equal(await el('zoom-fit').innerText(), 'Fit');
  await el('guides').click(); assert.equal(await el('guides').getAttribute('aria-pressed'), 'false');
  await el('guides').click();
  let rect = await el('card').boundingBox();
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height * .37);
  await page.mouse.down(); await page.mouse.move(rect.x + rect.width / 2 + 36, rect.y + rect.height * .37 + 20, { steps: 6 }); await page.mouse.up();
  assert(Number(await el('art-x').inputValue()) > 100);
  await el('undo').click(); assert.equal(await el('art-x').inputValue(), '0');
  await el('redo').click(); assert(Number(await el('art-x').inputValue()) > 100);
  await el('reset-art').click(); assert.equal(await el('art-x').inputValue(), '0');
  await el('card').focus(); await page.keyboard.press('Shift+ArrowRight'); assert.equal(await el('art-x').inputValue(), '10');
  rect = await el('card').boundingBox();
  await page.mouse.move(rect.x + rect.width / 2, rect.y + rect.height * .4);
  await page.mouse.down(); await page.mouse.move(rect.x + rect.width / 2 + 23, rect.y + rect.height * .4 + 25, { steps: 3 });
  await page.keyboard.press('Escape'); await page.mouse.up(); assert.equal(await el('art-x').inputValue(), '10');
  await el('scale-range').focus(); await page.keyboard.press('ArrowRight'); assert.equal(await el('art-scale').inputValue(), '101');
  await el('art-scale').fill('125'); await el('art-scale').press('Enter'); assert.equal(await el('scale-range').inputValue(), '125');
  await el('art-rotation').fill('53'); await el('art-rotation').press('Enter'); assert.equal(await el('art-rotation').inputValue(), '53');
  await el('reset-art').click(); assert.equal(await el('art-rotation').inputValue(), '0');
  note('Theme switch, guides, zoom, pointer/keyboard drag, cancel, history and transform controls');

  const meta0 = extract((await download(page, '#export')).buffer).metadata;
  await el('new-card').click(); await page.getByRole('button', { name: 'Create card' }).click();
  await el('new-dialog').waitFor({ state: 'hidden' });
  await page.waitForFunction(() => document.getElementById('field-name').value === '');
  assert.equal(await el('field-name').inputValue(), ''); assert.equal(await el('art-name').textContent(), 'No artwork yet');
  await el('export').click(); assert.equal(await el('field-name').getAttribute('aria-invalid'), 'true');
  await shot(page, 'empty-error');
  const name = '雪峰 · شاہکار · Écho';
  await el('field-name').fill(name); assert.equal(await el('field-name').getAttribute('aria-invalid'), 'false');
  await el('field-description').fill('北の尾根 — مغرب');
  await el('art-input').setInputFiles({ name: 'invalid.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') });
  await el('art-error').waitFor(); assert.match(await el('art-error').innerText(), /not a PNG/);
  const png = await fixture(page, 'image/png');
  for (const [type, ext] of [['image/jpeg', 'jpg'], ['image/webp', 'webp']]) {
    const buffer = await fixture(page, type);
    await el('art-input').setInputFiles({ name: `fixture.${ext}`, mimeType: type, buffer });
    await page.getByText(`fixture.${ext}`, { exact: true }).waitFor();
    assert.equal(await el('art-error').isVisible(), false);
  }
  await page.evaluate((base64) => {
    const file = new File([Uint8Array.from(atob(base64), (c) => c.charCodeAt(0))], 'drop-check.png', { type: 'image/png' });
    const transfer = new DataTransfer(); transfer.items.add(file);
    for (const type of ['dragenter', 'dragover', 'drop']) document.getElementById('stage').dispatchEvent(new DragEvent(type, { bubbles: true, cancelable: true, dataTransfer: transfer }));
  }, png.toString('base64'));
  await page.getByText('drop-check.png', { exact: true }).waitFor(); await frame(page);
  const pixels = await getPixels(page, [[0, 0], [400, 400], [750, 863], [120, 144], [400, 1700]]);
  assert.equal(pixels[0][3], 0, 'Outer corner stays transparent');
  assert.deepEqual(pixels[1], [27, 197, 75, 255]);
  assert.equal(pixels[2][3], 0, 'Alpha hole in the artwork stays transparent');
  assert.notDeepEqual(pixels[3], pixels[1], 'Art does not bleed across chamfered mask');
  assert.notDeepEqual(pixels[4], pixels[1], 'Art does not bleed into footer');
  note('PNG/JPEG/WebP picker, native-format validation, drag and drop, precise clipping and transparency');

  const badgeColor = [1340, 1840];
  const before = await getPixels(page, [badgeColor, [290, 1650]]);
  await page.getByRole('radio', { name: 'Paragon' }).click(); await frame(page);
  const after = await getPixels(page, [badgeColor, [290, 1650]]);
  assert.notDeepEqual(after[0], before[0]); assert.deepEqual(after[1], before[1]);
  await page.getByRole('radio', { name: 'Paragon' }).press('Home'); assert.equal(await el('rarity-id').innerText(), 'common');
  await page.getByRole('radio', { name: 'Paragon' }).click();
  await page.getByRole('radio', { name: 'Gold foil' }).click();
  await el('finish-preview').check(); await frame(page);
  assert.notDeepEqual((await getPixels(page, [[400, 400]]))[0], pixels[1]);
  await el('type-options').locator('summary').click();
  await el('type-align').selectOption('center'); await el('type-size').fill('115'); await el('type-size').press('Enter');
  await el('type-x').fill('14'); await el('type-x').press('Enter');
  await el('type-y').fill('8'); await el('type-y').press('Enter');
  await frame(page);
  await page.evaluate(() => {
    const c = document.getElementById('card');
    window.relisTypeBaseline = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
  });
  await el('field-name').fill('長'.repeat(155)); await frame(page);
  const changedText = await page.evaluate(() => {
    const c = document.getElementById('card'), b = RelisTemplate.text.name.box;
    const old = window.relisTypeBaseline, next = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    delete window.relisTypeBaseline;
    let inside = 0, outside = 0;
    for (let i = 0; i < old.length; i += 4) {
      if (old[i] === next[i] && old[i + 1] === next[i + 1] && old[i + 2] === next[i + 2] && old[i + 3] === next[i + 3]) continue;
      const x = i / 4 % c.width, y = Math.floor(i / 4 / c.width);
      if (x >= b.x && x < b.x + b.width && y >= b.y && y < b.y + b.height) inside++;
      else outside++;
    }
    return { inside, outside };
  });
  assert(changedText.inside > 0); assert.equal(changedText.outside, 0, 'Long name does not change any pixels outside the configured safe area');
  assert.equal(extract((await download(page, '#export')).buffer).metadata.name, '長'.repeat(155));
  await el('field-name').fill(name);
  await el('design-tab').focus(); await page.keyboard.press('ArrowRight');
  assert.equal(await el('collection-tab').getAttribute('aria-selected'), 'true');
  const names = { collection: '北の空', subcollection: 'مجموعہ', series: 'Vol. α', edition: '初版', tags: 'écho, 夜, پہاڑ' };
  for (const [key, value] of Object.entries(names)) await el(`field-${key}`).fill(value);
  await el('field-tags').fill('x'.repeat(49)); await el('export').click(); assert.equal(await el('field-tags').getAttribute('aria-invalid'), 'true');
  await el('field-tags').fill(names.tags); assert.equal(await el('field-tags').getAttribute('aria-invalid'), 'false');
  const source = await download(page, '#export');
  assert.match(source.name, /\.png$/);
  const { metadata, width, height } = extract(source.buffer);
  assert.equal(width, 1500); assert.equal(height, 2100);
  assert.notEqual(metadata.id, meta0.id);
  assert.deepEqual([metadata.name, metadata.collection.name, metadata.subcollection.name, metadata.series, metadata.edition, ...metadata.tags],
    [name, '北の空', 'مجموعہ', 'Vol. α', '初版', 'écho', '夜', 'پہاڑ']);
  assert.equal(metadata.finish, 'gold-foil'); assert.equal(metadata.rarity, 'paragon');
  const decoded = await page.evaluate(async (base64) => {
    const image = new Image(); image.src = `data:image/png;base64,${base64}`; await image.decode();
    const c = document.createElement('canvas'); c.width = image.naturalWidth; c.height = image.naturalHeight;
    const ctx = c.getContext('2d'); ctx.drawImage(image, 0, 0);
    return [[0, 0], [400, 400], [750, 863]].map(([x, y]) => [...ctx.getImageData(x, y, 1, 1).data]);
  }, source.buffer.toString('base64'));
  assert.deepEqual(decoded, pixels.slice(0, 3), 'Browser decodes PNG with exact alpha and without finish overlay');
  await el('output-tab').click();
  await el('png-input').setInputFiles({ name: source.name, mimeType: 'image/png', buffer: source.buffer });
  await el('verify-dialog').waitFor(); assert.match(await el('verify-result').innerText(), /Valid Relis PNG/);
  assert.deepEqual(JSON.parse(await el('verify-data').innerText()), metadata);
  await shot(page, 'verified-png'); await page.keyboard.press('Escape'); await el('verify-dialog').waitFor({ state: 'hidden' });
  await el('png-input').setInputFiles({ name: 'ordinary.png', mimeType: 'image/png', buffer: png });
  await el('verify-dialog').waitFor(); assert.match(await el('verify-result').innerText(), /No Relis metadata/);
  await page.getByRole('button', { name: 'Done' }).click();
  note('Rarity swap, surface preview isolation, long names, type controls, Unicode iTXt and PNG viewer decoding');

  const saved = await download(page, '#save-project');
  const project = JSON.parse(saved.buffer.toString());
  assert.equal(project.id, metadata.id); assert.deepEqual(project.metadata, metadata);
  assert.deepEqual(Buffer.from(project.artwork.data.split(',')[1], 'base64'), png);
  assert.deepEqual(project.typography, { align: 'center', size: 115, x: 14, y: 8 });
  const clean = await loaded(context);
  await clean.locator('#project-input').setInputFiles({ name: saved.name, mimeType: 'application/json', buffer: saved.buffer });
  await clean.getByText('Project opened. Its original card ID was preserved.').waitFor();
  const reexport = extract((await download(clean, '#export')).buffer).metadata;
  assert.deepEqual(reexport, metadata);
  await clean.locator('#new-card').click(); await clean.getByRole('button', { name: 'Create card' }).click();
  await clean.waitForFunction(() => document.getElementById('field-name').value === '');
  await clean.locator('#field-name').fill('Second card');
  const second = extract((await download(clean, '#export')).buffer).metadata;
  assert.notEqual(second.id, metadata.id); assert.deepEqual(second.collection, metadata.collection); assert.equal(second.finish, metadata.finish);
  assert.equal(second.rarity, metadata.rarity); assert.deepEqual(second.tags, metadata.tags);
  await clean.locator('#output-tab').click(); await clean.locator('#reset-card').click();
  assert.equal(await clean.locator('#card-id').innerText(), second.id);
  await clean.locator('#undo').click(); assert.equal(await clean.locator('#card-id').innerText(), second.id);
  await clean.locator('#output-tab').click();
  const draft = await download(page, '#save-project'); assert.equal(JSON.parse(draft.buffer.toString()).id, metadata.id);
  note('Editable file opens in a fresh page; original bytes, transforms, Unicode, ID and timestamp survive. Quick-create assigns a new ID and carries filing settings');
}

async function alternateKit(browser) {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), 'relis-kit-'));
  // Generated alternate kit is a deterministic integration fixture, never part of the app.
  for (const file of ['index.html', 'studio.js', 'studio.css', 'assets', 'engine']) await fs.cp(path.join(root, file), path.join(folder, file), { recursive: true });
  const box = { x: 20, y: 15, width: 260, height: 285 };
  const type = (y) => ({ box: { x: 20, y, width: 220, height: 30 }, size: 23, minSize: 12, family: '"Studio Sans", sans-serif', align: 'left', lines: 1 });
  const data = (body) => `data:image/svg+xml,${encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" width="300" height="420">${body}</svg>`)}`;
  const manifest = { version: 'replacement-2', width: 300, height: 420, frame: data('<path fill="#273844" d="M0 310h300v90H0z"/>'),
    artwork: { bounds: box, alphaMask: data('<circle fill="#fff" cx="150" cy="140" r="90"/>') }, emblem: { x: 242, y: 321, width: 47, height: 58 },
    text: { name: type(320), description: type(355) }, rarities: [{ id: 'special', name: 'Special', defaultFinish: 'flat', order: 1, emblem: data('<rect width="300" height="420" fill="#772044"/>') }],
    finishes: [{ id: 'flat', name: 'Flat', palette: [] }] };
  await fs.writeFile(path.join(folder, 'assets', 'temporary-kit.js'), `globalThis.RelisTemplate=${JSON.stringify(manifest)};`);
  const context = await browser.newContext({ offline: true, viewport: { width: 1024, height: 768 } });
  try {
    const page = await loaded(context, pathToFileURL(path.join(folder, 'index.html')).href);
    await page.locator('#field-name').fill('Replacement kit');
    const buffer = await fixture(page, 'image/png');
    await page.locator('#art-input').setInputFiles({ name: 'mask.png', mimeType: 'image/png', buffer });
    await page.getByText('mask.png', { exact: true }).waitFor(); await frame(page);
    assert.deepEqual(await getPixels(page, [[100, 140], [25, 140]]), [[27, 197, 75, 255], [0, 0, 0, 0]]);
    assert.equal(await page.getByRole('radio', { name: 'Special' }).getAttribute('aria-checked'), 'true');
    const { metadata, width, height } = extract((await download(page, '#export')).buffer);
    assert.deepEqual([metadata.templateVersion, width, height, metadata.rarity], ['replacement-2', 300, 420, 'special']);
    note('Replacement manifest, custom resolution, alternate frame, alpha mask and emblem without engine edits');
  } finally { await context.close(); }
}

(async () => {
  if (reports) await fs.mkdir(reports, { recursive: true });
  const browser = await chromium.launch(config);
  try {
    const context = await browser.newContext({ offline: true, viewport: { width: 1536, height: 1024 } });
    const page = await loaded(context);
    await fullFlow(context, page);
    await alternateKit(browser);
    const narrow = await browser.newContext({ offline: true, viewport: { width: 390, height: 844 }, reducedMotion: 'reduce' });
    const mobile = await loaded(narrow);
    assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth), 390);
    await shot(mobile, 'narrow', { fullPage: true });
    assert.deepEqual(violations, []);
    note(`${browser.version()}, file://, networking disabled; zero HTTP(S)/WebSocket requests and zero console errors`);
  } finally { await browser.close(); }
})().catch((error) => { console.error(error, violations); process.exitCode = 1; });

'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const { pathToFileURL } = require('node:url');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const { extract } = require('../engine/png.js');
const url = pathToFileURL(path.resolve(__dirname, '../index.html')).href;
const reports = process.env.RELIS_EVIDENCE_DIR;
const anomalies = [];
const nextFrame = (page) => page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
const gone = (page, selector) => page.locator(selector).waitFor({ state: 'hidden' });

async function load(context) {
  const page = await context.newPage();
  page.setDefaultTimeout(9000);
  page.on('pageerror', (error) => anomalies.push(error.message));
  page.on('console', (message) => { if (message.type() === 'error') anomalies.push(message.text()); });
  page.on('request', (request) => { if (/^(?:https?|wss?):/i.test(request.url())) anomalies.push(`Network request: ${request.url()}`); });
  await page.goto(url);
  await page.locator('#proof').waitFor(); await nextFrame(page);
  assert.equal(await page.evaluate(() => navigator.onLine), false);
  return page;
}
async function shot(page, name, options = {}) {
  if (reports) { await nextFrame(page); await page.screenshot({ path: path.join(reports, `${name}.png`), ...options }); }
}
async function choose(page, id) {
  await page.locator(`#rarities [data-id="${id}"]`).click();
  await page.locator(`#card[data-category="${id}"]`).waitFor(); await nextFrame(page);
}
async function download(page, selector) {
  const event = page.waitForEvent('download'); await page.locator(selector).click();
  const file = await event; return { name: file.suggestedFilename(), buffer: await fs.readFile(await file.path()) };
}
async function fixture(page, type) {
  const encoded = await page.evaluate((format) => {
    const sheet = document.createElement('canvas'); sheet.width = 450; sheet.height = 530;
    const g = sheet.getContext('2d'); g.fillStyle = '#22bd55'; g.fillRect(0, 0, 450, 530);
    g.clearRect(225 - 9, 265 - 9, 18, 18);
    return sheet.toDataURL(format).split(',')[1];
  }, type);
  return Buffer.from(encoded, 'base64');
}
async function freshCard(page, carry) {
  await page.locator('#new-card').click(); await page.locator('#carry').setChecked(carry);
  await page.getByRole('button', { name: 'Create card' }).click();
  await gone(page, '#new-dialog'); await page.waitForFunction(() => document.getElementById('field-name').value === '');
}
const pixels = (page, points) => page.locator('#card').evaluate((sheet, pairs) => pairs.map(([x, y]) => [...sheet.getContext('2d').getImageData(x, y, 1, 1).data]), points);

async function allFrames(page) {
  const categories = await page.evaluate(() => RelisCategories.map(({ id, width, height }) => ({ id, width, height })));
  assert.deepEqual(categories.map(({ id }) => id), ['r', 'hr', 'sr', 'ssr', 'ur', 'pie', 'xross', 'infinity']);
  for (const { id, width, height } of categories) {
    await choose(page, id); await page.locator('#field-name').fill(''); await nextFrame(page);
    const clean = await page.evaluate(async () => {
      const sheet = document.getElementById('card'); const kit = RelisCategories.find((entry) => entry.id === sheet.dataset.category);
      const g = sheet.getContext('2d'); const { x, y, width, height } = kit.nameplate.patch;
      const patch = g.getImageData(x, y, width, height).data;
      const raw = await RelisCanvas.loadImage(kit.frame);
      const temp = document.createElement('canvas'); temp.width = sheet.width; temp.height = sheet.height;
      const source = temp.getContext('2d'); source.drawImage(raw, 0, 0);
      window.blankPlate = g.getImageData(0, 0, sheet.width, sheet.height).data;
      const changed = [[50, 880], [sheet.width-55, 65], [sheet.width-65, sheet.height-98]].some(([x,y]) =>
        Array.from(source.getImageData(x,y,1,1).data).join(',') !== Array.from(g.getImageData(x,y,1,1).data).join(','));
      return { white: patch.every((byte, i) => byte === (i % 4 === 3 ? 255 : 254)), changed };
    });
    assert(clean.white, `${id} blank nameplate has no placeholder pixels`); assert(!clean.changed, `${id} keeps frame and baked-in badge unchanged`);
    await page.locator('#field-name').fill('雪峰 Écho · شاہکار'); await nextFrame(page);
    const diff = await page.evaluate(() => {
      const sheet = document.getElementById('card'); const box = RelisCategories.find((entry) => entry.id === sheet.dataset.category).text.name.box;
      const old = window.blankPlate, now = sheet.getContext('2d').getImageData(0, 0, sheet.width, sheet.height).data;
      delete window.blankPlate; let inside = 0, outside = 0;
      for (let i=0; i<old.length; i+=4) {
        if (old[i]===now[i]&&old[i+1]===now[i+1]&&old[i+2]===now[i+2]&&old[i+3]===now[i+3]) continue;
        const x=i/4%sheet.width, y=Math.floor(i/4/sheet.width);
        if (x>=box.x&&x<box.x+box.width&&y>=box.y&&y<box.y+box.height) inside++; else outside++;
      }
      return { inside, outside };
    });
    assert(diff.inside > 0 && diff.outside === 0, `${id} draws its name within the plate only`);
    const exported = extract((await download(page, '#export')).buffer);
    assert.equal(exported.metadata.name, '雪峰 Écho · شاہکار'); assert.equal(exported.metadata.rarity, id);
    assert.equal(exported.metadata.templateVersion, 'relis-frames-1'); assert.equal(exported.width, width); assert.equal(exported.height, height);
  }
}

(async () => {
  if (reports) await fs.mkdir(reports, { recursive: true });
  const browser = await chromium.launch({ args: ['--disable-background-networking','--disable-gpu'], ...(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {}) });
  try {
    const ctx = await browser.newContext({ offline: true, viewport: { width: 1536, height: 1024 } });
    const p = await load(ctx);
    assert.equal(await p.locator('#field-name').inputValue(), 'Ash Meridian');
    assert.equal(await p.locator('#card').getAttribute('data-category'), 'ssr');
    assert(await p.locator('#brand-logo').evaluate((image) => image.complete && image.naturalWidth > 0));
    assert.equal(await p.locator('#design-panel input[type=text]').count(), 1);
    await shot(p, 'stormglass');
    await p.locator('#theme').click(); assert.equal(await p.locator('html').getAttribute('data-theme'), 'paper'); await shot(p, 'paper');
    await p.locator('#theme').click(); assert.equal(await p.locator('html').getAttribute('data-theme'), 'stormglass');
    await p.locator('#guides').click(); assert.equal(await p.locator('#guides').getAttribute('aria-pressed'), 'false'); await p.locator('#guides').click();
    await p.locator('#zoom-in').click(); assert.equal(await p.locator('#zoom-fit').innerText(), '125%'); await p.locator('#zoom-fit').click();
    await freshCard(p, true); assert.equal(await p.locator('#card').getAttribute('data-category'), 'ssr');
    await p.locator('#export').click(); assert.equal(await p.locator('#field-name').getAttribute('aria-invalid'), 'true');
    await allFrames(p);
    console.log('✓ Each full frame, blank and populated nameplate, Unicode, native PNG output and category metadata');
    await choose(p, 'hr');
    await p.locator('#art-input').setInputFiles({ name:'invalid.txt', mimeType:'text/plain', buffer: Buffer.from('not art') });
    await p.locator('#art-error').waitFor();
    for (const [type, name] of [['image/jpeg','demo.jpg'],['image/webp','demo.webp']]) {
      await p.locator('#art-input').setInputFiles({ name, mimeType:type, buffer:await fixture(p,type) });
      await p.getByText(name,{exact:true}).waitFor();
    }
    const art = await fixture(p,'image/png');
    await p.evaluate((base64) => {
      const transfer = new DataTransfer(); transfer.items.add(new File([Uint8Array.from(atob(base64), (x)=>x.charCodeAt(0))], 'dropped.png', { type:'image/png' }));
      document.getElementById('stage').dispatchEvent(new DragEvent('drop', { bubbles:true,cancelable:true,dataTransfer:transfer }));
    }, art.toString('base64'));
    await p.getByText('dropped.png',{exact:true}).waitFor(); await nextFrame(p);
    const sample = await pixels(p, [[0,0],[540,450],[561,629],[333,1330]]);
    assert(sample[0][3] < 20); assert.deepEqual(sample[1],[34,189,85,255]); assert(sample[2][3] < 20);
    const card = p.locator('#card'); const rect = await card.boundingBox();
    await p.mouse.move(rect.x + rect.width * .5,rect.y+rect.height*.4); await p.mouse.down();
    await p.mouse.move(rect.x + rect.width*.5+32,rect.y+rect.height*.4+18,{steps:4}); await p.mouse.up();
    const x = await p.locator('#art-x').inputValue(); assert(Number(x)>20);
    await choose(p,'xross'); assert.equal(await p.locator('#art-x').inputValue(),x);
    await p.locator('#undo').click(); assert.equal(await card.getAttribute('data-category'),'hr');
    await p.locator('#redo').click(); assert.equal(await card.getAttribute('data-category'),'xross');
    await p.locator('#field-name').fill('長'.repeat(152)); await nextFrame(p);
    const png = await download(p,'#export'); const original = extract(png.buffer);
    assert.equal(original.metadata.name, '長'.repeat(152));
    await p.getByRole('tab',{name:'Output'}).click();
    await p.locator('#png-input').setInputFiles({ name:png.name,mimeType:'image/png',buffer:png.buffer });
    await p.locator('#verify-dialog').waitFor(); assert.match(await p.locator('#verify-result').innerText(),/Valid Relis PNG/);
    await p.keyboard.press('Escape'); await gone(p,'#verify-dialog');
    const saved = await download(p,'#save-project');
    assert.deepEqual(Buffer.from(JSON.parse(saved.buffer).artwork.data.split(',')[1],'base64'),art);
    const re = await load(ctx);
    await re.locator('#project-input').setInputFiles({ name:saved.name,mimeType:'application/json',buffer:saved.buffer });
    await re.getByText('Project opened. Its original card ID was preserved.').waitFor();
    const reopened = extract((await download(re,'#export')).buffer);
    assert.deepEqual(reopened.metadata,original.metadata);
    await freshCard(re,true); assert.equal(await re.locator('#card').getAttribute('data-category'),'xross');
    await re.locator('#field-name').fill('New card ID');
    assert.notEqual(extract((await download(re,'#export')).buffer).metadata.id,original.metadata.id);
    await freshCard(re,false); assert.equal(await re.locator('#card').getAttribute('data-category'),'r');
    console.log('✓ Local artwork pick and drop, artwork alpha, category swap preserves transform, undo/redo, project reopening and new card IDs');
    const narrow = await browser.newContext({ offline:true, viewport:{width:390,height:844}, reducedMotion:'reduce' });
    const mobile = await load(narrow); assert.equal(await mobile.evaluate(() => document.documentElement.scrollWidth),390);
    await shot(mobile,'narrow',{fullPage:true});
    assert.deepEqual(anomalies, []); console.log(`✓ Chromium ${browser.version()}: file:// offline; no network requests or console errors`);
  } finally { await browser.close(); }
})().catch((error) => { console.error(error, anomalies); process.exitCode = 1; });

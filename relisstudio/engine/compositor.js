(function () {
  'use strict';
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));
  const segmenter = typeof Intl.Segmenter === 'function' && new Intl.Segmenter(undefined, { granularity: 'grapheme' });
  const glyphs = (text) => segmenter ? [...segmenter.segment(text)].map(({ segment }) => segment) : Array.from(text);
  const loadImage = (src) => new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(Error('An image could not be decoded. Try replacing the file.'));
    img.src = src;
  });
  async function loadBlob(blob) {
    const url = URL.createObjectURL(blob);
    try { return await loadImage(url); } finally { URL.revokeObjectURL(url); }
  }
  function safeAsset(src, fonts = false) {
    const pattern = fonts ? /^data:font\/(?:woff2?|ttf|otf)[;,]/i : /^data:image\/(?:png|webp|jpeg|svg\+xml)[;,]/i;
    if (typeof src !== 'string' || !pattern.test(src)) throw Error('Template assets must be embedded data URLs. See the assets guide.');
    return src;
  }
  function validBox(box, width, height) {
    return box && ['x', 'y', 'width', 'height'].every((key) => Number.isFinite(box[key])) &&
      box.x >= 0 && box.y >= 0 && box.width > 0 && box.height > 0 && box.x + box.width <= width && box.y + box.height <= height;
  }
  // The connected transparent interior is the art window, not every transparent pixel in the file.
  // This excludes transparent outer corners and detached decoration holes. A two-pixel overlap
  // lets the original antialiased edge of the frame composite naturally over the inserted art.
  function productionLayers(image, kit) {
    const { width, height, artwork, nameplate } = kit;
    const frame = document.createElement('canvas'); frame.width = width; frame.height = height;
    const g = frame.getContext('2d', { willReadFrequently: true });
    g.drawImage(image, 0, 0);
    const source = g.getImageData(0, 0, width, height).data;
    const minX = 16, maxX = width - 17, minY = 16, maxY = artwork.bounds.height - 1;
    const center = Math.floor(maxY / 2) * width + Math.floor(width / 2);
    const seen = new Uint8Array(width * height);
    const queue = new Int32Array(width * height);
    let head = 0, tail = 0;
    function visit(p) {
      if (!seen[p] && source[p * 4 + 3] < 170) { seen[p] = 1; queue[tail++] = p; }
    }
    visit(center);
    while (head < tail) {
      const p = queue[head++], x = p % width, y = Math.floor(p / width);
      if (x > minX) visit(p - 1);
      if (x < maxX) visit(p + 1);
      if (y > minY) visit(p - width);
      if (y < maxY) visit(p + width);
    }
    if (tail < width * height * 0.2) throw Error(`${kit.label} does not have a connected transparent artwork window.`);
    const mask = document.createElement('canvas'); mask.width = width; mask.height = height;
    const m = mask.getContext('2d'); const opaque = m.createImageData(width, height);
    // Keep unexpanded membership available for precise artwork hit testing.
    for (let i = 0; i < tail; i++) {
      const p = queue[i];
      opaque.data[p * 4 + 3] = 255;
      if (seen[p - 1] && seen[p + 1] && seen[p - width] && seen[p + width]) continue;
      for (const offset of [-2, -1, 0, 1, 2, -2 * width, -width, width, 2 * width, -width - 1, -width + 1, width - 1, width + 1]) {
        opaque.data[(p + offset) * 4 + 3] = 255;
      }
    }
    m.putImageData(opaque, 0, 0);
    if (nameplate.backing) {
      g.globalCompositeOperation = 'destination-over';
      g.fillStyle = nameplate.color;
      g.fill(new Path2D(nameplate.backing));
      g.globalCompositeOperation = 'source-over';
    }
    const patch = nameplate.patch;
    g.fillStyle = nameplate.color; g.fillRect(patch.x, patch.y, patch.width, patch.height);
    return { frame, mask, hitPixels: seen };
  }
  async function loadKit(kit) {
    const { version, width, height, artwork, emblem, text, rarities, finishes } = kit;
    const validId = (id) => typeof id === 'string' && RelisPNG.identifier.test(id);
    if (!validId(version) || ![width, height].every((n) => Number.isInteger(n) && n > 0 && n <= 4096) ||
      !validBox(artwork?.bounds, width, height) || (emblem && !validBox(emblem, width, height)) ||
      (artwork.fromFrame && !validBox(kit.nameplate?.patch, width, height))) throw Error('The template size, version, or geometry is invalid.');
    for (const spec of [text?.name, ...(text?.description ? [text.description] : []), ...(text?.mark ? [text.mark] : [])]) {
      if (!validBox(spec?.box, width, height) || !Number.isFinite(spec.size) || !(spec.minSize > 0) || spec.minSize > spec.size ||
        !Number.isInteger(spec.lines) || spec.lines < 1 || !['left', 'center', 'right'].includes(spec.align) || !spec.family) {
        throw Error('The template has invalid type settings.');
      }
    }
    for (const items of [rarities, finishes]) {
      if (!Array.isArray(items) || !items.length || items.some((item) => !validId(item.id) || !item.name) || new Set(items.map((item) => item.id)).size !== items.length) {
        throw Error('The template rarity or finish list is invalid.');
      }
    }
    if (rarities.some((rarity) => !finishes.some((finish) => finish.id === rarity.defaultFinish))) throw Error('A rarity refers to an unknown finish.');
    const paths = new Map();
    const b = artwork.bounds;
    const clip = artwork.path ? new Path2D(artwork.path) : new Path2D();
    if (!artwork.path) clip.rect(b.x, b.y, b.width, b.height);
    for (const [name, source] of Object.entries({ frame: kit.frame, ...(artwork.alphaMask ? { mask: artwork.alphaMask } : {}), ...(kit.sample?.image ? { sample: kit.sample.image } : {}) })) {
      paths.set(name, loadImage(safeAsset(source)));
    }
    const [images, badges] = await Promise.all([
      Promise.all([...paths].map(async ([name, promise]) => [name, await promise])),
      Promise.all(emblem ? rarities.filter((rarity) => rarity.emblem).map(async (rarity) => [rarity.id, await loadImage(safeAsset(rarity.emblem))]) : []),
      ...(kit.fonts ?? []).map(async ({ family, source, weight = 'normal', style = 'normal' }) => {
        const face = new FontFace(family, `url(${safeAsset(source, true)})`, { weight, style });
        document.fonts.add(await face.load());
      }),
      document.fonts.ready
    ]);
    const assets = Object.fromEntries(images);
    if (assets.frame.naturalWidth !== width || assets.frame.naturalHeight !== height ||
      (assets.mask && (assets.mask.naturalWidth !== width || assets.mask.naturalHeight !== height))) {
      throw Error('The frame and alpha mask must match the configured native dimensions.');
    }
    const prepared = artwork.fromFrame ? productionLayers(assets.frame, kit) : null;
    if (prepared) Object.assign(assets, { frame: prepared.frame, mask: prepared.mask });
    const scratch = document.createElement('canvas'); scratch.width = width; scratch.height = height;
    return { ...kit, rarities: [...rarities].sort((a, b) => (a.order ?? 0) - (b.order ?? 0)),
      clip, images: assets, hitPixels: prepared?.hitPixels, badges: new Map(badges), scratch };
  }
  function rowsFor(ctx, text, width) {
    const lines = [];
    for (const paragraph of text.split(/\r?\n/u)) {
      let line = '';
      for (const word of paragraph.trim().split(/\s+/u)) {
        const join = line ? `${line} ${word}` : word;
        if (ctx.measureText(join).width <= width) { line = join; continue; }
        if (line) { lines.push(line); line = ''; }
        for (const char of glyphs(word)) {
          if (line && ctx.measureText(line + char).width > width) { lines.push(line); line = ''; }
          line += char;
        }
      }
      lines.push(line);
    }
    return lines;
  }
  function drawText(ctx, value, spec, overrides = {}) {
    if (!value) return;
    const box = spec.box;
    const align = overrides.align === 'template' || !overrides.align ? spec.align : overrides.align;
    const padding = spec.padding ?? 3;
    const width = box.width - 2 * padding;
    const height = box.height - 2 * padding;
    if (width < 1 || height < 1) return;
    const limit = Math.max(spec.minSize, Math.round(spec.size * (overrides.size ?? 100) / 100));
    const lineHeight = spec.lineHeight ?? 1.12;
    const maxAtSize = (size) => Math.min(spec.lines, Math.floor(height / (size * lineHeight)));
    let size = limit, lines;
    ctx.save();
    ctx.beginPath(); ctx.rect(box.x, box.y, box.width, box.height); ctx.clip();
    ctx.fillStyle = spec.color || '#f0e9dc'; ctx.textAlign = align; ctx.textBaseline = 'middle';
    do {
      ctx.font = `${spec.weight ?? 400} ${size}px ${spec.family}`;
      lines = rowsFor(ctx, value, width);
      if (lines.length <= maxAtSize(size) && lines.every((line) => ctx.measureText(line).width <= width)) break;
    } while (--size >= spec.minSize);
    size = Math.max(size, spec.minSize);
    const cut = Math.max(1, maxAtSize(size));
    if (lines.length > cut || lines.some((line) => ctx.measureText(line).width > width)) {
      lines = lines.slice(0, cut);
      lines = lines.map((line, index) => {
        if (index !== cut - 1 && ctx.measureText(line).width <= width) return line;
        const letters = glyphs(line);
        while (letters.length && ctx.measureText(`${letters.join('').trimEnd()}…`).width > width) letters.pop();
        return `${letters.join('').trimEnd()}…`;
      });
    }
    const measure = Math.min(width, Math.max(...lines.map((line) => ctx.measureText(line).width)));
    const anchor = align === 'center' ? width / 2 : align === 'right' ? width : 0;
    const side = align === 'center' ? measure / 2 : align === 'right' ? measure : 0;
    const x = box.x + padding + clamp(anchor + (overrides.x ?? 0), side, width - measure + side);
    const stride = size * lineHeight;
    const gap = Math.max(0, height - lines.length * stride);
    const y = box.y + padding + (spec.verticalAlign === 'middle' ? gap / 2 : clamp(overrides.y ?? 0, 0, gap));
    lines.forEach((line, i) => ctx.fillText(line, x, y + (i + 0.5) * stride, width));
    ctx.restore();
  }
  function drawArtwork(ctx, img, tr, kit) {
    const b = kit.artwork.bounds;
    ctx.save(); ctx.clip(kit.clip, kit.artwork.fillRule === 'evenodd' ? 'evenodd' : 'nonzero');
    const base = Math.max(b.width / img.naturalWidth, b.height / img.naturalHeight) * tr.scale / 100;
    const w = img.naturalWidth * base, h = img.naturalHeight * base;
    ctx.translate(b.x + b.width / 2 + tr.x, b.y + b.height / 2 + tr.y);
    ctx.rotate(tr.rotation * Math.PI / 180);
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
    ctx.restore();
  }
  function render(ctx, kit, composition, preview = {}) {
    const { width, height, images } = kit;
    ctx.clearRect(0, 0, width, height);
    const artwork = composition.art?.image;
    if (artwork) {
      if (images.mask) {
        const s = kit.scratch.getContext('2d');
        s.clearRect(0, 0, width, height);
        drawArtwork(s, artwork, composition.transform, kit);
        s.globalCompositeOperation = 'destination-in';
        s.drawImage(images.mask, 0, 0, width, height);
        s.globalCompositeOperation = 'source-over';
        ctx.drawImage(kit.scratch, 0, 0);
      } else drawArtwork(ctx, artwork, composition.transform, kit);
    }
    ctx.drawImage(images.frame, 0, 0, width, height);
    const badge = kit.badges.get(composition.fields.rarity);
    if (badge) {
      const e = kit.emblem, ratio = Math.min(e.width / badge.naturalWidth, e.height / badge.naturalHeight);
      const w = badge.naturalWidth * ratio, h = badge.naturalHeight * ratio;
      ctx.drawImage(badge, e.x + (e.width - w) / 2, e.y + (e.height - h) / 2, w, h);
    }
    drawText(ctx, composition.fields.name.trim(), kit.text.name, kit.nameplate ? undefined : composition.typography);
    if (kit.text.description) drawText(ctx, composition.fields.description, kit.text.description, composition.typography);
    if (kit.text.mark) drawText(ctx, kit.text.mark.value, kit.text.mark);
    const finish = preview.finish && kit.finishes.find((item) => item.id === composition.fields.finish);
    if (finish?.palette?.length >= 2) {
      const offset = clamp(preview.light ?? 0, -1, 1) * width * 0.28;
      const light = ctx.createLinearGradient(offset - width * 0.45, 0, offset + width * 0.9, height);
      finish.palette.forEach((color, i, palette) => light.addColorStop(i / (palette.length - 1), color));
      ctx.save(); ctx.globalCompositeOperation = 'source-atop'; ctx.fillStyle = light;
      ctx.fillRect(0, 0, width, height); ctx.restore();
    }
    if (preview.maskGuide && !kit.hitPixels) {
      ctx.save(); ctx.strokeStyle = '#f5ac78'; ctx.lineWidth = 2; ctx.setLineDash([8, 9]);
      ctx.stroke(kit.clip); ctx.restore();
    }
  }
  function insideArtwork(ctx, kit, x, y) {
    if (!ctx.isPointInPath(kit.clip, x, y, kit.artwork.fillRule === 'evenodd' ? 'evenodd' : 'nonzero')) return false;
    if (kit.hitPixels) return Boolean(kit.hitPixels[Math.floor(y) * kit.width + Math.floor(x)]);
    if (!kit.images.mask) return true;
    if (!kit.hitMask) {
      const helper = document.createElement('canvas');
      helper.width = kit.width; helper.height = kit.height;
      const hit = helper.getContext('2d', { willReadFrequently: true });
      hit.drawImage(kit.images.mask, 0, 0);
      kit.hitMask = hit;
    }
    return kit.hitMask.getImageData(Math.floor(x), Math.floor(y), 1, 1).data[3] > 0;
  }
  const encodeCanvas = (canvas) => new Promise((resolve, reject) => canvas.toBlob((blob) => {
    if (blob) resolve(blob); else reject(Error('The browser could not encode this canvas.'));
  }, 'image/png'));
  return Object.assign(globalThis, { RelisCanvas: { loadKit, loadImage, loadBlob, render, encodeCanvas, insideArtwork, clamp } });
})();

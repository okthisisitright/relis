(function () {
  'use strict';
  const MAX_ART = 32 * 1024 * 1024;
  const MAX_PROJECT = Math.ceil(MAX_ART * 4 / 3) + 32 * 1024;
  const fieldsList = ['name', 'description', 'collection', 'subcollection', 'series', 'edition', 'tags', 'rarity', 'finish'];
  const transform = () => ({ scale: 100, x: 0, y: 0, rotation: 0 });
  const typography = () => ({ align: 'template', size: 100, x: 0, y: 0 });
  const bounds = (kit) => ({ scale: [10, 400], x: [-kit.width, kit.width], y: [-kit.height, kit.height], rotation: [-180, 180] });
  const typeBounds = { size: [60, 130], x: [-250, 250], y: [0, 150] };
  const limits = { name: 160, description: 240, collection: 100, subcollection: 100, series: 100, edition: 100, tags: 1000, rarity: 96, finish: 96 };
  function identity() {
    const bytes = crypto.getRandomValues(new Uint8Array(16));
    bytes[6] = (bytes[6] & 15) | 64; bytes[8] = (bytes[8] & 63) | 128;
    const s = [...bytes].map((b) => b.toString(16).padStart(2, '0')).join('');
    return { id: `${s.slice(0, 8)}-${s.slice(8, 12)}-${s.slice(12, 16)}-${s.slice(16, 20)}-${s.slice(20)}`, createdAt: new Date().toISOString() };
  }
  function blank(kit) {
    const rarity = kit.rarities[0];
    return { ...identity(), fields: { name: '', description: '', collection: '', subcollection: '', series: '', edition: '', tags: '', rarity: rarity.id, finish: rarity.defaultFinish },
      transform: transform(), typography: typography(), art: null };
  }
  function next(kit, current, carry) {
    const draft = blank(kit);
    return carry ? { ...draft, typography: { ...current.typography }, fields: { ...current.fields, name: '', description: '' } } : draft;
  }
  function groupId(name) {
    const normalized = name.normalize('NFKC').trim().replace(/\s+/gu, ' ').toLowerCase();
    let hash = 0xcbf29ce484222325n;
    for (const byte of new TextEncoder().encode(normalized)) hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n);
    return `c-${hash.toString(16).padStart(16, '0')}`;
  }
  function metadata(state, kit) {
    const f = state.fields;
    const result = { format: 'relis.card', schemaVersion: 1, id: state.id, name: f.name.trim(), rarity: f.rarity,
      collection: { id: f.collection.trim() ? groupId(f.collection) : 'unfiled', name: f.collection.trim() || 'Unfiled' },
      tags: [...new Set(f.tags.split(',').map((tag) => tag.trim()).filter(Boolean))], templateVersion: kit.version,
      finish: f.finish, createdAt: state.createdAt };
    for (const key of ['description', 'series', 'edition']) if (f[key].trim()) result[key] = f[key].trim();
    if (f.subcollection.trim()) result.subcollection = { id: groupId(f.subcollection), name: f.subcollection.trim() };
    return RelisPNG.validateMetadata(result);
  }
  function nameError(state) { return state.fields.name.trim() ? '' : 'Give this card a name before exporting.'; }
  function tagError(tags) {
    const list = [...new Set(tags.split(',').map((tag) => tag.trim()).filter(Boolean))];
    return list.length > 20 || list.some((tag) => Array.from(tag).length > 48) ? 'Use up to 20 tags, with no more than 48 characters per tag.' : '';
  }
  function cleanFilename(name) {
    let cleaned = Array.from(name.normalize('NFKC').replace(/[\p{Cc}\p{Cf}<>:"/\\|?*]+/gu, ' ').trim()
      .replace(/[\s._-]+/gu, '-')).slice(0, 55).join('').replace(/^-+|-+$/g, '');
    if (!cleaned || /^(?:con|prn|aux|nul|com[0-9]|lpt[0-9])$/i.test(cleaned)) cleaned = `Card${cleaned ? `-${cleaned}` : ''}`;
    return cleaned;
  }
  function filename(state, extension) { return `${cleanFilename(state.fields.name)}-${state.id.slice(0, 8)}.${extension}`; }
  async function artFromFile(file, name = file.name || 'Artwork') {
    if (!file.size || file.size > MAX_ART) throw Error('Choose a PNG, JPEG or WebP under 32 MiB.');
    const b = new Uint8Array(await file.slice(0, 12).arrayBuffer());
    const ascii = (a, z) => String.fromCharCode(...b.subarray(a, z));
    const png = b.length >= 8 && [137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => b[i] === v);
    const jpeg = b[0] === 255 && b[1] === 216 && b[2] === 255;
    const webp = ascii(0, 4) === 'RIFF' && ascii(8, 12) === 'WEBP';
    const type = png ? 'image/png' : jpeg ? 'image/jpeg' : webp ? 'image/webp' : '';
    if (!type) throw Error('This file is not a PNG, JPEG or WebP image.');
    const blob = file.slice(0, file.size, type);
    const image = await RelisCanvas.loadBlob(blob);
    if (image.naturalWidth * image.naturalHeight > 50_000_000) throw Error('Choose an image under 50 megapixels.');
    return { name: String(name).slice(0, 256), image, blob };
  }
  const dataURL = (blob) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error('The original artwork could not be read.'));
    reader.readAsDataURL(blob);
  });
  async function pack(state, kit) {
    return { format: 'relis.project', projectVersion: 1, templateVersion: kit.version, id: state.id, createdAt: state.createdAt,
      fields: state.fields, transform: state.transform, typography: state.typography,
      ...(state.fields.name.trim() && !tagError(state.fields.tags) ? { metadata: metadata(state, kit) } : {}),
      artwork: state.art ? { name: state.art.name, data: await dataURL(state.art.blob) } : null };
  }
  function checkedNumbers(raw, rules) {
    const result = {};
    for (const [key, [min, max]] of Object.entries(rules)) {
      if (!Number.isFinite(raw?.[key]) || raw[key] < min || raw[key] > max) throw Error(`Invalid project setting: ${key}.`);
      result[key] = raw[key];
    }
    return result;
  }
  const sameJSON = (a, b) => {
    if (Object.is(a, b)) return true;
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object' || Array.isArray(a) !== Array.isArray(b)) return false;
    const keys = Object.keys(a);
    return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && sameJSON(a[key], b[key]));
  };
  async function unpack(file, kit, frameKits) {
    if (!file.size || file.size > MAX_PROJECT) throw Error('This project file is empty or exceeds the project size limit.');
    let p;
    try { p = JSON.parse(await file.text()); } catch { throw Error('This is not a readable Relis project file.'); }
    if (p?.format !== 'relis.project' || p.projectVersion !== 1) throw Error('This Relis project format is not supported.');
    if (p.templateVersion !== kit.version) throw Error(`This project needs template ${String(p.templateVersion).slice(0, 96)}. Open it with the matching kit.`);
    if (typeof p.id !== 'string' || !RelisPNG.uuid.test(p.id) || typeof p.createdAt !== 'string' ||
      !Number.isFinite(Date.parse(p.createdAt)) || new Date(p.createdAt).toISOString() !== p.createdAt) throw Error('This project has an invalid card identity.');
    const fields = {};
    for (const key of fieldsList) {
      if (typeof p.fields?.[key] !== 'string' || Array.from(p.fields[key]).length > limits[key]) throw Error(`Invalid project field: ${key}.`);
      fields[key] = p.fields[key];
    }
    if (!kit.rarities.some((r) => r.id === fields.rarity) || !kit.finishes.some((f) => f.id === fields.finish)) throw Error('This kit is missing the project’s rarity or finish.');
    kit = frameKits?.get(fields.rarity) ?? kit;
    const align = p.typography?.align;
    if (!['template', 'left', 'center', 'right'].includes(align)) throw Error('Invalid project text alignment.');
    const draft = { id: p.id, createdAt: p.createdAt, fields, transform: checkedNumbers(p.transform, bounds(kit)),
      typography: { align, ...checkedNumbers(p.typography, typeBounds) }, art: null };
    if (p.metadata && !sameJSON(p.metadata, metadata(draft, kit))) throw Error('The project’s embedded metadata does not match its card fields.');
    if (p.artwork !== null) {
      const { name, data } = p.artwork ?? {};
      if (typeof name !== 'string' || name.length > 256 || typeof data !== 'string') throw Error('This project has an invalid artwork entry.');
      const match = /^data:(image\/(?:png|jpeg|webp));base64,/.exec(data);
      let buffer;
      try {
        if (!match) throw Error();
        const encoded = data.slice(match[0].length);
        if (encoded.length > Math.ceil(MAX_ART / 3) * 4 || !/^[A-Za-z0-9+/]+={0,2}$/.test(encoded)) throw Error();
        buffer = typeof Uint8Array.fromBase64 === 'function' ? Uint8Array.fromBase64(encoded) : Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0));
      } catch { throw Error('The original artwork in this project is damaged or too large.'); }
      draft.art = await artFromFile(new Blob([buffer], { type: match[1] }), name);
      if (draft.art.blob.type !== match[1]) throw Error('The artwork type does not match the project file.');
    }
    return draft;
  }
  globalThis.RelisProject = { identity, blank, next, transform, typography, bounds, typeBounds, limits, fieldsList, metadata,
    nameError, tagError, filename, artFromFile, pack, unpack, sameJSON };
})();

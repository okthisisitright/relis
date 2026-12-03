(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const canvas = $('card');
  const ctx = canvas.getContext('2d');
  const P = RelisProject, C = RelisCanvas;
  const number = new Intl.NumberFormat('en', { maximumFractionDigits: 1 });
  const back = [], forward = [];
  const zoomSteps = [0.5, 0.67, 0.8, 1, 1.25, 1.5, 2, 2.5];
  const tabs = ['design', 'collection', 'output'];
  let kit, state, transaction, drag, busy = false, previewFrame, rulerFrame, toastTimer, thumbURL, thumbArt;
  let activeTab = 'design', zoomIndex = 3, guides = true, light = 0, nameShown = false, tagsShown = false;
  let lastProofWidth = 0, artProblem = '', stageDepth = 0, cleanState;

  function notify(message, error = false) {
    const alert = $('toast');
    alert.dataset.error = String(error); alert.hidden = false; alert.textContent = message;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { alert.hidden = true; }, error ? 7500 : 4200);
  }
  function tabTo(index, focus = false) {
    activeTab = tabs[index];
    tabs.forEach((tab) => {
      const active = tab === activeTab;
      const button = $(`${tab}-tab`);
      button.setAttribute('aria-selected', String(active)); button.tabIndex = active ? 0 : -1;
      $(`${tab}-panel`).hidden = !active;
      if (active && focus) button.focus();
    });
    $('inspector-scroll').scrollTop = 0;
  }
  tabs.forEach((tab, index) => {
    const button = $(`${tab}-tab`);
    button.addEventListener('click', () => tabTo(index));
    button.addEventListener('keydown', (event) => {
      const length = tabs.length;
      const next = { ArrowRight: (index + 1) % length, ArrowLeft: (index + length - 1) % length, Home: 0, End: length - 1 }[event.key];
      if (next !== undefined) { event.preventDefault(); tabTo(next, true); }
    });
  });

  function fieldError(inputId, errorId, message) {
    const el = $(errorId);
    if (el.textContent !== message) el.textContent = message;
    el.hidden = !message;
    $(inputId).setAttribute('aria-invalid', String(Boolean(message)));
  }
  function queueRender() {
    if (!state || previewFrame) return;
    previewFrame = requestAnimationFrame(() => {
      previewFrame = 0;
      C.render(ctx, kit, state, { finish: $('finish-preview').checked, light, maskGuide: Boolean(drag) && guides });
    });
  }
  const updateValue = (id, value) => { if ($(id).value !== String(value)) $(id).value = value; };
  function sync() {
    if (!state) return;
    for (const [key, value] of Object.entries(state.fields)) if ($(`field-${key}`)) updateValue(`field-${key}`, value);
    for (const [key, value] of Object.entries(state.transform)) updateValue(`art-${key}`, value);
    for (const [key, value] of Object.entries(state.typography)) updateValue(`type-${key}`, value);
    updateValue('scale-range', state.transform.scale);
    const f = state.fields;
    const rarity = kit.rarities.find((item) => item.id === f.rarity);
    const finish = kit.finishes.find((item) => item.id === f.finish);
    for (const [group, selected] of [['rarities', rarity.id], ['finishes', finish.id]]) {
      for (const button of $(group).children) {
        const active = button.dataset.id === selected;
        button.setAttribute('aria-checked', String(active)); button.tabIndex = active ? 0 : -1;
      }
    }
    $('rarity-name').textContent = rarity.name;
    $('rarity-id').textContent = rarity.id;
    $('finish-note').textContent = finish.palette?.length ? `${finish.description || finish.name} Preview effect is not baked into the PNG.` : 'Finish is recorded as metadata; the effect is preview-only.';
    $('doc-label').textContent = f.name.trim() ? `${f.name.trim()}${state.art?.sample ? '  /  Sample' : ''}` : 'Untitled card';
    $('collection-path').textContent = [f.collection.trim() || 'Unfiled', f.subcollection.trim(), f.series.trim(), f.edition.trim()].filter(Boolean).join(' / ');
    $('card-id').textContent = state.id; $('finish-id').textContent = f.finish; $('created-at').textContent = state.createdAt;
    fieldError('field-name', 'name-error', nameShown ? P.nameError(state) : '');
    fieldError('field-tags', 'tags-error', tagsShown ? P.tagError(f.tags) : '');
    $('art-error').textContent = artProblem; $('art-error').hidden = !artProblem;

    const art = state.art;
    if (thumbArt !== art) {
      if (thumbURL) URL.revokeObjectURL(thumbURL);
      thumbURL = art ? URL.createObjectURL(art.blob) : '';
      if (thumbURL) $('thumb').src = thumbURL; else $('thumb').removeAttribute('src');
      thumbArt = art;
    }
    $('proof').classList.toggle('has-art', Boolean(art));
    $('proof').classList.toggle('reveal-alpha', art ? (!art.sample && art.blob.type !== 'image/jpeg') || state.transform.scale < 100 || state.transform.x !== 0 || state.transform.y !== 0 || state.transform.rotation !== 0 : true);
    $('thumb').hidden = !art; $('art-icon').toggleAttribute('hidden', Boolean(art));
    $('art-name').textContent = art?.name || 'No artwork yet';
    $('art-detail').textContent = art ? `${number.format(art.image.naturalWidth)} × ${number.format(art.image.naturalHeight)} px · ${art.blob.type.split('/')[1].toUpperCase()}` : 'PNG, JPEG or WebP';
    $('choose-art').textContent = art ? 'Replace' : 'Choose file';
    $('remove-art').hidden = !art; $('remove-art').disabled = !art || busy;
    $('reset-art').disabled = !art || busy || P.sameJSON(state.transform, P.transform());
    $('art-controls').disabled = !art || busy;
    $('canvas-help').textContent = art ? 'Drag artwork · arrow keys to nudge' : 'Drop artwork into the preview';
    $('stage-message').classList.add('on-proof');
    $('stage-message').hidden = Boolean(art);
    if (!art && !$('stage-message').firstElementChild) {
      const copy = document.createElement('span'); copy.textContent = 'Drop artwork here';
      $('stage-message').replaceChildren(copy);
    }
    $('undo').disabled = busy || (!back.length && !transaction);
    $('redo').disabled = busy || !forward.length;
    $('zoom-out').disabled = zoomIndex === 0; $('zoom-in').disabled = zoomIndex === zoomSteps.length - 1;
    queueRender();
  }
  function edit(next, refresh = true) {
    if (state === next) return;
    state = next;
    if (refresh) sync(); else queueRender();
  }
  function remember(before) {
    if (before === state) return;
    back.push(before); if (back.length > 40) back.shift();
    forward.length = 0;
    const seen = new Set([state.art]);
    let originalBytes = 0, decodedBytes = 0;
    for (let i = back.length - 1; i >= 0; i--) {
      const art = back[i].art;
      if (!art || seen.has(art)) continue;
      seen.add(art); originalBytes += art.blob.size; decodedBytes += art.image.naturalWidth * art.image.naturalHeight * 4;
      if (originalBytes > 96 * 1024 * 1024 || decodedBytes > 384 * 1024 * 1024) { back.splice(0, i + 1); break; }
    }
  }
  function endEdit() {
    if (!transaction) return;
    const before = transaction.before;
    transaction = null;
    remember(before); sync();
  }
  function apply(next) {
    endEdit();
    const before = state;
    edit(next, false); remember(before); sync();
  }
  function live(key, next) {
    if (transaction?.key !== key) { endEdit(); transaction = { key, before: state }; }
    edit(next);
  }
  function history(redo = false) {
    if (!state || busy) return;
    cancelDrag(false); endEdit();
    const from = redo ? forward : back;
    if (!from.length) return;
    (redo ? back : forward).push(state);
    artProblem = ''; edit(from.pop());
  }
  function dimensions() {
    if (!kit) return;
    const viewport = $('viewport');
    const fit = Math.max(95, Math.min(viewport.clientWidth - 85, viewport.clientHeight * 0.701 * kit.width / kit.height, 635));
    const w = Math.round(fit * zoomSteps[zoomIndex]);
    const atCenter = viewport.scrollWidth - viewport.clientWidth > 1 || viewport.scrollHeight - viewport.clientHeight > 1;
    if (w !== lastProofWidth) {
      $('proof').style.setProperty('--proof-width', `${w}px`); lastProofWidth = w;
      if (atCenter || zoomIndex !== 3) {
        viewport.scrollLeft = (viewport.scrollWidth - viewport.clientWidth) / 2;
        viewport.scrollTop = (viewport.scrollHeight - viewport.clientHeight) / 2;
      }
    }
    $('zoom-fit').textContent = zoomIndex === 3 ? 'Fit' : `${Math.round(zoomSteps[zoomIndex] * 100)}%`;
    queueRulers();
  }
  function queueRulers() {
    if (!kit || rulerFrame) return;
    rulerFrame = requestAnimationFrame(() => {
      rulerFrame = 0;
      if (!guides) return;
      const sheet = canvas.getBoundingClientRect(), view = $('viewport').getBoundingClientRect();
      const step = (sheet.width / kit.width) < 0.19 ? 500 : (sheet.width / kit.width) < 0.42 ? 250 : 100;
      for (const [axis, px, origin, screen] of [['top', 'left', sheet.left - view.left, view.width], ['left', 'top', sheet.top - view.top, view.height]]) {
        const ratio = sheet.width / kit.width;
        if (!ratio) continue;
        const items = document.createDocumentFragment();
        for (let i = Math.ceil(-origin / (step * ratio)) * step; origin + i * ratio < screen - 20; i += step) {
          const mark = document.createElement('span'); mark.textContent = String(i); mark.style[px] = `${Math.round(origin + i * ratio)}px`; items.append(mark);
        }
        $(`ruler-${axis}`).replaceChildren(items);
      }
    });
  }
  function zoom(index) { zoomIndex = C.clamp(index, 0, zoomSteps.length - 1); dimensions(); sync(); }
  function point(event) {
    const rect = canvas.getBoundingClientRect();
    return { x: (event.clientX - rect.left) * kit.width / rect.width, y: (event.clientY - rect.top) * kit.height / rect.height };
  }
  function nudge(base, dx, dy) {
    return { ...base, x: Math.round(C.clamp(base.x + dx, -kit.width, kit.width)), y: Math.round(C.clamp(base.y + dy, -kit.height, kit.height)) };
  }
  function cancelDrag(commit) {
    if (!drag) return;
    const { before, pointer } = drag; drag = null;
    if (canvas.hasPointerCapture(pointer)) canvas.releasePointerCapture(pointer);
    if (commit) remember(before); else edit(before, false);
    sync();
  }
  canvas.addEventListener('pointerdown', (event) => {
    if (!state?.art || busy || drag || event.button !== 0) return;
    const p = point(event);
    if (!C.insideArtwork(ctx, kit, p.x, p.y)) return;
    endEdit(); drag = { ...p, before: state, pointer: event.pointerId };
    canvas.setPointerCapture(event.pointerId); queueRender();
  });
  canvas.addEventListener('pointermove', (event) => {
    if (!state) return;
    const p = point(event);
    if ($('finish-preview').checked && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      light = (p.x / kit.width) * 2 - 1; queueRender();
    }
    if (drag && event.pointerId === drag.pointer) {
      const next = nudge(drag.before.transform, p.x - drag.x, p.y - drag.y);
      if (!P.sameJSON(state.transform, next)) {
        edit(P.sameJSON(drag.before.transform, next) ? drag.before : { ...state, transform: next }, false);
        for (const key of ['x', 'y']) updateValue(`art-${key}`, next[key]);
      }
    }
  });
  canvas.addEventListener('pointerleave', () => { light = 0; queueRender(); });
  canvas.addEventListener('pointerup', (event) => { if (drag?.pointer === event.pointerId) cancelDrag(true); });
  canvas.addEventListener('pointercancel', () => cancelDrag(false));
  canvas.addEventListener('lostpointercapture', () => cancelDrag(false));
  canvas.addEventListener('keydown', (event) => {
    if (!state?.art || busy) return;
    const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    const delta = directions[event.key];
    if (!delta) return;
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    apply({ ...state, transform: nudge(state.transform, delta[0] * step, delta[1] * step) });
  });

  function bindNumber(element, group, field, limits) {
    element.addEventListener('input', () => {
      if (!state || busy || element.value === '' || !Number.isFinite(element.valueAsNumber)) return;
      const [min, max] = limits();
      if (element.valueAsNumber < min || element.valueAsNumber > max) return;
      if (state[group][field] !== element.valueAsNumber) {
        live(element.id, { ...state, [group]: { ...state[group], [field]: element.valueAsNumber } });
      }
    });
    function finishNumber() {
      if (!state || busy) return;
      const [min, max] = limits();
      if (element.value !== '' && Number.isFinite(element.valueAsNumber)) {
        const raw = C.clamp(element.valueAsNumber, min, max);
        if (raw !== state[group][field]) live(element.id, { ...state, [group]: { ...state[group], [field]: raw } });
      }
      endEdit(); sync();
    }
    element.addEventListener('blur', finishNumber);
    element.addEventListener('change', finishNumber);
    element.addEventListener('keydown', (event) => { if (event.key === 'Enter') { event.preventDefault(); finishNumber(); } });
  }
  P.fieldsList.forEach((key) => {
    const input = $(`field-${key}`);
    if (!input) return;
    input.addEventListener('input', () => {
      if (!state || busy) return;
      if (key === 'tags') tagsShown = true;
      live(input.id, { ...state, fields: { ...state.fields, [key]: input.value } });
    });
    input.addEventListener('blur', endEdit);
  });
  for (const key of ['scale', 'x', 'y', 'rotation']) bindNumber($(`art-${key}`), 'transform', key, () => P.bounds(kit)[key]);
  bindNumber($('scale-range'), 'transform', 'scale', () => P.bounds(kit).scale);
  for (const key of ['size', 'x', 'y']) bindNumber($(`type-${key}`), 'typography', key, () => P.typeBounds[key]);
  $('type-align').addEventListener('change', () => { if (state && !busy) apply({ ...state, typography: { ...state.typography, align: $('type-align').value } }); });

  function radioGroup(group, items, create, select) {
    items.forEach((item, index) => {
      const btn = document.createElement('button');
      btn.type = 'button'; btn.setAttribute('role', 'radio'); btn.dataset.id = item.id;
      btn.setAttribute('aria-label', item.name); btn.title = item.name;
      create(btn, item);
      btn.addEventListener('click', () => select(item));
      btn.addEventListener('keydown', (event) => {
        const count = items.length;
        const next = { ArrowRight: (index + 1) % count, ArrowDown: (index + 1) % count, ArrowLeft: (index + count - 1) % count, ArrowUp: (index + count - 1) % count, Home: 0, End: count - 1 }[event.key];
        if (next !== undefined && !busy) { event.preventDefault(); select(items[next]); $(group).children[next].focus(); }
      });
      $(group).append(btn);
    });
  }
  function setRarity(item) {
    if (busy || state.fields.rarity === item.id) return;
    const current = kit.rarities.find((rarity) => rarity.id === state.fields.rarity);
    const followDefault = current.defaultFinish === state.fields.finish;
    apply({ ...state, fields: { ...state.fields, rarity: item.id, finish: followDefault ? item.defaultFinish : state.fields.finish } });
  }
  function setFinish(item) { if (!busy && state.fields.finish !== item.id) apply({ ...state, fields: { ...state.fields, finish: item.id } }); }

  function setBusy(value, label = '') {
    busy = value; $('workspace').setAttribute('aria-busy', String(value));
    $('export').querySelector('span').textContent = label || 'Export PNG';
    document.querySelectorAll('[data-lock]').forEach((button) => { button.disabled = value; });
    $('open').disabled = value;
    document.querySelectorAll('.inspector input, .inspector select').forEach((el) => { el.disabled = value; });
    sync();
  }
  async function job(work, label, onError = (error) => notify(error.message, true)) {
    if (!state || busy) return;
    cancelDrag(false); endEdit(); setBusy(true, label);
    try { await work(); } catch (error) { onError(error); } finally { setBusy(false); }
  }
  function download(blob, name) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a'); link.href = url; link.download = name;
    document.body.append(link); link.click(); link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30_000);
  }
  function badInput() {
    if (P.nameError(state)) {
      nameShown = true; tabTo(0); sync(); $('field-name').focus(); return true;
    }
    if (P.tagError(state.fields.tags)) {
      tagsShown = true; tabTo(1); sync(); $('field-tags').focus(); return true;
    }
    return false;
  }
  async function exportCard() {
    if (!state || busy || badInput()) return;
    await job(async () => {
      const expected = P.metadata(state, kit);
      const render = document.createElement('canvas'); render.width = kit.width; render.height = kit.height;
      C.render(render.getContext('2d'), kit, state);
      const raw = await C.encodeCanvas(render);
      const png = new Blob([RelisPNG.insert(await raw.arrayBuffer(), expected)], { type: 'image/png' });
      const verified = RelisPNG.extract(await png.arrayBuffer());
      const decoded = await C.loadBlob(png);
      if (!P.sameJSON(expected, verified.metadata) || verified.width !== kit.width || verified.height !== kit.height ||
        decoded.naturalWidth !== kit.width || decoded.naturalHeight !== kit.height) throw Error('The export did not validate. No file was saved.');
      download(png, P.filename(state, 'png'));
      notify(`PNG verified · ${number.format(kit.width)} × ${number.format(kit.height)} px with Relis metadata.`);
    }, 'Verifying PNG…');
  }
  async function saveProject() {
    await job(async () => {
      const saved = await P.pack(state, kit);
      download(new Blob([JSON.stringify(saved, null, 2)], { type: 'application/json' }), P.filename(state, 'relis'));
      cleanState = state; notify('Editable project exported. Keep it to revise this card later.');
    });
  }
  async function inspect(file) {
    if (file.size > 64 * 1024 * 1024) { notify('Choose a PNG under 64 MiB to verify.', true); return; }
    function show(result, data) {
      $('verify-result').textContent = result;
      $('verify-data').hidden = !data; $('verify-data').textContent = data ? JSON.stringify(data, null, 2) : '';
      $('verify-dialog').showModal();
    }
    await job(async () => {
      const result = RelisPNG.extract(await file.arrayBuffer());
      const decoded = await C.loadBlob(file.slice(0, file.size, 'image/png'));
      if (result.width !== decoded.naturalWidth || result.height !== decoded.naturalHeight) throw Error('Decoded size does not match the PNG header.');
      show(`Valid Relis PNG · ${number.format(result.width)} × ${number.format(result.height)} px`, result.metadata);
    }, undefined, (error) => show(error.message));
  }
  function resetErrors() { nameShown = false; tagsShown = false; artProblem = ''; }
  async function importArt(file) {
    artProblem = '';
    await job(async () => {
      $('art-name').textContent = 'Decoding artwork…';
      const art = await P.artFromFile(file);
      apply({ ...state, art, transform: P.transform() });
      notify('Artwork placed. Drag it in the preview to reframe.');
    }, undefined, (error) => { artProblem = error.message; tabTo(0); });
  }
  function useFile(input, callback) {
    $(input).addEventListener('change', () => {
      const file = $(input).files[0]; $(input).value = '';
      if (file) callback(file);
    });
  }
  useFile('art-input', importArt);
  useFile('project-input', (file) => job(async () => {
    const opened = await P.unpack(file, kit);
    resetErrors(); apply(opened); cleanState = opened; tabTo(0); zoom(3);
    notify('Project opened. Its original card ID was preserved.');
  }));
  useFile('png-input', inspect);
  $('choose-art').addEventListener('click', () => $('art-input').click());
  $('open').addEventListener('click', () => { if (!busy) $('project-input').click(); });
  $('export').addEventListener('click', exportCard);
  $('save-project').addEventListener('click', saveProject);
  $('inspect-png').addEventListener('click', () => $('png-input').click());
  $('undo').addEventListener('click', () => history()); $('redo').addEventListener('click', () => history(true));
  $('zoom-out').addEventListener('click', () => zoom(zoomIndex - 1)); $('zoom-in').addEventListener('click', () => zoom(zoomIndex + 1)); $('zoom-fit').addEventListener('click', () => zoom(3));
  $('viewport').addEventListener('scroll', queueRulers, { passive: true });
  new ResizeObserver(dimensions).observe($('viewport'));
  $('guides').addEventListener('click', () => {
    guides = !guides; $('guides').setAttribute('aria-pressed', String(guides));
    $('stage').classList.toggle('no-guides', !guides); queueRulers(); queueRender();
  });
  $('finish-preview').addEventListener('change', () => { light = 0; queueRender(); });
  $('reset-art').addEventListener('click', () => apply({ ...state, transform: P.transform() }));
  $('remove-art').addEventListener('click', () => { artProblem = ''; apply({ ...state, art: null, transform: P.transform() }); });
  $('reset-card').addEventListener('click', () => {
    resetErrors(); apply({ ...P.blank(kit), id: state.id, createdAt: state.createdAt });
    notify('Composition reset. Undo restores the previous draft.');
  });
  $('new-card').addEventListener('click', () => {
    endEdit();
    $('new-copy').textContent = cleanState === state ? 'Start a distinct card with a new ID and empty artwork and text.' : 'This starts a new card. Use Undo to recover this draft, or save a project file to keep it.';
    $('new-dialog').returnValue = 'cancel'; $('new-dialog').showModal();
  });
  $('new-dialog').addEventListener('close', () => {
    if ($('new-dialog').returnValue !== 'new' || busy) return;
    resetErrors(); apply(P.next(kit, state, $('carry').checked)); cleanState = state; tabTo(0); zoom(3);
    $('field-name').focus(); notify('New card started. Choose artwork or drop it onto the preview.');
  });
  function theme(next) {
    const paper = next === 'paper';
    document.documentElement.dataset.theme = next;
    $('theme-label').textContent = paper ? 'Paper' : 'Night';
    $('theme-icon').setAttribute('href', paper ? '#i-sun' : '#i-moon');
    $('theme').setAttribute('aria-label', `Switch to ${paper ? 'Night' : 'Paper'} theme`);
    try { localStorage.setItem('relis.studio.theme', next); } catch { /* Preference is optional on file URLs. */ }
  }
  $('theme').addEventListener('click', () => theme(document.documentElement.dataset.theme === 'paper' ? 'night' : 'paper'));
  try { if (localStorage.getItem('relis.studio.theme') === 'paper') theme('paper'); } catch { /* Private mode can disable storage. */ }

  const fileDrag = (event) => Array.from(event.dataTransfer?.types || []).includes('Files');
  for (const eventName of ['dragover', 'drop']) window.addEventListener(eventName, (event) => { if (fileDrag(event)) event.preventDefault(); });
  const drop = (event) => {
    if (!fileDrag(event)) return;
    event.preventDefault();
    stageDepth = 0; $('stage').classList.remove('dragover');
    if (event.dataTransfer.files.length !== 1) { notify('Drop one artwork file at a time.', true); return; }
    importArt(event.dataTransfer.files[0]);
  };
  $('stage').addEventListener('dragenter', (event) => {
    if (!fileDrag(event) || busy) return;
    stageDepth++; $('stage').classList.add('dragover');
  });
  $('stage').addEventListener('dragleave', (event) => {
    if (!fileDrag(event)) return;
    stageDepth = Math.max(0, stageDepth - 1); if (!stageDepth) $('stage').classList.remove('dragover');
  });
  for (const id of ['stage', 'art-file']) {
    $(id).addEventListener('dragover', (event) => { if (fileDrag(event)) { event.preventDefault(); event.dataTransfer.dropEffect = busy ? 'none' : 'copy'; } });
    $(id).addEventListener('drop', drop);
  }
  document.addEventListener('keydown', (event) => {
    if (!state || busy || event.isComposing || document.querySelector('dialog[open]')) return;
    if (event.key === 'Escape' && drag) { cancelDrag(false); return; }
    if (!event.ctrlKey && !event.metaKey || event.altKey) return;
    const key = event.key.toLowerCase();
    if (key === 'z' || key === 'y') { event.preventDefault(); history(event.shiftKey || key === 'y'); }
    if (key === 'o') { event.preventDefault(); $('project-input').click(); }
    if (key === 's') { event.preventDefault(); saveProject(); }
  });

  async function boot() {
    try {
      await Promise.all([document.fonts.load('400 14px "Studio Sans"'), document.fonts.load('650 32px "Studio Sans"'), document.fonts.load('12px "Studio Mono"')]);
      kit = await C.loadKit(globalThis.RelisTemplate);
      canvas.width = kit.width; canvas.height = kit.height;
      $('dimensions').textContent = `${number.format(kit.width)} × ${number.format(kit.height)} px`;
      $('template-label').textContent = [kit.label, kit.kitLabel].filter(Boolean).join(' / ');
      $('template-version').textContent = kit.version;
      radioGroup('rarities', kit.rarities, (btn, item) => {
        btn.className = 'rarity'; const img = document.createElement('img'); img.src = item.emblem; img.alt = ''; btn.append(img);
      }, setRarity);
      radioGroup('finishes', kit.finishes, (btn, item) => { btn.className = 'finish-option'; btn.textContent = item.name; }, setFinish);
      for (const [key, [min, max]] of Object.entries(P.bounds(kit))) { $(`art-${key}`).min = min; $(`art-${key}`).max = max; }
      let starting = P.blank(kit);
      if (kit.images.sample) {
        const image = kit.images.sample;
        const sampleCanvas = document.createElement('canvas'); sampleCanvas.width = image.naturalWidth; sampleCanvas.height = image.naturalHeight;
        sampleCanvas.getContext('2d').drawImage(image, 0, 0);
        const blob = await C.encodeCanvas(sampleCanvas);
        const art = { image: await C.loadBlob(blob), blob, name: kit.sample.fileName || 'sample.png', sample: true };
        const sampleFields = Object.fromEntries(P.fieldsList.filter((key) => typeof kit.sample[key] === 'string').map((key) => [key, kit.sample[key]]));
        if (!kit.rarities.some((item) => item.id === sampleFields.rarity)) delete sampleFields.rarity;
        if (!kit.finishes.some((item) => item.id === sampleFields.finish)) delete sampleFields.finish;
        starting = { ...starting, fields: { ...starting.fields, ...sampleFields }, art };
      }
      state = starting; cleanState = state;
      $('proof').hidden = false;
      const b = kit.artwork.bounds;
      $('proof').style.setProperty('--checker-clip', `inset(${100*b.y/kit.height}% ${100*(kit.width-b.x-b.width)/kit.width}% ${100*(kit.height-b.y-b.height)/kit.height}% ${100*b.x/kit.width}%)`);
      setBusy(false); dimensions();
    } catch (error) {
      $('doc-label').textContent = 'Template unavailable'; $('stage-message').textContent = `Could not open the template. ${error.message}`;
      $('workspace').setAttribute('aria-busy', 'false'); $('open').disabled = true;
    }
  }
  boot();
})();

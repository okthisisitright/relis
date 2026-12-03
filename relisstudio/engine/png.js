(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.RelisPNG = api;
})(globalThis, function () {
  'use strict';
  const signature = Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10);
  const key = 'relis.card';
  const utf8 = new TextEncoder();
  const decode = new TextDecoder('utf-8', { fatal: true });
  const table = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = (n & 1) ? 0xedb88320 ^ (n >>> 1) : n >>> 1;
    return n >>> 0;
  });
  const crc = (bytes, start = 0, end = bytes.length) => {
    let n = 0xffffffff;
    for (let i = start; i < end; i++) n = table[(n ^ bytes[i]) & 255] ^ (n >>> 8);
    return (n ^ 0xffffffff) >>> 0;
  };
  function scan(input) {
    const data = input instanceof Uint8Array ? input : new Uint8Array(input);
    if (!signature.every((byte, i) => data[i] === byte)) throw Error('This file is not a PNG.');
    const view = new DataView(data.buffer, data.byteOffset, data.byteLength);
    let cursor = 8, width, height, endOffset, seenIDAT = false;
    const relis = [];
    while (cursor + 12 <= data.length) {
      const length = view.getUint32(cursor);
      const offset = cursor + 8, stop = offset + length, next = stop + 4;
      if (length > 0x7fffffff || next > data.length) throw Error('The PNG has a truncated chunk.');
      const type = String.fromCharCode(...data.subarray(cursor + 4, offset));
      if (!/^[A-Za-z]{4}$/.test(type) || crc(data, cursor + 4, stop) !== view.getUint32(stop)) {
        throw Error('The PNG contains an invalid chunk or checksum.');
      }
      if (cursor === 8 && type !== 'IHDR') throw Error('The PNG header is missing.');
      if (type === 'IHDR') {
        if (cursor !== 8 || length !== 13) throw Error('Invalid PNG header.');
        width = view.getUint32(offset); height = view.getUint32(offset + 4);
        if (!width || !height || width > 0x7fffffff || height > 0x7fffffff) throw Error('Invalid PNG dimensions.');
      }
      if (type === 'IDAT') seenIDAT = true;
      if (type === 'iTXt' && length > key.length && data[offset + key.length] === 0 &&
        [...key].every((c, i) => c.charCodeAt(0) === data[offset + i])) {
        relis.push({ cursor, next, start: offset + key.length + 1, stop });
      }
      if (type === 'IEND') {
        if (length || !seenIDAT || next !== data.length) throw Error('Invalid PNG end or image data.');
        endOffset = cursor; break;
      }
      cursor = next;
    }
    if (endOffset === undefined) throw Error('The PNG is missing its end chunk.');
    return { data, width, height, endOffset, relis };
  }
  function extract(input) {
    const { data, width, height, relis } = scan(input);
    if (!relis.length) throw Error('No Relis metadata was found. Use the original export.');
    if (relis.length !== 1) throw Error('The PNG contains ambiguous duplicate Relis metadata.');
    const { start, stop } = relis[0];
    let i = start;
    if (stop - i < 5 || data[i++] !== 0 || data[i++] !== 0) {
      throw Error('Relis metadata must be uncompressed iTXt.');
    }
    for (let field = 0; field < 2; field++) {
      while (i < stop && data[i] !== 0) i++;
      if (i === stop) throw Error('The iTXt header is incomplete.');
      i++;
    }
    let metadata;
    try { metadata = JSON.parse(decode.decode(data.subarray(i, stop))); }
    catch { throw Error('The Relis payload is not valid UTF-8 JSON.'); }
    validateMetadata(metadata);
    return { metadata, width, height };
  }
  function insert(input, metadata) {
    validateMetadata(metadata);
    const { data, endOffset, relis } = scan(input);
    const body = utf8.encode(`${key}\0\0\0\0\0${JSON.stringify(metadata)}`);
    const chunk = new Uint8Array(body.length + 12);
    const view = new DataView(chunk.buffer);
    view.setUint32(0, body.length);
    chunk.set(utf8.encode('iTXt'), 4); chunk.set(body, 8);
    view.setUint32(body.length + 8, crc(chunk, 4, body.length + 8));
    const result = new Uint8Array(data.length + chunk.length - relis.reduce((n, r) => n + r.next - r.cursor, 0));
    let from = 0, to = 0;
    for (const r of relis) {
      result.set(data.subarray(from, r.cursor), to);
      to += r.cursor - from; from = r.next;
    }
    result.set(data.subarray(from, endOffset), to); to += endOffset - from;
    result.set(chunk, to); result.set(data.subarray(endOffset), to + chunk.length);
    return result;
  }
  const identifier = /^[a-z0-9][a-z0-9._-]{0,95}$/;
  const uuid = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/;
  const isText = (v, max) => typeof v === 'string' && v.trim().length > 0 && Array.from(v).length <= max;
  function validateMetadata(m) {
    if (!m || m.format !== key) throw Error('This is not a Relis card.');
    if (m.schemaVersion !== 1) throw Error(`Unsupported Relis schema version: ${String(m.schemaVersion)}.`);
    const id = (v) => typeof v === 'string' && identifier.test(v);
    const group = (v) => v && id(v.id) && isText(v.name, 100);
    if (typeof m.id !== 'string' || !uuid.test(m.id) || !isText(m.name, 160) || !id(m.rarity) || !group(m.collection) ||
      !id(m.templateVersion) || !id(m.finish) || typeof m.createdAt !== 'string' ||
      !/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z$/.test(m.createdAt) ||
      !Number.isFinite(Date.parse(m.createdAt)) || new Date(m.createdAt).toISOString() !== m.createdAt ||
      !Array.isArray(m.tags) || m.tags.length > 20 || !m.tags.every((tag) => isText(tag, 48))) {
      throw Error('Relis metadata is missing a required field or contains an invalid value.');
    }
    for (const [field, max] of [['description', 240], ['series', 100], ['edition', 100]]) {
      if (Object.hasOwn(m, field) && !isText(m[field], max)) throw Error(`Invalid Relis field: ${field}.`);
    }
    if (Object.hasOwn(m, 'subcollection') && !group(m.subcollection)) throw Error('Invalid Relis subcollection.');
    return m;
  }
  return { insert, extract, validateMetadata, crc, identifier, uuid };
});

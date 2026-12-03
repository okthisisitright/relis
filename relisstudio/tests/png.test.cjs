'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const zlib = require('node:zlib');
const { insert, extract, crc, validateMetadata } = require('../engine/png.js');

const meta = {
  format: 'relis.card', schemaVersion: 1, id: 'dd3a021a-0efe-4530-9a24-522a6bbc93f0', name: 'Écho شاہکار 雪',
  description: 'Crête du nord', rarity: 'epic', collection: { id: 'c-d677b0f2853db52b', name: '北の空' },
  subcollection: { id: 'c-cb5d041a921278fd', name: 'مجموعہ' }, series: '試作', edition: 'α', tags: ['南', 'پہاڑ'],
  templateVersion: 'proof-1', finish: 'chrome', createdAt: '2026-12-03T03:17:42.119Z'
};
const sign = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
function chunk(type, contents) {
  const bytes = Buffer.concat([Buffer.from(type), Buffer.from(contents)]);
  const len = Buffer.alloc(4), end = Buffer.alloc(4);
  len.writeUInt32BE(contents.length); end.writeUInt32BE(zlib.crc32(bytes));
  return Buffer.concat([len, bytes, end]);
}
const png = Buffer.concat([
  sign, chunk('IHDR', [0, 0, 0, 1, 0, 0, 0, 1, 8, 6, 0, 0, 0]),
  chunk('IDAT', zlib.deflateSync(Buffer.from([0, 20, 35, 75, 0]))), chunk('IEND', [])
]);

test('UTF-8 iTXt fields, lengths and CRC match an independent PNG writer', () => {
  const data = Buffer.from(insert(png, meta));
  assert.deepEqual(extract(data), { metadata: meta, width: 1, height: 1 });
  const text = Buffer.from(`relis.card\0\0\0\0\0${JSON.stringify(meta)}`, 'utf8');
  const expected = Buffer.concat([png.subarray(0, -12), chunk('iTXt', text), png.subarray(-12)]);
  assert.deepEqual(data, expected);
  assert.equal(crc(new TextEncoder().encode('123456789')), 0xcbf43926);
});

test('replacement emits exactly one Relis chunk and preserves other chunks', () => {
  const extra = chunk('iTXt', Buffer.from('other\0\0\0\0\0language fields follow'));
  const withOther = Buffer.concat([png.subarray(0, -12), extra, png.subarray(-12)]);
  const newMeta = { ...meta, name: 'Another name' };
  const replacement = insert(insert(withOther, meta), newMeta);
  assert.deepEqual(extract(replacement).metadata, newMeta);
  assert.ok(Buffer.from(replacement).includes(extra));
});

test('reader accepts matching chunks away from IEND but rejects missing, duplicate or compressed metadata', () => {
  const valid = Buffer.from(insert(png, meta));
  const itxt = valid.subarray(png.length - 12, -12);
  assert.deepEqual(extract(Buffer.concat([png.subarray(0, 33), itxt, png.subarray(33)])).metadata, meta);
  assert.throws(() => extract(png), /No Relis/);
  assert.throws(() => extract(Buffer.concat([valid.subarray(0, -12), itxt, valid.subarray(-12)])), /duplicate/);
  const zipped = chunk('iTXt', Buffer.concat([Buffer.from([114, 101, 108, 105, 115, 46, 99, 97, 114, 100, 0, 1, 0, 0, 0]), zlib.deflateSync(JSON.stringify(meta))]));
  assert.throws(() => extract(Buffer.concat([png.subarray(0, -12), zipped, png.subarray(-12)])), /uncompressed/);
});

test('rejects invalid checksum, signature, truncation, unsupported versions, timestamps and fields', () => {
  const data = insert(png, meta);
  const bad = data.slice(); bad[50] ^= 16;
  assert.throws(() => extract(bad), /checksum/);
  assert.throws(() => extract(data.subarray(1)), /not a PNG/);
  assert.throws(() => extract(data.subarray(0, -3)), /missing its end/);
  assert.throws(() => validateMetadata({ ...meta, schemaVersion: 2 }), /Unsupported/);
  assert.throws(() => validateMetadata({ ...meta, createdAt: '2026-02-30T00:00:00.000Z' }), /invalid/);
  assert.throws(() => validateMetadata({ ...meta, name: ' ', tags: [] }), /invalid/);
  assert.throws(() => validateMetadata({ ...meta, edition: 123 }), /edition/);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { webm } from '../src/core/webm.js';

test('o WebM tem um índice que aponta pro começo de cada grupo de quadros', async () => {
  const frames = Array.from({ length: 70 }, (_, i) => ({ data: new Uint8Array(500 + i).fill(7), key: i % 30 === 0, at: i * 33 }));
  const b = Buffer.from(await webm(frames, { width: 64, height: 64, duration: 70 * 33 }).arrayBuffer());
  const seg = b.indexOf(Buffer.from([0x18, 0x53, 0x80, 0x67]));
  let n = 1;
  while (!(b[seg + 4] & (0x100 >> n))) n++;
  const start = seg + 4 + n;
  let at = b.indexOf(Buffer.from([0x1c, 0x53, 0xbb, 0x6b]));
  let found = 0;
  while ((at = b.indexOf(Buffer.from([0xf1, 0x84]), at)) > 0 && found < 3) {
    const pos = b.readUInt32BE(at + 2);
    assert.equal(b.readUInt32BE(start + pos), 0x1f43b675);
    found++;
    at += 6;
  }
  assert.equal(found, 3);
});

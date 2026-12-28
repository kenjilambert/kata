import test from 'node:test';
import assert from 'node:assert/strict';
import { materialOf, mainInks, heightOf } from '../src/core/material.js';
import { glbOf, png16 } from '../src/core/materialFiles.js';

// um quadrado claro no meio de um fundo escuro
const art = (w = 64, h = 64) => {
  const data = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data.fill(x >= w / 4 && x < (w * 3) / 4 && y >= h / 4 && y < (h * 3) / 4 ? 240 : 10, (y * w + x) * 4, (y * w + x) * 4 + 3);
  return { data, w, h };
};
const px = (m, x, y) => [...m.slice((y * 64 + x) * 4, (y * 64 + x) * 4 + 3)];

test('o relevo olha pro lado certo: OpenGL sobe no verde, DirectX desce', () => {
  const m = materialOf(art(), { soft: 0, amt: 200 });
  assert.deepEqual(px(m.normal, 32, 32), [128, 128, 255]);
  assert.ok(px(m.normal, 16, 32)[0] < 120, 'beirada da esquerda vira pra esquerda');
  assert.ok(px(m.normal, 47, 32)[0] > 136, 'beirada da direita vira pra direita');
  assert.ok(px(m.normal, 32, 16)[1] > 136, 'beirada de cima vira pra cima');
  assert.ok(px(materialOf(art(), { soft: 0, amt: 200, flip: true }).normal, 32, 16)[1] < 120);
});
test('altura por cor, invertida, e metal só no alto', () => {
  const { inks, flat } = mainInks(art());
  assert.equal(flat, true);
  assert.deepEqual(inks.map((i) => i.h), [0, 100]);
  const z = heightOf(art(), { from: 'ink', inks, soft: 0 });
  assert.deepEqual([z[0], z[32 * 64 + 32]], [0, 1]);
  assert.equal(heightOf(art(), { from: 'ink', inks, soft: 0, invert: true })[0], 1);
  const m = materialOf(art(), { metal: 'high', soft: 0 });
  assert.deepEqual([px(m.orm, 0, 0)[2], px(m.orm, 32, 32)[2]], [0, 255]);
});
test('os arquivos saem inteiros', async () => {
  const m = materialOf(art());
  const b = new Uint8Array(await (await png16(m.height, 64, 64)).arrayBuffer());
  assert.deepEqual([b[24], b[25]], [16, 0], '16 bits, cinza');
  const p = new Blob([new Uint8Array(10)]);
  const g = new DataView(await (await glbOf({ color: p, normal: p, orm: p, w: 64, h: 64 })).arrayBuffer());
  assert.equal(g.getUint32(0, true), 0x46546c67);
  assert.equal(g.getUint32(8, true), g.byteLength);
  const json = JSON.parse(new TextDecoder().decode(new Uint8Array(g.buffer, 20, g.getUint32(12, true))));
  for (const v of json.bufferViews) assert.ok(v.byteOffset % 4 === 0 && v.byteOffset + v.byteLength <= json.buffers[0].byteLength);
});

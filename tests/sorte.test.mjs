import test from 'node:test';
import assert from 'node:assert/strict';
import { presence } from '../src/core/vivid.js';
const px = (list) => list.flatMap((v) => (Array.isArray(v) ? [...v, 255] : [v, v, v, 255]));
test('imagem lisa ou quase preta não tem presença', () => {
  assert.equal(presence(px(Array(100).fill(12))), 0);
  assert.equal(presence(px(Array.from({ length: 100 }, (_, i) => (i % 2 ? 10 : 34)))), 0);
});
test('xadrez, cor forte no escuro e desenho claro no claro aparecem', () => {
  assert.ok(presence(px(Array.from({ length: 100 }, (_, i) => (i % 2 ? 10 : 240)))) > 0.4);
  assert.ok(presence(px(Array.from({ length: 100 }, (_, i) => (i % 5 ? 10 : [237, 66, 46])))) > 0.15);
  assert.ok(presence(px(Array.from({ length: 100 }, (_, i) => (i % 5 ? 245 : [150, 170, 160])))) > 0.15);
});

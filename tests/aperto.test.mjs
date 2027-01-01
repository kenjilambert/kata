// Botão apertado na beirada não pode encolher pra fora do dedo: o clique se perde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { sink } from '../src/ui/press.js';

const inside = (size, s, at) => Math.abs(at - size / 2) < (size * s) / 2;

test('em qualquer ponto do botão, ele continua embaixo do ponteiro', () => {
  for (const [w, h] of [[22, 24], [38, 38], [50, 56], [120, 40], [308, 40], [600, 60]])
    for (let x = 0.5; x < w; x += 0.5)
      for (let y = 0.5; y < h; y += 0.5) {
        const s = sink(w, h, x, y);
        assert.ok(s <= 1 && (s === 1 || (inside(w, s, x) && inside(h, s, y))), `${w}x${h} em ${x},${y}: ${s}`);
      }
});

test('no meio ele ainda afunda', () => {
  assert.ok(sink(38, 38, 19, 19) < 0.9);
  assert.ok(sink(300, 40, 150, 20) < 0.99);
});

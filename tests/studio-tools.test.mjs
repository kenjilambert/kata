import test from 'node:test';
import assert from 'node:assert/strict';
import { newMesh, meshAt, meshMoved, meshResize, cleanMesh, cleanTrail, evenPoints } from '../src/modules/studio/warp.js';
import { valueAt, putKey, cleanTracks, LAYER_PARAMS } from '../src/modules/studio/timeline.js';
import { readFormula, FORMULA_IDEAS, FORMULA_DEFAULT } from '../src/modules/studio/formula.js';
import { linesSvg, LINE_FX } from '../src/modules/studio/lines.js';
import { healArea } from '../src/modules/studio/heal.js';
import { FX, makeFx, cleanStack, cleanDots } from '../src/modules/studio/effects.js';
import { WORDS } from '../src/modules/studio/words.js';

test('malha: parada não mexe, e mudar o número de pontos guarda a forma', () => {
  const m = newMesh(4);
  assert.equal(meshMoved(m), false);
  m.d[2 * 5] = 100;
  assert.equal(meshMoved(m), true);
  assert.ok(Math.abs(meshAt(m, 1 / 3, 1 / 3)[0] - 0.1) < 1e-6);
  assert.ok(Math.abs(meshAt(meshResize(m, 7), 1 / 3, 1 / 3)[0] - 0.1) < 0.02);
  assert.equal(cleanMesh({ n: 99, d: ['x'] }).d.length, 2 * cleanMesh({ n: 99 }).n ** 2);
});
test('linha do tempo: passa pelos pontos e emenda', () => {
  const k = putKey(putKey([], 0, 10, 1), 500, 30, 1);
  assert.equal(valueAt(k, 0, true), 10);
  assert.equal(valueAt(k, 0.5, true), 30);
  assert.ok(Math.abs(valueAt(k, 0.75, true) - 20) < 1);
  assert.equal(valueAt(k, 0.9, false), 30);
  assert.deepEqual(cleanTracks({ nada: [[0, 1]], x: 'lixo' }, LAYER_PARAMS), {});
});
test('fórmula: aceita as prontas e recusa código de fora', () => {
  for (const [, list] of FORMULA_IDEAS) for (const f of list) assert.ok(readFormula(f).glsl, f);
  for (const f of FORMULA_DEFAULT) assert.ok(readFormula(f).glsl, f);
  for (const bad of ['sin(', 'x;discard', 'gl_FragColor', 'while(1)', '', 'x y', 'texture(uSrc,x)']) assert.ok(!readFormula(bad).glsl, bad);
});
test('traços em SVG: os cinco efeitos saem com desenho', () => {
  const px = new Uint8ClampedArray(80 * 80 * 4).map((_, i) => (i % 4 === 3 ? 255 : (i >> 4) % 255));
  for (const id of LINE_FX) {
    const r = linesSvg(id, makeFx(id).v, px, 80, 80, { unit: 1, ramp: ['#0a0a0a', '#ea4431', '#f1eec0'], bg: '#0a0a0a' });
    assert.ok(r.count > 0, id);
    assert.ok(!/NaN|undefined/.test(r.svg), id);
  }
});
test('remendo: acha um pedaço e só troca o que foi pintado', () => {
  const [w, h] = [60, 60];
  const px = new Uint8ClampedArray(w * h * 4).fill(255);
  for (let i = 0; i < w * h; i++) px.set([90, 140, 200], i * 4);
  const mask = new Uint8Array(w * h);
  for (let y = 26; y < 34; y++) for (let x = 26; x < 34; x++) (mask[y * w + x] = 1), px.set([0, 0, 0], (y * w + x) * 4);
  assert.ok(healArea(px, w, h, mask));
  assert.ok(px[(30 * w + 30) * 4] > 70);
  assert.equal(px[0], 90);
});
test('limpeza: o que vem de link torto não quebra', () => {
  assert.equal(cleanDots('abc').length, 64);
  const [f] = cleanStack([{ ...makeFx('follow'), l: '<b>', c: [9999, 'a'], pt: 'x', tx: 5, a: { amt: 'x' } }]);
  assert.ok(FX[f.id]);
  assert.ok(!f.l && !f.pt);
  assert.ok(cleanTrail({ rec: [1, 'a', {}] }).rec.length % 3 === 0);
  assert.ok(evenPoints([[0, 0], [1, 1]], 1, 8).length === 8);
});
test('textos: português e inglês com as mesmas chaves', () => {
  assert.deepEqual(Object.keys(WORDS.pt).sort(), Object.keys(WORDS.en).sort());
});

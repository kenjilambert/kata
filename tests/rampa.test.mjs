import test from 'node:test';
import assert from 'node:assert/strict';
import { rampFor } from '../src/core/gradient.js';
import { contrastRatio } from '../src/core/color.js';

test('cor que some no fundo nunca cobre a maior área do degradê', () => {
  const r = rampFor(['#c1272d', '#ff6a00', '#3a0a0a', '#1a1a1a'], '#170606');
  assert.equal(r.length, 4);
  assert.ok(contrastRatio(r.at(-1), '#170606') >= 2);
});
test('paleta toda clarinha fica como estava', () => {
  assert.deepEqual(rampFor(['#ffc4d6', '#c4e0ff', '#c4ffd9'], '#fbf6f9').length, 3);
});
test('kata continua com o creme nas miúdas e o vermelho nas grandes', () => {
  assert.deepEqual(rampFor(['#ea4530', '#f1eec0', '#3aa1d8'], '#0a0a0a'), ['#f1eec0', '#3aa1d8', '#ea4530']);
});
test('liso mantém a ordem de sempre, do claro ao escuro', () => {
  const cores = ['#ea4530', '#f1eec0', '#3aa1d8'];
  assert.equal(rampFor(cores, '#0a0a0a', true)[0], '#f1eec0');
});

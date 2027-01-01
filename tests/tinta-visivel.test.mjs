import test from 'node:test';
import assert from 'node:assert/strict';
import { inkOn, contrastRatio } from '../src/core/color.js';
import { PRESETS } from '../src/core/palette.js';

test('a tinta única nunca some no fundo de nenhum tema', () => {
  const list = Object.values(PRESETS);
  assert.ok(list.length > 5);
  for (const { background } of list)
    for (const ink of ['#0a0a0a', '#f1eec0', background]) assert.ok(contrastRatio(inkOn(ink, background), background) >= 1.5, `${ink} em ${background}`);
  assert.equal(inkOn('#ea4530', '#0a0a0a'), '#ea4530');
});

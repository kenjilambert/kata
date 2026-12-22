import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../src/core/palette.js';
import { inkPlan, inkCount, plates } from '../src/modules/texture/ink.js';
import { revealLevels } from '../src/modules/texture/reveal.js';

const pal = (key) => ({ bg: PRESETS[key].background, colors: PRESETS[key].colors.map((c) => c.color) });

test('Tintas: só cores do tema, sem repetir, em todo tema e quantidade', () => {
  for (const key of Object.keys(PRESETS))
    for (const n of [2, 3, 4]) {
      const p = pal(key);
      const { inks, cross } = inkPlan(p, n);
      assert.equal(inks.length, Math.min(n, inkCount(p)), key);
      assert.equal(new Set(inks).size, inks.length);
      inks.forEach((c, i) => {
        assert.ok(p.colors.includes(c), `${key} ${c}`);
        assert.equal(cross[1 << i], c); // sozinha, a tinta sai na cor exata
      });
      assert.equal(cross[0], p.bg);
      cross.forEach((c) => assert.match(c, /^#[0-9a-f]{6}$/));
    }
});

test('Tintas: no claro o cruzamento escurece, no escuro a mais clara cobre', () => {
  const v = (h) => parseInt(h.slice(1, 3), 16) + parseInt(h.slice(3, 5), 16) + parseInt(h.slice(5), 16);
  const vin = inkPlan(pal('vintage'), 3);
  assert.equal(vin.light, true);
  assert.ok(v(vin.cross[7]) <= v(vin.cross[4]));
  const kata = inkPlan(pal('kata'), 3);
  assert.equal(kata.light, false);
  assert.equal(kata.cross[7], '#f1eec0');
});

test('Chapas: sem desalinhar ninguém sai do lugar, e a mais forte fica reta', () => {
  const p = plates(3, 30, 0, 1000, 800);
  assert.ok(p.every((q) => Math.abs(q.x) + Math.abs(q.y) === 0));
  assert.equal(p[2].a, 0);
  assert.ok(plates(3, 30, 100, 1000, 800)[0].x > 20);
});

test('Revelar: a casa gigante cabe na imagem', () => {
  assert.equal(revealLevels('tone', 6, 1000, 1000), 0);
  assert.equal(revealLevels('center', 6, 1000, 1000), 3);
  assert.ok(40 * 2 ** revealLevels('split', 40, 1000, 1000) <= 1000 / 2);
});

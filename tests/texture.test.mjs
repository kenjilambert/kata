import test from 'node:test';
import assert from 'node:assert/strict';
import { PRESETS } from '../src/core/palette.js';
import { inkPlan, inkCount, plates } from '../src/modules/texture/ink.js';
import { blueNoise, BLUE_SIDE, GRAINS, GRAIN_FRAG, isGrain } from '../src/modules/texture/grain.js';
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

test('Ruído azul: todo tom aparece igual, e vizinhos são bem diferentes', () => {
  const px = blueNoise();
  const v = Array.from({ length: BLUE_SIDE ** 2 }, (_, i) => px[i * 4]);
  const count = new Array(256).fill(0);
  v.forEach((x) => count[x]++);
  assert.ok(count.every((n) => n === BLUE_SIDE ** 2 / 256));
  // ruído comum daria perto de 85 de diferença média entre vizinhos
  let sum = 0;
  v.forEach((x, i) => (sum += Math.abs(x - v[(i - (i % BLUE_SIDE)) + ((i + 1) % BLUE_SIDE)])));
  assert.ok(sum / v.length > 95, `média ${sum / v.length}`);
});

test('Grão: o tempo só entra como ângulo, pra o vídeo emendar', () => {
  assert.ok(Object.keys(GRAINS).every(isGrain));
  assert.equal(isGrain('ink'), false);
  const uses = GRAIN_FRAG.replace('uniform float uTh;', '').match(/.*uTh.*/g) || [];
  assert.ok(uses.length > 0 && uses.every((l) => /(sin|cos)\(uTh/.test(l)), uses.join('\n'));
});

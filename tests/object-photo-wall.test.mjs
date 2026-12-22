// object-3d — foto no cubo, parede de cubos e o "resolvido" do mexer à mão.
import test from 'node:test';
import assert from 'node:assert/strict';
import { cropRect } from '../src/modules/object-3d/photo.js';
import { MAX_CUBES, wallLayout, wallTiming } from '../src/modules/object-3d/wall.js';
import { createCube, applyMoves, invertMoves, isWhole } from '../src/modules/object-3d/rubik.js';
import { BUILTIN_PRESETS, applyPreset } from '../src/modules/object-3d/presets.js';

test('o recorte da foto nunca sai da imagem e guarda a proporção', () => {
  for (const src of [0.4, 1, 1.78, 3])
    for (const face of [0.5, 1, 2])
      for (const z of [1, 1.7, 4])
        for (const m of [-1, 0, 0.3, 1, 9]) {
          const r = cropRect(src, face, z, m, -m);
          assert.ok(r.x >= -1e-9 && r.y >= -1e-9 && r.x + r.w <= 1 + 1e-9 && r.y + r.h <= 1 + 1e-9);
          assert.ok(Math.abs((r.w * src) / r.h - face) < 1e-9);
        }
});

test('a parede respeita o limite de cubos em qualquer formato', () => {
  for (const view of ['front', 'iso'])
    for (const ratio of [9 / 16, 1, 16 / 9, 3])
      for (const n of [2, 8, 20, 60]) {
        const cells = wallLayout(n, view, ratio);
        const count = (cells.cubes || cells.cells || cells.list || cells).length;
        assert.ok(count > 0 && count <= MAX_CUBES, `${view} ${ratio} ${n}: ${count}`);
      }
});

test('na onda, a imagem fica inteira no começo de cada volta', () => {
  for (const wallOrder of ['wave', 'together', 'shuffle']) {
    const t = wallTiming({ wallOrder, scramble: 10 });
    assert.ok(t.holdA > t.wave, wallOrder); // sobra tempo com todos parados
    assert.ok(t.per > t.holdA);
  }
});

test('isWhole: só quando a imagem está remontada', () => {
  const mv = [{ axis: 0, layer: 0, turns: 1 }, { axis: 1, layer: 2, turns: -1 }];
  const c = createCube(3);
  assert.equal(isWhole(c), true);
  applyMoves(c, mv);
  assert.equal(isWhole(c), false);
  applyMoves(c, invertMoves(mv));
  assert.equal(isWhole(c), true);
});

test('presets novos existem e valor estranho não entra', () => {
  for (const id of ['picture-puzzle', 'shape-cat', 'mural', 'staircase']) assert.ok(BUILTIN_PRESETS.some((p) => p.id === id), id);
  const S = { photoZoom: 1, wallOrder: 'wave', mosaicN: 3, photoMode: 'whole' };
  applyPreset({ v: 1, state: { photoZoom: 99, wallOrder: 'x', mosaicN: 999, photoMode: 5 } }, S, {}, {});
  assert.deepEqual([S.photoZoom, S.wallOrder, S.mosaicN, S.photoMode], [4, 'wave', 20, 'whole']);
});

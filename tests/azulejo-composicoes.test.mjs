// Composições, cor de trás, contraste mínimo e contorno do Azulejo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildIconGrid, generateIcon } from '../src/modules/grid-icons/generator.js';
import { LAYOUTS, LAYOUT_KEYS } from '../src/modules/grid-icons/layouts.js';
import { SHAPES } from '../src/modules/grid-icons/shapes.js';
import { packBlocks, readBlocks } from '../src/modules/grid-icons/snapshot.js';
import { READY } from '../src/ui/readyPresets.js';
import { PRESETS } from '../src/core/palette.js';
import { contrastRatio } from '../src/core/color.js';

const base = (over) => ({ seed: 0, iconSize: 240, size: 8, symmetry: 'none', fillDensity: 1, seen: 1.8, background: '#0a0a0a', colors: [{ color: '#e8432f' }, { color: '#39a0d8' }, { color: '#f2eec0' }], shapesAllowed: ['square', 'disc'], ...over });

test('toda composição desenha em qualquer grade, com uma forma só ou com todas', () => {
  for (const layout of LAYOUT_KEYS)
    for (const size of [2, 3, 5, 8, 13])
      for (const shapesAllowed of [LAYOUTS[layout].shapes, ['square'], Object.keys(SHAPES)]) {
        const svg = generateIcon(base({ layout, size, shapesAllowed }));
        assert.ok(!/undefined|NaN/.test(svg), `${layout} ${size}`);
        const { grid } = buildIconGrid(base({ layout, size, shapesAllowed }));
        assert.ok(grid.flat().every((c) => c?.shape), `${layout} ${size}`);
      }
});

test('a cor de trás nunca some com a forma', () => {
  for (const layout of LAYOUT_KEYS)
    for (const [name, p] of Object.entries(PRESETS)) {
      const { grid } = buildIconGrid(base({ layout, shapesAllowed: LAYOUTS[layout].shapes, background: p.background, colors: p.colors }));
      for (const c of grid.flat()) if (c.under && c.color) assert.ok(contrastRatio(c.under, c.color) >= 1.35, `${layout} em ${name}`);
    }
});

test('contraste mínimo tira a cor que sumia no fundo', () => {
  const colors = [{ color: '#111111' }, { color: '#e8432f' }, { color: '#f2eec0' }];
  const used = (seen) => new Set([1, 2, 3, 4].flatMap((seed) => buildIconGrid(base({ colors, seen, seed, colorRules: false })).grid.flat().map((c) => c.color)));
  assert.ok(used(1).has('#111111'));
  assert.ok(!used(1.8).has('#111111'));
});

test('peça guardada antes sai igual: sem composição e sem filtro nada muda', () => {
  const old = base({ seed: 42, fillDensity: 0.7, subdivisionChance: 0.3 });
  delete old.seen;
  assert.deepEqual(buildIconGrid(old).grid, buildIconGrid({ ...old, layout: 'none', backs: 0, seen: 1 }).grid);
});

test('bloco com cor de trás vai e volta inteiro', () => {
  const { grid } = buildIconGrid(base({ layout: 'pinwheel', shapesAllowed: ['triangle'] }));
  const back = readBlocks(JSON.parse(JSON.stringify(packBlocks(grid))), 8, (k) => k in SHAPES);
  assert.ok(back);
  const flat = (g) => g.flat().map((c) => [c.shape, c.color, c.under, c.subCells && Object.values(c.subCells).map((s) => [s.color, s.under, s.orientation])]);
  assert.deepEqual(JSON.stringify(flat(back)), JSON.stringify(flat(grid)));
});

test('contorno: nada de recorte por casa nem linha dobrada na divisa', () => {
  const svg = generateIcon(base({ shapesAllowed: ['square'], size: 3, fillEnabled: false, strokeEnabled: true, strokeColor: '#ffffff', strokeOutlineWidth: 3 }));
  assert.ok(!svg.includes('<clipPath'));
  const cells = svg.match(/class="cell"/g);
  assert.equal(cells.length, 9);
});

test('os prontos com composição usam uma que existe, e o Padrão e a Colcha seguem como eram', () => {
  for (const [id, , , , o] of READY.tile) {
    if (o.layout) assert.ok(LAYOUTS[o.layout], id);
  }
  assert.ok(!READY.tile.find(([id]) => id === 'quilt')[4].layout);
  assert.equal(READY.tile.find(([id]) => id === 'quilt')[4].seen, 1);
});

// Trocar cor não pode mudar o desenho: nem forma, nem lugar, nem qual cor vai onde.
import test from 'node:test';
import assert from 'node:assert/strict';
import { buildIconGrid } from '../src/modules/grid-icons/generator.js';
import { buildMosaicSvg } from '../src/modules/mosaic/generator.js';
import { recolor, freshColors, PRESETS } from '../src/core/palette.js';
import { sanitizeSnapshot } from '../src/modules/grid-icons/snapshot.js';

const base = (seed, colors, background) => ({ seed, size: 6, symmetry: 'none', fillDensity: 0.8, subdivisionChance: 0.3, shapesAllowed: ['square', 'circle', 'triangle'], colors, background });
const flat = (grid) => grid.flat().flatMap((c) => (c.subCells ? Object.values(c.subCells) : [c]));

test('cor nova entra no lugar da antiga e o resto fica parado', () => {
  for (const key of Object.keys(PRESETS)) {
    const { colors, background } = PRESETS[key];
    if (new Set(colors.map((c) => c.color)).size < colors.length) continue;
    for (let seed = 1; seed < 12; seed++) {
      const a = flat(buildIconGrid(base(seed, colors, background)).grid);
      let now = recolor([colors[0]], ['#123456']).concat(colors.slice(1));
      now = recolor([now[0]], ['#fefefe']).concat(now.slice(1)); // duas trocas seguidas
      now = recolor(now, now.map((c) => c.color), background); // e o fundo também
      const b = flat(buildIconGrid(base(seed, now, '#fefefe')).grid);
      a.forEach((c, i) => {
        assert.equal(b[i].shape, c.shape, `${key} ${seed}: forma ${i}`);
        assert.equal(b[i].orientation, c.orientation);
        if (c.color) assert.equal(b[i].color, c.color === colors[0].color ? '#fefefe' : c.color, `${key} ${seed}: cor ${i}`);
      });
    }
  }
});

test('o que foi trocado viaja no link e some no desenho novo', () => {
  const colors = recolor([{ color: '#ff0000', weight: 3 }], ['#00ff00'], '#000000');
  const back = sanitizeSnapshot({ colors, seed: 1 });
  assert.deepEqual(back.colors, colors);
  assert.deepEqual(freshColors(colors), [{ color: '#00ff00', weight: 1 }]);
  assert.equal(sanitizeSnapshot({ colors: [{ color: '#ff0000', weight: 1, was: { color: 'x' } }] }).colors[0].was, undefined);
});

test('sem emenda com espaço: metade em cada beira, a repetição fecha', () => {
  const { colors, background } = PRESETS[Object.keys(PRESETS)[0]];
  const pattern = { seed: 3, resolution: 3, symmetry: 'none', fillDensity: 1, shapesAllowed: ['square'], colors, background, subdivisionChance: 0, detailGradient: 'uniform', fillEnabled: true, strokeEnabled: false, rotation: 0, customShapes: [], loose: {} };
  const svg = buildMosaicSvg({ wrap: true, pattern, tilesX: 3, tilesY: 2, tileSize: 60, gap: 10, mosaicSeed: 1, densityMask: { enabled: false } });
  assert.match(svg, /<svg[^>]*width="210"/);
  assert.match(svg, /<svg[^>]*height="140"/);
  assert.match(svg, /translate\(5, 5\)/);
});

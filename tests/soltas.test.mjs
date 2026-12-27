import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOSE, LOOSE_MOVES, cleanLoose, looseOn, looseTransform, rollLoose } from '../src/core/loose.js';
import { generateIcon } from '../src/modules/grid-icons/generator.js';

const base = { seed: 991, size: 6, iconSize: 600, symmetry: 'rotational', fillDensity: 0.9, shapesAllowed: ['square', 'circle'], background: '#0a0a0a', colors: [{ color: '#e8432e', weight: 1 }, { color: '#3aa0d8', weight: 1 }], subdivisionChance: 0.3 };
const plain = (s) => s.replace(/(grad-fill|cell-clip|cell-edge-hole|grain)-\d+/g, '$1');

test('peças soltas: sem nada ligado, o desenho é o mesmo de antes', () => {
  const a = plain(generateIcon(base));
  assert.equal(plain(generateIcon({ ...base, loose: {} })), a);
  assert.equal(plain(generateIcon({ ...base, loose: { waves: 9, aim: 10, mix: 4 } })), a);
  assert.ok(!a.includes('class="loose"'));
});
test('peças soltas: toda peça ganha o seu transform, e buraco tira peça', () => {
  const n = (s, r) => (s.match(r) || []).length;
  const all = n(generateIcon(base), /class="cell"/g);
  const tilt = generateIcon({ ...base, loose: { tilt: 90 } });
  assert.equal(n(tilt, /class="loose"/g), all);
  assert.ok(!/NaN|undefined/.test(tilt));
  const holes = n(generateIcon({ ...base, loose: { hole: 50 } }), /class="cell"/g);
  assert.ok(holes > all * 0.25 && holes < all * 0.75, `${holes}/${all}`);
  assert.equal(generateIcon({ ...base, loose: { tilt: 90 } }).split('class="loose"')[3].slice(0, 80), tilt.split('class="loose"')[3].slice(0, 80));
});
test('peças soltas: extremos nunca dão número quebrado', () => {
  for (const [k, , , , min, max] of LOOSE)
    for (const v of [min, max])
      for (let i = 0; i < 40; i++) {
        const t = looseTransform({ wave: 60, curl: 90, [k]: v }, { x: i / 40, y: 1 - i / 40, id: i, s: 100 });
        assert.ok(t === null || !/NaN|Infinity|e-/.test(t), k + v + t);
      }
});
test('peças soltas: a onda sem emenda dá volta inteira', () => {
  const o = { wave: 90, waves: 3, aim: 33 };
  for (const y of [0.1, 0.7]) assert.equal(looseTransform(o, { x: 0, y, id: 5, s: 50, wrap: true }), looseTransform(o, { x: 1, y, id: 5, s: 50, wrap: true }));
});
test('peças soltas: link só traz número na faixa', () => {
  assert.deepEqual(cleanLoose({ size: 1e9, tilt: 'x', slip: NaN, hole: 20.4, evil: 3, wave: 0 }), { size: 400, hole: 20 });
  assert.deepEqual(cleanLoose('<svg>'), {});
  let on = 0;
  for (let i = 0; i < 300; i++) on += looseOn(rollLoose(1));
  assert.ok(on > 285);
  assert.ok(LOOSE_MOVES.length >= 10);
});
test('peças soltas sem emenda: a beira repete do outro lado, e só quando precisa', async () => {
  const { buildMosaicSvg } = await import('../src/modules/mosaic/generator.js');
  const pattern = { ...base, resolution: 3, fillEnabled: true, customShapes: [], loose: { tilt: 90 } };
  const make = (wrap, loose) => buildMosaicSvg({ wrap, pattern: { ...pattern, loose }, tilesX: 3, tilesY: 3, tileSize: 100, gap: 0, mosaicSeed: 4, densityMask: { enabled: false } });
  const n = (s) => (s.match(/class="again"/g) || []).length;
  assert.equal(n(make(true, { tilt: 90 })), 16);
  assert.equal(n(make(false, { tilt: 90 })), 0);
  assert.equal(n(make(true, {})), 0);
});

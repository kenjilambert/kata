// Kata do dia, batida do palco, papel das tintas e marca
import test from 'node:test';
import assert from 'node:assert/strict';
import { dayOf, dayRoll } from '../src/core/daily.js';
import { beatCounter } from '../src/modules/studio/stage.js';
import { placeArt } from '../src/modules/studio/print.js';
import { setBrand, activeBrand, withBrand } from '../src/core/brand.js';
import { PRESETS } from '../src/core/palette.js';

test('Kata do dia: mesma data, mesmo sorteio; outra data, outro', () => {
  const roll = (d) => Array.from({ length: 6 }, dayRoll(d));
  assert.deepEqual(roll('2026-12-25'), roll('2026-12-25'));
  assert.notDeepEqual(roll('2026-12-25'), roll('2026-12-26'));
  assert.ok(roll('2026-12-25').every((v) => v >= 0 && v < 1));
  assert.equal(dayOf(Date.UTC(2026, 11, 25, 23, 59)), '2026-12-25');
});

test('palco: 120 batidas por minuto viram 2 por segundo, e o silêncio nenhuma', () => {
  const hear = beatCounter();
  let n = 0;
  for (let ms = 0; ms < 10000; ms += 16) if (hear(ms % 500 < 90 ? 0.8 : 0.1, ms)) n++;
  assert.ok(Math.abs(n - 20) <= 1, String(n));
  const quiet = beatCounter();
  for (let ms = 0; ms < 5000; ms += 16) assert.equal(quiet(0.05, ms), false);
});

test('tintas: a arte cabe no papel com sobra pras marcas, sem esticar', () => {
  for (const paper of ['a5', 'a4', 'a3'])
    for (const ratio of [1, 0.8, 9 / 16, 16 / 9, 3, 1 / 4]) {
      const { page, art } = placeArt(paper, ratio);
      assert.ok(Math.abs(art[2] / art[3] - ratio) < 1e-9);
      assert.ok(art[0] >= 13.99 && art[1] >= 13.99 && art[0] + art[2] <= page[0] - 13.99 && art[1] + art[3] <= page[1] - 13.99);
    }
});

test('marca: entra como primeiro tema, sai quando desliga, recusa lixo', () => {
  const themes = withBrand({ blank: {}, kata: { preset: 'kata', shapes: ['disc'] }, tropical: {} });
  assert.equal(setBrand({ bg: 'red', colors: ['#000000'] }), false);
  setBrand({ on: true, name: 'X', bg: '#101010', colors: ['#ff5a00', 'javascript:1', '#ffffff'] });
  assert.deepEqual(Object.keys(themes), ['blank', 'brand', 'kata', 'tropical']);
  assert.deepEqual(PRESETS.brand.colors.map((c) => c.color), ['#ff5a00', '#ffffff']);
  setBrand({ ...activeBrand(), on: false });
  assert.deepEqual(Object.keys(themes), ['blank', 'kata', 'tropical']);
  assert.equal(PRESETS.brand, undefined);
});

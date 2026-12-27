import test from 'node:test';
import assert from 'node:assert/strict';
import { FINISH, FINISH_ZERO, FINISH_RANGES, finishOn, rollFinish, finishPoint } from '../src/core/finish.js';

test('acabamento: tudo zero não muda nada', () => {
  assert.equal(finishOn(FINISH_ZERO), false);
  assert.equal(finishOn({}), false);
  assert.equal(finishOn({ ...FINISH_ZERO, fTurn: -3 }), true);
  assert.deepEqual(finishPoint(FINISH_ZERO, 0.2, 0.7), [0.2, 0.7]);
});
test('acabamento: nomes sem repetir e zero dentro da faixa', () => {
  for (const i of [0, 1, 2]) assert.equal(new Set(FINISH.map((f) => f[i])).size, FINISH.length);
  for (const [min, max] of Object.values(FINISH_RANGES)) assert.ok(min <= 0 && max > 0);
});
test('acabamento: a Sorte liga no máximo dois, dentro da faixa', () => {
  let some = 0;
  for (let i = 0; i < 400; i++) {
    const s = { fHue: 90 };
    rollFinish(s);
    const on = FINISH.filter(([k]) => s[k]);
    some += on.length > 0;
    assert.ok(on.length <= 2);
    for (const [k, , , min, max] of on) assert.ok(s[k] >= min && s[k] <= max);
  }
  assert.ok(some > 60 && some < 200, String(some));
});
test('acabamento: o ponto do mouse acompanha giro e zoom', () => {
  const near = (a, b) => a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-9, a + ' ' + b));
  near(finishPoint({ fZoom: 100 }, 1, 0.5), [0.75, 0.5]);
  near(finishPoint({ fTurn: 180 }, 0.2, 0.3), [0.8, 0.7]);
  near(finishPoint({ fTurn: 90 }, 0.75, 0.5), [0.5, 0.75]);
});
test('acabamento: o link de Som e Espelho volta pro limite de cada controle', async () => {
  const { cleanSettings } = await import('../src/modules/video-tiles/recipe.js');
  const s = cleanSettings({ fWave: 99999, fTurn: -999, fGrain: 'x', fHue: 40 }, {}, {});
  assert.deepEqual([s.fWave, s.fTurn, s.fHue, 'fGrain' in s], [1000, -180, 40, false]);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { createFinish, finishPulse, FINISH, FINISH_NEEDS, FINISH_READY, FINISH_GROUPS, FINISH_ZERO, FINISH_RANGES, finishOn, rollFinish, finishPoint } from '../src/core/finish.js';

test('acabamento: tudo zero não muda nada', () => {
  assert.equal(finishOn(FINISH_ZERO), false);
  assert.equal(finishOn({}), false);
  assert.equal(finishOn({ ...FINISH_ZERO, fTurn: -3 }), true);
  assert.deepEqual(finishPoint(FINISH_ZERO, 0.2, 0.7), [0.2, 0.7]);
});
test('acabamento: nomes sem repetir e zero dentro da faixa', () => {
  for (const i of [0, 1, 2]) assert.equal(new Set(FINISH.map((f) => f[i])).size, FINISH.length);
  for (const [k, [min, max]] of Object.entries(FINISH_RANGES)) assert.ok(min < max && min <= FINISH_ZERO[k] && max >= FINISH_ZERO[k], k);
});
test('acabamento: a Sorte liga no máximo dois, dentro da faixa', () => {
  let some = 0;
  for (let i = 0; i < 400; i++) {
    const s = { fHue: 90 };
    rollFinish(s);
    const on = FINISH.filter(([k]) => s[k] && !FINISH_NEEDS[k]);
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
test('acabamento: o vai e volta emenda no loop e nunca passa do valor', () => {
  for (const o of [{ fPulse: 100, fTimes: 3 }, { fPulse: 70, fTimes: 24, fKick: 100 }, { fPulse: 100, fTimes: 1, fKick: 50 }]) {
    assert.ok(Math.abs(finishPulse(o, 0) - finishPulse(o, 1)) < 1e-9);
    let lo = 9;
    let hi = -9;
    for (let i = 0; i < 400; i++) {
      const g = finishPulse(o, i / 400);
      lo = Math.min(lo, g);
      hi = Math.max(hi, g);
    }
    assert.ok(lo >= 0 && hi <= 1 && hi - lo > 0.5, `${lo} ${hi}`);
  }
  assert.equal(finishPulse(FINISH_ZERO, 0.3), 1);
  assert.equal(finishPulse({ fHear: 100 }, 0, 0), 0);
  assert.equal(finishPulse({ fHear: 100 }, 0), 1);
});
test('acabamento: grupos cobrem tudo e os prontos ficam na faixa', () => {
  assert.deepEqual(FINISH_GROUPS.flatMap((g) => g[3]).sort(), FINISH.map((f) => f[0]).sort());
  for (const [id, , , set] of FINISH_READY) {
    assert.ok(finishOn(set), id);
    for (const [k, v] of Object.entries(set)) assert.ok(v >= FINISH_RANGES[k][0] && v <= FINISH_RANGES[k][1], `${id} ${k}`);
  }
  for (const [k, on] of Object.entries(FINISH_NEEDS)) for (const n of [on].flat()) assert.ok(n in FINISH_ZERO, k);
});

test('só entra no programa da placa o efeito que está ligado, e cada combinação compila uma vez', () => {
  const sources = [];
  const gl = new Proxy({ canvas: { width: 8, height: 8 } }, {
    get: (o, k) => (k in o ? o[k] : k === 'shaderSource' ? (_, s) => sources.push(s) : k === 'getProgramParameter' ? () => true : k.toUpperCase?.() === k ? k : () => ({})),
  });
  const run = createFinish(gl);
  const line = (k) => sources.at(-1).match(new RegExp(`#define ${k} (.+)`))[1];
  run({ ...FINISH_ZERO, fGlow: 40 }, 0.2);
  assert.match(line('fGlow'), /^F\[/);
  assert.equal(line('fKnit'), '0.');
  const n = sources.length;
  run({ ...FINISH_ZERO, fGlow: 90 }, 0.4);
  assert.equal(sources.length, n, 'mexer no slider não compila de novo');
  run({ ...FINISH_ZERO, fGlow: 90, fKnit: 10 }, 0.4);
  assert.match(line('fKnit'), /^F\[/);
});

test('todo ajuste fino só aparece com o efeito ligado, tem padrão na faixa e o CRT fica reto em zero', async () => {
  const F = await import('../src/core/finish.js');
  for (const [k] of F.FINE_ALL) {
    const [min, max] = F.FINISH_RANGES[k];
    assert.ok(F.FINISH_NEEDS[k], k);
    assert.ok(F.FINISH_ZERO[k] >= min && F.FINISH_ZERO[k] <= max, k);
    assert.equal(!!F.finishNeeds({ ...F.FINISH_ZERO }, k), false, k);
  }
  assert.equal(F.FINISH_RANGES.fTubeCurve[0], 0);
  assert.equal(!!F.finishNeeds({ ...F.FINISH_ZERO, fTube: 50 }, 'fTubeCurve'), true);
});

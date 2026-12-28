import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS, FX, makeFx, cleanStack } from '../src/modules/studio/effects.js';
import { carve } from '../src/modules/studio/seams.js';
import { textData } from '../src/modules/studio/data.js';
import { softStep } from '../src/ui/controls/slider.js';

test('Acabamento: os mesmos nove, na mesma ordem, no fim de cada efeito, e neutros', () => {
  const want = ['zZoom', 'zTurn', 'zWave', 'zJit', 'zPix', 'zLite', 'zCon', 'zSat', 'zHue'];
  const has = EFFECTS.filter((e) => e.p.some((p) => p.fin));
  assert.ok(has.length > 100);
  for (const e of has) {
    const fin = e.p.slice(0, e.p.length - (e.late || []).length).slice(-9);
    assert.deepEqual(fin.map((p) => p.k), want, e.id);
    assert.ok(fin.every((p) => p.def === 0), e.id);
  }
});
test('nenhum efeito repete nome de controle', () => {
  for (const e of EFFECTS) for (const i of [0, 1]) assert.equal(new Set(e.p.map((p) => p.n[i])).size, e.p.length, e.id);
});
test('peça guardada antes dos controles novos abre com o valor neutro', () => {
  const [f] = cleanStack([{ id: 'grain', on: true, v: [30, 1, 0] }]);
  assert.deepEqual(f.v, makeFx('grain').v);
});
test('efeito que lê arquivo guarda o texto e o arquivo', () => {
  const [f] = cleanStack([{ ...makeFx('data'), dt: 'oi kata' }]);
  assert.equal(f.dt, 'oi kata');
  const [g] = cleanStack([{ ...makeFx('swapmosh'), lu: 'photo:c1fabc12345678901234', ln: 'b.png' }]);
  assert.equal(g.lu, 'photo:c1fabc12345678901234');
  assert.ok(FX.swapmosh.pic);
});
test('texto vira tabela de números, sempre igual', () => {
  const a = textData('kata'), b = textData('kata');
  assert.deepEqual(a, b);
  assert.notDeepEqual(a, textData('outro'));
});
test('encolher sem cortar não quebra com foto lisa', () => {
  const w = 24, h = 16, px = new Uint8ClampedArray(w * h * 4).fill(120);
  assert.ok(carve(px, w, h, { tall: false, cut: 30, mode: 0 }));
});
test('passo do slider cresce com o valor', () => {
  assert.deepEqual([3, 50, 150, 300, 900].map((v) => softStep(v, 1)), [1, 5, 10, 25, 50]);
  assert.equal(softStep(-60, 1), 5);
});

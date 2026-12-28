import test from 'node:test';
import assert from 'node:assert/strict';
import { packShapes, openShapes } from '../src/modules/studio/shapepack.js';
import { makeFx, valuesOf, cleanStack } from '../src/modules/studio/effects.js';
import { oldOpening, openingPlan } from '../src/modules/studio/opening.js';

const mask = (x) => ({ kind: 'mask', maskDataUrl: 'data:image/png;base64,' + x });
test('pacote de formas: forma própria, ordem e tamanhos chegam iguais em outro navegador', () => {
  const file = JSON.parse(JSON.stringify(packShapes({ shapesAllowed: ['circle', 'custom:0', 'square'], customShapes: [{ key: 'custom:0', ...mask('AAAA') }, { key: 'custom:1', ...mask('BBBB') }] }, makeFx('bands', { as: 77, t2: 33 }))));
  assert.equal(file.own.length, 1);
  const got = openShapes(file, { customShapes: [{ key: 'custom:0', ...mask('CCCC') }], customShapeCounter: 1 });
  assert.deepEqual(got.shapesAllowed, ['circle', 'custom:1', 'square']);
  assert.equal(got.customShapes[0].maskDataUrl, mask('CCCC').maskDataUrl);
  assert.equal(got.customShapes[1].maskDataUrl, mask('AAAA').maskDataUrl);
  const v = valuesOf({ id: 'bands', v: got.v });
  assert.deepEqual([v.as, v.t2], [77, 33]);
  // abrir de novo não repete a forma
  assert.equal(openShapes(file, got).customShapes.length, 2);
});
test('pacote de formas: lixo não entra', () => {
  for (const x of [null, {}, { kata: 'formas' }, { kata: 'studio', shapes: [] }]) assert.equal(openShapes(x, {}), null);
  const got = openShapes({ kata: 'formas', shapes: ['nada', 'custom:9'], own: [{ key: 'custom:9', kind: 'vector', innerMarkup: '<script>1</script>' }], tone: { cell: 1e9 } }, {});
  assert.deepEqual([got.shapesAllowed, got.customShapes], [['square'], []]);
  assert.ok(valuesOf({ id: 'bands', v: got.v }).cell <= 200);
});
test('Forma por tom de antes abre com as cinco faixas iguais', () => {
  // 15 controles e 9 do Acabamento, como era guardado
  const old = makeFx('bands', { zHue: 40, zCon: -20 }).v.slice(0, 24);
  const v = valuesOf(cleanStack([{ id: 'bands', v: old }])[0]);
  assert.deepEqual([v.zHue, v.zCon], [40, -20]);
  assert.deepEqual([v.t1, v.t2, v.t3, v.t4], [20, 40, 60, 80]);
});
test('abertura do Studio: palavra dentro da faixa em qualquer proporção', () => {
  for (const r of [0.45, 0.8, 1, 1.3, 1.78, 2.6]) {
    const { art, band, word } = openingPlan(r, 2.5);
    assert.ok(word.l >= band.l && word.r <= band.r + 1e-9 && word.t >= band.t - 1e-9 && word.b <= band.b, String(r));
    assert.ok(art.r - art.l > 0.2 && art.b - art.t > 0.2);
  }
  assert.equal(oldOpening([makeFx('gouge')]), false);
});

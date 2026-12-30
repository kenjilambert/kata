import test from 'node:test';
import assert from 'node:assert/strict';
import { packShapes, openShapes } from '../src/modules/studio/shapepack.js';
import { makeFx, valuesOf, cleanStack } from '../src/modules/studio/effects.js';
import { oldOpening, openingLayers, openingStack, isOpeningStack, isExample, coverOf, nextCover, COVER_KEYS } from '../src/modules/studio/opening.js';
import { PIECE } from '../src/modules/studio/pieces.js';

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
test('abertura do Studio: cartaz em camadas, e a foto da pessoa toma o lugar', () => {
  const make = (src, over) => ({ src, ...over });
  for (const key of COVER_KEYS) for (const r of [0.45, 1, 2.6]) {
    const got = openingLayers(make, r, null, key);
    assert.equal(coverOf(got), key);
    assert.ok(isOpeningStack(openingStack(key, r), key));
    for (const l of got) assert.ok(PIECE.test(l.src), l.src);
    assert.equal(new Set(got.map((l) => l.src)).size, got.length);
    assert.ok(got.length <= 24 && isExample(got));
    // a letra cabe na folha
    for (const l of got) assert.ok(Number.isFinite(l.x + l.y));
  }
  assert.equal(isExample([...openingLayers(make, 1), make('photo:1')]), false);
  assert.equal(isExample([]), false);
  // todas as capas saem antes de qualquer uma repetir
  let seen = [];
  const out = [];
  for (let i = 0; i < COVER_KEYS.length; i++) {
    const [key, now] = nextCover(seen);
    out.push(key);
    seen = now;
  }
  assert.equal(new Set(out).size, COVER_KEYS.length);
  assert.notEqual(nextCover(seen)[0], out.at(-1));
  assert.ok(isOpeningStack(openingStack()));
  assert.equal(isOpeningStack([makeFx('gouge')]), false);
  assert.ok(oldOpening([makeFx('gouge', { gap: 16, kind: 3, col: 2 })]));
  assert.ok(oldOpening([makeFx('gouge', { gap: 13, kind: 3, col: 2, con: 100, edge: 60 })]));
  assert.equal(oldOpening(openingStack()) || oldOpening([makeFx('gouge')]), false);
});

test('feltro: a cor escolhida na camada tem chave própria, desligada nas capas', async () => {
  const { FX, makeFx } = await import('../src/modules/studio/effects.js');
  const { COVER_TONES, COVERS } = await import('../src/modules/studio/covers.js');
  const at = FX.felt.p.findIndex((p) => p.k === 'own');
  assert.ok(at > 0);
  for (const c of Object.values(COVERS)) assert.equal(makeFx('felt', c.felt).v[at], 0);
  // os tons das capas são cinza puro: é o que separa eles de uma cor escolhida
  for (const h of COVER_TONES) assert.ok(h.slice(1, 3) === h.slice(3, 5) && h.slice(3, 5) === h.slice(5, 7), h);
});

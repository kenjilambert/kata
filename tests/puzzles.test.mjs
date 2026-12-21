import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkewb, createPyraminx, applyTurns, invertTurns, planTurns, puzzleSolved, inTurn, resetPuzzle, impossibleTriangle, impossibleCube } from '../src/modules/object-3d/puzzles.js';
import { createRng } from '../src/core/seed.js';

test('skewb: 8 cantos + 6 centros, cada giro leva 4 cantos e 3 centros', () => {
  const pz = createSkewb();
  assert.equal(pz.pieces.length, 14);
  for (let a = 0; a < 4; a++) {
    const moving = pz.pieces.filter((p) => inTurn(pz, p, { axis: a, cut: 0, turns: 1 }));
    assert.equal(moving.filter((p) => p.kind === 'corner').length, 4);
    assert.equal(moving.filter((p) => p.kind === 'center').length, 3);
  }
});

test('pyraminx: 4 pontas, 4 centros, 6 arestas; camada leva 5 peças, ponta leva 1', () => {
  const pz = createPyraminx();
  assert.equal(pz.pieces.length, 14);
  for (let a = 0; a < 4; a++) {
    assert.equal(pz.pieces.filter((p) => inTurn(pz, p, { axis: a, cut: 1, turns: 1 })).length, 5);
    assert.equal(pz.pieces.filter((p) => inTurn(pz, p, { axis: a, cut: 0, turns: 1 })).length, 1);
  }
});

for (const [name, make] of [['skewb', createSkewb], ['pyraminx', createPyraminx]])
  test(`${name}: embaralhar e desfazer volta resolvido`, () => {
    const pz = make();
    const { moves } = planTurns(pz, 25, createRng(7));
    applyTurns(pz, moves);
    assert.equal(puzzleSolved(pz), false);
    applyTurns(pz, invertTurns(moves));
    assert.equal(puzzleSolved(pz), true);
    resetPuzzle(pz);
    // 3 giros iguais = volta inteira
    applyTurns(pz, [moves[0], moves[0], moves[0]]);
    assert.equal(puzzleSolved(pz), true);
  });

test('figuras impossíveis: triângulo tem canto por cima, cubo tem cruzamento por cima', () => {
  const t = impossibleTriangle(5);
  assert.ok(t.some((c) => c.top));
  const c = impossibleCube(6);
  assert.equal(c.length, 12 * 6 - 16);
  assert.ok(c.some((x) => x.top));
});

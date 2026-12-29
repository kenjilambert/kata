import test from 'node:test';
import assert from 'node:assert/strict';
import { createSkewb, createPyraminx, applyTurns, invertTurns, planTurns, puzzleSolved, inTurn, resetPuzzle } from '../src/modules/object-3d/puzzles.js';
import { IMPOSSIBLE_KINDS, impossibleFigure, screenAxes, spotShift } from '../src/modules/object-3d/impossible.js';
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

// na tela, a figura tem que fechar: o que falta pra fechar é sempre na direção
// de quem olha. E cada região só adianta peça nessa mesma direção
test('figuras impossíveis: fecham na tela e as regiões não mexem no desenho', () => {
  for (const kind of IMPOSSIBLE_KINDS)
    for (let n = 3; n <= 9; n++) {
      const f = impossibleFigure(kind, n);
      const ax = screenAxes(f.view);
      const onScreen = (v) => Math.hypot(...[ax.right, ax.up].map((a) => a[0] * v[0] + a[1] * v[1] + a[2] * v[2]));
      f.loops.forEach((l) => {
        assert.ok(onScreen(l.drift) < 1e-9, `${kind} ${n} não fecha`);
        assert.ok(Math.hypot(...l.drift) > 1, `${kind} ${n} fecha de verdade`);
      });
      assert.equal(f.spots.length, { star: 8, cube: 2 }[kind] || 1, `${kind} ${n}`);
      f.spots.forEach((s) => {
        const moved = f.cells.map((c) => spotShift(f, s, c, c.i)).filter(Boolean);
        assert.ok(moved.length && moved.length < f.cells.length);
        moved.forEach((v) => assert.ok(onScreen(v) < 1e-9));
      });
    }
});

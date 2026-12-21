// object-3d/rubik.js — o cubo mágico tem o número certo de lados, cubinhos e
// adesivos, e os giros são giros de verdade (nada se perde nem se duplica).
import test from 'node:test';
import assert from 'node:assert/strict';
import { Matrix4, Vector3 } from '../src/vendor/three/three.core.js';
import {
  FACE_BASIS,
  MIN_N,
  MAX_N,
  RUBIK_ALGOS,
  createCube,
  cubieCount,
  surfaceCount,
  stickerCount,
  applyMove,
  applyMoves,
  invertMoves,
  turnMatrix,
  facelets,
  isSolved,
  planMoves,
  oppositeFace,
} from '../src/modules/object-3d/rubik.js';
import { createRng } from '../src/core/seed.js';

const SIZES = Array.from({ length: MAX_N }, (_, i) => i + 1);

test('N³ cubinhos, N³ − (N−2)³ por fora, 6 faces com N² adesivos cada', () => {
  for (const N of SIZES) {
    const cube = createCube(N);
    assert.equal(cube.cubies.length, cubieCount(N), `N=${N}: cubinhos`);
    assert.equal(cube.cubies.filter((c) => c.surface).length, surfaceCount(N), `N=${N}: cubinhos de fora`);
    const stickers = cube.cubies.reduce((s, c) => s + c.stickers.length, 0);
    assert.equal(stickers, stickerCount(N), `N=${N}: adesivos`);
    const f = facelets(cube);
    assert.equal(f.length, 6);
    f.forEach((face, fi) => {
      assert.equal(face.length, N * N);
      assert.ok(face.every((x) => x === fi), `N=${N}: face ${fi} resolvida`);
    });
  }
  // conferência à mão dos tamanhos de verdade
  assert.equal(surfaceCount(2), 8);
  assert.equal(surfaceCount(3), 26);
  assert.equal(surfaceCount(4), 56);
  assert.equal(surfaceCount(5), 98);
  assert.equal(stickerCount(3), 54);
});

test('cubinho de canto tem 3 adesivos, de aresta 2, de centro 1, de dentro 0', () => {
  const cube = createCube(3);
  const byCount = [0, 0, 0, 0];
  cube.cubies.forEach((c) => byCount[c.stickers.length]++);
  assert.deepEqual(byCount, [1, 6, 12, 8]);
});

test('o giro inteiro bate com o giro do three.js (sem pulo no fim da animação)', () => {
  const axes = [new Vector3(1, 0, 0), new Vector3(0, 1, 0), new Vector3(0, 0, 1)];
  for (let a = 0; a < 3; a++) {
    for (const turns of [1, -1, 2]) {
      const m = new Matrix4().makeRotationAxis(axes[a], (turns * Math.PI) / 2).elements; // coluna-major
      const R = turnMatrix(a, turns);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) assert.equal(R[r][c], Math.round(m[c * 4 + r]) || 0, `eixo ${a}, ${turns}`);
    }
  }
});

test('embaralhar não perde nem duplica adesivo; desfazer volta ao resolvido', () => {
  for (let N = MIN_N; N <= MAX_N; N++) {
    for (const algo of RUBIK_ALGOS) {
      const rng = createRng(N * 31 + algo.length);
      const { moves, next } = planMoves(N, algo, 40, rng);
      assert.ok(moves.length <= 40);
      for (const mv of [...moves, next]) {
        assert.ok([0, 1, 2].includes(mv.axis));
        assert.ok(mv.layer >= 0 && mv.layer < N, `camada ${mv.layer} fora de 0..${N - 1}`);
        assert.ok([1, -1, 2].includes(mv.turns));
      }
      const cube = applyMoves(createCube(N), moves);
      const half = N - 1;
      const seen = new Set();
      for (const c of cube.cubies) {
        assert.ok(c.pos.every((x) => Math.abs(x) <= half && (x + half) % 2 === 0), `N=${N}: fora da grade ${c.pos}`);
        seen.add(c.pos.join(','));
        const det =
          c.rot[0][0] * (c.rot[1][1] * c.rot[2][2] - c.rot[1][2] * c.rot[2][1]) -
          c.rot[0][1] * (c.rot[1][0] * c.rot[2][2] - c.rot[1][2] * c.rot[2][0]) +
          c.rot[0][2] * (c.rot[1][0] * c.rot[2][1] - c.rot[1][1] * c.rot[2][0]);
        assert.equal(det, 1);
        assert.equal(c.surface, c.pos.some((x) => Math.abs(x) === half), `N=${N}: cubinho de fora foi pra dentro`);
      }
      assert.equal(seen.size, N ** 3, `N=${N}: dois cubinhos no mesmo lugar`);
      const f = facelets(cube);
      const per = [0, 0, 0, 0, 0, 0];
      f.forEach((face) => {
        assert.ok(face.every((x) => x >= 0), `N=${N} ${algo}: buraco numa face`);
        face.forEach((x) => per[x]++);
      });
      assert.deepEqual(per, Array(6).fill(N * N), `N=${N} ${algo}: cada cor N² vezes`);
      applyMoves(cube, invertMoves(moves));
      assert.ok(isSolved(cube), `N=${N} ${algo}: não voltou`);
      cube.cubies.forEach((c) => assert.deepEqual(c.pos, c.home));
    }
  }
});

test('4 quartos de volta = nada', () => {
  const cube = createCube(4);
  for (let i = 0; i < 4; i++) applyMove(cube, { axis: 1, layer: 3, turns: 1 });
  cube.cubies.forEach((c) => assert.deepEqual(c.pos, c.home));
  assert.ok(isSolved(cube));
});

test('xadrez no 3×3×3: canto e centro da própria cor, arestas da cor oposta', () => {
  const cube = createCube(3);
  applyMoves(cube, planMoves(3, 'checker', 99, createRng(1)).moves);
  facelets(cube).forEach((face, fi) => {
    face.forEach((x, i) => {
      const isEdge = i % 2 === 1;
      assert.equal(x, isEdge ? oppositeFace(fi) : fi, `face ${fi}, casa ${i}`);
    });
  });
});

test('a base de cada face é ortonormal e aponta pra fora', () => {
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  FACE_BASIS.forEach(({ n, u, v }) => assert.deepEqual(cross(u, v).map((x) => x + 0), n));
});

test('torre N×H×N: contas certas, giro de lado só de meia volta, embaralha e desfaz', () => {
  for (const [N, H] of [[2, 4], [3, 5], [3, 2], [4, 7]]) {
    const cube = createCube(N, H);
    assert.equal(cube.cubies.length, cubieCount(N, H), `${N}x${H}x${N}: cubinhos`);
    assert.equal(cube.cubies.filter((c) => c.surface).length, surfaceCount(N, H), `${N}x${H}x${N}: de fora`);
    const stickers = cube.cubies.reduce((s, c) => s + c.stickers.length, 0);
    assert.equal(stickers, stickerCount(N, H), `${N}x${H}x${N}: adesivos`);
    const f = facelets(cube);
    assert.equal(f[2].length, N * N, 'topo N×N');
    assert.equal(f[0].length, N * H, 'lado N×H');
    for (const algo of RUBIK_ALGOS) {
      const { moves } = planMoves(N, algo, 30, createRng(9), H);
      for (const m of moves) {
        assert.ok(m.layer >= 0 && m.layer < (m.axis === 1 ? H : N), `${algo}: camada dentro`);
        if (m.axis !== 1 && N !== H) assert.equal(m.turns, 2, `${algo}: lado da torre só meia volta`);
      }
      const c2 = createCube(N, H);
      applyMoves(c2, moves);
      // nenhum adesivo some nem duplica, e tudo fica dentro do bloco
      const after = facelets(c2);
      after.forEach((face) => assert.ok(face.every((x) => x >= 0), `${algo}: face completa`));
      applyMoves(c2, invertMoves(moves));
      assert.ok(isSolved(c2), `${N}x${H}x${N} ${algo}: desfaz`);
    }
  }
  assert.equal(surfaceCount(3, 5), 45 - 3);
  assert.equal(stickerCount(3, 5), 18 + 60);
});

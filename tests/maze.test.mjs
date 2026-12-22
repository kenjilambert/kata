import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMaze, MAZE_SHAPES } from '../src/modules/illusion/maze.js';

for (const shape of MAZE_SHAPES)
  test(`labirinto ${shape}: perfeito, com duas paredes e caminho ligado`, () => {
    for (const n of [4, 7, 12, 21, 32])
      for (const seed of [1, 2, 500])
        for (const aspect of [1, 16 / 9, 9 / 16]) {
          const m = buildMaze({ shape, n, seed, aspect });
          const bits = (v) => { let c = 0; for (; v; v &= v - 1) c++; return c; };
          // árvore: N casas, N-1 passagens (contadas dos dois lados) + 2 portas
          assert.equal(m.open.reduce((s, v) => s + bits(v), 0), 2 * (m.cells - 1) + 2);
          assert.equal(m.sides, 2);
          assert.ok(m.length > n / 2);
          // pontos seguidos do caminho ficam perto: nada atravessa parede
          for (let i = 1; i < m.length * 2 + 3; i++) {
            const d = Math.hypot(m.points[i * 4] - m.points[i * 4 - 4], m.points[i * 4 + 1] - m.points[i * 4 - 3]);
            assert.ok(d > 0.2 && d < 1.3, `${shape} ${n}: passo ${d}`);
          }
        }
  });

test('labirinto: mesma semente, mesmo desenho; entrada escolhida é respeitada', () => {
  assert.deepEqual(buildMaze({ seed: 5 }).data, buildMaze({ seed: 5 }).data);
  assert.notDeepEqual(buildMaze({ seed: 5 }).data, buildMaze({ seed: 6 }).data);
  const m = buildMaze({ n: 10, seed: 3, from: [0, 0], to: [10, 10] });
  assert.equal(m.path[0], 0);
  assert.equal(m.path.at(-1), 99);
});

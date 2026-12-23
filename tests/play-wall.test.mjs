import test from 'node:test';
import assert from 'node:assert/strict';
import { buildMaze } from '../src/modules/illusion/maze.js';
import { createWalk } from '../src/modules/illusion/play.js';
import { wallText, wallTextN } from '../src/modules/object-3d/wall.js';

for (const shape of ['square', 'round', 'hex'])
  test('jogar: dá pra sair do labirinto ' + shape, () => {
    const m = buildMaze({ shape, n: 14, aspect: 1.4, seed: 9 });
    const w = createWalk(m);
    for (const c of m.path) w.reach(c);
    assert.equal(w.done, true);
    assert.equal(w.steps, m.path.length - 1);
    assert.deepEqual(w.trail, m.path);
  });

test('jogar: ninguém atravessa parede', () => {
  const m = buildMaze({ n: 12, seed: 4 });
  const w = createWalk(m);
  let was = w.at;
  const dirs = [[1, 0], [0, 1], [-1, 0], [0, -1]];
  for (let i = 0; i < 400 && !w.done; i++) {
    w.push(dirs[(i * 7) % 4], false);
    if (w.at !== was) assert.ok(m.grid[was].edges.some((e) => e.to === w.at && (m.open[was] >> e.slot) & 1));
    was = w.at;
  }
  assert.equal(w.reach(m.end, 1), w.done ? 0 : w.at === m.end ? 1 : 0);
});

test('parede escreve: o texto cabe e pede mais cubos quando cresce', () => {
  assert.equal(wallText('KA TA', 33, 33).k, 2);
  const n = wallTextN('BOM DIA MUNDO');
  assert.ok(n <= 20 && wallText('BOM DIA MUNDO', n * 3, n * 3).fits);
  assert.ok(wallTextN('OI') < n);
  assert.deepEqual(wallText('  ', 9, 9).lines, []);
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { LOOK_IDS, MAX_KNOTS, cleanMesh, lookOf, meshAt, meshOf, rollMesh, scatter, shuffleColors } from '../src/modules/gradient-tiles/mesh.js';
const colors = ['#f1eec0', '#ea4530', '#3aa1d8'].map((color) => ({ color }));
const base = { colors, background: '#0a0a0a' };
test('em cima do ponto, a cor é a dele', () => {
  const at = meshAt({ ...base, mesh: [{ k: 'dot', x: 0.2, y: 0.5, c: 1, a: 0, l: 0.3, s: 1 }, { k: 'dot', x: 0.8, y: 0.5, c: 2, a: 0, l: 0.3, s: 1 }] }, 1, 0);
  // a deriva mexe até 5%: procura o melhor lugar por perto
  let red = 1e9;
  for (let x = 0.1; x < 0.3; x += 0.01) for (let y = 0.4; y < 0.6; y += 0.01) red = Math.min(red, Math.abs(at(x, y, [])[2] - 48));
  assert.ok(red < 6, red);
});
test('todo arranjo dá número de verdade em qualquer lugar e formato', () => {
  for (const id of LOOK_IDS) for (const ratio of [0.4, 1, 2.4]) for (const meshSoft of [0, 0.45, 1]) {
    const at = meshAt({ ...base, mesh: lookOf(id), meshSoft, turbulence: 4 }, ratio, 3.3);
    for (const [x, y] of [[0, 0], [1, 1], [0.24, 0.16], [0.5, 0.5], [-0.3, 1.4]]) for (const v of at(x, y, []).slice(0, 3)) assert.ok(v >= 0 && v <= 255.01, `${id} ${v}`);
  }
});
test('link de fora volta pro limite e não trava', () => {
  assert.deepEqual(cleanMesh('x'), []);
  const [p] = cleanMesh([{ k: 'bomba', x: 1e9, y: NaN, c: 99, a: -5, l: 0, s: 'a' }]);
  assert.deepEqual(p, { k: 'dot', x: 1.5, y: 0.5, c: 15, a: 0, l: 0.01, s: 1 });
  assert.equal(cleanMesh(Array(99).fill({})).length, MAX_KNOTS);
});
test('sortear, espalhar e trocar cores não perdem ponto nem cor', () => {
  for (let i = 0; i < 40; i++) assert.ok(rollMesh(Math.random, 3).length >= 4);
  const m = lookOf('spots');
  assert.equal(scatter(m, Math.random).length, m.length);
  assert.deepEqual(shuffleColors(m, Math.random).map((p) => p.c).sort(), m.map((p) => p.c).sort());
});
test('a foto vira pontos com a cor e o lugar dela', () => {
  const px = [];
  for (let y = 0; y < 20; y++) for (let x = 0; x < 20; x++) px.push(...(x < 10 ? [234, 69, 48, 255] : [58, 161, 216, 255]));
  const { mesh, colors: c } = meshOf(px, 20, 20);
  assert.ok(mesh.length >= 2);
  mesh.forEach((p) => assert.equal(c[p.c].color, p.x < 0.5 ? '#ea4530' : '#3aa1d8'));
});

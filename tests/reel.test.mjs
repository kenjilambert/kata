import test from 'node:test';
import assert from 'node:assert/strict';
import { planReel, turnPalette } from '../src/modules/studio/reelPlan.js';
const ids = (o) => planReel(o).map((x) => x.id).join('');
test('em fila, com vários frames no mesmo estilo', () => assert.equal(ids({ n: 7, pool: ['a', 'b', 'c'], hold: 2 }), 'aabbcca'));
test('por partes: cada estilo pega um pedaço seguido', () => assert.equal(ids({ n: 6, pool: ['a', 'b', 'c'], order: 'blocks' }), 'aabbcc'));
test('sorteada nunca repete o vizinho e sai igual com a mesma sorte', () => {
  const o = { n: 120, pool: ['a', 'b', 'c'], order: 'mix', seed: 5 };
  assert.ok(!/(.)\1/.test(ids(o)));
  assert.equal(ids(o), ids(o));
  assert.notEqual(ids(o), ids({ ...o, seed: 6 }));
});
test('o escolhido na mão ganha', () => assert.equal(ids({ n: 4, pool: ['a'], fixed: { 2: 'z' } }), 'aaza'));
test('um estilo só, ou nenhum, não trava', () => {
  assert.equal(ids({ n: 3, pool: ['a'], order: 'mix' }), 'aaa');
  assert.equal(planReel({ n: 2, pool: [] })[1].id, 'raw');
});
test('trocar as cores de lugar não perde cor', () => {
  const p = turnPalette({ bg: '1', colors: ['2', '3'] }, 4);
  assert.deepEqual([p.bg, ...p.colors], ['2', '3', '1']);
});

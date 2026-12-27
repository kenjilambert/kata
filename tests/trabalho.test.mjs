import test from 'node:test';
import assert from 'node:assert/strict';
import { trimWork, KEEP } from '../src/core/work.js';
const v = (n, size = 10) => ({ snap: String(n).padEnd(size, ' '), thumb: '' });

test('trabalho guardado: fica a versão de agora e as últimas de antes', () => {
  const list = Array.from({ length: 40 }, (_, i) => v(i));
  const r = trimWork(list, 39);
  assert.equal(r.list.length, KEEP);
  assert.equal(r.list[r.index], list[39]);
});
test('trabalho guardado: no meio da lista, o que foi desfeito também cabe', () => {
  const list = Array.from({ length: 10 }, (_, i) => v(i));
  const r = trimWork(list, 4);
  assert.equal(r.list.length, 10);
  assert.equal(r.index, 4);
});
test('trabalho guardado: versão enorme fica, as vizinhas que não cabem saem', () => {
  const r = trimWork([v(0, 9e6), v(1, 9e6), v(2, 1e3)], 1);
  assert.equal(r.list.length, 2);
  assert.equal(r.list[r.index].snap.trim(), '1');
});
test('trabalho guardado: lista vazia não quebra', () => assert.deepEqual(trimWork([], -1), { list: [], index: -1 }));

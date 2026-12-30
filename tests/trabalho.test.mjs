import test from 'node:test';
import assert from 'node:assert/strict';
import { trimWork, lastWork, KEEP } from '../src/core/work.js';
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

const cover = (k) => ({ snap: JSON.stringify({ capa: k }) });
const piece = (n) => ({ snap: JSON.stringify({ n }) });
const sample = (p) => p.capa || '';
test('atualizar: capa que ninguém tocou não volta por cima da nova', () => {
  const r = lastWork({ list: [piece(1), cover('a'), cover('b')], index: 2 }, sample);
  assert.equal(r.at, -1);
  assert.deepEqual(r.list, [piece(1)]);
});
test('atualizar: trabalho de verdade volta na versão em que estava', () => {
  const list = [cover('a'), piece(1), piece(2)];
  assert.deepEqual(lastWork({ list, index: 1 }, sample), { list, at: 1 });
});
test('atualizar: voltou até a capa, o que foi desfeito continua na lista', () => {
  const list = [cover('a'), piece(1)];
  assert.deepEqual(lastWork({ list, index: 0 }, sample), { list, at: -1 });
});
test('atualizar: nada guardado, versão estragada ou aba sem capa', () => {
  assert.deepEqual(lastWork(null, sample), { list: [], at: -1 });
  assert.equal(lastWork({ list: [{ snap: '{' }], index: 0 }, sample).at, 0);
  assert.equal(lastWork({ list: [piece(1)], index: 9 }).at, 0);
});

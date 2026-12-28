import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFx } from '../src/modules/studio/effects.js';
import { chainCopy, freeze, tidy, inputOf, outOf, mapsOf } from '../src/modules/studio/links.js';
const fx = (id, w) => Object.assign(makeFx(id), w);
const path = (row) => { const out = []; for (let i = outOf(row); i >= 0; i = inputOf(row, i)) out.unshift(row[i].id); return out.join(' '); };

test('duplicar põe a cópia logo depois, somando ao efeito', () => {
  let row = freeze([fx('wave'), fx('blur')]);
  assert.equal(chainCopy(row, [row[0]]).length, 1);
  assert.equal(path(tidy(row)), 'wave wave blur');
  row = freeze([fx('wave'), fx('blur')]);
  chainCopy(row, [row[1]]);
  assert.equal(path(tidy(row)), 'wave blur blur');
  row = freeze([fx('wave'), fx('blur'), fx('dither')]);
  chainCopy(row, [row[0], row[1]]);
  assert.equal(path(tidy(row)), 'wave blur wave blur dither');
});
test('a cópia guarda o mapa e o desenho puro não entra em fila', () => {
  const row = freeze([fx('noise', { n: 'c', i: 'in' }), fx('blur', { n: 'b', i: 'in', o: true, mm: { '': 'c' } })]);
  assert.equal(chainCopy(row, [row[0]]), null);
  const [copy] = chainCopy(row, [row[1]]);
  const all = tidy(row);
  assert.equal(path(all), 'blur blur');
  assert.equal(all[mapsOf(all, all.indexOf(copy))['']].id, 'noise');
});

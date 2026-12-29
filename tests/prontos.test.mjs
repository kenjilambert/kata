import test from 'node:test';
import assert from 'node:assert/strict';
import { READY, READY_GROUPS } from '../src/ui/readyPresets.js';
import { PRESETS } from '../src/core/palette.js';
import { SHAPES } from '../src/modules/grid-icons/shapes.js';
import { hasForm, formDraw } from '../src/core/shapeForm.js';
import { FIELD, KNOBS, OWN } from '../src/modules/gradient-tiles/fields.js';

const deep = (v, see, key = '') => {
  see(key, v);
  if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) deep(x, see, k);
};

test('preset pronto: id único, nome nas duas línguas, tema e formas que existem', () => {
  for (const [tab, list] of Object.entries(READY)) {
    assert.equal(new Set(list.map((p) => p[0])).size, list.length, tab + ' repete id');
    for (const at of [1, 2]) assert.equal(new Set(list.map((p) => p[at])).size, list.length, tab + ' repete nome');
    for (const p of list) deep(p.slice(3), (k, v) => {
      if (k === 'theme') assert.ok(PRESETS[v], `${tab} ${p[0]}: tema ${v}`);
      if (k === 'shapesAllowed' && Array.isArray(v)) for (const s of v) if (typeof s === 'string') assert.ok(SHAPES[s], `${tab} ${p[0]}: forma ${s}`);
      if (typeof v === 'number') assert.ok(Number.isFinite(v), `${tab} ${p[0]} ${k}`);
    });
  }
});
test('lista em categorias: ninguém repete, só o Padrão fica solto', () => {
  for (const [tab, groups] of Object.entries(READY_GROUPS)) {
    const ids = groups.flatMap((g) => g[2].split(' '));
    assert.deepEqual([...ids].sort(), READY[tab].map((p) => p[0]).filter((id) => id !== 'cloud').sort());
  }
});
test('formas novas desenham com qualquer ajuste, sem conta quebrada', () => {
  for (const key of ['stripes', 'stairs', 'checker', 'halftone', 'terrazzo', 'waves', 'arch']) {
    assert.ok(hasForm(key) && SHAPES[key], key);
    for (const rot of ['tl', 'br']) assert.doesNotMatch(SHAPES[key].draw(100, '#ea4530', rot), /NaN|undefined|Infinity/, key);
    assert.ok(formDraw(key));
  }
});
test('Listras, Blocos e Névoa: todo ajuste começa dentro da faixa', () => {
  assert.deepEqual(OWN, ['bars', 'blocks', 'mist']);
  for (const [k, lo, hi, start, , on] of Object.values(KNOBS).flat()) {
    assert.ok(start >= lo && start <= hi && FIELD[k] === start, k);
    if (on !== undefined) assert.ok(on >= lo && on <= hi && on !== 0, k + ': ligar tem que mudar algo');
  }
});

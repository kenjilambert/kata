import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { PICS } from '../src/ui/presetPics.js';
import { PRESETS as TEX } from '../src/modules/texture/presets.js';
import { READY } from '../src/ui/readyPresets.js';
import { WALL, dress } from '../src/ui/muralMore.js';

const has = (tab) => new Set(PICS[tab].split(' '));
const shape = (x) => (Array.isArray(x) ? x.map((p) => p.id || p.key || p[0]) : Object.keys(x));

test('todo pronto tem miniatura: rodar tools/prontos.mjs quando nascer um', () => {
  for (const tab of Object.keys(PICS)) for (const id of has(tab)) assert.ok(fs.existsSync(new URL(`../prontos/${tab}/${id}.webp`, import.meta.url)), `${tab}/${id}`);
  for (const id of shape(TEX)) assert.ok(has('texture').has(id), 'texture/' + id);
  for (const [tab, list] of Object.entries(READY)) if (PICS[tab] != null) for (const id of shape(list)) assert.ok(has(tab).has(id), `${tab}/${id}`);
});

test('as miniaturas são leves', () => {
  for (const tab of Object.keys(PICS)) for (const id of has(tab)) assert.ok(fs.statSync(new URL(`../prontos/${tab}/${id}.webp`, import.meta.url)).size < 60000, `${tab}/${id}`);
});

test('mural: vizinhos nunca com a mesma aba nem o mesmo fundo, e toda aba aparece', () => {
  for (const [cols, rows] of [[8, 6], [6, 8], [4, 9], [5, 6]]) {
    const cells = [];
    for (let row = 0; row < rows; row++) for (let col = 0; col < cols; col++) cells.push({ col, row });
    for (let turn = 0; turn < 12; turn++) {
      cells.forEach((c, i) => (turn === 0 || (i * 7 + turn) % 3) && dress(c, turn, cells));
      for (const c of cells)
        for (const o of cells)
          if (Math.abs(o.col - c.col) + Math.abs(o.row - c.row) === 1) {
            assert.notEqual(o.art, c.art, `aba ${turn} ${c.col},${c.row}`);
            assert.notEqual(o.bg, c.bg, `fundo ${turn} ${c.col},${c.row}`);
          }
    }
  }
  assert.equal(new Set(WALL.map(([tab]) => tab)).size, 10);
});

test('os exemplos da Galeria vazia existem e têm imagem', async () => {
  const { EXAMPLES } = await import('../src/ui/examples.js');
  const { VISUALS } = await import('../src/modules/data/visuals.js');
  for (const [, id, key] of EXAMPLES) {
    assert.ok(fs.existsSync(new URL(`../prontos/galeria/${id}-${key}.webp`, import.meta.url)), `${id}-${key}`);
    assert.ok(id === 'data' ? VISUALS.some(([x]) => x === key) : has(id).has(key), `${id} ${key}`);
  }
});

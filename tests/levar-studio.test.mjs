// "Levar pro Studio" pede a imagem num tamanho: a Textura ignorava e saía 0 × 0.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { sizeFor } from '../src/core/exportSize.js';

test('sem tamanho dito, a imagem nunca sai vazia', () => {
  for (const r of [0.5, 1, 1.33]) assert.ok(sizeFor(r).every((v) => v >= 1000), String(sizeFor(r)));
});
test('toda aba repassa o tamanho pedido pelo Studio', () => {
  for (const d of fs.readdirSync('src/modules', { withFileTypes: true }).filter((e) => e.isDirectory())) {
    const f = `src/modules/${d.name}/index.js`;
    if (!fs.existsSync(f)) continue;
    for (const m of fs.readFileSync(f, 'utf8').matchAll(/\bstill: \((\w*)\) =>/g)) assert.ok(m[1], `${f}: still sem tamanho`);
  }
});

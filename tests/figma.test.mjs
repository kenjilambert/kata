import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { fitSize, isFigma } from '../src/core/figma.js';

test('Figma: a imagem cabe no limite sem mudar a proporção', () => {
  assert.deepEqual(fitSize(8192, 4096), [4096, 2048]);
  assert.deepEqual(fitSize(1000, 500), [1000, 500]);
  assert.deepEqual(fitSize(100000, 2), [4096, 1]);
  assert.equal(isFigma, false);
});

test('Figma: o manifesto pede só o endereço do Kata e o código usa a mesma marca de mensagem', () => {
  const m = JSON.parse(fs.readFileSync(new URL('../figma-plugin/manifest.json', import.meta.url), 'utf8'));
  assert.deepEqual(m.networkAccess.allowedDomains, ['https://kata.kenjilambert.com']);
  assert.equal(m.documentAccess, 'dynamic-page');
  const code = fs.readFileSync(new URL('../figma-plugin/code.js', import.meta.url), 'utf8');
  assert.match(code, /m\.kata !== 1/);
  const ui = fs.readFileSync(new URL('../figma-plugin/ui.html', import.meta.url), 'utf8');
  assert.match(ui, /https:\/\/kata\.kenjilambert\.com\/figma\//);
});

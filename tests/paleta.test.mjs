import test from 'node:test';
import assert from 'node:assert/strict';
import { readPalette } from '../src/core/palettePaste.js';
import { matches } from '../src/core/find.js';

test('lê paletas de fora', () => {
  assert.deepEqual(readPalette('https://coolors.co/264653-2a9d8f-e9c46a'), ['#264653', '#2a9d8f', '#e9c46a']);
  assert.deepEqual(readPalette('https://coolors.co/palette/264653-2a9d8f?x=1'), ['#264653', '#2a9d8f']);
  assert.deepEqual(readPalette('colorhunt.co/palette/222831393e4600adb5eeeeee'), ['#222831', '#393e46', '#00adb5', '#eeeeee']);
  assert.deepEqual(readPalette('--a: #FfF;\n--b: rgb(10, 20 30); #11223344, #112233'), ['#ffffff', '#0a141e', '#112233']);
  assert.deepEqual(readPalette('facade e nada mais'), ['#facade']);
  assert.deepEqual(readPalette('sem cor nenhuma'), []);
});
test('busca ignora acento e ordem', () => {
  assert.ok(matches('kata padrao', 'Padrão novo', 'Kata'));
  assert.ok(!matches('lua', 'Padrão'));
  assert.ok(matches('', 'x'));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const read = (p) => readFileSync(new URL('../src/' + p, import.meta.url), 'utf8');

test('Fontes: abre com o visual aprovado (tema Brinquedo, 11 peças por letra, sorteio fixo)', () => {
  const index = read('modules/type/index.js');
  const engine = read('modules/type/engine.js');
  assert.match(index, /const OPENING_THEME = 'brinquedo'/);
  assert.match(index, /\n  big: true,/);
  assert.match(index, /seed: 1,/);
  assert.match(index, /cellAuto: false, big: false \}, p\.state\)/); // peça antiga abre como foi feita
  assert.match(engine, /opts\.big \? 10\.77 : 8/);
  assert.match(engine, /out\.di = 20 - /);
  assert.match(engine, /out\.dj = 4 - /);
  const themes = JSON.parse(read('modules/grid-icons/themes.json'));
  assert.deepEqual(themes.brinquedo.shapes, ['disc', 'lens', 'square', 'quarterCircle']);
});

test('Tema emprestado: o que se guarda volta inteiro', async () => {
  const { themeNow, putTheme } = await import('../src/core/themes.js');
  const { patternState } = await import('../src/core/patternState.js');
  patternState.structureImageEl = () => {}; // imagem na tela não pode quebrar a cópia
  const before = themeNow();
  Object.assign(patternState, { themeKey: 'x', background: '#123456', colors: [{ color: '#ffffff', weight: 1 }], shapesAllowed: ['disc'] });
  assert.notDeepEqual(themeNow(), before);
  putTheme(before);
  assert.deepEqual(themeNow(), before);
  patternState.structureImageEl = null;
});

test('Aviso de versão nova só quando o número sobe', () => {
  const src = read('ui/newVersion.js');
  const newerThan = new Function('return ' + /export const newerThan = ([\s\S]*?\n\});?/.exec(src)[1])();
  assert.equal(newerThan('export const VERSION = { n: 326 }', 325), 326);
  assert.equal(newerThan('export const VERSION = { n: 325 }', 325), 0);
  assert.equal(newerThan('<!doctype html>', 325), 0);
});

test('Menu do topo: clique de mouse não deixa foco aceso e só a grade aberta liga dois', () => {
  const src = read('ui/module-switcher.js');
  assert.match(src, /on = on && open;/);
  assert.match(src, /if \(byMouse\) document\.activeElement\?\.blur\(\)/);
});

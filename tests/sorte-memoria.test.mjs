import test from 'node:test';
import assert from 'node:assert/strict';
import { fresh, freshTheme, remember, stale, themeKin } from '../src/core/shuffle.js';
import { PRESETS } from '../src/core/palette.js';
import { FAMILIES } from '../src/modules/data/layouts.js';
import { drawWhole } from '../src/core/bigCanvas.js';
import { renderOptic, opticMisses } from '../src/modules/data/optics.js';

const themes = Object.fromEntries(Object.keys(PRESETS).map((k) => [k, {}]));
const runs = (n, go) => Array.from({ length: n }, go);

test('o Sorte nunca dá o mesmo tema duas vezes seguidas e passa por todos', () => {
  const out = runs(300, () => freshTheme(themes));
  out.forEach((v, i) => i && assert.notEqual(v, out[i - 1]));
  assert.equal(new Set(out).size, Object.keys(PRESETS).length - 1);
  assert.ok(!out.includes('blank'));
});

test('temas do mesmo tom quase nunca saem em seguida', () => {
  const out = runs(400, () => freshTheme(themes));
  const near = out.filter((v, i) => i && themeKin(v) === themeKin(out[i - 1])).length;
  assert.ok(near < 40, `${near} seguidos do mesmo tom`);
});

test('gráfico não repete tão cedo e a família varia', () => {
  const all = FAMILIES.flatMap(([, l]) => l);
  const fam = (c) => FAMILIES.find(([, l]) => l.includes(c))[0];
  const out = runs(300, () => fresh('teste', all, { like: fam, span: 60 }));
  const soon = out.filter((v, i) => out.slice(Math.max(0, i - 8), i).includes(v)).length;
  assert.ok(soon < 8, `${soon} repetidos em 8`);
  assert.ok(out.filter((v, i) => i && fam(v) === fam(out[i - 1])).length < 45);
});

test('com duas opções ainda é sorteio, não pingue-pongue', () => {
  const out = runs(200, () => fresh('dois', ['a', 'b']));
  assert.ok(out.some((v, i) => i && v === out[i - 1]));
  assert.ok(new Set(out).size === 2);
});

test('quem escolhe por nota sabe o que acabou de sair', () => {
  remember('nota', 'x');
  remember('nota', 'y');
  assert.equal(stale('nota', 'y'), 1);
  assert.ok(stale('nota', 'x') < 1 && stale('nota', 'x') > 0);
  assert.equal(stale('nota', 'z'), 0);
});

test('placa caída não quebra o desenho', () => {
  const gl = { isContextLost: () => true, drawingBufferWidth: 0, drawingBufferHeight: 0, getContextAttributes: () => null };
  const canvas = { width: 300, height: 200 };
  let ran = 0;
  assert.equal(drawWhole(gl, canvas, () => ran++), canvas);
  assert.equal(ran, 1);
});

test('sem placa de vídeo a peça de luz volta null e conta como falha', () => {
  const had = globalThis.document;
  globalThis.document = { createElement: () => ({ getContext: () => null, addEventListener() {} }) };
  try {
    const before = opticMisses();
    assert.equal(renderOptic({ kind: 'plasma' }, 100, 100, '#0a0a0a', 0), null);
    assert.equal(opticMisses(), before + 1);
  } finally {
    globalThis.document = had;
  }
});

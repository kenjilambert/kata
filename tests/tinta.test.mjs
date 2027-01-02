// Tinta vazando: as cores que viram tinta, a troca pelo tema e o que fica guardado.
import test from 'node:test';
import assert from 'node:assert/strict';
import { inksOf, toTheme, cleanInks, alike, MAX_INKS, PRINT, SPLIT } from '../src/core/inkBleed.js';
import { FX, makeFx, paramIndex } from '../src/modules/studio/effects.js';
import { FINISH_ZERO, FINISH_READY, finishNeeds, finishOn } from '../src/core/finish.js';
import ja from '../src/core/ja.js';

const SIDE = 64;
const rgb = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
function draw(at) {
  const px = new Uint8Array(SIDE * SIDE * 4);
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) px.set([...rgb(at(x, y)), 255], (y * SIDE + x) * 4);
  return px;
}
const squares = draw((x, y) => (y > 10 && y < 50 ? (x > 6 && x < 24 ? '#ef4430' : x > 30 && x < 52 ? '#3aa0d8' : '#0a0a0a') : '#0a0a0a'));

test('o fundo vira papel e cada cor lisa vira uma tinta exata', () => {
  const [paper, ...inks] = inksOf(squares, SIDE, 4, 0);
  assert.equal(paper, '#0a0a0a');
  assert.deepEqual(new Set(inks), new Set(['#ef4430', '#3aa0d8']));
});
test('dá pra pedir o claro ou o escuro como papel, e nunca sai sem tinta', () => {
  assert.equal(inksOf(squares, SIDE, 4, 2)[0], '#0a0a0a');
  assert.notEqual(inksOf(squares, SIDE, 4, 1)[0], '#0a0a0a');
  assert.equal(inksOf(draw(() => '#ffffff'), SIDE, 4, 0).length, 2);
});
test('a borda lisa entre duas cores não vira uma terceira tinta', () => {
  const soft = draw((x) => (x < 31 ? '#f4f0e0' : x === 31 ? '#a3886f' : '#521f00'));
  assert.equal(inksOf(soft, SIDE, 6, 0).length, 2);
});
test('no tema, cada cor fica com a mais parecida e papel claro continua claro', () => {
  const out = toTheme(['#f7f3e8', '#111111', '#e02020', '#2060d0'], ['#ef4430', '#3aa0d8', '#f1eec0'], '#0a0a0a');
  assert.deepEqual(out, ['#f1eec0', '#0a0a0a', '#ef4430', '#3aa0d8']);
  assert.ok(toTheme(['#fff000', '#111111'], ['#0a0a0a'], '#0a0a0a').every((c) => /^#/.test(c)));
});
test('tintas guardadas: só entra lista certa', () => {
  assert.equal(cleanInks([['#fff', '#000000']]), null);
  assert.equal(cleanInks(Array(MAX_INKS + 2).fill(['#ffffff', '#000000'])), null);
  assert.equal(cleanInks([['#ffffff', '#000000'], ['#111111', '#222222']]).length, 2);
  assert.ok(alike('#f0f0f0', '#eeeeee') && !alike('#ff0000', '#00ff00'));
});
test('o efeito do Studio: prontos válidos, nada sobrando no shader, tudo em japonês', () => {
  const f = FX.inkbleed;
  for (const g of [f.glsl, f.plateGlsl]) assert.ok(!/\$\w/.test(g));
  for (const [, , over] of f.starts) for (const k of Object.keys(over)) {
    const p = f.p[paramIndex('inkbleed', k)];
    assert.ok(p && over[k] >= p.min && over[k] <= p.max, k);
    assert.ok(!f.keep.includes(k), 'pronto não mexe na cor: ' + k);
  }
  const names = [f.n, f.startsName, ...f.parts, ...f.starts, ...f.p.map((p) => p.n)].map((n) => n[1]);
  assert.deepEqual(names.filter((n) => !(n in ja)), []);
  assert.equal(makeFx('inkbleed').v.length, f.p.length);
});
test('como acabamento: ajustes finos só aparecem com a tinta ligada', () => {
  assert.equal(finishNeeds({ ...FINISH_ZERO }, 'fBleedHair'), false);
  assert.equal(finishNeeds({ ...FINISH_ZERO, fBleed: 100 }, 'fBleedHair'), true);
  assert.equal(finishOn({ ...FINISH_ZERO }), false);
  for (const id of ['ink', 'soak', 'wash', 'wetriso']) assert.ok(FINISH_READY.find((r) => r[0] === id)[3].fBleed > 0);
  assert.ok(PRINT.includes('$spread') && SPLIT.includes('$screen'));
});

test('fora do Studio a tinta tem tudo que ela chama', async () => {
  const { readFileSync } = await import('node:fs');
  const ink = readFileSync(new URL('../src/core/inkBleed.js', import.meta.url), 'utf8');
  const pass = readFileSync(new URL('../src/core/inkPass.js', import.meta.url), 'utf8');
  for (const name of ['uCov', 'uIn', 'icon', 'rot', 'hash', 'uPh', 'uMv']) {
    if (new RegExp(`\\b${name}\\b`).test(ink)) assert.match(pass, new RegExp(`(int|float|mat2|uniform[^;]*)\\s*[^;]*\\b${name}\\b`), `${name} não existe no acabamento`);
  }
});

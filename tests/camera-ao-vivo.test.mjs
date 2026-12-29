import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { FX, EFFECTS, makeFx, cleanStack } from '../src/modules/studio/effects.js';
import { STYLES } from '../src/modules/studio/styles.js';
import { forCamera, overForCamera, followTheme } from '../src/modules/camera/live.js';

const dark = { bg: '#0a0a0a' };
const light = { bg: '#f4f0e4' };
const src = fs.readFileSync(new URL('../src/modules/camera/live.js', import.meta.url), 'utf8');
const table = (name) => Function(`return {${src.split(`const ${name} = {`)[1].split('\n};')[0]}\n}`)();
const good = (where, id, values) => {
  assert.ok(FX[id], `${where}: ${id} não existe`);
  for (const [k, v] of Object.entries(values)) {
    if (k === '_m' || k === 'c') continue;
    const p = FX[id].p.find((x) => x.k === k);
    assert.ok(p, `${where}: ${id} não tem ${k}`);
    if (p.max !== undefined) assert.ok(v >= p.min && v <= p.max, `${where}: ${id}.${k} fora do limite`);
  }
};

test('os ajustes da Câmera só falam de controle que existe', () => {
  for (const [id, values] of Object.entries(table('FIT'))) good('efeito', id, values);
  for (const [style, fx] of Object.entries(table('FIT_STYLE'))) {
    const stack = STYLES.find((s) => s.id === style)?.stack();
    assert.ok(stack, style);
    for (const [id, values] of Object.entries(fx)) (assert.ok(stack.some((f) => f.id === id), `${style} não usa ${id}`), good(style, id, values));
  }
});

test('quem desenha do zero segue a imagem na Câmera, e passa pela limpeza sem mudar', () => {
  const makers = EFFECTS.filter((e) => e.glsl?.includes('ground(vec2') || ['rails', 'sheen', 'matter', 'glyphs', 'surface', 'marble', 'coral', 'tissue', 'threads'].includes(e.id));
  for (const e of makers) {
    const [fx] = forCamera([makeFx(e.id)], dark);
    const at = e.p.findIndex((p) => p.k === 'pull');
    const back = e.p.findIndex((p) => p.k === 'back');
    if (at >= 0) assert.ok(fx.v[at] !== 0 || fx.v[back] === 1, `${e.id} ignora a câmera`);
    assert.deepEqual(cleanStack([fx])[0].v, fx.v, e.id);
  }
  for (const s of STYLES) assert.deepEqual(cleanStack(forCamera(s.stack(), dark, s.id)).map((f) => f.v), forCamera(s.stack(), dark, s.id).map((f) => f.v), s.id);
});

test('o tema só troca o lado da tinta', () => {
  const stack = forCamera([makeFx('surface')], dark);
  const at = FX.surface.p.findIndex((p) => p.k === 'pull');
  const was = stack[0].v[at];
  assert.ok(was < 0);
  followTheme(stack, light);
  assert.equal(stack[0].v[at], -was);
  assert.equal(overForCamera(null, 'swap'), null);
  assert.equal(overForCamera({ zoom: 190, blend: 10 }, 'swap').blend, 10);
});

import test from 'node:test';
import { PRESETS, PRESET_GROUPS } from '../src/modules/texture/presets.js';
import { ICONS, ICON_NAMES, MAX_ICONS } from '../src/modules/texture/icons.js';
import { between } from '../src/modules/texture/engine.js';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { GRIT_NOISES, NO_TILE } from '../src/modules/texture/grit.js';
import { canTile, duoOf } from '../src/modules/texture/engine.js';
import { lattice } from '../src/modules/texture/ink.js';
import { coverBox, copies, MIXES, SCENES, paperFor } from '../src/modules/texture/tryOn.js';

test('materiais novos: número próprio, sem pular nenhum', () => {
  const n = Object.values(GRIT_NOISES);
  assert.deepEqual(n, n.map((_, i) => i + 7));
});

test('emenda: risografia e materiais fecham a volta; borda e moiré não', () => {
  assert.ok(canTile({ source: 'noise', noise: 'press', mode: 'ink' }));
  assert.ok(canTile({ source: 'reaction', mode: 'grit' }));
  for (const noise of NO_TILE) assert.ok(!canTile({ source: 'noise', noise, mode: 'grit' }));
  assert.ok(!canTile({ source: 'image', mode: 'tone' }));
});

test('a grade de cada tinta dá um número inteiro de casas na largura e na altura', () => {
  for (const [w, h, cs] of [[1000, 1000, 8], [1280, 720, 5], [300, 900, 11], [64, 64, 40]])
    for (const g of [0, 12, 30, 45, -38]) {
      const { to, from } = lattice((g * Math.PI) / 180, w, h, cs, true);
      for (const v of [(to[0] * w) / cs, (to[2] * w) / cs, (to[1] * h) / cs, (to[3] * h) / cs]) assert.ok(Math.abs(v - Math.round(v)) < 1e-6, `${w}x${h} ${cs} ${g}: ${v}`);
      assert.ok(Math.abs(to[0] * from[0] + to[1] * from[2] - 1) < 1e-9);
      assert.ok(Math.abs(to[0] * from[1] + to[1] * from[3]) < 1e-9);
    }
});

test('sem repetir, a grade é só o giro', () => {
  const { to } = lattice(0.5, 800, 600, 7, false);
  assert.deepEqual(to, [Math.cos(0.5), Math.sin(0.5), -Math.sin(0.5), Math.cos(0.5)]);
});

test('duotone pega duas cores vivas do tema, e funciona com uma só', () => {
  const hex = (c) => c.toLowerCase();
  assert.deepEqual(duoOf({ bg: '#0a0a0a', colors: ['#f1eec0', '#ea4530', '#3aa1d8'] }).map(hex).sort(), ['#3aa1d8', '#ea4530']);
  assert.equal(new Set(duoOf({ bg: '#ffffff', colors: ['#000000'] })).size, 2);
});

test('campo de teste: a imagem cobre o quadro e a textura repetida também', () => {
  const [x, y, w, h] = coverBox(1600, 900, 500, 500);
  assert.ok(x <= 0 && y <= 0 && x + w >= 500 && y + h >= 500);
  for (const t of [30, 77, 250, 500, 900]) {
    const at = copies(500, 400, t, t);
    assert.ok(Math.min(...at.map((p) => p[0])) <= 0 && Math.max(...at.map((p) => p[0])) + t >= 499.5, `${t}`);
    assert.ok(Math.min(...at.map((p) => p[1])) <= 0 && Math.max(...at.map((p) => p[1])) + t >= 399.5, `${t}`);
  }
  assert.equal(new Set(MIXES).size, MIXES.length);
  for (const s of SCENES) for (const f of [s.small, s.full]) assert.ok(readFileSync(new URL('..' + f, import.meta.url)).length > 500, f);
});

test('todo pronto de Textura nasce parado e mora num grupo só', () => {
  const groups = PRESET_GROUPS.flatMap((g) => g.ids.split(' '));
  assert.equal(new Set(PRESETS.map((p) => p.id)).size, PRESETS.length);
  for (const p of PRESETS) {
    assert.ok(!p.state.motion, p.id);
    assert.equal(groups.filter((g) => g === p.id).length, 1, p.id);
    assert.ok(p.name.pt && p.name.en, p.id);
  }
  assert.equal(groups.length, PRESETS.length);
});

test('os primeiros prontos da Textura continuam lá', () => {
  const first = 'riso misprint birth divide cloud stone marble news engrave scan glitch mirror grow coral split current poster drip fit edges contour word grain';
  const ids = PRESETS.filter((p) => p.classic).map((p) => p.id);
  assert.deepEqual(first.split(' ').filter((id) => !ids.includes(id)), []);
});

test('pronto de ícone usa ícone que existe e cabe na placa', () => {
  for (const p of PRESETS)
    if (p.state.icons) {
      assert.ok(p.state.icons.length <= MAX_ICONS, p.id);
      for (const k of p.state.icons) assert.ok(ICONS[k] && ICON_NAMES[k.slice(2)], k);
    }
});

test('tons entre as cores: as da paleta ficam e nunca passa de oito', () => {
  const pal = ['#ff0000', '#00ff00', '#0000ff'];
  assert.deepEqual(between(pal, 0), pal);
  for (const k of [1, 2, 3]) {
    const r = between(pal, k);
    assert.ok(r.length <= 8 && r.length > 3);
    assert.ok(pal.every((c) => r.includes(c)));
  }
});

test('preto e branco: a tinta sempre aparece no blend escolhido', () => {
  assert.equal(paperFor('screen'), 'black');
  assert.equal(paperFor('multiply'), 'white');
  assert.equal(paperFor('overlay'), '');
});

test('pronto uniforme é liso e miúdo: um campo só, grão de até 6', () => {
  const ids = PRESET_GROUPS.find((g) => g.en === 'Even').ids.split(' ');
  assert.ok(ids.length >= 20);
  for (const id of ids) {
    const { state } = PRESETS.find((p) => p.id === id);
    assert.equal(state.noise, 'keven', id);
    assert.ok(state.cell <= 6 && state.contrast <= 150, id);
  }
});

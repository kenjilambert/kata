// Símbolos, Hachuras, Figuras e Canos (aba Objeto): plantas, loop e limites
import test from 'node:test';
import assert from 'node:assert/strict';
import { markCells, markRecipes, splitLevel } from '../src/modules/object-3d/marksPlan.js';
import { hatchPlan, hatchAt } from '../src/modules/object-3d/hatch.js';
import { figure, figureList, FIGURES } from '../src/modules/object-3d/figurePlan.js';
import { pipePlan } from '../src/modules/object-3d/pipes.js';
import { inkTour } from '../src/modules/object-3d/inkTour.js';
import { INK_KINDS, INK_TOURS, INK_ZERO, INK_RANGES, INK_ENUMS } from '../src/modules/object-3d/inkState.js';
import { BUILTIN_PRESETS } from '../src/modules/object-3d/presets.js';

test('de fábrica, todo ajuste cai dentro do limite dele', () => {
  for (const [k, [a, b]] of Object.entries(INK_RANGES)) assert.ok(INK_ZERO[k] >= a && INK_ZERO[k] <= b, k);
  for (const [k, list] of Object.entries(INK_ENUMS)) assert.ok(list.includes(INK_ZERO[k]), k);
});

test('cada tipo tem presets, e nenhum passa do limite', () => {
  for (const kind of INK_KINDS) {
    const list = BUILTIN_PRESETS.filter((b) => b.preset.state.shape === kind);
    assert.ok(list.length >= 4, kind);
    for (const { id, preset: { state } } of list) {
      for (const [k, [a, b]] of Object.entries(INK_RANGES)) if (k in state) assert.ok(state[k] >= a && state[k] <= b, `${id} ${k}`);
      for (const [k, l] of Object.entries(INK_ENUMS)) if (k in state) assert.ok(l.includes(state[k]), `${id} ${k}`);
    }
  }
});

test('símbolos: mesma semente, mesma grade, e o limite segura', () => {
  const o = { seed: 3, n: 16, depth: 4, uneven: 0.4, ratio: 0.75 };
  for (const layout of ['grid', 'split', 'shape']) {
    const a = markCells({ ...o, layout });
    assert.deepEqual(a, markCells({ ...o, layout }));
    assert.ok(markCells({ ...o, layout, n: 80, depth: 6, uneven: 1, limit: 3000 }).length <= 3000 || !Array.isArray(a));
  }
  const r = { seed: 3, kinds: 12, layers: 4, draw: 'mix', fill: 'mix', colors: 3 };
  assert.deepEqual(markRecipes(r), markRecipes(r));
});

test('a divisão começa e termina num símbolo só', () => {
  assert.ok(Math.abs(splitLevel(0, 4) - splitLevel(1, 4)) < 1e-6);
  for (let i = 0; i <= 50; i++) assert.ok(Number.isFinite(splitLevel(i / 50, 4)));
});

test('hachuras: o fim do loop é igual ao começo', () => {
  const plan = hatchPlan({ seed: 2, n: 12, looks: 4, shape: 'mix', hx: 0.75, hy: 1 });
  const [a, b] = [0, 1].map((ph) => Array.from({ length: 12 }, (_, i) => {
    const out = new Float32Array(400);
    const ang = hatchAt(plan, i, ph, out, 0.4);
    return [...out, Math.sin(2 * (typeof ang === 'number' ? ang : 0))];
  }).flat());
  a.forEach((v, i) => assert.ok(Math.abs(v - b[i]) < 1e-3, `ponto ${i}`));
});

test('figuras: pontos válidos o loop inteiro, e o fim encosta no começo', () => {
  for (const name of FIGURES.filter((f) => f !== 'scan')) {
    const f = figure(name, 400, 5);
    const at = f.at || f.pos || f;
    assert.equal(typeof at, 'function', name);
    for (const i of [0, 57, 199, 399]) {
      const [s, e, m] = [0, 1, 0.37].map((ph) => {
        const o = [0, 0, 0];
        at(ph, i, o);
        return o;
      });
      assert.ok([...s, ...m].every((v) => Number.isFinite(v) && Math.abs(v) < 6), name);
      s.forEach((v, k) => assert.ok(Math.abs(v - e[k]) < 1e-3, `${name} ${i}`));
    }
  }
});

test('lista de figuras: tira o que não existe e nunca fica vazia', () => {
  assert.deepEqual(figureList('fish,nada,rose', false), ['fish', 'rose']);
  assert.deepEqual(figureList('', false), ['rose']);
  assert.deepEqual(figureList('scan', false), ['rose']);
  assert.equal(figureList(FIGURES.join(), true).length, 6);
});

test('canos: retos, dentro do espaço, nunca um por dentro do outro', () => {
  for (const seed of [1, 2, 3, 4]) {
    const { runs, N, joints } = pipePlan({ seed, grid: 15, deep: 0.7, count: 26, turn: 0.45, together: 3, ratio: 0.75, pots: true });
    const used = new Map();
    for (const r of runs) {
      const ax = [0, 1, 2].filter((k) => r.a[k] !== r.b[k]);
      assert.equal(ax.length, 1);
      assert.ok(r.t1 > r.t0 && r.t0 >= 0 && r.t1 <= 1 + 1e-9);
      const [k] = ax;
      const d = Math.sign(r.b[k] - r.a[k]);
      for (let v = r.a[k]; ; v += d) {
        const p = [...r.a];
        p[k] = v;
        assert.ok(p.every((q, j) => q >= 0 && q < N[j]));
        const who = used.get(p.join());
        assert.ok(who === undefined || who === r.c, 'um cano atravessou o outro');
        used.set(p.join(), r.c);
        if (v === r.b[k]) break;
      }
    }
    const pots = joints.filter((j) => j.pot).length;
    assert.ok(pots >= 1 && pots <= 12, `bules: ${pots}`);
    assert.equal(pipePlan({ seed, grid: 15, deep: 0.7, count: 26, turn: 0.45, together: 3, ratio: 0.75 }).joints.filter((j) => j.pot).length, 0);
  }
});

test('a câmera volta pro mesmo lugar no fim do loop', () => {
  for (const t of INK_TOURS) {
    const [a, b] = [inkTour(t, 0), inkTour(t, 1)];
    for (const k of Object.keys(a)) if (typeof a[k] === 'number') assert.ok(Math.abs(Math.sin(((a[k] - b[k]) * Math.PI) / (k === 'az' || k === 'el' ? 360 : 2))) < 1e-3, `${t} ${k}`);
  }
});

// Estrutura que cresce (aba Objeto): a planta, o tempo e a câmera
import test from 'node:test';
import assert from 'node:assert/strict';
import { growPlan, growCurve, growTour, GROW_TOURS, GROW_MAX_TILES } from '../src/modules/object-3d/growPlan.js';
import { BUILTIN_PRESETS } from '../src/modules/object-3d/presets.js';

const O = { seed: 1, branches: 120, tiles: 0.5, sheets: 6, big: 24, turn: 0.6, tall: 0.55, spread: 0.45, icons: 12, colors: 3 };

test('a mesma semente dá a mesma planta, outra semente dá outra', () => {
  assert.deepEqual(growPlan(O), growPlan(O));
  assert.notDeepEqual(growPlan(O).segs, growPlan({ ...O, seed: 2 }).segs);
});

test('linhas só em ângulo reto, na malha, e cada ramo sai de onde já tem linha', () => {
  const { segs } = growPlan(O);
  const seen = new Map([['0,0,0', 0]]);
  for (const s of [...segs].sort((a, b) => a.t0 - b.t0)) {
    assert.equal(s.a.filter((v, i) => v !== s.b[i]).length, 1);
    assert.ok([...s.a, ...s.b].every(Number.isInteger));
    assert.ok(s.t0 >= 0 && s.t1 <= 1 && s.t1 > s.t0);
    const from = seen.get(s.a.join());
    assert.ok(from !== undefined && from <= s.t0 + 1e-9, 'ramo nasceu no ar');
    const k = s.b.join();
    if (!seen.has(k) || seen.get(k) > s.t1) seen.set(k, s.t1);
  }
});

test('placas pequenas nunca caem uma em cima da outra', () => {
  const { tiles } = growPlan(O);
  const small = tiles.filter((q) => q.size === 0.84).map((q) => q.ax + ':' + q.p.join());
  assert.equal(new Set(small).size, small.length);
  assert.ok(small.length > 200);
});

test('nos extremos dos controles continua dentro do limite e sem número quebrado', () => {
  for (const o of [
    { branches: 0, tiles: 0, sheets: 0, big: 0, turn: 0, tall: 0.05, spread: 0.05, icons: 1, colors: 1 },
    { branches: 400, tiles: 1, sheets: 24, big: 60, turn: 1, tall: 2, spread: 2 },
    { branches: 220, tiles: 1, sheets: 24, big: 60, limit: 6000 },
  ]) {
    const g = growPlan({ ...O, ...o });
    assert.ok(g.tiles.length <= (o.limit || GROW_MAX_TILES) + 6);
    assert.ok(g.scale > 0 && g.height > 0 && g.wide > 0);
    for (const q of g.tiles) assert.ok([...q.p, q.t, q.size, q.icon, q.c].every(Number.isFinite));
  }
});

test('cresce, fica inteira e recolhe, emendando o fim no começo', () => {
  assert.ok(growCurve(0) < 0.01);
  assert.equal(growCurve(0.6), 1);
  assert.ok(Math.abs(growCurve(0.99999) - growCurve(0)) < 0.001);
  for (let i = 1; i < 44; i++) assert.ok(growCurve(i / 100) >= growCurve((i - 1) / 100));
});

test('a câmera dá a volta sem tranco e para de frente e de cima', () => {
  for (const name of GROW_TOURS) {
    let was = growTour(name, 0);
    for (let i = 1; i <= 2000; i++) {
      const c = growTour(name, (i / 2000) % 1);
      for (const k of ['el', 'lens', 'zoom', 'ty', 'cut']) assert.ok(Math.abs(c[k] - was[k]) < (k === 'el' ? 1.2 : 0.05), `${name} ${k} pulou em ${i}`);
      const turn = Math.abs(((c.az - was.az + 540) % 360) - 180);
      assert.ok(turn < 1.6, `${name} az pulou em ${i}`);
      was = c;
    }
  }
  assert.ok(Math.abs(growTour('layers', 0.43).az - 90) < 0.01 && growTour('layers', 0.43).el > 89);
  assert.ok(Math.abs(growTour('layers', 0.63).az - 180) < 0.01 && Math.abs(growTour('layers', 0.63).el) < 0.01);
});

test('os seis presets da estrutura existem', () => {
  assert.equal(BUILTIN_PRESETS.filter((p) => p.preset.state.shape === 'grow').length, 6);
});

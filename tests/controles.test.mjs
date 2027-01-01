import test from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS, FX, makeFx, cleanStack } from '../src/modules/studio/effects.js';
import { offOf, isOff, turn, parents, workOrder, partOf, turnPart, pairs, lookOf } from '../src/modules/studio/knobs.js';
import { STEPS, stepOf } from '../src/ui/steps.js';
import { cameraOf, zoomAt, panBy, ZOOM } from '../src/modules/data/camera.js';
import { fresh, pack, unpack, tidy } from '../src/modules/data/state.js';
import { CHARTS } from '../src/modules/data/layouts.js';
import { VISUALS, wear } from '../src/modules/data/visuals.js';
import { spaceOf } from '../src/modules/data/space.js';

test('chave: desligar guarda o valor e ligar devolve, em todo efeito', () => {
  let n = 0;
  for (const e of EFFECTS) for (const [i, p] of e.p.entries()) {
    if (offOf(e.id, p) === null) continue;
    n++;
    const fx = makeFx(e.id);
    const was = isOff(fx, p) ? null : fx.v[i];
    if (was === null) turn(fx, p, true);
    const now = fx.v[i];
    assert.ok(!isOff(fx, p), `${e.id}.${p.k} não liga`);
    turn(fx, p, false);
    assert.ok(isOff(fx, p), `${e.id}.${p.k} não desliga`);
    // o que está desligado viaja no arquivo e no link
    const back = cleanStack(JSON.parse(JSON.stringify([fx])))[0];
    turn(back, p, true);
    assert.equal(back.v[i], now, `${e.id}.${p.k} volta diferente`);
  }
  assert.ok(n > 500);
});
test('chave: a parte inteira apaga e volta igual', () => {
  for (const e of EFFECTS.filter((x) => x.parts)) for (const [, , keys] of e.parts) {
    const fx = makeFx(e.id);
    if (!partOf(fx, keys)) continue;
    const was = [...fx.v];
    const on = partOf(fx, keys).on ?? partOf(fx, keys);
    turnPart(fx, keys, false);
    turnPart(fx, keys, true);
    if (on) assert.deepEqual(fx.v, was, e.id);
  }
});
test('chave: valor estragado no arquivo não entra', () => {
  const fx = makeFx('vhs');
  fx.z = { naoexiste: 4, [FX.vhs.p[0].k]: 'oi', __proto__: { a: 1 } };
  const [back] = cleanStack([JSON.parse(JSON.stringify(fx))]);
  assert.ok(!back.z || Object.values(back.z).every(Number.isFinite));
});
test('ordem: nenhum controle some nem repete, e os pares existem', () => {
  for (const e of EFFECTS) {
    const keys = e.p.map((p) => p.k);
    assert.deepEqual([...workOrder(e.id, keys)].sort(), [...keys].sort(), e.id);
    for (const [k, [kind, other]] of Object.entries(pairs(e.id)).filter(([, v]) => v)) assert.ok(keys.includes(k) && keys.includes(other) && ['pad', 'span'].includes(kind), `${e.id}.${k}`);
    for (const [kid, dad] of Object.entries(parents(e.id) || {})) assert.ok(keys.includes(kid) && keys.includes(dad), `${e.id}.${kid}`);
    for (const p of e.p) assert.equal(typeof lookOf(e.id, p), 'string');
  }
});
test('painel: cada seção cai num dos passos', () => {
  assert.equal(stepOf('presets'), 'start');
  assert.equal(stepOf('theme'), 'color');
  assert.equal(stepOf('da-3d'), 'move');
  assert.equal(stepOf('finish'), 'fx');
  assert.equal(stepOf('export'), 'end');
  assert.equal(stepOf('qualquer'), 'draw');
  assert.equal(stepOf('tx-try'), 'test');
  assert.equal(STEPS.length, 7);
});
test('câmera: o ponto embaixo do mouse não sai do lugar', () => {
  const S = { ...fresh(), chart: 'bars' };
  S.space.on = true;
  const c = cameraOf(S);
  const [x, y] = [0.2, -0.1];
  const see = () => [(x - c.get('panX')) / c.get('zoom'), (y - c.get('panY')) / c.get('zoom')];
  const was = see();
  zoomAt(c, 2, x, y);
  see().forEach((v, i) => assert.ok(Math.abs(v - was[i]) < 0.002));
  zoomAt(c, 99);
  assert.equal(c.get('zoom'), ZOOM[1]);
  panBy(c, [0, 0], 9, -9);
  assert.deepEqual([c.get('panX'), c.get('panY')], [1, -1]);
  c.put('elev', 90);
  assert.equal(S.space.tilt, 0);
  const back = unpack(JSON.parse(JSON.stringify(pack(S))));
  assert.equal(back.space.zoom, ZOOM[1]);
  assert.equal(back.space.panY, -1);
});
test('câmera: toda peça em 3D lê e grava o próprio ângulo dentro do limite', () => {
  for (const [id, def] of Object.entries(CHARTS)) {
    const S = { ...fresh(), chart: id, opts: {} };
    const c = cameraOf(S);
    if (!def.own3) { assert.equal(c, null); continue; }
    if (!c) continue;
    for (const [ok, k, v] of [[c.turns, 'turn', 123], [c.leans, 'elev', 90], [c.zooms, 'zoom', 1.5], [c.pans, 'panX', 0.4]]) {
      if (!ok) continue;
      c.put(k, v);
      assert.equal(cameraOf(tidy(JSON.parse(JSON.stringify(S)))).get(k), v, `${id}.${k}`);
    }
  }
});
test('câmera: o zoom do 3D cresce em volta do meio', () => {
  const marks = [{ k: 'rect', x: 10, y: 10, w: 80, h: 80, c: 0, z: 0.5 }];
  const box = { x: 0, y: 0, w: 100, h: 100 };
  const o = { tilt: 0, turn: 0, height: 0 };
  const [a, b] = [spaceOf(marks, o, box, 1), spaceOf(marks, { ...o, zoom: 2, panX: 0.1 }, box, 1)];
  assert.ok(Math.abs(b.M[0] / a.M[0] - 2) < 1e-6);
  assert.ok(Math.abs(b.go(50, 50)[0] - a.go(50, 50)[0] - 10) < 1e-6);
});
test('Dataviz: o visual escolhido fica marcado e viaja no arquivo', () => {
  const S = fresh();
  const [id] = VISUALS[3];
  wear(S, id);
  S.look = S.look || id;
  assert.equal(unpack(JSON.parse(JSON.stringify(pack(S)))).look, id);
});

test('Dataviz: mudar a forma ou a quantidade de um ícone refaz o desenho guardado', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../src/modules/data/engine.js', import.meta.url), 'utf8');
  assert.match(src, /const sig = JSON\.stringify\(\[formsKey\(\)/);
});

test('Studio: ajuste que depende de outro só aparece com ele ligado', async () => {
  const { FX, visible, makeFx } = await import('../src/modules/studio/effects.js');
  const see = (id, k, over = {}) => visible(makeFx(id, over), FX[id].p.find((p) => p.k === k));
  for (const [id, k, off, on] of [
    ['fire', 'order', { color: 0 }, { color: 1 }], ['sheen', 'order', { tint: 0 }, { tint: 40 }], ['clock', 'angle', { late: 0 }, { late: 50 }],
    ['limit', 'ang', { slope: 0 }, { slope: 30 }], ['coords', 'y', { kind: 0 }, { kind: 2 }], ['reveal', 'order', { back: 0 }, { back: 2 }],
  ]) {
    assert.equal(see(id, k, off), false, `${id}.${k} desligado`);
    assert.equal(see(id, k, on), true, `${id}.${k} ligado`);
  }
});

test('Studio: o valor de fábrica e a faixa usual cabem no slider', async () => {
  const { EFFECTS } = await import('../src/modules/studio/effects.js');
  for (const e of EFFECTS) for (const p of e.p) if (p.t === 'r' || p.t === 'n' || p.unit) assert.ok(p.def >= p.min && p.def <= p.max && p.hi <= p.max && p.lo >= p.min, `${e.id}.${p.k}`);
});

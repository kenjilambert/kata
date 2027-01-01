import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPrefs, toUnit, fromUnit, showUnit, rulerStep, layoutLines, cleanGuides, withLayout, LAY, UNITS, SLOTS } from '../src/modules/studio/prefs.js';
import { anchorAt, fitFrame, spinFrame, pullFrame, snapFrame, underFinger } from '../src/modules/studio/handles.js';
import { readMidi } from '../src/modules/studio/midi.js';
import { CANVAS_WORDS } from '../src/modules/studio/words-canvas.js';
import { FX } from '../src/modules/studio/effects.js';
const near = (a, b, e = 1e-6) => assert.ok(Math.abs(a - b) < e, `${a} ~ ${b}`);

test('unidades vão e voltam', () => {
  for (const unit of UNITS) near(fromUnit(toUnit(0.37, 3000, { unit, dpi: 300 }), 3000, { unit, dpi: 300 }), 0.37);
  near(toUnit(1, 3000, { unit: 'in', dpi: 300 }), 10);
  near(toUnit(1, 3000, { unit: 'cm', dpi: 300 }), 25.4);
  assert.ok(showUnit(0.5, 3000, { unit: 'px', dpi: 300 }).includes('1500'));
  assert.ok(rulerStep(0.1) * 0.1 >= 60);
});
test('configuração estragada volta ao padrão', () => {
  const p = cleanPrefs({ unit: 'parsec', dpi: 9e9, near: -3, slots: ['nada', 'blur'], wheel: 7 }, (id) => !!FX[id]);
  assert.equal(p.unit, 'px');
  assert.equal(p.wheel, 'pan');
  assert.ok(p.dpi <= 1200 && p.near >= 2);
  assert.equal(p.slots.length, 9);
  assert.equal(p.slots[1], 'blur');
  assert.deepEqual(cleanPrefs(null).slots, SLOTS);
  for (const id of SLOTS) assert.ok(FX[id], id);
});
test('colunas: margem, gutter e largura iguais', () => {
  const l = layoutLines({ n: 3, gap: 0.1, from: 0.05, to: 0.05 });
  assert.equal(l.length, 6);
  near(l[0], 0.05);
  near(l[5], 0.95);
  near(l[2] - l[1], 0.1, 1e-4);
  near(l[1] - l[0], l[3] - l[2], 1e-4);
  const tight = layoutLines({ n: 20, gap: 0.2, from: 0, to: 0 });
  assert.equal(tight.length, 40);
  assert.ok(tight.every((v, i) => !i || v > tight[i - 1]));
});
test('guides: só número, sem repetir', () => {
  assert.equal(cleanGuides({ x: ['a', NaN], y: [] }), null);
  assert.deepEqual(cleanGuides({ x: [0.5, 0.5, 9], y: [0.2] }), { x: [0.5], y: [0.2] });
});
test('preencher cobre tudo e caber fica dentro', () => {
  const f = { cx: 0.2, cy: 0.9, w: 0.4, h: 0.3, rot: 0 };
  for (const asp of [0.6, 1, 1.8]) {
    const a = fitFrame(f, asp, 'fill');
    assert.ok(a.w >= asp - 1e-6 && a.h >= 1 - 1e-6);
    near(a.w / a.h, f.w / f.h);
    const b = fitFrame(f, asp, 'fit');
    assert.ok(b.w <= asp + 1e-6 && b.h <= 1 + 1e-6);
    near(b.cx, 0.5);
  }
});
test('girar e crescer deixam o anchor point parado', () => {
  const [f, an, asp] = [{ cx: 0.4, cy: 0.5, w: 0.5, h: 0.4, rot: 10 }, [0.3, -0.4], 1.5];
  const at = anchorAt(f, an, asp);
  const s = spinFrame(f, [0.9, 0.5], [0.6, 0.9], asp, false, an);
  assert.notEqual(s.rot, f.rot);
  anchorAt(s, an, asp).forEach((v, i) => near(v, at[i], 2e-3));
});
test('arrastar o lado com Alt cresce dos dois lados', () => {
  const f = { cx: 0.5, cy: 0.5, w: 0.4, h: 0.4, rot: 0 };
  const g = pullFrame(f, 1, 0, [0.7, 0.5], [0.8, 0.5], 1, { mid: true });
  near(g.cx, 0.5);
  assert.ok(g.w > f.w);
});
test('snap pega a guide e não o canvas quando ele tá desligado', () => {
  const lines = { asp: 1, x: [[0.31], [0.31]], y: [[], []], page: false };
  lines.x.mid = [];
  lines.y.mid = [];
  const f = { cx: 0.405, cy: 0.503, w: 0.2, h: 0.2, rot: 0 };
  const s = snapFrame(f, 1, 0.012, lines, false);
  near(s.frame.cx - 0.1, 0.31);
  near(s.frame.cy, 0.503);
});
test('mensagem de MIDI', () => {
  assert.deepEqual(readMidi([0xb2, 7, 127]), { id: '2:7', v: 1, raw: 127 });
  assert.equal(readMidi([0xe0, 127, 127]).v, 1);
  assert.equal(readMidi([0x90, 60, 100]), null);
});
test('palavras do canvas nas duas línguas', () => {
  assert.deepEqual(Object.keys(CANVAS_WORDS.pt).sort(), Object.keys(CANVAS_WORDS.en).sort());
});
test('no Mac as teclas trocam de nome', async () => {
  const { macWords, macKeys } = await import('../src/core/keys.js');
  assert.equal(macKeys('Cole (Ctrl+V) com Alt. Altura', true), 'Cole (Cmd+V) com Option. Altura');
  assert.deepEqual(macWords({ a: { b: 'Ctrl+D' }, f: () => 1 }, true).a, { b: 'Cmd+D' });
});
test('arrastar o quadro dos Nós: o mouse nunca segura um controle, o dedo sim', () => {
  const target = { closest: () => 'controle' };
  assert.equal(underFinger({ pointerType: 'mouse', target }, '.rs'), null);
  assert.equal(underFinger({ pointerType: 'touch', target }, '.rs'), 'controle');
  assert.equal(underFinger({ pointerType: 'touch', target: { closest: () => null } }, '.rs'), null);
});

test('guides de colunas: mudar um número troca as de antes, e as puxadas ficam', () => {
  const size = [1000, 500];
  let gd = { x: [0.123], y: [] };
  for (const lay of [{ cols: 1 }, { cols: 2 }, { cols: 3 }, { cols: 3, mx: 10 }, { cols: 3, mx: 20 }, { cols: 4, mx: 20 }]) gd = cleanGuides(JSON.parse(JSON.stringify(withLayout(gd, { ...LAY, ...lay }, size))));
  assert.equal(gd.x.length, 9);
  assert.ok(gd.x.includes(0.123));
  assert.deepEqual(withLayout(gd, { ...LAY }, size), { x: [0.123], y: [] });
  assert.equal(withLayout(null, { ...LAY }, size), null);
});
test('guides de colunas: gutter igual em px nos dois sentidos, e nunca some com tudo', () => {
  const { x, y } = withLayout(null, { ...LAY, cols: 2, rows: 2, gx: 40, gy: 40 }, [2000, 1000]);
  assert.equal(Math.round((x[2] - x[1]) * 2000), 40);
  assert.equal(Math.round((y[2] - y[1]) * 1000), 40);
  assert.equal(withLayout(null, { ...LAY, cols: 24, gx: 300, mx: 300 }, [1000, 1000]).x.length, 48);
});

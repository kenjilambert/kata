import test from 'node:test';
import assert from 'node:assert/strict';
import { EFFECTS, PATTERNS, FX, P, makeFx, cleanStack, randomValues, visible, isSpread, MAX_STACK, GROUPS } from '../src/modules/studio/effects.js';
import { STYLES, recipe, mixLocked, mutate } from '../src/modules/studio/styles.js';
import { spreadError, sortOffsets, analyze, cutBackground, rankShape, toneRamp, swapRamp, scoreResult, hexToRgb } from '../src/modules/studio/dither.js';
import { readBackup } from '../src/core/galleryBackup.js';
import { photoIdsIn } from '../src/core/photos.js';

const inside = (f) => FX[f.id].p.every((p, i) => Number.isFinite(f.v[i]) && f.v[i] >= p.min && f.v[i] <= p.max);

test('Studio: catálogo sem nome repetido e até 14 controles', () => {
  for (const i of [0, 1]) assert.equal(new Set(EFFECTS.map((e) => e.n[i])).size, EFFECTS.length);
  assert.equal(new Set(EFFECTS.map((e) => e.id)).size, EFFECTS.length);
  for (const e of EFFECTS) {
    assert.ok(e.p.length <= 14, e.id);
    assert.ok(GROUPS.some(([g]) => g === e.g), e.id);
    assert.equal(new Set(e.p.map((p) => p.k)).size, e.p.length, e.id);
    for (const k of Object.keys(e.show || {})) assert.ok(e.p.some((p) => p.k === k), `${e.id}.${k}`);
    assert.ok(e.id === 'dither' || e.glsl.includes('vec4 fx(vec2 uv)'), e.id);
    makeFx(e.id).v.forEach((_, i) => visible(makeFx(e.id), e.p[i]));
  }
});
test('Studio: estilos usam só controles que existem', () => {
  for (const st of STYLES) for (const f of st.stack()) assert.ok(inside(f), st.id);
  const src = STYLES.map((s) => s.stack.toString()).join('\n');
  for (const [, id, body] of src.matchAll(/makeFx\('(\w+)', \{([^}]*)\}/g)) for (const [, k] of body.matchAll(/(\w+):/g)) assert.ok(FX[id].p.some((p) => p.k === k), `${id}.${k}`);
  for (const [, body] of src.matchAll(/dither\(\{([^}]*)\}/g)) for (const [, k] of body.matchAll(/(\w+):/g)) assert.ok(FX.dither.p.some((p) => p.k === k), `dither.${k}`);
});
test('Studio: sorteio, variação e trava ficam nos limites', () => {
  for (let i = 0; i < 300; i++) {
    const r = recipe();
    assert.ok(r.length && r.every(inside));
    assert.ok(mutate(r).every(inside));
  }
  for (const e of EFFECTS) assert.ok(inside({ id: e.id, v: randomValues(e.id) }));
  const locked = { ...makeFx('swirl'), lock: true };
  assert.ok(mixLocked([locked, makeFx('dither')], recipe()).includes(locked));
  assert.equal(mutate([locked])[0], locked);
});
test('Studio: pilha de fora é conferida', () => {
  assert.deepEqual(cleanStack('x'), []);
  const c = cleanStack([{ id: 'dither', v: [999, 'a', -5] }, { id: 'constructor' }, { id: '__proto__' }, null, ...Array(20).fill({ id: 'wave' })]);
  assert.equal(c.length, MAX_STACK);
  assert.ok(c.every(inside));
});
test('Studio: padrões que se espalham só usam as cores dadas', () => {
  const w = 40, h = 30, px = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) px.set([(i % w) * 6, 90, 200 - (i % w) * 3, 255], i * 4);
  const ramp = ['#0a0a0a', '#ea4530', '#f1eec0'].map(hexToRgb);
  const ok = new Set(ramp.map((c) => c.map((v) => Math.round(v * 255)).join()));
  PATTERNS.forEach(([kernel], i) => {
    if (!isSpread(i)) return;
    const out = spreadError(px, w, h, { kernel, ramp, mode: 0, flat: 0, hard: 1 });
    for (let k = 0; k < w * h; k++) assert.ok(ok.has([out[k * 4], out[k * 4 + 1], out[k * 4 + 2]].join()), kernel);
  });
  assert.ok(P.floyd > P.hatch);
});
test('Studio: contas da imagem', () => {
  const w = 48, h = 48, px = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) px.set(Math.hypot(x - 34, y - 14) < 7 ? [220, 40, 30, 255] : [235, 235, 235, 255], (y * w + x) * 4);
  const a = analyze(px, w, h);
  assert.ok(a.focus[0] > 0.6 && a.focus[1] < 0.4);
  const cut = cutBackground(px, w, h, 0.35);
  assert.ok(cut[14 * w + 34] > 200 && cut[40 * w + 5] < 50);
  const off = sortOffsets(px, w, h, { vertical: true, lo: 0, hi: 1, len: 0.5, reverse: false });
  assert.equal(off.length, w * h);
  assert.ok(off.every(Number.isFinite));
  const s = scoreResult(px, px, w, h);
  assert.ok(s >= 0 && s <= 1);
  const n = 32, al = new Float32Array(n * n).map((_, i) => (i % n < 8 ? 1 : 0));
  assert.ok(Math.abs(rankShape(al, n).cover - 0.25) < 0.02);
  const r = toneRamp(['#ea4530', '#f1eec0', '#3aa1d8'], '#0a0a0a');
  assert.deepEqual([...swapRamp(r, 5)].sort(), [...r].sort());
});
test('Galeria: cópia de segurança recusa o que não é dela', () => {
  assert.equal(readBackup('{', ['photo']), null);
  assert.equal(readBackup('{"kind":"x"}', ['photo']), null);
  const id = 'a'.repeat(20);
  const r = readBackup(
    JSON.stringify({
      kind: 'kata-gallery',
      items: [
        { tab: 'photo', snap: { s: 'photo:' + id }, thumb: 'data:image/jpeg;base64,AAAA', ratio: 1, createdAt: 5 },
        { tab: 'nada', snap: {} },
        { tab: 'photo', snap: { x: '<script>1</script>' } },
        { tab: 'photo', snap: {}, thumb: 'javascript:1', ratio: 1e9 },
      ],
      photos: { [id]: 'data:image/png;base64,AAAA', '../x': 'data:image/png;base64,AAAA', ['b'.repeat(20)]: 'data:text/html;base64,AAAA' },
    }),
    ['photo']
  );
  assert.equal(r.items.length, 2);
  assert.equal(r.skipped, 2);
  assert.equal(r.items[1].thumb, '');
  assert.equal(r.items[1].ratio, 1);
  assert.equal(r.photos.length, 1);
  assert.deepEqual([...photoIdsIn(r.items)], [id]);
});

import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BUILTIN_PRESETS, snapshot, applyPreset, encodePreset, decodePreset, presetFromHash } from '../src/modules/object-3d/presets.js';

const baseState = () => ({ shape: 'rubik', cubeN: 3, seed: 1, inkOverride: null, faces: [{ icon: 'disc' }], palette: { bg: '#000' } });
const basePattern = () => ({ themeKey: 'kata', background: '#0a0a0a', colors: [{ color: '#ea4530', weight: 1 }], shapesAllowed: ['disc'] });

test('link ida e volta preserva o preset (com acento)', () => {
  const p = snapshot({ ...baseState(), caption: 'Cabeça' }, basePattern());
  const back = decodePreset(encodePreset(p));
  assert.deepEqual(back, p);
  assert.equal(back.state.palette, undefined, 'palette é derivada e não vai junto');
  assert.deepEqual(presetFromHash('#object=' + encodePreset(p)), p);
  assert.equal(presetFromHash('#outra=abc'), null);
  assert.equal(decodePreset('%%%lixo'), null);
});

test('applyPreset só mexe em chaves conhecidas e com tipo certo', () => {
  const S = baseState();
  const P = basePattern();
  applyPreset({ state: { cubeN: 5, inventado: 1, seed: 'x', inkOverride: '#fff' }, pattern: { themeKey: null, colors: [] } }, S, P);
  assert.equal(S.cubeN, 5);
  assert.equal(S.seed, 1, 'tipo errado é ignorado');
  assert.equal(S.inkOverride, '#fff');
  assert.equal('inventado' in S, false);
  assert.equal(P.colors.length, 1, 'lista de cores vazia não apaga as cores');
  assert.equal(P.themeKey, 'custom');
});

test('modelo .obj não viaja no preset: sem modelo vira cubo mágico', () => {
  const S = baseState();
  applyPreset({ state: { shape: 'obj' } }, S, basePattern(), { hasObj: false });
  assert.equal(S.shape, 'rubik');
});

test('presets de fábrica têm nome e estado completo', () => {
  for (const b of BUILTIN_PRESETS) {
    assert.ok(b.name.pt && b.name.en);
    assert.ok(['rubik', 'scan', 'grow', 'marks', 'hatch', 'figures', 'pipes'].includes(b.preset.state.shape));
    if (b.preset.state.shape === 'rubik') assert.equal(b.preset.state.faces.length, 6);
  }
});

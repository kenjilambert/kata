import test from 'node:test';
import assert from 'node:assert/strict';
import { VISUALS, wear } from '../src/modules/data/visuals.js';
import { tidy, pack, unpack, fresh, shape } from '../src/modules/data/state.js';
import { PIECES } from '../src/modules/data/knobs.js';
import { encodeState, decodeState, matchShape, MAX_LINK_CODE } from '../src/core/share.js';

// o mesmo caminho do link: arruma, encolhe, vira texto, passa pelo filtro e volta
const trip = (s) => {
  const code = encodeState(pack(s));
  return { code, back: tidy(unpack(matchShape(decodeState(code), shape()))) };
};

test('todo visual pronto volta igual por um link que cabe numa mensagem', () => {
  for (const v of VISUALS) {
    const id = v.id ?? v[0];
    const s = fresh();
    const a = tidy(wear(s, id) || s);
    const { code, back } = trip(a);
    assert.deepEqual(back, a, id);
    assert.ok(code.length < MAX_LINK_CODE, id + ' ' + code.length);
  }
});

test('ajuste fino e câmera das peças novas voltam pelo link', () => {
  for (const chart of Object.keys(PIECES)) {
    const a = tidy({ ...fresh(), chart, opts: { glow: 0, blur: 0.4, spin: 40, cutLo: 0.2, cutHi: 0.8, shiftX: 0.1 }, space: { zoom: 1.7 } });
    assert.deepEqual(trip(a).back, a, chart);
  }
});

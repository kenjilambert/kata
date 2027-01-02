// Os efeitos do Azulejo e do Mosaico viajam na peça, no link e no histórico.
import test from 'node:test';
import assert from 'node:assert/strict';
import { pickMotion, packMotion, restoreMotion } from '../src/ui/tileMotionKit.js';

test('efeito ligado vai junto da peça, mesmo parada', () => {
  restoreMotion({ on: false, fx: { fGrain: 60, fMis: 130 } });
  assert.deepEqual(pickMotion().fx, { fGrain: 60, fMis: 130 });
  assert.equal(packMotion().motion.on, false);
});
test('peça antiga, sem efeito, tira o que estava ligado', () => {
  restoreMotion({ on: false, fx: { fGrain: 60 } });
  restoreMotion(undefined);
  assert.equal(pickMotion().fx, undefined);
  assert.deepEqual(packMotion(), {});
});
test('link de fora: valor volta pra faixa e nome estranho não entra', () => {
  restoreMotion({ on: false, fx: { fGrain: 1e9, fMis: 'x', __proto__: { a: 1 }, nada: 5 } });
  const { fx } = pickMotion();
  assert.ok(fx.fGrain <= 1000);
  assert.deepEqual(Object.keys(fx), ['fGrain']);
  restoreMotion(undefined);
});

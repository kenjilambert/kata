import test from 'node:test';
import assert from 'node:assert/strict';
import { createBeat } from '../src/modules/sound-tiles/beat.js';

const RATE = 44100;
// toca uma onda e devolve a batida a cada 1/30 s
const hear = (f, secs = 6) => {
  const beat = createBeat(RATE);
  const out = [];
  for (let k = 0; k < secs * 30; k++) out.push(beat(Float32Array.from({ length: 1024 }, (_, i) => f(k / 30 + i / RATE)), k / 30));
  return out.slice(60);
};
const kick = (t) => Math.sin(2 * Math.PI * 60 * t) * Math.exp(-9 * (t % 0.5));
test('batida: bumbo bate igual alto ou baixo', () => {
  for (const vol of [0.9, 0.1]) {
    const h = hear((t) => vol * kick(t));
    assert.ok(Math.max(...h) > 1 && Math.min(...h) < 0.25, `${vol}: ${Math.min(...h)} a ${Math.max(...h)}`);
    let hits = 0;
    for (let i = 1; i < h.length; i++) if (h[i] > 0.7 && h[i - 1] <= 0.7) hits++;
    assert.ok(hits === 7 || hits === 8, String(hits)); // 2 por segundo em 4 s, a primeira pode cair no corte
  }
});
test('batida: silêncio, agudo e grave contínuo não batem', () => {
  assert.ok(Math.max(...hear(() => 0)) < 0.01);
  assert.ok(Math.max(...hear((t) => 0.05 * Math.sin(2 * Math.PI * 6000 * t))) < 0.2);
  assert.ok(Math.max(...hear((t) => 0.5 * Math.sin(2 * Math.PI * 80 * t), 10).slice(120)) < 0.35);
});

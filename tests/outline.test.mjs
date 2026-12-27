import test from 'node:test';
import assert from 'node:assert/strict';
import { outlinePath } from '../src/core/trace.js';

const paint = (w, h, on) => {
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) data[(y * w + x) * 4 + 3] = on(x + 0.5, y + 0.5) * 255;
  return { data, w, h };
};
const nums = (d) => d.match(/-?\d+(\.\d+)?/g).map(Number);

test('contorno: retângulo sai no lugar, na escala pedida e sem curva solta', () => {
  const d = outlinePath(paint(80, 60, (x, y) => (x > 20 && x < 60 && y > 12 && y < 48 ? 1 : 0)), 4);
  const n = nums(d);
  const xs = n.filter((_, i) => !(i % 2));
  const ys = n.filter((_, i) => i % 2);
  [[Math.min(...xs), 5], [Math.max(...xs), 15], [Math.min(...ys), 3], [Math.max(...ys), 12]].forEach(([a, b]) => assert.ok(Math.abs(a - b) < 0.15, `${a} ${b}`));
  assert.ok(n.length < 40, String(n.length));
});
test('contorno: anel tem dois contornos', () => {
  const d = outlinePath(paint(100, 100, (x, y) => { const r = Math.hypot(x - 50, y - 50); return Math.max(0, Math.min(1, 40.5 - r)) * Math.max(0, Math.min(1, r - 19.5)); }), 1);
  assert.equal(d.split('Z').length - 1, 2);
  assert.ok(d.includes('Q'));
});

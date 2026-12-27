import test from 'node:test';
import assert from 'node:assert/strict';
import { heightsOf, reliefStl, blockText } from '../src/core/relief.js';

test('relevo: fechado, cada aresta com um par ao contrário, e virado pra fora', async () => {
  const [w, h] = [9, 7];
  const z = Float32Array.from({ length: w * h }, (_, i) => ((i * 37) % 11) / 10);
  const v = new DataView(await reliefStl(z, w, h, { width: 80, rise: 3, base: 1 }).arrayBuffer());
  const n = v.getUint32(80, true);
  assert.equal(v.byteLength, 84 + n * 50);
  const edges = new Map();
  let volume = 0;
  for (let i = 0; i < n; i++) {
    const p = [0, 1, 2].map((k) => [0, 1, 2].map((c) => v.getFloat32(84 + i * 50 + 12 + (k * 3 + c) * 4, true)));
    const [a, b, c] = p;
    volume += (a[0] * (b[1] * c[2] - b[2] * c[1]) - a[1] * (b[0] * c[2] - b[2] * c[0]) + a[2] * (b[0] * c[1] - b[1] * c[0])) / 6;
    for (let k = 0; k < 3; k++) {
      const key = p[k].join() + '>' + p[(k + 1) % 3].join();
      edges.set(key, (edges.get(key) || 0) + 1);
    }
  }
  for (const [key, times] of edges) {
    assert.equal(times, 1);
    assert.equal(edges.get(key.split('>').reverse().join('>')), 1);
  }
  assert.ok(volume > 80 * 60 * 1 && volume < 80 * 60 * 4, String(volume));
});
test('relevo: claro alto por padrão, escuro alto se pedir', () => {
  const px = Uint8Array.of(255, 255, 255, 255, 0, 0, 0, 255);
  assert.deepEqual([...heightsOf(px, 2, 1)], [1, 0]);
  assert.deepEqual([...heightsOf(px, 2, 1, { dark: true })], [0, 1]);
});
test('texto: claro cheio, escuro vazio', () => {
  assert.equal(blockText(Uint8Array.of(255, 255, 255, 255, 0, 0, 0, 255), 2, 1), '█');
});

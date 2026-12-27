import test from 'node:test';
import assert from 'node:assert/strict';
import { mp4, steadyRecorder } from '../src/core/film.js';

const read = async (samples) => new Uint8Array(await mp4({ width: 64, height: 48, fps: 60, avcC: Uint8Array.of(1, 100, 0, 40), color: null, samples }).arrayBuffer());
const text = (b) => String.fromCharCode(...b);
const at = (b, name) => text(b).indexOf(name);
const num = (b, i) => new DataView(b.buffer).getUint32(i);
const s = (n, order) => Array.from({ length: n }, (_, i) => ({ data: Uint8Array.of(i, i, i), key: i === 0, at: order ? order[i] : i }));

test('mp4: ritmo fixo, um só passo pra todos os quadros', async () => {
  const b = await read(s(6));
  const i = at(b, 'stts');
  assert.deepEqual([num(b, i + 8), num(b, i + 12), num(b, i + 16)], [1, 6, 1000]);
  assert.equal(at(b, 'ctts'), -1);
});
test('mp4: o endereço da imagem aponta pro começo dela', async () => {
  const b = await read(s(4));
  const pos = num(b, at(b, 'stco') + 12);
  assert.equal(pos, at(b, 'mdat') + 4);
  assert.deepEqual([...b.slice(pos, pos + 6)], [0, 0, 0, 1, 1, 1]);
  assert.equal(b.length, pos + 12);
});
test('mp4: quadros fora de ordem ganham o lugar certo', async () => {
  const b = await read(s(4, [0, 2, 1, 3]));
  const i = at(b, 'ctts');
  // lugar − ordem + folga (1): 1, 2, 0, 1
  assert.deepEqual([0, 1, 2, 3].map((k) => num(b, i + 16 + k * 8) / 1000), [1, 2, 0, 1]);
});
test('sem codificador, devolve null e quem chama usa o gravador do navegador', () => {
  assert.equal(steadyRecorder({ width: 64, height: 48 }), null);
});

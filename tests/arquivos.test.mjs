import test from 'node:test';
import assert from 'node:assert/strict';
import { createPsd, packBits, unmatte } from '../src/core/psd.js';
import { aseFile } from '../src/core/ase.js';
import { seamless } from '../src/core/seamless.js';
import { traceSvg } from '../src/core/trace.js';

const rnd = ((s) => () => (s = (s * 16807) % 2147483647) / 2147483647)(7);

function unpack(b, at, n) {
  const out = [];
  while (out.length < n) {
    assert.ok(at < b.length, 'leu depois do fim');
    const c = b[at++];
    if (c > 128) out.push(...Array(257 - c).fill(b[at++]));
    else for (let i = 0; i <= c; i++) out.push(b[at++]);
  }
  return out;
}

test('PackBits vai e volta', () => {
  for (const make of [() => 5, (i) => i & 255, () => (rnd() < 0.7 ? 1 : 2)]) {
    const src = Uint8Array.from({ length: 700 }, (_, i) => make(i));
    const out = new Uint8Array(800);
    packBits(src, 0, 700, out, 0);
    assert.deepEqual(unpack(out, 0, 700), [...src]);
  }
});

test('PSD: tamanhos fecham e a camada volta igual', async () => {
  const [w, h] = [9, 6];
  const flat = Uint8ClampedArray.from({ length: w * h * 4 }, (_, i) => (i % 4 === 3 ? 255 : rnd() * 255));
  const one = new Uint8ClampedArray(w * h * 4);
  one.set([10, 20, 30, 200], (2 * w + 3) * 4);
  one.set([40, 50, 60, 255], (4 * w + 5) * 4);
  const psd = createPsd(w, h, 300);
  psd.add({ name: 'Fundo', data: flat });
  psd.add({ name: 'Peça açaí', data: one, blend: 'mul ', opacity: 50, clip: true, hidden: true });
  const b = new Uint8Array(await psd.finish(flat).arrayBuffer());
  const v = new DataView(b.buffer);
  const str = (o, n) => String.fromCharCode(...b.subarray(o, o + n));
  assert.equal(str(0, 4), '8BPS');
  assert.deepEqual([v.getUint32(14), v.getUint32(18)], [h, w]);
  const p = 34 + v.getUint32(30);
  const merged = p + 4 + v.getUint32(p);
  let q = p + 8;
  const end = q + v.getUint32(p + 4);
  assert.equal(v.getInt16(q), 2);
  q += 2;
  const recs = [];
  for (let i = 0; i < 2; i++) {
    const box = [0, 4, 8, 12].map((o) => v.getInt32(q + o));
    const lens = [0, 1, 2, 3].map((c) => v.getUint32(q + 18 + c * 6 + 2));
    q += 42;
    assert.equal(str(q, 4), '8BIM');
    const extra = v.getUint32(q + 12);
    recs.push({ box, lens, blend: str(q + 4, 4), op: b[q + 8], clip: b[q + 9], flags: b[q + 10], uni: str(q + 16, extra).includes('luni') });
    q += 16 + extra;
  }
  assert.deepEqual(recs[1].box, [2, 3, 5, 6]);
  assert.equal(recs[1].blend, 'mul ');
  assert.deepEqual([recs[1].op, recs[1].clip, recs[1].flags & 2], [127, 1, 2]);
  assert.ok(recs[1].uni);
  const add = (a) => a.reduce((s, x) => s + x, 0);
  const got = recs[1].lens.map((_, c) => {
    const start = q + add(recs[0].lens) + add(recs[1].lens.slice(0, c));
    assert.equal(v.getUint16(start), 1);
    let at = start + 8;
    return [0, 1, 2].flatMap((y) => {
      const row = unpack(b, at, 3);
      at += v.getUint16(start + 2 + y * 2);
      return row;
    });
  });
  assert.deepEqual([got[1][0], got[2][0], got[3][0], got[0][0]], [10, 20, 30, 200]);
  assert.deepEqual([got[1][8], got[0][8], got[0][4]], [40, 255, 0]);
  assert.ok(q + add(recs.flatMap((r) => r.lens)) <= end);
  assert.equal(v.getUint16(merged), 1);
  assert.deepEqual(unpack(b, merged + 2 + h * 3 * 2, w), Array.from({ length: w }, (_, x) => flat[x * 4]));
});

test('transparência volta do preto e do branco', () => {
  const mk = (bg) => Uint8ClampedArray.from([200, 100, 50].map((c) => c * 0.4 + bg * 0.6).concat(255));
  const o = unmatte(mk(0), mk(255));
  assert.ok(Math.abs(o[3] - 102) <= 1 && Math.abs(o[0] - 200) <= 3);
});

test('.ase tem as cores certas', () => {
  const b = aseFile(['#ff0000', '#0a0a0a']);
  const v = new DataView(b.buffer);
  assert.equal(v.getUint32(8), 4);
  let p = 12;
  const seen = [];
  for (let i = 0; i < 4; i++) {
    if (v.getUint16(p) === 1) {
      const f = p + 8 + v.getUint16(p + 6) * 2 + 4;
      seen.push([v.getFloat32(f), v.getFloat32(f + 4)]);
    }
    p += 6 + v.getUint32(p + 2);
  }
  assert.equal(p, b.length);
  assert.deepEqual(seen[0], [1, 0]);
});

test('a estampa emenda: a volta não pula mais que o miolo', () => {
  const [w, h] = [120, 90];
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const v = 128 + 60 * Math.sin(x * 0.21 + y * 0.07) + 50 * Math.sin(y * 0.17);
      data.set([v, v, v, 255], (y * w + x) * 4);
    }
  }
  const jump = (t) => {
    let s = 0;
    let k = 0;
    for (let y = 0; y < t.h; y++) s += Math.abs(t.data[(y * t.w + t.w - 1) * 4] - t.data[y * t.w * 4]);
    for (let x = 0; x < t.w; x++) k += Math.abs(t.data[((t.h - 1) * t.w + x) * 4] - t.data[x * 4]);
    return [s / t.h, k / t.w];
  };
  const t = seamless({ data, w, h }, { over: 0.25 });
  const after = jump(t);
  assert.ok(after[0] < 14 && after[1] < 14, `${jump({ data, w, h })} ${after}`);
  assert.deepEqual([t.w, t.h], [90, 67]);
  assert.deepEqual(jump(seamless({ data, w, h }, { mode: 'mirror' })), [0, 0]);
});

test('vetor: disco com furo vira um caminho de dois contornos', () => {
  const [w, h] = [100, 80];
  const data = new Uint8ClampedArray(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const r = Math.hypot(x - 49.5, y - 39.5);
      data.set(r < 30 && r > 12 ? [241, 238, 192, 255] : [10, 10, 10, 255], (y * w + x) * 4);
    }
  }
  for (const smooth of [0, 3]) {
    const r = traceSvg({ data, w, h }, { n: 4, smooth });
    assert.deepEqual(r.colors, ['#0a0a0a', '#f1eec0']);
    assert.equal((r.svg.match(/<path/g) || []).length, 1);
    assert.equal((r.svg.match(/M/g) || []).length, 2);
  }
});

test('vetor: mancha que encosta na beirada vai até o fim', () => {
  const [w, h] = [40, 40];
  const data = new Uint8ClampedArray(w * h * 4);
  for (let i = 0; i < w * h; i++) data.set(i % w < 20 ? [0, 0, 0, 255] : [255, 255, 255, 255], i * 4);
  const { svg } = traceSvg({ data, w, h }, { n: 2, smooth: 0 });
  const xy = [...svg.match(/ d="([^"]+)"/)[1].matchAll(/([\d.]+) ([\d.]+)/g)].map((m) => [+m[1], +m[2]]);
  const xs = xy.map((p) => p[0]);
  assert.deepEqual([Math.min(...xs), Math.max(...xs), Math.max(...xy.map((p) => p[1]))], [20, 40, 40]);
});

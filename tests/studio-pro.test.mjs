import test from 'node:test';
import assert from 'node:assert/strict';
import { PRO, cleanPage, pagePixels, swapUnit, PAGE_SIZES, edges, alignMoves, spreadMoves, LOOKS, readCube, LUT_N } from '../src/modules/studio/pro.js';
import { withDpi } from '../src/core/saveImage.js';
import { cleanStack, makeFx } from '../src/modules/studio/effects.js';
import { WORDS } from '../src/modules/studio/words.js';

test('folha livre: cm vira px certo, com limite', () => {
  assert.deepEqual(pagePixels({ w: 21, h: 29.7, u: 'cm', dpi: 300 }).size, [2480, 3508]);
  const big = pagePixels({ w: 50, h: 70, u: 'cm', dpi: 300 });
  assert.ok(big.cut && big.size[1] === 8192 && big.dpi < 300);
  assert.deepEqual(cleanPage({ w: 'x', h: 500, u: 'mm', dpi: 9 }), { w: 1080, h: 500, u: 'px', dpi: 300 });
  const p = { w: 1080, h: 1350, u: 'px', dpi: 300 };
  const back = swapUnit(swapUnit(p, 'cm'), 'px');
  assert.ok(Math.abs(back.w - 1080) < 3 && Math.abs(back.h - 1350) < 3);
  for (const [, w, h, u] of PAGE_SIZES) assert.deepEqual([cleanPage({ w, h, u }).w, cleanPage({ w, h, u }).h], [w, h]);
});

test('alinhar e distribuir várias camadas', () => {
  const b = [[0.1, 0, 0.2, 0.1], [0.3, 0.2, 0.6, 0.3], [0.7, 0.5, 0.8, 0.9]];
  const put = (m) => b.map((x, i) => [x[0] + m[i][0], x[1] + m[i][1], x[2] + m[i][0], x[3] + m[i][1]]);
  assert.ok(put(alignMoves(b, 0)).every((x) => Math.abs(x[0] - 0.1) < 1e-9));
  assert.ok(put(alignMoves(b, 5)).every((x) => Math.abs(x[3] - 0.9) < 1e-9));
  const s = put(spreadMoves(b, false));
  assert.ok(Math.abs(s[1][0] - s[0][2] - (s[2][0] - s[1][2])) < 1e-9);
  assert.deepEqual([s[0][0], +s[2][2].toFixed(9)], [0.1, 0.8]);
  const e = edges({ cx: 0.5, cy: 0.5, w: 0.4, h: 0.2, rot: 90 }, 2);
  assert.ok(Math.abs(e[2] - e[0] - 0.1) < 1e-9 && Math.abs(e[3] - e[1] - 0.4) < 1e-9);
});

test('LUT .cube: neutro não muda, invertido inverte, lixo é recusado', () => {
  const make = (f) => `TITLE "x"\nLUT_3D_SIZE 2\n${[0, 1].flatMap((b) => [0, 1].flatMap((g) => [0, 1].map((r) => f(r, g, b).join(' ')))).join('\n')}`;
  const at = (px, r, g, b) => [...px.slice((g * LUT_N * LUT_N + b * LUT_N + r) * 4, (g * LUT_N * LUT_N + b * LUT_N + r) * 4 + 3)];
  const same = readCube(make((r, g, b) => [r, g, b]));
  assert.deepEqual(at(same, 31, 0, 0), [255, 0, 0]);
  assert.deepEqual(at(same, 0, 0, 31), [0, 0, 255]);
  assert.deepEqual(at(readCube(make((r, g, b) => [1 - r, g, b])), 0, 31, 0), [255, 255, 0]);
  assert.equal(readCube('LUT_3D_SIZE 3\n0 0 0'), null);
  assert.equal(readCube('oi'), null);
  const ok = 'photo:' + 'a'.repeat(20);
  assert.equal(cleanStack([{ ...makeFx('lut'), lu: ok, ln: 'Meu' }])[0].lu, ok);
  assert.equal(cleanStack([{ ...makeFx('lut'), lu: 'http://x' }])[0].lu, undefined);
});

test('PNG com a medida de impressão: bloco pHYs no lugar', async () => {
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64');
  const out = Buffer.from(await (await withDpi(new Blob([png], { type: 'image/png' }), 300)).arrayBuffer());
  assert.equal(out.length, png.length + 21);
  assert.equal(out.toString('latin1', 37, 41), 'pHYs');
  assert.equal(out.readUInt32BE(41), 11811);
  const { crc32 } = await import('node:zlib');
  assert.equal(out.readUInt32BE(50), crc32(out.subarray(37, 50)));
});

test('filtros e textos: dois idiomas, sem repetir nome', () => {
  assert.deepEqual(Object.keys(PRO.pt).sort(), Object.keys(PRO.en).sort());
  for (const k of Object.keys(PRO.pt)) assert.ok(!(k in WORDS.pt), `${k} já existe`);
  for (const i of [0, 1]) assert.equal(new Set(LOOKS.map((l) => l.n[i])).size, LOOKS.length);
  for (const l of LOOKS) if (l.cv) assert.ok(l.cv.length === 14 && l.cv.every((v) => v >= 0 && v <= 100));
});

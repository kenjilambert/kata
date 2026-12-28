import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanPrint, printPixels, svgInCm } from '../src/core/printSize.js';
import { buildPdf } from '../src/core/aiPatternExport.js';
import { TOPICS } from '../tools/busca.mjs';

test('centímetros viram a quantidade certa de pontos', () => {
  const p = printPixels({ cm: 25.4, dpi: 300 }, 2);
  assert.deepEqual(p.size, [3000, 1500]);
  assert.equal(p.high, 12.7);
  assert.equal(p.cut, false);
});
test('grande demais: a medida em cm continua certa, com menos pontos', () => {
  const p = printPixels({ cm: 200, dpi: 300 }, 1);
  assert.equal(p.size[0], 8192);
  assert.ok(p.cut && Math.abs((p.size[0] / p.dpi) * 2.54 - 200) < 0.01);
});
test('SVG sai em cm sem mexer no desenho', () => {
  const s = svgInCm('<svg xmlns="x" width="800" height="400"><rect width="800" height="9"/></svg>', 30);
  assert.equal(s, '<svg viewBox="0 0 800 400" xmlns="x" width="30cm" height="15cm"><rect width="800" height="9"/></svg>');
  assert.equal(cleanPrint({ cm: 9999, dpi: 5 }).cm, 300);
});
test('PDF do padrão usa a medida pedida', () => assert.match(buildPdf('', 720, 360), /MediaBox \[0 0 720\.0* 360\.0*\]/));
test('cada página de busca aponta pra outra que existe', () => {
  for (const [i, x] of TOPICS.entries()) assert.ok(x.next ? TOPICS.find((y) => y.kind === x.next && y !== x) : TOPICS[i + 1], x.kind);
  assert.equal(new Set(TOPICS.flatMap((x) => [x.pt.path, x.en.path])).size, TOPICS.length * 2);
});

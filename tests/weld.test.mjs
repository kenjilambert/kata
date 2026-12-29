// O SVG do Kata sai montado: peça que encosta em peça da mesma cor vira uma só,
// e onde duas cores se encontram a de baixo passa um fio por baixo da de cima.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { weldSvg } from '../src/core/weld.js';
import { bleedOut, buildPdf } from '../src/core/aiPatternExport.js';

const svg = (body, box = '0 0 100 100') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" width="100" height="100">${body}</svg>`;
const pieces = (s) => [...s.matchAll(/<path[^>]* d="([^"]+)"/g)].map((m) => m[1]);

test('quatro quadrados da mesma cor encostados viram um só', () => {
  const out = weldSvg(svg('<rect width="100" height="100" fill="#0a0a0a"/>' + [[20, 20], [50, 20], [20, 50], [50, 50]].map(([x, y]) => `<rect x="${x}" y="${y}" width="30" height="30" fill="#e8452c"/>`).join('')));
  assert.equal(pieces(out).length, 2, out);
});
test('duas cores que se encostam: a de baixo passa por baixo', () => {
  const out = weldSvg(svg('<rect width="100" height="100" fill="#0a0a0a"/><rect x="20" y="20" width="30" height="60" fill="#e8452c"/><rect x="50" y="20" width="30" height="60" fill="#3a9fd8"/>'));
  const edges = pieces(out).slice(1).map((d) => (d.match(/-?\d*\.?\d+/g) || []).map(Number));
  const [a, b] = [Math.max(...edges[0]), Math.min(...edges[1])];
  assert.ok(edges.length === 2 && (a > b), out);
});
test('o que ele não sabe juntar volta igual, nunca quebrado', () => {
  for (const s of ['', '<svg', 'oi', svg(''), svg('<image href="data:image/png;base64,AA" width="10" height="10"/>')]) assert.doesNotThrow(() => weldSvg(s));
  assert.match(weldSvg(svg('<image href="data:image/png;base64,AA" width="10" height="10"/>')), /<image/);
});
test('juntar duas vezes dá o mesmo desenho', () => {
  const one = weldSvg(svg('<rect width="100" height="100" fill="#0a0a0a"/><circle cx="50" cy="50" r="30" fill="#f1eec0"/><path d="M50 20 80 50 50 80 20 50Z" fill="#e8452c"/>'));
  assert.equal(pieces(weldSvg(one)).length, pieces(one).length);
});
test('todo SVG que o site salva passa pelo montador', () => {
  const root = new URL('../src/modules/', import.meta.url);
  for (const dir of readdirSync(root)) {
    let text = '';
    try {
      text = readFileSync(new URL(`${dir}/index.js`, root), 'utf8');
    } catch {
      continue;
    }
    for (const line of text.split('\n')) if (/downloadBlob\(.*\.svg/.test(line)) assert.match(line, /vetor\.svg|blueprint\.svg/, `${dir}: ${line.trim()}`);
  }
});
test('o padrão do Illustrator passa um fio da borda e só mexe na borda', () => {
  const [[m, l]] = bleedOut([[{ op: 'm', x: 0, y: 50 }, { op: 'l', x: 100, y: 100 }]], 100, 100, 0.4);
  assert.deepEqual([m.x, m.y, l.x, l.y], [-0.4, 50, 100.4, 100.4]);
  assert.match(buildPdf('', 100, 100, 0.4), /BBox \[-0\.400 -0\.400 100\.400 100\.400\] \/XStep 100\.000/);
});

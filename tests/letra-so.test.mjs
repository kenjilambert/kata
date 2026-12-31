// A letra só do Type: blocos, traço e o recorte de pessoa da Câmera.
import test from 'node:test';
import assert from 'node:assert/strict';
import { planBlocks, FILLS, FILL_IDS, FILLS_START, FORMS, GLYPH_ZERO, GLYPH_RANGES, LINE_STYLES, canDraw, createGlyph } from '../src/modules/type/glyph.js';
import { createSvgContext } from '../src/core/svgContext.js';
import { alphaFrom } from '../src/modules/studio/person-live.js';
import { STYLES, STYLE_GROUPS } from '../src/modules/studio/styles.js';

const palette = { bg: '#0a0a0a', colors: ['#f1eec0', '#ed4532', '#3aa0d8'] };
const base = { ...GLYPH_ZERO, palette, seed: 3, size: 100, align: 'center', motion: 'none', amount: 40, speed: 1, font: 'x' };
const ALL = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789'];

test('toda letra e todo número têm os dois desenhos', () => {
  for (const ch of ALL) {
    const p = planBlocks({ ...base, text: ch });
    assert.ok(p.cells.filter((c) => c.f !== 'none').length >= 4, ch);
    assert.ok(canDraw(ch, 'stroke'), ch);
  }
  assert.ok(canDraw('Ã', 'stroke'));
});
test('a mesma semente repete a peça, outra semente muda', () => {
  const of = (seed) => JSON.stringify(planBlocks({ ...base, text: 'R', seed }).cells);
  assert.equal(of(5), of(5));
  assert.notEqual(of(5), of(6));
});
test('o bloco mexido à mão fica como a pessoa deixou', () => {
  const [first] = planBlocks({ ...base, text: 'K' }).cells;
  const { cells } = planBlocks({ ...base, text: 'K', seed: 88, gCells: { [first.id]: { p: 'heart', c: [2, 1, 0, 0] } } });
  assert.equal(cells[0].p, 'heart');
  assert.deepEqual(cells[0].c, [2, 1, 0, 0]);
});
test('todo desenho, forma e traço sai no SVG', async () => {
  const G = createGlyph();
  const make = async (o) => {
    const v = createSvgContext(300, 300);
    G.paint(v, 300, 300, { ...base, ...o }, 0, 4, false);
    return (await v.toBlob()).text();
  };
  for (const p of FILL_IDS) assert.ok((await make({ mode: 'block', text: 'O', gFills: p })).length > 500, p);
  for (const gStyle of LINE_STYLES) assert.ok(!/NaN|undefined/.test(await make({ mode: 'stroke', text: ALL.join(''), gStyle, gDepth: 40, gWavy: 30, gDeco: 5 })), gStyle);
  assert.ok(FILLS_START.every((k) => FILLS[k]) && FORMS.length === 7);
  for (const [k, [a, b]] of Object.entries(GLYPH_RANGES)) assert.ok(GLYPH_ZERO[k] >= a && GLYPH_ZERO[k] <= b, k);
});
test('recorte de pessoa: miolo cheio, fundo vazio, sem tremer', () => {
  const a = alphaFrom(new Float32Array([0, 0.5, 1]), null);
  assert.equal(a[0], 0);
  assert.equal(a[2], 1);
  assert.ok(a[1] > 0 && a[1] < 1);
  const b = alphaFrom(new Float32Array([1, 1, 0]), a);
  assert.ok(b[0] > 0.5 && b[0] < 1 && b[2] > 0 && b[2] < 0.5);
});
test('os prontos de pessoa ligam o recorte', () => {
  const ids = STYLE_GROUPS.find((g) => g[0] === 'people')[3].split(' ');
  for (const id of ids) assert.equal(STYLES.find((s) => s.id === id)?.person, true, id);
});

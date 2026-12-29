import test from 'node:test';
import assert from 'node:assert/strict';
import { shapeSegs, placeSegs, clipSegs } from '../src/core/svgPath.js';
import { sizeLimit } from '../src/core/exportSize.js';
import { SHAPES } from '../src/modules/grid-icons/shapes.js';

test('SVG leve: toda forma do Kata vira um path só', () => {
  for (const [k, d] of Object.entries(SHAPES)) {
    if (!d.draw || d.maskDataUrl) continue;
    const s = shapeSegs(d.draw(100, 'currentColor', 'tl', {}));
    assert.ok(s, k);
    assert.ok(!/NaN|undefined/.test(placeSegs(s.segs, [0.1, 0, 0, -0.1, 5, 5])), k);
  }
});
test('SVG leve: forma ajustada abre o grupo de escala', () => {
  const s = shapeSegs('<g transform="scale(0.1)"><path fill="currentColor" fill-rule="evenodd" d="M0 0L1000 0L1000 1000Z"/></g>');
  assert.equal(s.even, true);
  assert.equal(placeSegs(s.segs, [1, 0, 0, 1, 0, 0]), placeSegs(shapeSegs('<path fill="currentColor" d="M0 0L100 0L100 100Z"/>').segs, [1, 0, 0, 1, 0, 0]));
  assert.equal(shapeSegs('<g transform="scale(0.1)" opacity="0.5"><path fill="currentColor" d="M0 0L9 0L9 9Z"/></g>'), null);
});
test('SVG leve: põe no lugar, gira e espelha', () => {
  const sq = shapeSegs('<rect x="0" y="0" width="100" height="100" fill="currentColor"/>').segs;
  assert.equal(placeSegs(sq, [0.1, 0, 0, 0.1, 5, 7]), 'M5 7l10 0 0 10-10 0z');
  const disc = shapeSegs('<circle cx="50" cy="50" r="50" fill="currentColor"/>').segs;
  // espelhado: o arco anda pro outro lado
  assert.equal(placeSegs(disc, [0.1, 0, 0, -0.1, 0, 10]), 'M0 5a5 5 0 1 0 10 0a5 5 0 1 0-10 0z');
});
test('SVG leve: o que não cabe num path fica de fora', () => {
  assert.equal(shapeSegs('<rect x="0" y="0" width="9" height="9" fill="red"/>'), null);
  assert.equal(shapeSegs('<path d="M0 0L9 9" fill="currentColor" stroke="red"/>'), null);
  assert.equal(shapeSegs('<g><path d="M0 0L9 9Z" fill="currentColor"/></g>'), null);
});
test('SVG leve: forma maior que a casa sai cortada na beirada', () => {
  const d = shapeSegs('<polygon points="0,-90 90,0 0,90 -90,0" fill="currentColor"/>').segs;
  const c = clipSegs(d, [1, 0, 0, 1, 0, 0], 50);
  const pts = c.filter((s) => s.length > 1).map((s) => s.slice(1));
  assert.equal(pts.length, 8);
  assert.ok(pts.flat().every((v) => Math.abs(v) <= 50));
  assert.equal(clipSegs(shapeSegs('<circle cx="0" cy="0" r="60" fill="currentColor"/>').segs, [1, 0, 0, 1, 0, 0], 50), null);
});
test('Tamanho da imagem: só oferece o que o aparelho aguenta', () => {
  assert.equal(sizeLimit({ texture: 16384, memory: 8 }), 8192);
  assert.equal(sizeLimit({ texture: 16384, memory: 4 }), 6000);
  assert.equal(sizeLimit({ texture: 4096, memory: 8 }), 3840);
  assert.equal(sizeLimit({ texture: 16384, memory: 8, phone: true }), 3840);
  assert.equal(sizeLimit({ texture: 0, desktop: true }), 8192);
});

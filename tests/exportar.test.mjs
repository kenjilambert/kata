import test from 'node:test';
import assert from 'node:assert/strict';
import { cutBackground } from '../src/core/saveImage.js';
import { createSvgContext } from '../src/core/svgContext.js';
import { poseOf, pairUp, MOVES, ORDERS, FEEL, REACH } from '../src/core/tileMotion.js';

test('fundo transparente: some o fundo, fica a tinta, a borda vira meia tinta', () => {
  const px = new Uint8ClampedArray([10, 10, 10, 255, 240, 70, 50, 255, 125, 40, 30, 255, 90, 200, 90, 255]);
  cutBackground(px, '#0a0a0a', ['#f04632', '#f1eec0']);
  assert.equal(px[3], 0);
  assert.deepEqual([...px.slice(4, 8)], [240, 70, 50, 255]);
  assert.deepEqual([...px.slice(8, 11)], [240, 70, 50]);
  assert.ok(px[11] > 110 && px[11] < 145);
  assert.deepEqual([...px.slice(12)], [90, 200, 90, 255], 'cor de fora da paleta fica como está');
});

test('SVG das formas: giro, círculo e fundo opcional', async () => {
  const c = createSvgContext(100, 50);
  c.fillStyle = '#0a0a0a';
  c.fillRect(0, 0, 100, 50);
  c.fillStyle = '#f04632';
  c.save();
  c.translate(50, 25);
  c.rotate(Math.PI / 2);
  c.beginPath();
  c.moveTo(0, 0);
  c.lineTo(10, 0);
  c.closePath();
  c.fill();
  c.restore();
  c.beginPath();
  c.arc(20, 20, 5, 0, Math.PI * 2);
  c.fill();
  const text = await c.toBlob('#0a0a0a').text();
  assert.match(text, /M50 25L50 35Z/);
  assert.equal((text.match(/C/g) || []).length, 4);
  assert.ok(!text.includes('L100 0'), 'sem o retângulo de fundo');
});

test('movimento das peças: toda volta termina onde começou', () => {
  const cells = Array.from({ length: 9 }, (_, i) => ({ x: (i % 3) * 100, y: Math.floor(i / 3) * 100, s: 100, band: 100 }));
  pairUp(cells);
  for (const move of MOVES)
    for (const order of ORDERS)
      cells.forEach((c, i) => {
        const q = poseOf(c, i, 1 - 1e-7, { move, order, amount: 1 }, 300, 300);
        const a = poseOf(c, i, 0, { move, order, amount: 1 }, 300, 300);
        const turn = Math.abs(Math.sin((q.a - a.a) / 2));
        const wrap = (v) => Math.abs(v - 300 * Math.round(v / 300));
        assert.ok(turn < 1e-3 && Math.abs(q.sx - a.sx) < 1e-3 && Math.abs(q.sy - a.sy) < 1e-3, `${move} ${order} ${i}`);
        assert.ok(wrap(q.dx - a.dx) < 1e-2 && wrap(q.dy - a.dy) < 1e-2, `${move} ${order} ${i} posição`);
      });
});

test('movimento: com qualquer ajuste, a volta começa e acaba no mesmo lugar', () => {
  const cells = Array.from({ length: 16 }, (_, i) => ({ x: (i % 4) * 50, y: Math.floor(i / 4) * 50, s: 50, band: 50 }));
  pairUp(cells);
  const near = (a, b, m) => assert.ok(Math.abs(a - b) < 0.02, `${m}: ${a} e ${b}`);
  for (const move of MOVES) for (const order of ORDERS) for (const k of [0, 1]) for (const alternate of [false, true]) {
    const o = { move, order, amount: 1, ...FEEL, alternate, reverse: alternate, ...Object.fromEntries(Object.entries(REACH).map(([n, r]) => [n, r[k]])) };
    cells.forEach((c, i) => {
      const a = poseOf(c, i, 0, o, 200, 200);
      const b = poseOf(c, i, 1 - 1e-9, o, 200, 200);
      const m = `${move} ${order} ${k} peça ${i}`;
      const w = (v, W) => ((v / W) % 1 + 1.5) % 1;
      near(Math.cos(a.a), Math.cos(b.a), m); near(a.sx, b.sx, m); near(a.sy, b.sy, m);
      if (move === 'slide') { near(w(a.dx, 200), w(b.dx, 200), m); near(w(a.dy, 200), w(b.dy, 200), m); } else { near(a.dx, b.dx, m); near(a.dy, b.dy, m); }
      for (let q = 0; q < 40; q++) for (const v of Object.values(poseOf(c, i, q / 40, o, 200, 200))) assert.ok(Number.isFinite(v), m);
    });
  }
});

test('gradiente: todo desenho fica entre 0 e 1, sem buraco, em qualquer ajuste', async () => {
  const { FORMS, TONE, formAt } = await import('../src/modules/gradient-tiles/draw.js');
  for (const form of FORMS.slice(1)) for (const bands of [1, 7, 40]) for (const bend of [-1, 0, 2]) {
    let lo = 1, hi = 0;
    for (let i = 0; i < 400; i++) {
      const v = formAt(form, (i % 20) / 20 - 0.5, Math.floor(i / 20) / 20 - 0.5, { ...TONE, bands, direction: 135 }, 1.7, bend);
      assert.ok(v >= -1e-9 && v <= 1 + 1e-9, `${form} ${v}`);
      lo = Math.min(lo, v); hi = Math.max(hi, v);
    }
    assert.ok(hi - lo > 0.4, `${form} ${bands}: quase liso`);
  }
});

test('som: todo desenho responde ao som e fica entre 0 e 1', async () => {
  const { LOOKS, FEEL, lookAt } = await import('../src/modules/sound-tiles/draw.js');
  const run = (look, lv) => {
    let sum = 0;
    for (let i = 0; i < 400; i++) {
      const c = (i % 20 + 0.5) / 20, r = (Math.floor(i / 20) + 0.5) / 20;
      const v = lookAt({ ...FEEL, look, colorResponse: 0.6 }, { block: i, b: c, h: 1 - r, x: c * 2 - 1, y: r * 2 - 1 }, () => lv);
      assert.ok(v >= 0 && v <= 1, `${look} ${v}`);
      sum += v;
    }
    return sum;
  };
  for (const look of LOOKS.slice(1)) assert.ok(Math.abs(run(look, 0.9) - run(look, 0.1)) > 5 || look === 'line', look);
});

test('espelho: sem ajuste a imagem passa igual; contorno, movimento e degraus funcionam', async () => {
  const { TONE, treat, markMotion } = await import('../src/modules/video-tiles/tone.js');
  const img = (k) => Uint8ClampedArray.from({ length: 64 * 4 }, (_, i) => (i % 4 === 3 ? 255 : (Math.floor(i / 4) % 8) < k ? 20 : 220));
  const a = img(4);
  assert.equal(treat(a, 8, 8, TONE), a);
  const e = treat(a, 8, 8, { ...TONE, sees: 'edges' });
  assert.ok(e[4 * 4] > 150 && e[0] === 0, 'contorno só na borda');
  const b = img(6);
  markMotion(b, a);
  const m = treat(b, 8, 8, { ...TONE, sees: 'motion' });
  assert.ok(m[5 * 4] > 150 && m[0] === 0, 'só o que mexeu');
  const l = treat(Uint8ClampedArray.from({ length: 256 }, (_, i) => (i % 4 === 3 ? 255 : (i >> 2) * 4)), 8, 8, { ...TONE, levels: 2 });
  for (let i = 0; i < 64; i++) assert.ok(l[i * 4] === 0 || l[i * 4] >= 254, String(l[i * 4]));
});

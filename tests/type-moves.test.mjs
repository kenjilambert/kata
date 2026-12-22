// Contas da aba Fontes que mudam a palavra de lugar (sem canvas)
import test from 'node:test';
import assert from 'node:assert/strict';
import { pairUp, travel, localProgress, wordDelay, WORD_WAYS, dropPlan, fallAt, fallLoop, bestWrap } from '../src/modules/type/moves.js';

const grid = (w, h) => Array.from({ length: w * h }, (_, i) => ({ x: (i % w) / Math.max(1, w - 1), y: Math.floor(i / w) / Math.max(1, h - 1) }));

test('trocar: toda forma sai e toda forma chega, uma vez', () => {
  for (const [A, B] of [[grid(9, 7), grid(4, 5)], [grid(3, 2), grid(12, 9)], [grid(5, 5), grid(5, 5)], [grid(1, 1), grid(6, 6)]]) {
    const p = pairUp(A, B);
    assert.equal(p.filter((q) => q.kind === 'go').length, Math.min(A.length, B.length));
    assert.equal(new Set(p.filter((q) => q.kind !== 'in').map((q) => q.a)).size, A.length);
    assert.equal(new Set(p.filter((q) => q.kind !== 'out').map((q) => q.b)).size, B.length);
    assert.equal(p.length, Math.max(A.length, B.length));
  }
});

test('trocar: cada forma vai pra perto da posição que já tinha', () => {
  const A = grid(12, 8);
  const B = grid(9, 10);
  const go = pairUp(A, B).filter((q) => q.kind === 'go');
  const mean = go.reduce((s, q) => s + Math.hypot(A[q.a].x - B[q.b].x, A[q.a].y - B[q.b].y), 0) / go.length;
  assert.ok(mean < 0.12, `média ${mean}`);
  // mesma palavra: ninguém sai do lugar
  assert.ok(pairUp(A, A).every((q) => q.a === q.b));
});

test('trocar: a viagem começa e termina exatamente nas casas', () => {
  const a = { x: 40, y: 60, rot: 1, s: 12 };
  const b = { x: 300, y: 220, rot: 4, s: 20 };
  const near = (p, q) => assert.ok(Math.abs(p - q) < 1e-6, `${p} ≠ ${q}`);
  const turn = (p, q) => near(Math.cos(p - q), 1);
  for (const way of WORD_WAYS) {
    const o = { W: 400, H: 400, h: 0.3, h2: 0.7, kind: 'go', same: false, pad: 30 };
    const s = travel(way, a, b, 0, o);
    const e = travel(way, a, b, 1, o);
    near(s.x, a.x), near(s.y, a.y), near(s.s, a.s), turn(s.rot, a.rot), near(s.fx, 1), assert.equal(s.side, 0);
    near(e.x, b.x), near(e.y, b.y), near(e.s, b.s), turn(e.rot, b.rot), near(e.fx, 1), assert.equal(e.side, 1);
    // quem sobra some, quem falta nasce do zero
    near(travel(way, a, b, 1, { ...o, kind: 'out' }).s, 0);
    near(travel(way, a, b, 0, { ...o, kind: 'in' }).s, 0);
    for (const d of [0, 1]) {
      assert.equal(localProgress(way, 0, d), 0);
      assert.equal(localProgress(way, 1, d), 1);
    }
    const d = wordDelay(way, { ua: 1.2, va: -0.2, ub: 1, h: 1 });
    assert.ok(d >= 0 && d <= 1);
  }
});

const S = 10;
const wall = Array.from({ length: 300 }, (_, i) => ({ x: 100 + (i % 20) * S, y: 20 + Math.floor(i / 20) * S, s: S, rot: 0 }));

test('cair: empilha em grade, dentro do quadro e sem duas no mesmo lugar', () => {
  for (const amount of [0, 0.5, 1]) {
    const { items } = dropPlan(wall, { W: 400, H: 400, amount });
    assert.equal(items.length, wall.length);
    const seen = new Set();
    for (const o of items) {
      assert.ok(o.xT >= S / 2 - 1e-6 && o.xT <= 400 - S / 2 + 1e-6 && o.yT <= 400 - S / 2 + 1e-6);
      const k = `${Math.round(o.xT)},${Math.round(o.yT)}`;
      assert.ok(!seen.has(k), 'duas formas na mesma casa ' + k);
      seen.add(k);
    }
    // ninguém flutua: embaixo de cada uma tem outra, ou o chão
    for (const o of items) assert.ok(o.up < 1e-6 || seen.has(`${Math.round(o.xT)},${Math.round(o.yT + S)}`));
  }
});

test('cair: mesmo estado, mesmo vídeo; a volta emenda e não pula', () => {
  const a = dropPlan(wall, { W: 400, H: 400, amount: 0.6 });
  const b = dropPlan(wall, { W: 400, H: 400, amount: 0.6 });
  assert.deepEqual(a, b);
  for (const o of a.items.slice(0, 60)) {
    assert.deepEqual(fallLoop(o, a, 0, 400), fallLoop(o, a, 1, 400));
    const end = fallAt(o, a.end, 400);
    assert.ok(Math.abs(end.y - o.yT) < 1e-6 && Math.abs(end.x - o.xT) < 1e-6);
    let last = fallLoop(o, a, 0, 400);
    for (let i = 1; i <= 2000; i++) {
      const p = fallLoop(o, a, i / 2000, 400);
      assert.ok(Math.hypot(p.x - last.x, p.y - last.y) < 8, 'pulo');
      last = p;
    }
  }
});

test('frase longa quebra onde a nota é maior', () => {
  const score = (ls) => -Math.max(...ls.map((l) => l.length)) - ls.length * 0.1;
  assert.deepEqual(bestWrap('BOAS FESTAS', score), ['BOAS', 'FESTAS']);
  assert.deepEqual(bestWrap('  KATA ', score), ['KATA']);
});

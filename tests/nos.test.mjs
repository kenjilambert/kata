import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFx, cleanStack } from '../src/modules/studio/effects.js';
import { modulated } from '../src/modules/studio/modulate.js';
import { FX, paramIndex } from '../src/modules/studio/effects.js';
import { IN, IDEAS, MAP_WAY, planOf, freeze, tidy, link, unlink, drop, grow, splice, places, branched, mapOf, control } from '../src/modules/studio/links.js';
import { mixLocked } from '../src/modules/studio/styles.js';
import { WORDS } from '../src/modules/studio/words.js';

const row = (...ids) => ids.map((id) => makeFx(id));
const steps = (r) => planOf(r).steps.map((s) => [s.f.id, s.a, s.b]);

test('sem fio nenhum, a pilha continua sendo a lista', () => {
  const r = row('wave', 'swirl', 'dither');
  r[1].on = false;
  assert.equal(planOf(r).plain, true);
  assert.deepEqual(steps(r), [['wave', -1, null], ['dither', 0, null]]);
  assert.equal(planOf([]).plain, true);
});
test('mexer e desfazer os fios devolve a lista limpa', () => {
  const r = freeze(row('wave', 'swirl', 'dither'));
  assert.equal(branched(r), true);
  assert.equal(branched(tidy(r)), false);
});
test('ramo, mapa e efeito desligado', () => {
  let r = freeze(row('wave', 'dither'));
  const m = makeFx('map');
  grow(r, m, IN);
  assert.equal(link(r, r[0], 'j', m), true);
  assert.deepEqual(r[0].q.amt, [MAP_WAY, 100, 1]);
  r = tidy(r);
  assert.ok(r.indexOf(m) < r.findIndex((f) => f.id === 'wave'));
  assert.equal(link(r, m, 'j', r.find((f) => f.id === 'wave')), false, 'não deixa dar a volta');
  assert.equal(planOf(r).plain, false);
  const back = cleanStack(JSON.parse(JSON.stringify(r)));
  assert.deepEqual(steps(back), steps(r));
  unlink(r.find((f) => f.id === 'wave'), 'j');
  assert.equal(Object.keys(r.find((f) => f.id === 'wave').q).length, 0);
});
test('tirar do meio emenda, tirar o fim passa a saída pra trás', () => {
  const r = freeze(row('wave', 'swirl', 'dither'));
  assert.deepEqual(steps(tidy(drop(r, r[1]))), [['wave', -1, null], ['dither', 0, null]]);
  const e = freeze(row('wave', 'swirl'));
  assert.deepEqual(steps(drop(e, e[1])), [['wave', -1, null]]);
});
test('encaixar no fio', () => {
  const r = freeze(row('wave', 'dither'));
  const s = makeFx('swirl');
  grow(r, s, IN);
  for (const f of r) delete f.o;
  r[1].o = true;
  assert.equal(splice(r, s, r[1]), true);
  assert.deepEqual(steps(tidy(r)).map((x) => x[0]), ['wave', 'swirl', 'dither']);
});
test('Juntar sem segunda imagem usa a foto original', () => {
  const r = row('dither', 'join');
  assert.equal(mapOf(r, 1), -1);
  assert.deepEqual(steps(r), [['dither', -1, null], ['join', 0, -1]]);
});
test('no mapa, branco vale o controle inteiro e preto vale zero', () => {
  const f = makeFx('wave', { amt: 200 });
  f.j = IN;
  control(f, 'amt');
  const i = paramIndex('wave', 'amt');
  const on = modulated(f, FX.wave.p, 0, null, null);
  assert.equal(on.v[i], 0);
  assert.equal(on.field[i * 4], 200);
  assert.equal(modulated(f, FX.wave.p, 0, null, null, true, false).v[i], 200, 'sem fio, vale o que está no slider');
});
test('exemplos inteiros, sem caixa em cima de caixa', () => {
  for (const [n, make] of IDEAS) {
    const r = make();
    assert.equal(steps(r).length, r.length, n[0]);
    assert.equal(new Set(places(r).map(String)).size, r.length, n[0]);
    assert.deepEqual(steps(cleanStack(r)), steps(r), n[0]);
  }
});
test('efeito travado não leva fio velho pra peça nova', () => {
  const r = freeze(row('wave', 'dither'));
  r[0].lock = true;
  assert.equal(branched(mixLocked(r, row('swirl'))), false);
});
test('palavras dos nós nas duas línguas', () => {
  const keys = (l) => Object.keys(WORDS[l]).filter((k) => k.startsWith('nd') || k === 'nodes').sort();
  assert.ok(keys('pt').length > 15);
  assert.deepEqual(keys('pt'), keys('en'));
});
test('os fios passam pelo link de compartilhar', async () => {
  const { matchShape } = await import('../src/core/share.js');
  const { readFileSync } = await import('node:fs');
  const line = readFileSync(new URL('../src/modules/studio/index.js', import.meta.url), 'utf8').split('\n').find((l) => l.includes("p.state.stack = [{ ...makeFx('dither')"));
  for (const k of ["n: ''", "i: ''", "j: ''", 's: true', 'o: true', 'xy: [0]']) assert.ok(line.includes(k), k);
  const r = cleanStack(IDEAS[4][1]());
  const ref = { ...makeFx('dither'), n: '', i: '', j: '', s: true, o: true, xy: [0] };
  assert.deepEqual(steps(cleanStack(matchShape(r, [ref]))), steps(r));
});

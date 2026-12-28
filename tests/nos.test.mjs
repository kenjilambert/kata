import test from 'node:test';
import assert from 'node:assert/strict';
import { makeFx, cleanStack } from '../src/modules/studio/effects.js';
import { modulated } from '../src/modules/studio/modulate.js';
import { FX, paramIndex } from '../src/modules/studio/effects.js';
import { IN, IDEAS, MASK, planOf, freeze, tidy, link, unlink, drop, grow, splice, places, branched, secondOf, mapsOf, canLink, startOf, take, put, free, linked, openPort, bestPort, unused, beside, after, detach, become, dress } from '../src/modules/studio/links.js';
import { mixLocked } from '../src/modules/studio/styles.js';
import { WORDS } from '../src/modules/studio/words.js';

const row = (...ids) => ids.map((id) => makeFx(id));
const steps = (r) => planOf(r).steps.map((s) => [s.f.id, s.a, s.b, ...Object.entries(s.m).flat()]);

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
  assert.equal(link(r, r[0], 'm:' + startOf(r[0]), m), true);
  assert.deepEqual(Object.keys(r[0].mm), ['amt']);
  r = tidy(r);
  assert.ok(r.indexOf(m) < r.findIndex((f) => f.id === 'wave'));
  assert.equal(link(r, m, 'm:size', r.find((f) => f.id === 'wave')), false, 'não deixa dar a volta');
  assert.equal(planOf(r).plain, false);
  const back = cleanStack(JSON.parse(JSON.stringify(r)));
  assert.deepEqual(steps(back), steps(r));
  unlink(r.find((f) => f.id === 'wave'), 'm:amt');
  assert.equal(r.find((f) => f.id === 'wave').mm, undefined);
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
  assert.equal(secondOf(r, 1), -1);
  assert.deepEqual(steps(r), [['dither', -1, null], ['join', 0, -1]]);
});
test('no mapa, branco vale o controle inteiro e preto vale zero', () => {
  const f = makeFx('wave', { amt: 200 });
  const [i, j] = ['amt', 'len'].map((k) => paramIndex('wave', k));
  const on = modulated(f, FX.wave.p, 0, null, null, true, { amt: 0, len: 2 });
  assert.equal(on.v[i], 0);
  assert.equal(on.field[i * 4], 200);
  assert.notEqual(on.field[i * 4 + 1], on.field[j * 4 + 1], 'cada controle lê o próprio mapa');
  assert.equal(modulated(f, FX.wave.p, 0, null, null).v[i], 200, 'sem fio, vale o que está no slider');
  // mexer sozinho e mapa juntos: o fio multiplica o valor de agora
  f.q = { amt: [0, 50, 1] };
  assert.ok(modulated(f, FX.wave.p, Math.PI, null, null, true, { amt: 0 }).field[i * 4] > 200);
});
test('vários mapas na mesma caixa, até quatro diferentes', () => {
  const r = freeze(row('wave', 'dither'));
  const maps = Array.from({ length: 5 }, () => makeFx('map'));
  maps.forEach((m) => grow(r, m, IN));
  const keys = FX.wave.p.filter((p) => canLink(r[0], p)).map((p) => p.k);
  maps.slice(0, 4).forEach((m, i) => assert.equal(link(r, r[0], 'm:' + keys[i], m), true));
  assert.equal(link(r, r[0], 'm:' + keys[4], maps[4]), 'many');
  assert.equal(link(r, r[0], 'm:' + keys[4], maps[0]), true, 'o mesmo mapa pode ir em mais um controle');
  assert.equal(link(r, r[0], 'm:' + MASK, maps[4]), true, 'a máscara não conta');
  const t = tidy(r);
  const at = t.findIndex((f) => f.id === 'wave');
  assert.equal(Object.keys(mapsOf(t, at)).length, 6);
  assert.deepEqual(steps(cleanStack(JSON.parse(JSON.stringify(t)))), steps(t));
});
test('peça guardada com o mapa único de antes abre igual', () => {
  const old = [{ ...makeFx('map'), n: 'm', i: 'in' }, { ...makeFx('wave'), n: 'a', i: 'in', j: 'm', q: { amt: [15, 100, 1] } }, { ...makeFx('tiles'), n: 'b', i: 'a', j: 'm', s: true, o: true }];
  const [, a, b] = cleanStack(JSON.parse(JSON.stringify(old)));
  assert.deepEqual([a.mm, a.j, a.q], [{ amt: 'm' }, undefined, {}]);
  assert.deepEqual([b.mm, b.j], [{ [MASK]: 'm' }, undefined]);
});
test('misturar e conta: valem na lista e com fio', () => {
  assert.deepEqual(steps(row('dither', 'blend')), [['dither', -1, null], ['blend', 0, -1]]);
  assert.deepEqual(steps(row('dither', 'math')), [['dither', -1, null], ['math', 0, null]]);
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
  for (const k of ["n: ''", "i: ''", "j: ''", 'mm: Object', 'cl: 1', 'o: true', 'xy: [0]']) assert.ok(line.includes(k), k);
  const r = cleanStack(IDEAS[2][1]());
  const ref = { ...makeFx('dither'), n: '', i: '', j: '', o: true, xy: [0], cl: 1, mm: { amt: '', len: '' } };
  assert.deepEqual(steps(cleanStack(matchShape(r, [ref]))), steps(r));
});
test('ponto de passagem não gasta passo nem muda o caminho', () => {
  const r = freeze(row('wave', 'pass', 'dither'));
  assert.deepEqual(steps(r), [['wave', -1, null], ['dither', 0, null]]);
  assert.equal(planOf(row('wave', 'pass')).plain, true);
});
test('copiar leva os fios de dentro e larga os de fora', () => {
  const r = freeze(row('wave', 'swirl', 'dither'));
  const m = makeFx('map');
  grow(r, m, IN);
  link(r, r[1], 'm:amt', m);
  const own = take(r, [r[1], r[2]]);
  assert.deepEqual(own.map((f) => [f.id, f.i === IN, !!f.mm, !!f.o]), [['swirl', true, false, false], ['dither', false, false, true]]);
  const back = cleanStack(JSON.parse(JSON.stringify(own)));
  const list = freeze(row('wave'));
  put(list, back, list[0]);
  assert.deepEqual(steps(Object.assign(tidy(list.map((f) => ({ ...f, o: f === back[1] || undefined }))), {})).map((s) => s[0]), ['wave', 'swirl', 'dither']);
  assert.equal(new Set(list.map((f) => f.n)).size, 3);
});
test('soltar do caminho emenda os vizinhos e devolve a saída', () => {
  const r = freeze(row('wave', 'swirl', 'dither'));
  free(r, r[1]);
  assert.deepEqual(steps(r), [['wave', -1, null], ['dither', 0, null]]);
  free(r, r[2]);
  assert.deepEqual(steps(r), [['wave', -1, null]]);
});
test('entrada livre e quem está ligado', () => {
  const r = freeze(row('wave', 'blend'));
  assert.equal(openPort(r[1]), 'j');
  assert.equal(openPort(makeFx('noise')), 'm:' + startOf(makeFx('noise')));
  const alone = makeFx('noise');
  grow(r, alone, IN);
  assert.deepEqual(linked(r, r[0]).map((f) => f.id), ['wave', 'blend']);
});
test('apelido e moldura voltam do link, e só os válidos', () => {
  const [f, g] = cleanStack([{ ...makeFx('wave'), nk: ' Mar ', fr: ['ab1', 'Fundo', 9] }, { ...makeFx('wave'), nk: 7, fr: ['<x>'] }]);
  assert.deepEqual([f.nk, f.fr, g.nk, g.fr], ['Mar', ['ab1', 'Fundo', 3], undefined, undefined]);
});
test('trocar o efeito guarda lugar, fios e o que combina', () => {
  const r = freeze(row('wave', 'swirl', 'dither'));
  const m = makeFx('noise');
  grow(r, m, IN);
  link(r, r[1], 'm:amt', m);
  r[1].v[paramIndex('swirl', 'amt')] = 41;
  const g = become(r[1], 'wave');
  assert.deepEqual([g.n, g.i, g.mm, g.v[paramIndex('wave', 'amt')]], [r[1].n, r[1].i, r[1].mm, 41]);
  assert.equal(become(r[1], 'pass').mm, undefined);
});
test('passar ajustes não mexe em fio, nome nem lugar', () => {
  const r = freeze(row('wave', 'wave', 'swirl'));
  r[0].v[1] = 77;
  r[1].nk = 'Mar';
  const was = [r[1].n, r[1].i, r[1].nk];
  dress(r[0], r[1]);
  assert.deepEqual([r[1].n, r[1].i, r[1].nk, r[1].v[1]], [...was, 77]);
  dress(r[0], r[2]);
  assert.equal(r[2].v[paramIndex('swirl', 'amt')], 77);
  assert.equal(r[2].id, 'swirl');
});
test('sem uso, vizinhos, ponto de passagem e corte das saídas', () => {
  const r = freeze(row('wave', 'swirl', 'dither'));
  const n = makeFx('noise');
  grow(r, n, IN);
  assert.deepEqual(unused(r), [n]);
  assert.deepEqual(beside(r, [r[1]], -1), [r[0]]);
  assert.deepEqual(beside(r, [r[1]], 1), [r[2]]);
  const p = { ...makeFx('pass'), n: 'pp' };
  after(r, r[2], p);
  r.push(p);
  assert.equal(p.o && !r[2].o, true);
  assert.deepEqual(steps(r).map((s) => s[0]), ['wave', 'swirl', 'dither']);
  detach(r, r[0]);
  assert.equal(r[1].i, IN);
});
test('fio solto entre duas caixas cai na entrada certa', () => {
  const r = freeze(row('wave', 'swirl'));
  assert.equal(bestPort(makeFx('noise'), r[1]), 'm:amt');
  assert.equal(bestPort(makeFx('dither'), r[1]), 'i');
  assert.equal(bestPort(makeFx('noise'), { ...makeFx('wave'), i: IN }), 'm:amt');
  assert.equal(bestPort(makeFx('noise'), { ...makeFx('ramp'), i: IN }), 'i');
  assert.equal(bestPort(makeFx('dither'), { ...makeFx('blend'), i: 'x' }), 'j');
});
test('nenhuma palavra do Studio escrita duas vezes no mesmo idioma', async () => {
  const fs = await import('node:fs');
  const text = fs.readFileSync(new URL('../src/modules/studio/words-tools.js', import.meta.url), 'utf8');
  for (const part of text.split(/\n\s*en: \{/)) {
    const keys = [...part.matchAll(/[{,]\s*([a-zA-Z]\w*): ['"]/g)].map((m) => m[1]);
    assert.deepEqual(keys.filter((k, i) => keys.indexOf(k) !== i), []);
  }
});

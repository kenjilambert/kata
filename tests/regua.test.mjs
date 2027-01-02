// A régua julga os controles. Se ela errar, eu conserto o que estava certo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { judge, judgeSwitch, diff, excuse, OK } from '../tools/regua-juiz.mjs';

const says = (...l) => l.map((txt) => ({ txt, ms: 5 }));
const base = { name: 'Tamanho', info: { min: 0, max: 100, txt: '50%' }, noise: 0, whole: 8, back: 0, says: says('0%', '25%', '50%', '75%', '100%') };
const go = (moves, more = {}) => judge({ ...base, ...more, moves });

test('slider bom passa limpo', () => assert.deepEqual(go([2, 2, 2, 2]), []));
test('ponta que não faz nada é pega nos dois lados', () => {
  assert.match(go([2, 2, 2, 0]).join(), /FIM MORTO/);
  assert.match(go([2, 2, 0, 0]).join(), /METADE FINAL MORTA/);
  assert.match(go([0, 2, 2, 2]).join(), /COMEÇO MORTO/);
});
test('não muda nada, e muda tudo de uma vez', () => {
  assert.match(go([0, 0, 0, 0], { whole: 0 }).join(), /NÃO MUDA A IMAGEM/);
  assert.match(go([0.05, 9, 0.05, 0.05]).join(), /SALTO/);
});
test('painel que anda, número parado, lentidão e volta torta', () => {
  assert.match(go([2, 2, 2, 2], { jump: 40 }).join(), /PAINEL ANDA 40px/);
  assert.match(go([2, 2, 2, 2], { says: says('50%', '50%') }).join(), /NÚMERO NÃO MUDA/);
  assert.match(go([2, 2, 2, 2], { says: [{ txt: '1' }, { txt: '2', ms: 900 }] }).join(), /LENTO 900/);
  assert.match(go([2, 2, 2, 2], { back: 3 }).join(), /NÃO VOLTA/);
});
test('resumo do título tem que acompanhar o slider', () => {
  const s = (note) => [{ txt: '4', note: '4' }, { txt: '8', note }];
  assert.match(go([2, 2, 2, 2], { says: s('4') }).join(), /RESUMO/);
  assert.deepEqual(go([2, 2, 2, 2], { says: s('8') }), []);
});
test('ângulo em régua reprova, no botão de girar passa', () => {
  const a = { name: 'Ângulo', info: { min: 0, max: 345, txt: '90°' } };
  assert.match(go([2, 2, 2, 2], a).join(), /ÂNGULO EM RÉGUA/);
  assert.deepEqual(go([2, 2, 2, 2], { ...a, info: { ...a.info, dial: true } }), []);
});
test('chave: some, não vira, não muda, não volta', () => {
  const s = { noise: 0, change: 3, back: 0, before: { on: false }, after: { on: true, jump: 0 }, end: { on: false, jump: 0 } };
  assert.deepEqual(judgeSwitch(s), []);
  assert.match(judgeSwitch({ ...s, after: null }).join(), /SOME/);
  assert.match(judgeSwitch({ ...s, after: { on: false, jump: 0 } }).join(), /NÃO VIRA/);
  assert.match(judgeSwitch({ ...s, change: 0 }).join(), /NÃO MUDA/);
  assert.match(judgeSwitch({ ...s, end: { on: false, jump: -122 } }).join(), /-122px ao desligar/);
});
test('exceção tem motivo escrito e não perdoa o resto', () => {
  for (const [, , why] of OK) assert.ok(why.length > 8);
  assert.deepEqual(excuse('Pincel/Tamanho do pincel', ['NÃO MUDA A IMAGEM', 'PAINEL ANDA 9px']), ['PAINEL ANDA 9px']);
});
test('duas fotos de tamanho diferente contam como tudo mudou', () => {
  const a = { key: '2x1', ch: 1, px: [0, 255] };
  assert.equal(diff(a, { ...a, px: [0, 255] }), 0);
  assert.equal(diff(a, { ...a, key: '1x2' }), 100);
});
test('tamanho que já nasce quase no mínimo é pego', () => {
  const px = (first, def) => go([2, 2, 2, 2], { info: { min: 0, max: 40, txt: '6px', def }, says: says(first, '12px', '20px', '30px', '40px') }).join();
  assert.match(px('2px', 0.1), /MÍNIMO ALTO/);
  assert.equal(px('0,3px', 0.1), '');
  assert.equal(px('2px', 0.4), '');
});

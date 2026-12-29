import test from 'node:test';
import assert from 'node:assert/strict';
import { readText, writeTable, openTable, toNumber, toDates } from '../src/modules/data/parse.js';
import { prepare, passes, startOf } from '../src/modules/data/prep.js';
import { CHARTS, FAMILIES, layout } from '../src/modules/data/layouts.js';
import { SAMPLES, sampleTable, daylight } from '../src/modules/data/samples.js';
import { tidy, pack, unpack, fresh } from '../src/modules/data/state.js';
import { idleOf } from '../src/modules/data/matters.js';
import { chartName } from '../src/modules/data/words.js';

const measure = (t, s) => String(t).length * s * 0.55;
const run = (chart, table, opts = {}, W = 600, H = 700) => layout({ table, chart, opts, map: {}, W, H, n: 3, ramp: [2, 1, 0], colors: ['#f4efe4', '#d8301c', '#2546d8'], lang: 'pt', cell: 14, measure });
const bad = (r) => r.marks.find((m) => ['x', 'y', 'w', 'h', 's', 'r', 'size', 'rot'].some((k) => m[k] !== undefined && m[k] !== null && !Number.isFinite(m[k])));

test('lê número brasileiro e americano', () => {
  assert.equal(toNumber('1.234,5', 'comma'), 1234.5);
  assert.equal(toNumber('1,234.5', 'dot'), 1234.5);
  const br = readText('Cidade;Vendas\nRecife;1.234,5\nNatal;760', 'pt');
  assert.deepEqual(br.cols.map((c) => c.type), ['text', 'num']);
  assert.equal(br.rows[0][1], 1234.5);
  const us = readText('City,Sales\nBoston,"1,234.5"\nAustin,760', 'en');
  assert.equal(us.rows[0][1], 1234.5);
});
test('lê data e JSON', () => {
  assert.ok(toDates(['01/02/2026', '15/02/2026', '28/02/2026'], 'pt'));
  const j = readText('[{"a":"x","b":1},{"a":"y","b":2}]', 'pt');
  assert.equal(j.rows.length, 2);
  assert.equal(j.cols[1].type, 'num');
});
test('a tabela guardada volta igual', () => {
  const t = readText('Nome;V\n"com; ponto e ""aspas""";3\nb;', 'pt');
  assert.deepEqual(openTable(writeTable(t)).rows, t.rows);
});
test('filtro e agrupamento', () => {
  const cols = [{ name: 'a', type: 'text' }, { name: 'n', type: 'num' }];
  assert.ok(passes(['Recife', 5], { c: 1, op: 'min', v: '5' }, cols));
  assert.ok(!passes(['Recife', 5], { c: 1, op: 'max', v: '4' }, cols));
  assert.ok(passes(['Recife', 5], { c: 0, op: 'has', v: 'cif' }, cols));
  assert.equal(startOf('2026-12-28', 'month'), '2026-12-01');
  const t = { cols, rows: [['a', 1], ['b', 2], ['c', 3]] };
  assert.equal(prepare(t, { ...fresh().prep, filters: [{ c: 1, op: 'min', v: '2' }] }).rows.length, 2);
});
test('as contas do Sol fazem sentido', () => {
  const june = Math.round(Date.UTC(2026, 5, 21) / 864e5);
  assert.equal(Math.round(daylight(june, 80)), 24);
  assert.equal(Math.round(daylight(june, -80)), 0);
  assert.ok(Math.abs(daylight(june, 0) - 12) < 0.3);
});
test('todo gráfico tem família, nome nas duas línguas e exemplo', () => {
  const all = FAMILIES.flatMap((f) => f[1]);
  assert.equal(new Set(all).size, all.length);
  assert.deepEqual([...all].sort(), Object.keys(CHARTS).sort());
  for (const id of all) {
    assert.ok(SAMPLES[CHARTS[id].sample], id);
    assert.ok(chartName(id, 'pt') && chartName(id, 'en'), id);
  }
});
for (const id of Object.keys(CHARTS)) {
  test(`${id}: desenha o exemplo, deitado, em pé e com painéis`, () => {
    for (const lang of ['pt', 'en']) {
      const t = sampleTable(CHARTS[id].sample, lang);
      for (const [o, w, h] of [[{}, 600, 700], [{ aid: 'both' }, 900, 560], [{ tones: 'blend', cutLo: 0.5 }, 320, 620]]) {
        const r = run(id, t, o, w, h);
        assert.ok(!r.miss, `${id} ${r.miss}`);
        assert.ok(r.marks.length > 0);
        assert.equal(bad(r), undefined);
      }
    }
  });
}
test('a mesma tabela dá sempre o mesmo desenho', () => {
  for (const id of ['stitch', 'quilt', 'letters', 'terrain', 'fan']) assert.deepEqual(run(id, sampleTable(CHARTS[id].sample, 'pt')).marks, run(id, sampleTable(CHARTS[id].sample, 'pt')).marks);
});
test('tabela enorme ou estranha não quebra', () => {
  const big = { cols: [{ name: 'n', type: 'text' }, { name: 'v', type: 'num' }], rows: Array.from({ length: 6000 }, (_, i) => ['item ' + i, (i * 7919) % 997]) };
  const odd = { cols: big.cols, rows: [['a', 0], ['', null], ['b', -5], ['c', 0]] };
  for (const id of ['quilt', 'bars', 'picto', 'treemap', 'burst', 'sorted', 'partition']) for (const t of [big, odd]) assert.equal(bad(run(id, t)), undefined, id);
});
test('estado estranho é arrumado e o link volta igual', () => {
  const s = tidy({ chart: 'nada', opts: { contrast: 1e9, glyphs: '<x>', lixo: 1 }, seconds: 'x', space: { tilt: 999 } });
  assert.ok(CHARTS[s.chart]);
  assert.equal(s.opts.lixo, undefined);
  assert.ok(s.space.tilt <= 84);
  const a = tidy({ ...fresh(), chart: 'quilt', opts: { gap: 0.3 } });
  assert.deepEqual(tidy(unpack(pack(a))), a);
});
test('o painel esconde só o que não muda nada', () => {
  const q = (chart) => ({ table: sampleTable(CHARTS[chart].sample, 'pt'), chart, opts: {}, map: {}, n: 3, ramp: [2, 1, 0], colors: ['#f4efe4', '#d8301c', '#2546d8'], lang: 'pt', cell: 14 });
  const quilt = idleOf(q('quilt'), ['contrast', 'sizeHi']);
  assert.ok(quilt.has('contrast') && !quilt.has('sizeHi'));
  assert.ok(!idleOf(q('stitch'), ['contrast']).has('contrast'));
});

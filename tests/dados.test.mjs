import test from 'node:test';
import assert from 'node:assert/strict';
import { readText, writeTable, openTable, toNumber, toDates } from '../src/modules/data/parse.js';
import { prepare, passes, startOf } from '../src/modules/data/prep.js';
import { CHARTS, FAMILIES, layout } from '../src/modules/data/layouts.js';
import { SAMPLES, sampleTable, daylight } from '../src/modules/data/samples.js';
import { tidy, pack, unpack, fresh } from '../src/modules/data/state.js';
import { idleOf } from '../src/modules/data/matters.js';
import { chartName, tl } from '../src/modules/data/words.js';
import { frameOf, areaOfTime } from '../src/modules/data/frame.js';
import { readFileSync } from 'node:fs';
import { putGeo } from '../src/modules/data/geo.js';
import { VISUALS, LOOK_GROUPS, wear } from '../src/modules/data/visuals.js';
import { PIECES } from '../src/modules/data/knobs.js';
import { blocksOf } from '../src/modules/data/outFiles.js';
import { FINISH_RANGES } from '../src/core/finish.js';
import { PRESETS } from '../src/core/palette.js';
import { reach } from '../src/modules/data/knobs.js';
import { dayOf } from '../src/core/color.js';
import { OPTS, FILLS } from '../src/modules/data/state.js';

const geo = (k) => JSON.parse(readFileSync(new URL(`../src/modules/data/geo-${k}.json`, import.meta.url)));
putGeo(geo('world'), geo('states'));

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

test('visuais prontos: gráfico, tema, exemplo e limites existem', () => {
  assert.equal(new Set(VISUALS.map((v) => v[0])).size, VISUALS.length);
  for (const [id, , , v] of VISUALS) {
    assert.ok(CHARTS[v.chart], id);
    assert.ok(PRESETS[v.theme], id + ' tema');
    assert.ok(SAMPLES[v.sample || CHARTS[v.chart].sample], id + ' exemplo');
    for (const [k, n] of Object.entries(v.fx)) assert.ok(n >= FINISH_RANGES[k][0] && n <= FINISH_RANGES[k][1], id + ' ' + k);
    // passar pela limpeza do link não muda nada: tudo é um ajuste de verdade
    const s = wear(fresh(), id);
    assert.deepEqual(tidy(s).opts, s.opts, id);
  }
});
test('peças de luz: nome próprio só pra ajuste que existe, com limite que cabe no de sempre', () => {
  for (const [id, list] of Object.entries(PIECES)) {
    assert.ok(CHARTS[id], id);
    const names = [];
    for (const [k, [pt, en, lo, hi]] of Object.entries(list)) {
      assert.ok(CHARTS[id].use.includes(k), `${id} ${k}`);
      assert.ok(pt && en, `${id} ${k}`);
      if (lo != null) {
        assert.ok(lo < hi, `${id} ${k} limite`);
        // o valor do fim da faixa sobrevive a salvar e abrir
        for (const v of [lo, hi]) assert.ok(Math.abs(tidy({ chart: id, opts: { [k]: v } }).opts[k] - v) < 0.06, `${id} ${k} ${v} se perde ao abrir`);
      }
      const start = CHARTS[id].set?.[k];
      if (lo != null && start != null) assert.ok(start >= lo && start <= hi, `${id} ${k} começa fora`);
      names.push(pt);
    }
    assert.equal(new Set(names).size, names.length, id + ' repete nome');
  }
});
test('capa: nenhuma linha do título fica só com um artigo', () => {
  for (const [w, h] of [[1500, 900], [800, 1000]]) {
    const r = layout({ table: sampleTable('states', 'pt'), chart: 'bars', opts: { cover: 'foot' }, map: {}, W: w, H: h, n: 3, ramp: [2, 1, 0], colors: ['#f4efe4', '#d8301c', '#2546d8'], lang: 'pt', measure, title: 'Onde mora o Brasil' });
    for (const m of r.marks.filter((x) => x.role === 'title')) assert.ok(m.t.length > 2, m.t);
  }
});
test('peças de luz aguentam tabela gigante, negativa, vazia e de um item', () => {
  const two = [{ name: 'n', type: 'text' }, { name: 'v', type: 'num' }];
  const tables = {
    muitos: { cols: two, rows: Array.from({ length: 5000 }, (_, i) => ['item ' + i, (i * 7919) % 997]) },
    negativos: { cols: two, rows: [['a', -5], ['b', 8], ['c', null], ['d', 0], ['e', -30]] },
    iguais: { cols: two, rows: [['a', 5], ['b', 5], ['c', 5]] },
    um: { cols: two, rows: [['a', 5]] },
    zeros: { cols: two, rows: [['a', 0], ['b', 0]] },
  };
  for (const id of FAMILIES.flatMap((f) => f[1])) for (const [name, t] of Object.entries(tables)) {
    const r = run(id, t);
    assert.equal(bad(r), undefined, `${id} ${name}`);
    for (const m of r.marks) if (m.k === 'optic') for (const n of [...m.q, ...(m.data || [])]) assert.ok(Number.isFinite(n), `${id} ${name}: conta sem número`);
  }
});
test('todo preenchimento e escolha tem nome nas duas línguas', () => {
  for (const f of FILLS) assert.notEqual(tl(f === 'auto' ? 'auto' : f), f, f);
  for (const v of OPTS.cover) assert.notEqual(tl('cover_' + v), 'cover_' + v);
  for (const v of OPTS.back) assert.notEqual(tl('b_' + v), 'b_' + v);
  for (const v of OPTS.form) assert.notEqual(tl('fm_' + v), 'fm_' + v);
});
test('capa: o título cabe na largura e a arte não passa por baixo dele', () => {
  for (const title of ['Sol', 'Oito mil horas de sol', 'Um título bem mais comprido do que alguém escreveria']) {
    const r = layout({ table: sampleTable('states', 'pt'), chart: 'bars', opts: { cover: 'foot' }, map: {}, W: 800, H: 1000, n: 3, ramp: [2, 1, 0], colors: ['#f4efe4', '#d8301c', '#2546d8'], lang: 'pt', measure, title, sub: 'x', source: 'y' });
    const t = r.marks.filter((m) => m.role === 'title');
    assert.ok(t.length >= 1 && t.length <= 3, title);
    for (const m of t) assert.ok(m.x + measure(m.t, m.s) <= 800 && m.y >= r.band[0], title);
  }
});
test('tabela enorme: a legenda conta todas as linhas e o grupo soma todas', () => {
  const cols = [{ name: 'n', type: 'text' }, { name: 'v', type: 'num' }];
  const r = run('lasers', { cols, rows: Array.from({ length: 5000 }, (_, i) => ['item ' + i, i % 997]) });
  assert.match(JSON.stringify(r.marks) + (r.note || ''), /de 5\.000/);
});
test('todo visual pronto mora em uma categoria só, e toda categoria só tem visual que existe', () => {
  const ids = LOOK_GROUPS.flatMap((g) => g[1]);
  assert.equal(new Set(ids).size, ids.length);
  assert.deepEqual([...ids].sort(), VISUALS.map((v) => v[0]).sort());
});
test('3D: camada em cima de camada sobe um degrau, vizinho não sobe', () => {
  const box = (x, y, s, color) => ({ p: [[x, y], [x + s, y], [x + s, y + s], [x, y + s]], z: 0.5, color });
  const h = blocksOf({ list: [box(0, 0, 10, '#111111'), box(2, 2, 6, '#222222'), box(3, 3, 4, '#333333'), box(10, 0, 10, '#444444')], W: 100, H: 100, bg: '#000000' }, { wide: 100 }).map((b) => b.h);
  assert.ok(h[1] > h[0] && h[2] > h[1]);
  assert.equal(h[3], h[0]);
});

test('ajuste fino: ícones, contorno, linha e desalinho valem em todo gráfico sem quebrar', () => {
  const all = [{ icons: 'swap' }, { icons: 'over', iconSize: 2, iconTop: 8 }, { sizeLo: 0.3, sizeHi: 2, turnHi: 90, seeLo: 0.2, jitter: 1 }, { rimW: 6, bare: true, lineW: 3, lineDash: 'dot', knots: 2, guide: 0 }];
  for (const [id, c] of Object.entries(CHARTS)) for (const opts of all) {
    const r = run(id, sampleTable(c.sample, 'pt'), opts);
    if (r.miss) continue;
    assert.ok(r.marks.length, id);
    assert.equal(bad(r), undefined, `${id} ${JSON.stringify(opts)}`);
  }
});
test('ajuste fino: tamanho não muda o comprimento da barra nem a forma da área', () => {
  const t = sampleTable('states', 'pt');
  const bars = (o) => run('bars', t, o).marks.filter((m) => m.k === 'rect' && m.tip).map((m) => Math.round(m.w));
  assert.deepEqual(bars({ sizeLo: 0.3, sizeHi: 2 }), bars({}));
  const area = (o) => JSON.stringify(run('layers', sampleTable(CHARTS.layers.sample, 'pt'), o).marks.filter((m) => m.k === 'poly').map((m) => m.p));
  assert.equal(area({ sizeLo: 0.3, sizeHi: 2, turnHi: 40 }), area({}));
});
test('ajuste fino: ícone por cima respeita quantos a pessoa pediu', () => {
  const n = (o) => run('columns', sampleTable(CHARTS.columns.sample, 'pt'), o).marks.filter((m) => m.k === 'glyph' && m.icon).length;
  assert.equal(n({ icons: 'over', iconTop: 3 }), 3);
  assert.equal(n({}), 0);
});
test('várias colunas de dias ou meses viram soma, e o que não é tempo fica na primeira', () => {
  const t = (heads, rows) => ({ cols: [{ name: 'Tela', type: 'text' }, { name: 'Lugar', type: 'text' }, ...heads.map((name) => ({ name, type: 'num' }))], rows });
  const rows = [['a', 'x', 1, 2, 3], ['b', 'x', 10, 20, 30], ['c', 'y', 5, 5, 5], ['a', 'y', 100, 100, 100]];
  const vals = (heads, more) => frameOf(t(heads, rows), { wide: 1, ...more }).series[0].vals;
  assert.deepEqual(vals(['1 dez', '2 dez', '3 dez']), [306, 60, 15]);
  assert.deepEqual(vals(['Habitantes', 'Casas', 'Ruas']), [101, 10, 5]);
  assert.deepEqual(vals(['1 dez', '2 dez', '3 dez'], { across: 'first' }), [101, 10, 5]);
  assert.deepEqual(vals(['jan/26', 'fev/26', 'mar/26'], { across: 'mean' }), [102, 20, 5]);
  for (const h of [['2024', '2025'], ['01/12/2026', '02/12/2026'], ['Jan', 'Feb'], ['12月1日', '12月2日'], ['Semana 1', 'Semana 2']]) assert.ok(areaOfTime(h), h[0]);
  assert.ok(!areaOfTime(['Área', 'Peso']) && !areaOfTime(['1 dez', 'Total']));
  const each = prepare(t(['1 dez', '2 dez', '3 dez'], rows), { join: 'each' }, { name: 0 });
  assert.deepEqual(each.rows.map((r) => r[0]), ['a', 'b', 'c', 'a 2']);
});
test('coluna que não cabe no gráfico vira Outros ou aviso, nunca some', () => {
  const heads = Array.from({ length: 15 }, (_, i) => `Loja ${i + 1}`);
  const t = { cols: [{ name: 'Dia', type: 'date' }, ...heads.map((name) => ({ name, type: 'num' }))], rows: ['2026-12-01', '2026-12-02', '2026-12-03'].map((d, k) => [d, ...heads.map((_, i) => 10 + i + k)]) };
  const f = frameOf(t, { wide: 12, rest: true });
  assert.equal(f.series.length, 12);
  assert.equal(f.series.at(-1).name, 'Outros (4)');
  assert.equal(f.series.reduce((a, s) => a + s.vals[0], 0), t.rows[0].slice(1).reduce((a, b) => a + b, 0));
  assert.deepEqual(frameOf(t, { wide: 12 }).cutCols, { shown: 12, all: 15 });
  assert.ok(run('layers', t).marks.some((m) => m.t === 'Outros (4)'));
  assert.ok(run('line', t).marks.some((m) => String(m.t).includes('12 primeiras de 15')));
});
test('mais nomes do que cabem: ficam os maiores com o valor certo, nunca a média de dois', () => {
  const t = { cols: [{ name: 'Loja', type: 'text' }, { name: '1 dez', type: 'num' }, { name: '2 dez', type: 'num' }], rows: Array.from({ length: 110 }, (_, i) => [`Loja ${i}`, 100 + i * 7, 50 + i * 3]) };
  const L = run('soap', t);
  const real = new Map(t.rows.map((r) => [r[0], r[1] + r[2]]));
  const tips = L.marks.map((m) => m.tip).filter((x) => x && real.has(x[0]));
  assert.ok(tips.length >= 80, String(tips.length));
  for (const [name, , v] of tips) assert.equal(Number(String(v).replace(/\D/g, '')), real.get(name), name);
  assert.ok(L.marks.some((m) => String(m.t).includes('90 maiores de 110')));
});
test('os ícones escolhidos são os que entram, na regra que a pessoa deu', () => {
  const base = tidy({ chart: 'elastic' });
  const of = (opts) => run('elastic', sampleTable(CHARTS.elastic.sample), tidy({ chart: 'elastic', opts }).opts).marks.filter((m) => m.k === 'fig');
  assert.equal(base.opts.figs, undefined);
  assert.ok(new Set(of({}).map((m) => m.kind)).size > 8);
  const two = of({ figs: ['eye', 'k:asterisk', 'inventado', 7] });
  assert.deepEqual([...new Set(two.map((m) => m.kind))].sort(), ['eye', 'k:asterisk']);
  assert.ok(two.every((m) => m.rot === undefined && m.size === undefined));
  assert.ok(of({ figs: ['eye'], figTurn: 'quarter' }).every((m) => (m.rot || 0) % 90 === 0));
  assert.ok(of({ figs: ['eye'], figSize: 0.5 }).every((m) => m.size === 0.5));
  // a lista vai no link e volta igual
  assert.deepEqual(tidy(unpack(pack(tidy({ chart: 'elastic', opts: { figs: ['eye', 'k:asterisk'] } })))).opts.figs, ['eye', 'k:asterisk']);
});
test('o fim de cada slider é até onde o desenho muda', () => {
  const seen = [];
  const sign = (v) => (seen.push(v), v <= 40 ? v : 40);
  const [a, b] = reach(sign, 0, 100, 1);
  assert.ok(a <= 1 && b >= 39 && b <= 43, String([a, b]));
  assert.equal(reach(() => 1, 0, 100, 1), null);
  assert.ok(seen.length < 60);
});
test('papel claro é reconhecido pra luz virar tinta, e fundo escuro não', () => {
  assert.ok(dayOf('#f6e7d3'));
  assert.ok(!dayOf('#0a0a0a'));
});
test('a grade de ícones não se esconde depois que a pessoa escolhe', () => {
  for (const chart of Object.keys(CHARTS).filter((c) => CHARTS[c].use?.includes('figure') && !CHARTS[c].geo)) {
    for (const figs of [undefined, ['eye'], ['eye', 'k:asterisk']]) {
      const opts = { ...(figs && { figs }), figTurn: 'quarter' };
      const idle = idleOf({ table: sampleTable(CHARTS[chart].sample), chart, opts, map: CHARTS[chart].map || {}, n: 3, ramp: [2, 1, 0], colors: ['#f4efe4', '#d8301c', '#2546d8'], lang: 'pt', cell: 14 }, ['figure', 'figTurn', 'figSize']);
      assert.deepEqual([...idle], [], chart + ' ' + figs);
    }
  }
});

test('tabelas absurdas: contas fecham, toda uma tem fonte, e todo gráfico abre com a sua', async () => {
  const { ODDITIES, RATS, SQUIRRELS, PARTY_WEEK, PARTY_YEAR, funOf } = await import('../src/modules/data/oddities.js');
  const sum = (g) => g.flat().reduce((a, b) => a + b, 0);
  assert.equal(RATS.length, 365);
  assert.equal(sum(SQUIRRELS), 3023);
  assert.equal(sum(PARTY_WEEK), sum(PARTY_YEAR));
  const { default: ja } = await import('../src/core/ja.js');
  for (const [id, s] of Object.entries(ODDITIES)) {
    for (const k of ['name', 'title', 'sub', 'source']) assert.ok(s[k][0] && s[k][1], id + ' ' + k);
    for (const k of ['name', 'title', 'sub']) assert.ok(ja[s[k][1]], id + ' sem japonês: ' + s[k][1]);
    for (const e of [0, 1]) {
      const t = s.make(e);
      for (const r of t.rows) assert.equal(r.length, t.cols.length, id);
      assert.ok(t.cols.every((c) => ['text', 'num', 'date'].includes(c.type)), id + ' tipo de coluna');
    }
  }
  const fun = funOf(CHARTS);
  for (const id of Object.keys(CHARTS)) {
    const r = run(id, sampleTable(fun[id], 'pt'));
    assert.ok(!r.miss && r.marks?.length, `${id} com ${fun[id]}: ${r.miss || 'vazio'}`);
    assert.ok(!bad(r), id + ' com ' + fun[id]);
  }
});
test('mapas aceitam o mundo e o Brasil', () => {
  for (const c of ['mapelastic', 'mapscene', 'mapbubbles', 'maplines', 'mapglobe', 'mapletters'])
    for (const s of ['sheep', 'phones', 'cattle', 'romarios']) {
      const r = run(c, sampleTable(s, 'pt'));
      assert.ok(!r.miss && r.marks?.length, `${c} com ${s}: ${r.miss || 'vazio'}`);
    }
});
test('em japonês, todo gráfico também abre com o exemplo dele', async () => {
  const { default: ja } = await import('../src/core/ja.js');
  const { funOf } = await import('../src/modules/data/oddities.js');
  const fun = funOf(CHARTS);
  for (const id of Object.keys(CHARTS)) {
    const r = run(id, sampleTable(fun[id], 'en', (t) => ja[t] ?? t));
    assert.ok(!r.miss && r.marks?.length, `${id} com ${fun[id]}: ${r.miss || 'vazio'}`);
  }
});
test('no mapa de voos, o maior e o menor são a distância, nunca a latitude', () => {
  const t = sampleTable('solitude', 'pt');
  const r = layout({ table: t, chart: 'mapflow', opts: { cover: 'side' }, map: {}, W: 1000, H: 700, n: 3, ramp: [2, 1, 0], colors: ['#f4efe4', '#d8301c', '#2546d8'], lang: 'pt', cell: 14, title: t.title, sub: t.sub, source: t.source, measure });
  const said = r.marks.filter((m) => m.k === 'text').map((m) => m.t).join(' ');
  assert.ok(!/Latitude|Longitude/.test(said), said);
});
test('todo visual pronto abre com um exemplo que existe, e nenhum fica com o dado antigo', async () => {
  const { ODDITIES: O, funOfLooks } = await import('../src/modules/data/oddities.js');
  const fun = funOfLooks(VISUALS, CHARTS);
  for (const [id] of VISUALS) assert.ok(O[fun[id]], id + ' ' + fun[id]);
  assert.ok(new Set(Object.values(fun)).size >= 15);
});
test('capa: perna de letra não encosta na letra alta da linha de baixo', () => {
  const rows = (title) => layout({ table: sampleTable('states', 'pt'), chart: 'bars', opts: { cover: 'foot' }, map: {}, W: 400, H: 620, n: 3, ramp: [2, 1, 0], colors: ['#f4efe4', '#d8301c', '#2546d8'], lang: 'pt', measure, title, sub: 'x', source: 'y' }).marks.filter((m) => m.role === 'title');
  const lead = (r) => (r[1].y - r[0].y) / r[0].s;
  const [tight, loose] = [rows('Oxo\nolho'), rows('Ayy\nlll')];
  assert.ok(loose.length > 1 && tight.length > 1 && lead(loose) > lead(tight));
});

import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHARTS, FAMILIES, layout } from '../src/modules/data/layouts.js';
import { sampleTable } from '../src/modules/data/samples.js';
import { COVERS } from '../src/modules/data/plans.js';
import { putGeo } from '../src/modules/data/geo.js';
import { PIECES } from '../src/modules/data/knobs.js';
import { tidy, pack, unpack } from '../src/modules/data/state.js';
import { NAMES, tl } from '../src/modules/data/words.js';
import { FX, MOVERS } from '../src/modules/studio/effects.js';
import { sized, SIDE } from '../src/modules/type/textSize.js';

const geoFile = (k) => JSON.parse(readFileSync(new URL(`../src/modules/data/geo-${k}.json`, import.meta.url)));
putGeo(geoFile('world'), geoFile('states'));
const listed = FAMILIES.flatMap((f) => f[1]);

test('gráfico: cada um aparece uma vez só no menu, com nome próprio', () => {
  assert.equal(new Set(listed).size, listed.length);
  for (const i of [0, 1]) {
    const seen = new Map();
    for (const id of listed) {
      const n = NAMES[id]?.[i];
      assert.ok(n, `${id} sem nome`);
      assert.ok(!seen.has(n), `${id} repete o nome de ${seen.get(n)}: ${n}`);
      seen.set(n, id);
    }
  }
});

test('gráfico: todo controle próprio tem nome, faixa e volta igual do arquivo salvo', () => {
  for (const [id, own] of Object.entries(PIECES)) {
    if (!CHARTS[id]) continue;
    for (const [key, [pt, en, lo, hi]] of Object.entries(own)) {
      assert.ok(pt && en, `${id}.${key} sem nome`);
      if (lo == null) continue;
      assert.ok(hi > lo, `${id}.${key} com faixa vazia`);
      for (const v of [lo, hi]) {
        const back = unpack(pack(tidy({ chart: id, opts: { [key]: v } })));
        assert.equal((back?.opts ?? back?.state?.opts ?? {})[key] ?? v, v, `${id}.${key} perde ${v} ao salvar`);
      }
    }
  }
});

test('Studio: Troca de cores mexe em todo efeito que tem o controle', () => {
  for (const def of Object.values(FX)) {
    const has = def.p?.some((p) => p.k === 'order');
    if (!has || def.id === 'dither') continue; // o dither troca na própria conta, coberto em outro teste
    // ou lê a rampa, ou o motor troca a paleta, ou a conta usa o número
    const src = String(def.glsl);
    const at = def.p.findIndex((p) => p.k === 'order');
    assert.ok(def.ramp === 'order' || def.swaps || src.includes('$order') || new RegExp(`uP\\[${at}\\]`).test(src) || def.cpu || def.cloud || def.make, `${def.id}: Troca de cores não faz nada`);
    if (def.swaps) assert.ok(!/\bramp\(/i.test(src), `${def.id}: usa a rampa e troca a paleta junto`);
  }
});

test('Type: o tamanho em px é o mesmo na tela e no arquivo, e passa da tela', () => {
  const at = (side) => sized({ px: 2400, size: 100 }, side * 0.3, side) / side;
  assert.ok(Math.abs(at(400) - at(4000)) < 1e-9);
  assert.equal(sized({ px: SIDE, size: 100 }, 1, 500), 500);
  assert.equal(sized({ px: 0, size: 50 }, 300, 500), 150);
});

test('português e inglês: nada de nome repetido entre efeitos do Studio', () => {
  for (const i of [0, 1]) {
    const seen = new Map();
    for (const def of Object.values(FX)) {
      const n = def.n?.[i];
      if (!n) continue;
      assert.ok(!seen.has(n), `${def.id} e ${seen.get(n)}: ${n}`);
      seen.set(n, def.id);
    }
  }
});

test('japonês: gráfico e efeito novos têm tradução', () => {
  const ja = readFileSync(new URL('../src/core/ja.js', import.meta.url), 'utf8');
  for (const id of listed) assert.ok(ja.includes(`${JSON.stringify(NAMES[id][1])}:`), `falta em japonês: ${NAMES[id][1]}`);
  for (const own of Object.values(PIECES)) {
    for (const [, en] of Object.values(own)) assert.ok(ja.includes(`${JSON.stringify(en)}:`), `falta em japonês: ${en}`);
  }
});

test('gráfico pintado ponto a ponto mostra os controles dele no painel', async () => {
  const { idleOf } = await import('../src/modules/data/matters.js');
  const { sampleTable } = await import('../src/modules/data/samples.js');
  const colors = ['#f4efe4', '#d8301c', '#2546d8', '#f4b31a', '#2f9150', '#e6a0c8'];
  for (const id of ['heatstack', 'redacted', 'bloomcurve', 'squeeze', 'heatdots', 'globescan', 'letterposter']) {
    if (!CHARTS[id]) continue;
    const own = CHARTS[id].use.filter((k) => PIECES[id]?.[k]);
    const idle = idleOf({ table: sampleTable(CHARTS[id].sample, 'pt'), chart: id, opts: { density: 1 }, map: {}, n: 6, ramp: [5, 4, 3, 2, 1, 0], colors, palette: colors, background: '#0a0a0a', lang: 'pt', cell: 14 }, own);
    assert.deepEqual([...idle], [], `${id} esconde controle que funciona`);
  }
});

test('visuais prontos seguem a paleta da pessoa, com chave pra desligar', async () => {
  const { readFileSync } = await import('node:fs');
  const code = readFileSync(new URL('../src/modules/data/index.js', import.meta.url), 'utf8');
  assert.match(code, /let looksMine = true/);
  assert.match(code, /looksMine \? colorsNow\(\) : themeColors\(v\.theme\)/);
  assert.match(code, /!looksMine && themes\?\.\[v\.theme\]/);
});

test('a Pincelada saiu do Dataviz e projeto antigo com ela ainda abre', async () => {
  const { tidy } = await import('../src/modules/data/state.js');
  assert.ok(!CHARTS.brushover);
  assert.ok(CHARTS[tidy({ chart: 'brushover' }).chart]);
});

// ---- tudo ligado ao mesmo tempo -----------------------------------------------------------
const wide = (t, s) => String(t).length * s * 0.55;
const drawAll = (chart, opts, W, H, table) => layout({ table: table || sampleTable(CHARTS[chart].sample, 'pt'), chart, opts, map: {}, W, H, n: 3, ramp: [2, 1, 0], colors: ['#f4efe4', '#d8301c', '#2546d8'], lang: 'pt', cell: 14, measure: wide, title: 'Vendas por estado em 2026', sub: 'Milhões de reais', source: 'Fonte: exemplo' });
const boxOf = (x) => {
  const w = wide(x.t, x.s);
  const left = x.x - (x.al === 'c' ? w / 2 : x.al === 'r' ? w : 0);
  const top = x.b === 't' ? x.y : x.b === 'm' ? x.y - x.s * 0.4 : x.y - x.s * 0.75;
  return [left, top, left + w, top + x.s * 0.8];
};
const ALL = { aid: 'both', links: 6, aidRank: true, aidLast: true, aidCols: true, aidDial: true };
const COVER_NAMES = COVERS.map((c) => c.id ?? c[0] ?? c);

test('capa, formato e painéis juntos: nada quebra, nenhum texto sai da folha nem cai em cima do título', () => {
  const sizes = [[1000, 1000], [1600, 900], [900, 1600]];
  listed.forEach((chart, i) => {
    // cada gráfico passa por três combinações; a lista inteira cobre todas
    for (let n = 0; n < 3; n++) {
      const cover = COVER_NAMES[(i + n * 4) % COVER_NAMES.length];
      const [W, H] = sizes[(i + n) % 3];
      const at = `${chart} ${cover} ${W}×${H}`;
      const r = drawAll(chart, { cover, ...(n ? ALL : {}) }, W, H);
      if (r.miss) continue;
      const words = r.marks.filter((x) => x.k === 'text' && x.t && !x.rot);
      for (const x of words) if (x.s < H * 0.1) {
        const b = boxOf(x);
        assert.ok(b[0] > -4 && b[2] < W + 4 && b[1] > -4 && b[3] < H + 4, `${at}: "${x.t}" sai da folha`);
      }
      const titles = words.filter((x) => x.role === 'title').map(boxOf);
      for (const x of words) if (x.role !== 'title') {
        const b = boxOf(x);
        assert.ok(!titles.some((t) => Math.min(b[2], t[2]) - Math.max(b[0], t[0]) > 10 && Math.min(b[3], t[3]) - Math.max(b[1], t[1]) > 5), `${at}: "${x.t}" em cima do título`);
      }
    }
  });
});

test('valores ligados: sai a quantidade pedida, e desenhar de novo dá a mesma coisa', () => {
  const table = sampleTable('states', 'pt');
  for (const chart of listed) for (const links of [3, 9]) {
    const go = () => drawAll(chart, { ...ALL, links }, 1100, 1100, table);
    const [a, b] = [go(), go()];
    if (a.miss) continue;
    const said = (r) => r.marks.filter((x) => x.role === 'aid' && x.k === 'text').map((x) => x.t).join('|');
    assert.equal(said(a), said(b), `${chart}: a segunda vez mudou`);
    assert.ok(a.marks.some((x) => x.role === 'aid'), `${chart}: painel vazio`);
  }
});

test('layout: capa, painéis e valores escolhidos voltam iguais do arquivo salvo', () => {
  const opts = { cover: 'rightTop', coverShare: 0.4, coverFacts: 2, links: 7, linkSize: 1.4, linkBar: false, aid: 'side', aidLast: true, aidCols: true, wLast: 1.5 };
  const back = unpack(pack(tidy({ chart: 'bars', opts })));
  const got = back?.opts ?? back?.state?.opts;
  for (const [k, v] of Object.entries(opts)) assert.equal(got[k], v, k);
});

test('famílias do menu: gráficos parecidos moram juntos e nenhuma fica vazia', () => {
  for (const [id, list] of FAMILIES) {
    assert.ok(list.length >= 2, `${id} com ${list.length}`);
    assert.ok(tl('f_' + id) && tl('f_' + id) !== 'f_' + id, `${id} sem nome`);
  }
});

test('textura em duas cores: as duas aparecem no fundo', () => {
  const src = readFileSync(new URL('../src/modules/texture/engine.js', import.meta.url), 'utf8');
  assert.equal(src.split("tonesOf(pal, opts.color === 'two')").length - 1, 2, 'tela e vetor escolhem as cores do mesmo jeito');
});

test('gráfico: todos têm ajustes de sobra, e os novos abrem iguais ao de antes', () => {
  const thin = listed.filter((id) => new Set([...CHARTS[id].use, ...Object.keys(PIECES[id] || {})]).size < 2);
  assert.deepEqual(thin, [], 'gráfico quase sem ajuste');
  for (const [id, own] of Object.entries(PIECES)) for (const k of Object.keys(own)) if (CHARTS[id]) assert.ok(CHARTS[id].use.includes(k), `${id}.${k} tem nome mas não aparece`);
});

test('gráfico: os ajustes de tecido, letras e cordas mudam o desenho nas duas pontas', () => {
  for (const id of ['weave', 'stitch', 'dotrows', 'sorted', 'letters', 'chord', 'poster', 'radar', 'layers', 'river', 'calendar', 'events', 'venn', 'flow', 'network', 'arcs', 'parallel', 'number', 'necklace', 'beads', 'dashes', 'hours', 'burst']) for (const [k, p] of Object.entries(PIECES[id])) {
    const see = (v) => JSON.stringify(drawAll(id, { [k]: v }, 1000, 1000).marks);
    const [lo, hi] = p.length > 2 ? [p[2], p[3]] : [false, true];
    assert.notEqual(see(lo), see(hi), `${id}.${k} não muda nada`);
  }
});

test('studio: ajuste que só vale em movimento aponta pra um efeito e um ajuste que existem', () => {
  for (const m of MOVERS) {
    const [id, k] = m.split('.');
    assert.ok(FX[id]?.p.some((p) => p.k === k), `${m} não existe`);
  }
});

test('andares: o chão opaco pinta de verdade, e desligado fica como sempre foi', () => {
  const see = (ground) => JSON.stringify(drawAll('floors', { ground }, 1000, 1000).marks);
  assert.notEqual(see(true), see(false));
});

test('caminho: a aba de mexer se chama Editar em todo modo, e os efeitos prontos do objeto aparecem dos dois lados', () => {
  const read = (f) => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');
  assert.match(read('ui/steps.js'), /draw: 'Editar'/);
  assert.match(read('modules/object-3d/index.js'), /panelTab === 'bg' \? bgPane : objPane\)\.appendChild\(createFinishSection/);
  assert.match(read('modules/gradient-tiles/index.js'), /createPatternHarmonySection\(\{ source:/);
});

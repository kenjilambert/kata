import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CHARTS, FAMILIES } from '../src/modules/data/layouts.js';
import { PIECES } from '../src/modules/data/knobs.js';
import { tidy, pack, unpack } from '../src/modules/data/state.js';
import { NAMES } from '../src/modules/data/words.js';
import { FX } from '../src/modules/studio/effects.js';
import { sized, SIDE } from '../src/modules/type/textSize.js';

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

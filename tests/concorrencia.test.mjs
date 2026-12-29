// Repetição da estampa (tijolo, meio salto), ciclo fechado, idioma sem
// navegador, apelidos da busca e lista do que vai pro ar.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { buildMosaicSvg, closeCycle, ARRANGES, OFFSETS } from '../src/modules/mosaic/generator.js';
import { EFFECT_WORDS, MODE_WORDS } from '../src/core/nicknames.js';
import { EFFECTS } from '../src/modules/studio/effects.js';
import { getLang } from '../src/core/i18n.js';
import { TOPICS } from '../tools/busca.mjs';
import { FILES } from '../tools/montar-site.mjs';

const CYCLE = { all: 1, one: 1, fold: 2, spin: 2, pair: 2, bands: 4 };

test('sem emenda: a grade sempre fecha o ciclo do arranjo e da repetição', () => {
  for (const arrange of ARRANGES)
    for (const offset of OFFSETS)
      for (let n = 1; n <= 16; n++) {
        const g = closeCycle({ arrange, offset, tilesX: n, tilesY: n }, 16);
        for (const v of [g.tilesX, g.tilesY]) assert.ok(v >= 1 && v <= 16 && v % CYCLE[arrange] === 0, `${arrange} ${offset} ${n}: ${v}`);
        if (offset === 'brick') assert.equal(g.tilesY % 2, 0);
        if (offset === 'drop') assert.equal(g.tilesX % 2, 0);
        assert.deepEqual(closeCycle({ arrange, offset, ...g }, 16), { tilesX: g.tilesX, tilesY: g.tilesY }, 'arredondar de novo não muda');
      }
});

test('tijolo e meio salto: a metade que sai de um lado entra do outro', () => {
  const pattern = { seed: 1, resolution: 2, symmetry: 'none', fillDensity: 1, shapesAllowed: ['square'], customShapes: [], background: '#000000', colors: ['#ffffff'], fillEnabled: true };
  const at = (offset) => [...buildMosaicSvg({ pattern, tilesX: 4, tilesY: 4, tileSize: 100, gap: 0, mosaicSeed: 1, densityMask: { enabled: false }, offset }).matchAll(/<g(?: class="again")? transform="translate\((-?[\d.]+), (-?[\d.]+)\)" clip-path/g)].map((m) => [+m[1], +m[2]]);
  assert.equal(at('none').length, 16);
  const brick = at('brick');
  assert.equal(brick.length, 18);
  for (const y of [100, 300]) assert.deepEqual(brick.filter((p) => p[1] === y).map((p) => p[0]).sort((a, b) => a - b), [-50, 50, 150, 250, 350]);
  const drop = at('drop');
  for (const x of [100, 300]) assert.deepEqual(drop.filter((p) => p[0] === x).map((p) => p[1]).sort((a, b) => a - b), [-50, 50, 150, 250, 350]);
});

test('sem navegador o idioma é português', () => assert.equal(getLang(), 'pt'));

test('apelidos da busca apontam pra efeito que existe, sem acento nem maiúscula', () => {
  const ids = new Set(EFFECTS.map((e) => e.id));
  for (const id of Object.keys(EFFECT_WORDS)) assert.ok(ids.has(id), id);
  for (const w of [...Object.values(EFFECT_WORDS), ...Object.values(MODE_WORDS)]) assert.match(w, /^[a-z0-9 \u3040-\u30ff\u4e00-\u9fff-]+$/);
});

test('toda página do sitemap existe, fecha com a lista de publicação e tem título e resumo do tamanho da busca', () => {
  for (const f of FILES) assert.ok(fs.existsSync(new URL(`../${f}`, import.meta.url)), f);
  for (const x of TOPICS)
    for (const p of [x.pt, x.en]) {
      assert.ok(fs.existsSync(new URL(`..${p.path}index.html`, import.meta.url)), p.path);
      assert.ok(FILES.includes(p.path.split('/')[1]), p.path);
      assert.ok(p.title.length <= 65, p.title);
      assert.ok(p.desc.length <= 160, `${p.desc.length} ${p.desc}`);
    }
});

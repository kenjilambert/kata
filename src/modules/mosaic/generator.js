import { looseOn, looseReach } from '../../core/loose.js';
import { formReach } from '../../core/shapeForm.js';
import { buildIconGrid, renderGridToSvg, buildCustomShapeDefs, invertedSilhouetteInk } from '../grid-icons/generator.js';
import { drawList } from '../../core/palette.js';
import { hashStringToSeed } from '../../core/seed.js';
import { resolveGradientFactor } from '../../core/gradient.js';
import { sampleImageGridRect } from '../../core/imageSampling.js';
import { buildGrainFilterMarkup } from '../../core/textures.js';

function clamp01(v) {
  return Math.max(0, Math.min(1, v));
}

// uniformDensity vai de 0 a 2 (0-200% no slider). Multiplicar direto
// (base*uniformDensity) e só depois grudar no clamp01 fazia o slider "parar
// de fazer efeito" bem antes de 200% sempre que base já era média/alta (ex.:
// base=0.7 satura em uniformDensity=1.43, ou seja quase metade do range de
// 100-200% virava um no-op). Em vez disso, trata 100% como "densidade do
// Azulejo sem alteração" e interpola LINEARMENTE dali até 1.0 (preenchimento
// total) conforme uniformDensity vai de 1 a 2 — garante que o slider inteiro
// (0 a 200%) sempre tem efeito visível, não importa a densidade base.
function scaleDensity(base, uniformDensity) {
  if (uniformDensity <= 1) return base * uniformDensity;
  return base + (1 - base) * (uniformDensity - 1);
}

// renderGridToSvg devolve um <svg>...</svg> completo (viewBox/width/height
// próprios) — pra colar vários lado a lado num mosaico só, cada tile entra
// como um <g transform="translate(...)"> com só o conteúdo de dentro do svg.
function stripSvgWrapper(svgString) {
  return svgString.replace(/^<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '');
}

// "t" de cada tile (0..1) — ou via gradiente procedural (linear/radial, ver
// core/gradient.js) ou amostrando a luminância de uma imagem colada/enviada
// ou desenhada como máscara preto-e-branco (mesma técnica de
// core/imageSampling.js já usada pelo guia de imagem do Azulejo, só que numa
// grade retangular). No modo "imagem", branco = preenchido (convenção de
// máscara comum). No modo "desenho", é invertido: o traço (escuro) é o que
// vira tile preenchido — mais intuitivo pra quem desenha num canvas branco
// esperando ver o desenho "aparecer" em tiles.
function computeMaskGrid({ tilesX, tilesY, densityMask, maskImageEl }) {
  if ((densityMask.source === 'image' || densityMask.source === 'draw') && maskImageEl) {
    const luminanceGrid = sampleImageGridRect(maskImageEl, tilesX, tilesY);
    return luminanceGrid.map((row) =>
      row.map((px) => (densityMask.source === 'draw' ? 1 - px.luminance : px.luminance))
    );
  }
  // pediu uma imagem e ainda não mandou: nada por baixo decide a densidade
  if (densityMask.source === 'image' || densityMask.source === 'draw') return Array.from({ length: tilesY }, () => Array(tilesX).fill(1));
  const grid = [];
  const denomX = Math.max(1, tilesX - 1);
  const denomY = Math.max(1, tilesY - 1);
  for (let r = 0; r < tilesY; r++) {
    const row = [];
    for (let c = 0; c < tilesX; c++) {
      row.push(resolveGradientFactor(densityMask, c / denomX, r / denomY));
    }
    grid.push(row);
  }
  return grid;
}

// smoothness (0..1, controlado pelo slider) vira um expoente de curva — sem
// nenhum limiar/degrau nem sobreposição de opacidade, só puxando a curva de
// densidade pra ficar mais gradual perto do lado cheio. smoothness=0 é uma
// curva linear (t^1); mais smoothness curva a função pra cima (t^gamma com
// gamma<1), fazendo mais tiles ficarem "razoavelmente cheios" antes de
// chegar no máximo — em vez de pular de um bloco cheio pra variações do
// nada, a densidade desce aos poucos, tile a tile.
function densityCurve(t, smoothness) {
  const gamma = 1 - clamp01(smoothness) * 0.7;
  return Math.pow(clamp01(t), gamma);
}

// stripSvgWrapper joga fora o <svg> de cada tile pra virar um <g> — mas com
// isso perde o clip de viewport que o <svg> dava de graça. Sem esse clip,
// qualquer coisa que vaze do quadrado do ícone (rotação do ícone inteiro
// embutida sem viewport, futuras extensões) vazaria visualmente pro tile
// vizinho, o que arruinaria a repetição sem costura. Um único clipPath
// compartilhado (mesmo tileSize pra todos os tiles) resolve isso de graça.
let globalTileClipCounter = 0;

// monta UM SVG grande com tilesX×tilesY ícones, cada um variação (seed
// derivada de forma determinística) da MESMA receita vinda do patternState
// compartilhado (formas, paleta, resolução, tema, modo de preenchimento
// etc. — só fillDensity e seed mudam por tile). A máscara de densidade
// controla, por posição, o quanto cada tile é preenchido — nada de cor
// sólida sobreposta por cima: o "100% preenchido" e o "vazio" vêm só de
// variar a quantidade de ícones/preenchimento de cada tile, igual a receita
// já configurada no Azulejo, só que numa curva contínua (sem degraus).
// Como os azulejos se repetem. A chave diz qual desenho cada posição usa;
// o giro/espelho é aplicado por fora, no <g> do azulejo.
export const ARRANGES = ['all', 'one', 'fold', 'spin', 'pair', 'bands'];
const KEY_OF = {
  all: (r, c) => `${r}-${c}`,
  one: () => '0-0',
  fold: () => '0-0',
  spin: () => '0-0',
  pair: (r, c) => `0-${(r + c) % 2}`,
  bands: (r, c) => `0-${(r + c) % 4}`,
};
// Repetição da estampa: tijolo desloca uma linha sim, outra não; meio salto
// faz o mesmo com as colunas. É como a estamparia monta o rapport.
export const OFFSETS = ['none', 'brick', 'drop'];
// de quantas em quantas peças o desenho fecha o ciclo em cada direção: fora
// disso a estampa abre emenda quando repete
const CYCLE = { fold: 2, spin: 2, pair: 2, bands: 4 };
export function cycleOf({ arrange = 'all', offset = 'none' }) {
  const k = CYCLE[arrange] || 1;
  return { x: offset === 'drop' ? Math.max(2, k) : k, y: offset === 'brick' ? Math.max(2, k) : k };
}
export function closeCycle({ arrange = 'all', offset = 'none', tilesX, tilesY }, max = 16) {
  const fit = (n, k) => Math.min(Math.floor(max / k) * k, Math.max(k, Math.round(n / k) * k));
  const { x, y } = cycleOf({ arrange, offset });
  return { tilesX: fit(tilesX, x), tilesY: fit(tilesY, y) };
}
/**
 * O que impede o desenho de repetir lado a lado do jeito que está, ou '' se já
 * repete: 'count' (o arranjo não fecha), 'gap' (falta espaço na beira),
 * 'mask' (a densidade não casa) ou 'cut' (peça cortada na beira).
 */
export function seamOf({ arrange, offset, tilesX, tilesY, gap, densityMask: m, pattern, shapes }, max = 16) {
  const whole = closeCycle({ arrange, offset, tilesX, tilesY }, max);
  if (whole.tilesX !== tilesX || whole.tilesY !== tilesY) return 'count';
  if (gap > 0) return 'gap';
  if (m.enabled && (m.source !== 'gradient' || m.shape === 'linear' || (m.shape === 'reflected' && m.angleDeg % 90))) return 'mask';
  return looseOn(pattern.loose) || formReach(shapes) > 0 ? 'cut' : '';
}
function turnOf(arrange, r, c, s) {
  if (arrange === 'fold' && (r % 2 || c % 2)) return `translate(${c % 2 ? s : 0} ${r % 2 ? s : 0}) scale(${c % 2 ? -1 : 1} ${r % 2 ? -1 : 1})`;
  if (arrange === 'spin') {
    const a = [[0, 90], [270, 180]][r % 2][c % 2];
    return a ? `rotate(${a} ${s / 2} ${s / 2})` : '';
  }
  return '';
}
// onde um ponto do azulejo cai no mosaico inteiro (0..1), já girado ou espelhado
const placeOf = (arrange, r, c, s, x, y, W, H) => (px, py) => {
  if (arrange === 'fold') [px, py] = [c % 2 ? s - px : px, r % 2 ? s - py : py];
  if (arrange === 'spin') {
    const a = [[0, 90], [270, 180]][r % 2][c % 2];
    [px, py] = a === 90 ? [s - py, px] : a === 180 ? [s - px, s - py] : a === 270 ? [py, s - px] : [px, py];
  }
  return [(x + px) / W, (y + py) / H];
};
// n itens da lista, sorteados sempre do mesmo jeito pra mesma chave. 0 = todos
export function pickSome(list, n, key) {
  if (!(n > 0) || !Array.isArray(list) || n >= list.length) return list;
  return list
    .map((item, i) => [hashStringToSeed(`${key}-${i}`), i, item])
    .sort((a, b) => a[0] - b[0] || a[1] - b[1])
    .slice(0, n)
    .sort((a, b) => a[1] - b[1])
    .map((x) => x[2]);
}

export function buildMosaicSvg({ wrap = false, pattern, tilesX, tilesY, tileSize, gap, mosaicSeed, densityMask, maskImageEl, uniformDensity = 1, arrange = 'all', offset = 'none', cells = 0, tileColors = 0, shapeCount = 0 }) {
  const keyOf = KEY_OF[arrange] || KEY_OF.all;
  const shapes = pickSome(pattern.shapesAllowed, shapeCount, `s${mosaicSeed}`);
  const inks = tileColors > 0 ? drawList(pattern.colors) : pattern.colors;
  const maskGrid = densityMask.enabled ? computeMaskGrid({ tilesX, tilesY, densityMask, maskImageEl }) : null;
  const customShapeDefs = buildCustomShapeDefs(pattern.customShapes);
  const appearance = {
    transparentBackground: pattern.transparentBg || pattern.blackIcon,
    silhouette: pattern.blackIcon,
    invert: pattern.invertColors,
    inkColor: pattern.blackIcon && pattern.invertColors ? invertedSilhouetteInk(pattern.background) : '#000000',
  };
  // cada TILE renderiza sempre com fundo transparente, mesmo quando o
  // mosaico inteiro não é transparente — o retângulo de fundo "de verdade"
  // é só o do mosaico (bgRect, mais abaixo), pintado uma única vez atrás de
  // tudo. Sem isso, cada tile pintava seu PRÓPRIO fundo opaco por baixo das
  // células vazias — redundante quando gap=0, mas também significava que o
  // filtro de grão (aplicado uma vez sobre todos os tiles) escurecia esses
  // retângulos de fundo repetidos, não só as formas com degradê, fazendo o
  // grão parecer que cobria o mosaico inteiro em vez de só os ícones.
  const tileAppearance = { ...appearance, transparentBackground: true };

  // encostados, os azulejos dividem a linha da beira: cada um passa metade dela
  const lip = pattern.strokeEnabled && gap === 0 ? Math.max(0.5, pattern.strokeOutlineWidth * (tileSize / 420)) / 2 : 0;
  const tileClipId = `mosaic-tile-clip-${globalTileClipCounter++}`;
  const tileClipDefs = `<clipPath id="${tileClipId}"><rect x="${-lip}" y="${-lip}" width="${tileSize + lip * 2}" height="${tileSize + lip * 2}" /></clipPath>`;

  // sem emenda, metade do espaço fica em cada beira: repetido, ele fecha certo
  const edge = wrap ? gap / 2 : 0;
  const width = tilesX * tileSize + Math.max(0, tilesX - 1) * gap + edge * 2;
  const height = tilesY * tileSize + Math.max(0, tilesY - 1) * gap + edge * 2;
  // azulejo muito fino, repetido dezenas de vezes, travava a aba: aqui ele vai até 14
  const across = cells || Math.min(pattern.resolution, 14);
  // peça solta passa por cima do azulejo do lado
  // forma que a pessoa aumentou também: cortada na beira do bloco parecia defeito
  const far = formReach(shapes);
  const free = looseOn(pattern.loose) || far > 0;
  // sem emenda, a que sai por um lado entra pelo outro: os azulejos da beira
  // aparecem de novo do lado de fora (class "again"), cortados pela tela
  const ring = free && wrap ? Math.min(Math.max(tilesX, tilesY), Math.ceil((looseReach(pattern.loose) + far) / across)) : 0;
  // meia peça que sai por um lado aparece de novo do outro
  const step = tileSize + gap;
  const sides = (i, n) => [0, ...(i < ring ? [n] : []), ...(i >= n - ring ? [-n] : [])];
  const clip = free ? '' : ` clip-path="url(#${tileClipId})"`;
  let tilesMarkup = '';
  for (let r = 0; r < tilesY; r++) {
    for (let c = 0; c < tilesX; c++) {
      const slipX = offset === 'brick' && r % 2 === 1;
      const slipY = offset === 'drop' && c % 2 === 1;
      const x = edge + c * step + (slipX ? step / 2 : 0);
      const y = edge + r * step + (slipY ? step / 2 : 0);

      const gradientFactor = maskGrid ? densityCurve(maskGrid[r][c], densityMask.smoothness) : 1;
      const tileFillDensity = clamp01(scaleDensity(pattern.fillDensity, uniformDensity) * gradientFactor);
      let tileSvg = '';
      // desenho repetido que saísse vazio deixaria o mosaico inteiro vazio
      const tries = arrange === 'all' || !(tileFillDensity > 0) ? 1 : 24;
      for (let again = 0; again < tries && !tileSvg.includes('class="cell"'); again++) {
        const seed = hashStringToSeed(`${pattern.seed}-${mosaicSeed}-${keyOf(r, c)}${again ? `-${again}` : ''}`);
        const { grid, size } = buildIconGrid({
          seed,
          size: across,
          symmetry: pattern.symmetry,
          fillDensity: tileFillDensity,
          shapesAllowed: shapes,
          background: pattern.background,
          colors: pickSome(inks, tileColors, `c${mosaicSeed}-${r}-${c}`),
          subdivisionChance: pattern.subdivisionChance,
          detailGradient: pattern.detailGradient,
          appearance,
          customShapeDefs,
        });
        tileSvg = renderGridToSvg({
          grid,
          size,
          iconSize: tileSize,
          background: pattern.background,
          fillEnabled: pattern.fillEnabled,
          strokeEnabled: pattern.strokeEnabled,
          strokeColor: pattern.strokeColor,
          strokeWidth: pattern.strokeWidth,
          strokeOutlineWidth: pattern.strokeOutlineWidth,
          gradientFillEnabled: pattern.gradientFillEnabled,
          gradientFillAngle: pattern.gradientFillAngle,
          gradientStops: pattern.gradientStops,
          // grão NÃO entra aqui de propósito — um filtro feTurbulence por tile
          // (até 100+ tiles num mosaico grande) custaria caro e cada tile teria
          // um grão independente, com costura visível na fronteira entre eles.
          // É aplicado uma vez só, por cima do mosaico inteiro, mais abaixo.
          rotation: pattern.rotation,
          appearance: tileAppearance,
          customShapeDefs,
          loose: pattern.loose,
          bleed: gap === 0,
          looseAt: { id: hashStringToSeed(`l-${keyOf(r, c)}`), wrap, place: placeOf(arrange, r, c, tileSize, x, y, width, height) },
        });
      }
      const turn = turnOf(arrange, r, c, tileSize);
      const inner = stripSvgWrapper(tileSvg);
      const body = turn ? `<g transform="${turn}">${inner}</g>` : inner;
      const over = (list, slip, i, n) => (slip && i === n - 1 && !list.includes(-n) ? [...list, -n] : list);
      for (const dy of over(sides(r, tilesY), slipY, r, tilesY))
        for (const dx of over(sides(c, tilesX), slipX, c, tilesX))
          tilesMarkup += `<g${dx || dy ? ' class="again"' : ''} transform="translate(${x + dx * step}, ${y + dy * step})"${clip}>${body}</g>\n`;
    }
  }

  // mesma regra do Azulejo: silhueta preta sai sem fundo (em tema escuro ela
  // sumia); a invertida, desenhada na cor do tema, vai em cima da "tinta"
  const noBackground = pattern.transparentBg || (pattern.blackIcon && !pattern.invertColors);
  const bgFill = pattern.blackIcon ? appearance.inkColor : pattern.background;
  const bgRect = noBackground ? '' : `<rect width="${width}" height="${height}" fill="${bgFill}" />\n`;

  // grão aplicado UMA VEZ, por cima do mosaico inteiro (não por tile — ver
  // comentário acima) — só existe amarrado ao degradê interno, mesma regra
  // do Azulejo.
  const grainActive = pattern.gradientFillEnabled && pattern.grainEnabled;
  const grainFilterId = grainActive ? `mosaic-grain-${globalTileClipCounter++}` : null;
  const grainDefs = grainFilterId
    ? buildGrainFilterMarkup(grainFilterId, {
        intensity: pattern.grainIntensity,
        grainSize: pattern.grainSize,
        color: pattern.grainColor,
      })
    : '';
  const grainAttr = grainFilterId ? ` filter="url(#${grainFilterId})"` : '';

  const frameId = `${tileClipId}-all`;
  const framed = ring || offset !== 'none';
  const frameDefs = framed ? `<clipPath id="${frameId}"><rect width="${width}" height="${height}" /></clipPath>` : '';
  const tiles = framed ? `<g clip-path="url(#${frameId})">${tilesMarkup}</g>` : tilesMarkup;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}">
<defs>${tileClipDefs}${frameDefs}${grainDefs}</defs>
${bgRect}<g${grainAttr}>${tiles}</g></svg>`;
}

import { looseOn, looseTransform } from '../../core/loose.js';
import { createRng } from '../../core/seed.js';
import { pickWeighted, drawnColors } from '../../core/palette.js';
import { generateSymmetricGrid } from '../../core/symmetry.js';
import { nearestPaletteColor } from '../../core/imageSampling.js';
import { contrastRatio } from '../../core/color.js';
import { buildGrainFilterMarkup } from '../../core/textures.js';
import { SHAPES, LINE_JOIN } from './shapes.js';
import { LAYOUTS, layoutCells } from './layouts.js';
import { copiesOf, placed } from './blocks.js';
import { formDefs, oftenPool } from '../../core/shapeForm.js';

// monta os shapeDefs de ícones customizados (SVG colado ou imagem/máscara
// enviada) a partir da lista salva em state.customShapes — exportado (não só
// usado internamente pelo Azulejo) pra o módulo Mosaico poder desenhar os
// mesmos ícones customizados nos tiles, sem duplicar essa lógica.
export function buildCustomShapeDefs(customShapes) {
  const defs = {};
  for (const shape of customShapes) {
    if (shape.kind === 'vector') {
      const { minX, minY, width, height } = shape.viewBox;
      if (shape.paint === 'stroke') {
        // ícone de linha (raiz fill="none" stroke=…): a própria linha é a
        // forma. Pinta com a cor da célula; só contorno ligado = cor do contorno.
        const lineWidth = Number(shape.strokeWidth) > 0 ? Number(shape.strokeWidth) : 1;
        defs[shape.key] = {
          oriented: false,
          selfPainted: true,
          draw: (size, color, orientation, style) => {
            const fillOn = style?.fillEnabled ?? true;
            const ink = fillOn ? color : style?.strokeColor ?? color;
            return `<g fill="none" stroke="${ink}" stroke-width="${lineWidth}" stroke-linecap="round" stroke-linejoin="round" transform="scale(${size / width} ${size / height}) translate(${-minX} ${-minY})">${shape.innerMarkup}</g>`;
          },
        };
        continue;
      }
      defs[shape.key] = {
        oriented: false,
        // markup é um <g>, que não vale dentro de <clipPath> — o contorno
        // usa <mask> pra esse caso (ver drawCell)
        isGroup: true,
        draw: (size, color, orientation, style) => {
          const sx = size / width;
          const sy = size / height;
          const fillOn = style?.fillEnabled ?? true;
          const strokeOn = style?.strokeEnabled ?? false;
          const strokeColor = style?.strokeColor ?? color;
          const sw =
            style?.paintStrokeWidth != null
              ? Math.max(0.5, style.paintStrokeWidth) / Math.sqrt(sx * sy)
              : Math.max(1, size * (style?.strokeWidth ?? 0.22) * 0.4);
          const fillAttr = fillOn ? `fill="${color}"` : 'fill="none"';
          const strokeAttr = strokeOn ? `stroke="${strokeColor}" stroke-width="${sw}" ${LINE_JOIN}` : '';
          return `<g ${fillAttr} ${strokeAttr} transform="scale(${sx} ${sy}) translate(${-minX} ${-minY})">${shape.innerMarkup}</g>`;
        },
      };
      continue;
    }
    const maskId = `shape-mask-${shape.key.replace(':', '-')}`;
    defs[shape.key] = {
      oriented: false,
      maskId,
      maskDataUrl: shape.maskDataUrl,
      // imagem não tem contorno de verdade: desenha uma vez só, cheia; com o
      // preenchimento desligado sai na cor do contorno (antes saía duplicada)
      selfPainted: true,
      draw: (size, color, orientation, style) => {
        const ink = style?.fillEnabled === false ? style?.strokeColor ?? color : color;
        return `<rect x="0" y="0" width="${size}" height="${size}" fill="${ink}" mask="url(#${maskId})" />`;
      },
    };
  }
  return defs;
}

const OPPOSITE_CORNER = { tl: 'br', tr: 'bl', br: 'tl', bl: 'tr' };
const ALL_CORNERS = ['tl', 'tr', 'br', 'bl'];

// ids de <clipPath> precisam ser únicos na página INTEIRA, não só dentro de
// um <svg> — a página sempre tem vários ícones renderizados ao mesmo tempo
// (preview principal, variações, histórico, o fantasma do arrastar), e um
// contador que reiniciasse a cada chamada faria "cell-clip-0" de um ícone
// roubar o clip-path de "cell-clip-0" de outro ícone completamente diferente.
let globalClipCounter = 0;

// Famílias de forma por "anel" (distância ao centro do ícone), cíclicas para
// qualquer resolução — é o que dá intenção/ordem em vez de sorteio uniforme puro.
// Anéis 3 e 4 só existem em grades grandes (resolução ~8+) — qualquer forma
// que devesse aparecer em grades pequenas também precisa estar num anel 0-2.
const RING_FAMILIES = [
  ['dot', 'cross', 'diamond', 'disc', 'sparkle', 'burst', 'circle', 'asterisk', 'halftone', 'checker', 'clover', 'moon', 'drop'],
  ['triangle', 'quarterCircle', 'diamond', 'lens', 'prism', 'stripes', 'stairs', 'arch', 'waves', 'terrazzo', 'leafs', 'drop', 'scales', 'zigzag'],
  ['square', 'ring', 'quarterCircleInverse', 'cornerNotch', 'burst', 'twinPeaks', 'hourglass', 'checker', 'halftone', 'terrazzo', 'stripes', 'pills', 'leafs', 'moon', 'clover'],
  ['triangle', 'square', 'quarterCircle', 'cornerNotch', 'burst', 'asterisk', 'stripes', 'stairs', 'arch', 'waves', 'leafs', 'drop', 'scales', 'zigzag'],
  ['diagonalCross', 'bowtie', 'diamond', 'dot', 'prism', 'hourglass', 'checker', 'halftone', 'terrazzo', 'pills', 'clover', 'moon'],
];

function pickFamily(ring, shapesAllowed, ringsCollapse) {
  // grade 2x2: todas as células ficam a exatamente a mesma distância do
  // centro (não existe um índice de célula "central" de verdade), então TODA
  // célula sempre cai no anel 0 — filtrar pela família do anel 0 nesse caso
  // eliminaria silenciosamente qualquer forma permitida que não pertença a
  // ela (ex.: só "quadrado" e "disco" ativos gerava só disco, porque
  // "quadrado" só existe nas famílias dos anéis 2/3). Sem uma variedade real
  // de anéis pra justificar a curadoria por distância, usa a lista permitida
  // inteira direto.
  if (ringsCollapse) return shapesAllowed;
  const preferred = RING_FAMILIES[ring % RING_FAMILIES.length].filter((s) => shapesAllowed.includes(s));
  // ícones enviados pelo usuário não pertencem a nenhuma família de anel —
  // entram na roda de sorteio de todo anel pra terem chance de aparecer.
  const custom = shapesAllowed.filter((s) => s.startsWith('custom:'));
  const combined = [...preferred, ...custom];
  return combined.length ? combined : shapesAllowed;
}

function outwardCorner(r, c, center) {
  const vertical = r < center ? 't' : 'b';
  const horizontal = c < center ? 'l' : 'r';
  return vertical + horizontal;
}

export function invertHex(hex) {
  const n = parseInt(hex.slice(1), 16);
  const r = 255 - ((n >> 16) & 255);
  const g = 255 - ((n >> 8) & 255);
  const b = 255 - (n & 255);
  return `#${[r, g, b].map((v) => v.toString(16).padStart(2, '0')).join('')}`;
}

function luminanceThresholdFor(grid, fillDensity) {
  const flat = grid.flat().map((px) => px.luminance).sort((a, b) => a - b);
  const idx = Math.min(flat.length - 1, Math.floor(fillDensity * flat.length));
  return flat[idx];
}

// gradiente de densidade/tamanho: 0 = extremidade "vazia" do gradiente, 1 = extremidade
// "cheia". Direções lineares varrem a grade de ponta a ponta; radiais usam distância
// ao centro. Isso é independente do detailGradient acima (que só afeta subdivisão).
// Recebe o centro/contagem de cada eixo em separado (não um único "size") pra
// funcionar igual numa grade quadrada (centerRow===centerCol, gridRows===
// gridCols — dá exatamente a mesma conta de antes) ou numa retangular (ver
// buildIconGrid: composição do "quadro" de exportação não-quadrado).
function gradientFactorFor(r, c, centerRow, centerCol, gridRows, gridCols, densityGradient, gradientDirection) {
  const denomX = Math.max(1, gridCols - 1);
  const denomY = Math.max(1, gridRows - 1);
  const nx = c / denomX;
  const ny = r / denomY;

  if (densityGradient === 'radial') {
    const maxDist = Math.sqrt(centerRow * centerRow + centerCol * centerCol) || 1;
    const dist = Math.sqrt((r - centerRow) ** 2 + (c - centerCol) ** 2) / maxDist;
    return gradientDirection === 'edge-out' ? dist : 1 - dist;
  }

  switch (gradientDirection) {
    case 'right-to-left':
      return 1 - nx;
    case 'top-to-bottom':
      return ny;
    case 'bottom-to-top':
      return 1 - ny;
    case 'tl-to-br':
      return (nx + ny) / 2;
    case 'br-to-tl':
      return 1 - (nx + ny) / 2;
    case 'tr-to-bl':
      return (ny + (1 - nx)) / 2;
    case 'bl-to-tr':
      return 1 - (ny + (1 - nx)) / 2;
    case 'left-to-right':
    default:
      return nx;
  }
}

// gradiente de densidade de detalhe: 'edge' deixa a subdivisão mais provável
// perto da borda do ícone, 'center' o inverso, 'uniform' não varia por anel.
function detailMultiplierFor(ring, maxRing, detailGradient) {
  if (maxRing <= 0) return 1;
  const t = ring / maxRing;
  if (detailGradient === 'edge') return 0.4 + 1.6 * t;
  if (detailGradient === 'center') return 0.4 + 1.6 * (1 - t);
  return 1;
}

// Silhueta invertida = cor do fundo do tema sobre a "tinta". Tema escuro sobre
// preto não se lê: aí a peça é creme e o fundo, preto. Vale pro Azulejo e pro Mosaico.
export function invertedSilhouetteInk(background) {
  return '#000000';
}
function invertedSilhouetteShape(background) {
  const ratio = contrastRatio(background || '#000000', '#000000');
  return Number.isFinite(ratio) && ratio < 3 ? '#f1eec0' : background;
}

const DEFAULT_APPEARANCE = { transparentBackground: false, silhouette: false, invert: false, inkColor: '#000000' };

// Construção da grade (decide forma/orientação/cor de cada célula via RNG) e
// renderização em SVG (só desenha o que já foi decidido) são etapas separadas
// de propósito: o modo de edição manual (arrastar/girar blocos) precisa poder
// re-renderizar a mesma grade repetidas vezes sem re-sortear nada.
export function buildIconGrid({
  seed,
  size,
  cols,
  rows,
  symmetry,
  fillDensity,
  shapesAllowed,
  background,
  colors,
  subdivisionChance = 0,
  detailGradient = 'uniform',
  imageGuide = null,
  appearance = DEFAULT_APPEARANCE,
  customShapeDefs = {},
  densityGradient = 'none',
  gradientDirection = 'left-to-right',
  gradientStrength = 0.6,
  colorRules = true,
  // composição com plano (layouts.js); 'none' = cada casa sorteada
  layout = 'none',
  // quantas casas ganham uma cor atrás da forma, de 0 a 1
  backs = 0,
  // contraste mínimo da cor com o fundo: abaixo disso a forma parecia sumida
  seen = 1,
}) {
  // cols/rows (opcionais) permitem uma grade RETANGULAR — usada só pelo
  // "quadro" de exportação não-quadrado (ver buildFramedIconGrid mais
  // abaixo e updatePreviewFrame em grid-icons/index.js): em vez de repetir
  // (ladrilhar) o mesmo ícone quadrado pra preencher um formato 4:5/9:16/
  // 16:9 — o que sempre deixava uma "costura" visível entre repetições —
  // a composição inteira é gerada de uma vez só, do tamanho certo, sem
  // repetição nenhuma. Sem cols/rows (o caso de sempre, ícone 1:1), o
  // comportamento é EXATAMENTE o de antes: grade quadrada size×size, com
  // toda a simetria disponível.
  const gridCols = cols ?? size;
  const gridRows = rows ?? size;
  const isRect = gridCols !== gridRows;
  const rng = createRng(seed);
  const centerRow = (gridRows - 1) / 2;
  const centerCol = (gridCols - 1) / 2;
  const maxRing = Math.max(1, Math.floor((Math.max(gridRows, gridCols) - 1) / 2));
  // grade 2x2 (ver comentário em pickFamily): toda célula cai no anel 0,
  // não existe variedade de anel de verdade pra curar por família.
  const ringsCollapse = !isRect && Math.floor((size - 1) / 2) === 0;
  const shapeDefs = { ...SHAPES, ...customShapeDefs };
  const { silhouette, invert, inkColor } = { ...DEFAULT_APPEARANCE, ...appearance };
  // guia de imagem é amostrado numa grade QUADRADA (size×size) em outro
  // lugar — não se aplica à composição retangular do quadro de exportação
  // (o "quadro" pede uma imageGuide=null explícito pra isso).
  const luminanceThreshold = imageGuide ? luminanceThresholdFor(imageGuide.grid, fillDensity) : null;
  const useDensityGradient = densityGradient !== 'none' && !imageGuide;

  function outwardCorner(r, c) {
    const vertical = r < centerRow ? 't' : 'b';
    const horizontal = c < centerCol ? 'l' : 'r';
    return vertical + horizontal;
  }

  function ringFor(r, c) {
    return Math.floor(Math.max(Math.abs(r - centerRow), Math.abs(c - centerCol)));
  }

  // t=1 é a ponta "cheia" do gradiente, t=0 a ponta "vazia" (ver gradientFactorFor).
  // Interpola entre a densidade base (sem gradiente) e o extremo 0↔1 conforme a
  // intensidade escolhida — com intensidade máxima o próprio t vira a densidade,
  // então uma ponta fica praticamente sólida e a outra praticamente vazia.
  function effectiveDensityFor(r, c) {
    if (!useDensityGradient) return fillDensity;
    const t = gradientFactorFor(r, c, centerRow, centerCol, gridRows, gridCols, densityGradient, gradientDirection);
    return fillDensity + gradientStrength * (t - fillDensity);
  }

  function resolveCellColor(pickedColor) {
    if (silhouette) return invert ? invertedSilhouetteShape(background) : inkColor;
    return invert ? invertHex(pickedColor) : pickedColor;
  }

  function pickShapeAndOrientation(ring, r, c) {
    const family = oftenPool(pickFamily(ring, shapesAllowed, ringsCollapse));
    const shapeKey = family[Math.floor(rng() * family.length)];
    const shapeDef = shapeDefs[shapeKey];
    let orientation;
    if (shapeDef.oriented) {
      const outward = outwardCorner(r, c);
      const preferred = ring === 0 ? OPPOSITE_CORNER[outward] : outward;
      orientation = rng() < 0.75 ? preferred : ALL_CORNERS[Math.floor(rng() * ALL_CORNERS.length)];
    }
    return { shapeKey, orientation };
  }

  // --- regras de cor (colorRules) ---------------------------------------
  // Duas regras leves em cima do sorteio ponderado, pra composição sair
  // menos "aleatória": (a) evitar a mesma cor em vizinho ortogonal já
  // pintado; (b) evitar cor quase invisível contra o fundo. As duas SÓ
  // re-sorteiam com o MESMO rng da geração (nunca Math.random), com um
  // número limitado de tentativas e aceitando o resultado se todas falharem
  // — então mesma seed + parâmetros → mesma saída, sempre. Também rodam
  // sobre a cor CRUA sorteada, antes de resolveCellColor (silhueta/inverter):
  // a silhueta ignora a cor, mas se o número de chamadas ao rng dependesse
  // de silhueta estar ligada ou não, ligar "ícone preto" mudaria a
  // ESTRUTURA do ícone (formas/vazios), não só a cor — e não deve.
  //
  // Vizinhos: só o que já foi pintado NESTA geração até aqui, guardado por
  // "r,c" — com simetria, cellFactory só roda na região-semente (varredura
  // em ordem de linha), então o vizinho de cima/da esquerda já existe e o
  // de baixo/da direita ainda não; as cópias espelhadas/giradas são
  // derivadas depois (symmetry.js) e não entram aqui de propósito — a
  // regra nunca pode "ver" uma cópia, senão a região-semente dependeria do
  // próprio reflexo e a replicação quebraria. Efeito colateral aceito: na
  // linha do eixo de espelho as duas cópias encostadas têm a mesma cor.
  // Célula subdividida não tem "uma cor" — não é registrada; suas
  // sub-células checam entre si (irmãs ortogonais já pintadas) e contra os
  // vizinhos de nível de cima da célula-mãe.
  const paintedColors = new Map();
  const { drawn: every, now } = drawnColors(colors);
  const shown = new Map(colors.flatMap((e) => [e.was || e, ...(e.more || [])].map((d) => [d.color, e.color])));
  const clear = (color, on) => !(contrastRatio(color, on || background) < seen);
  const good = seen > 1 && !silhouette ? every.filter((e) => clear(shown.get(e.color) ?? e.color, e.on && !e.was ? e.on : background)) : every;
  // pedido alto demais pra paleta: ficam as duas que mais aparecem no fundo
  const ratioOf = (e) => contrastRatio(shown.get(e.color) ?? e.color, e.on && !e.was ? e.on : background) || 0;
  const best = seen > 1.8 && every.length > 2 ? [...every].sort((a, b) => ratioOf(b) - ratioOf(a)).slice(0, 2) : every;
  const drawn = good.length > 1 ? good : best;
  const groundOf = new Map(drawn.map((entry) => [entry.color, entry.on || background]));
  const distinctPaletteColors = new Set(drawn.map((entry) => entry.color)).size;
  const paletteContrast = drawn.map((entry) => contrastRatio(entry.color, entry.on || background));
  const bestPaletteContrast = paletteContrast.reduce((best, ratio) => (Number.isNaN(ratio) ? best : Math.max(best, ratio)), 0);
  const NEIGHBOR_RETRIES = 3;
  const MIN_CONTRAST = 1.4;
  const ORTHO = [
    [-1, 0],
    [1, 0],
    [0, -1],
    [0, 1],
  ];
  const SUB_NEIGHBORS = { tl: ['tr', 'bl'], tr: ['tl', 'br'], br: ['tr', 'bl'], bl: ['tl', 'br'] };

  function neighborRawColors(r, c, siblingColors) {
    const found = new Set(siblingColors || []);
    for (const [dr, dc] of ORTHO) {
      const color = paintedColors.get(`${r + dr},${c + dc}`);
      if (color != null) found.add(color);
    }
    return found;
  }

  // sorteio cru (sem resolveCellColor) já passado pelas regras. siblingColors:
  // cores cruas das sub-células irmãs ortogonais já pintadas (caso subdividido).
  function pickRawColor(r, c, siblingColors) {
    let picked = pickWeighted(rng, drawn);
    if (!colorRules) return picked;

    if (distinctPaletteColors >= 3) {
      const taken = neighborRawColors(r, c, siblingColors);
      for (let attempt = 0; attempt < NEIGHBOR_RETRIES && taken.has(picked); attempt++) {
        picked = pickWeighted(rng, drawn);
      }
    }

    // (b) contraste: 1 re-sorteio se a cor mal se destaca do fundo E existe
    // alternativa melhor na paleta (se TODA a paleta é apagada contra o
    // fundo, re-sortear não resolve nada — só gastaria rng à toa).
    const ratio = contrastRatio(picked, groundOf.get(picked) || background);
    if (!Number.isNaN(ratio) && ratio < MIN_CONTRAST && bestPaletteContrast > ratio) {
      picked = pickWeighted(rng, drawn);
    }
    return picked;
  }

  // Devolve { color, raw }: color é o que vai pra célula (já resolvido por
  // silhueta/inverter), raw a cor da paleta de fato sorteada (o que as
  // regras de vizinhança comparam). `record` grava a raw como "pintada" em
  // (r,c) — só pra célula de nível de cima com forma única.
  function pickColorFor(r, c, { record = true, siblingColors = null } = {}) {
    // modo imagem-guia: cor vem da imagem, sem sorteio nem regras
    const raw = imageGuide ? nearestPaletteColor(imageGuide.grid[r][c], colors) : pickRawColor(r, c, siblingColors);
    if (record) paintedColors.set(`${r},${c}`, raw);
    return { color: resolveCellColor(imageGuide ? raw : now(raw)), raw };
  }

  function isFilled(r, c) {
    if (shapesAllowed.length === 0) return false;
    if (imageGuide) return imageGuide.grid[r][c].luminance <= luminanceThreshold;
    const density = Math.max(0, Math.min(1, effectiveDensityFor(r, c)));
    return rng() <= density;
  }

  // a cor de trás tem sorteio próprio: ligar não troca as formas de lugar
  const backRng = backs > 0 && !silhouette ? createRng((seed ^ 0x5bd1e995) >>> 0) : null;
  function cellFactory(r, c) {
    const cell = rawCell(r, c);
    if (!backRng || cell.shape === 'blank' || backRng() > backs) return cell;
    const fronts = cell.subCells ? Object.values(cell.subCells).map((v) => v.color).filter(Boolean) : [cell.color];
    const pool = [...new Set(colors.map((e) => (invert ? invertHex(e.color) : e.color)))].filter((v) => fronts.every((q) => contrastRatio(v, q) >= 1.35));
    return pool.length ? { ...cell, under: pool[Math.floor(backRng() * pool.length)] } : cell;
  }

  function rawCell(r, c) {
    if (!isFilled(r, c)) return { shape: 'blank' };

    const ring = ringFor(r, c);
    const effectiveSubdivision = subdivisionChance * detailMultiplierFor(ring, maxRing, detailGradient);

    if (effectiveSubdivision > 0 && rng() < effectiveSubdivision) {
      const subCells = {};
      const subRaw = {};
      for (const corner of ALL_CORNERS) {
        if (rng() > fillDensity) {
          subCells[corner] = { shape: 'blank' };
          continue;
        }
        const { shapeKey, orientation } = pickShapeAndOrientation(ring, r, c);
        const siblingColors = SUB_NEIGHBORS[corner].map((k) => subRaw[k]).filter((v) => v != null);
        const { color, raw } = pickColorFor(r, c, { record: false, siblingColors });
        subRaw[corner] = raw;
        subCells[corner] = { shape: shapeKey, orientation, color };
      }
      return { shape: 'subdivided', subCells };
    }

    const { shapeKey, orientation } = pickShapeAndOrientation(ring, r, c);
    return { shape: shapeKey, orientation, color: pickColorFor(r, c).color };
  }

  let grid;
  const planned = LAYOUTS[layout] && !imageGuide && shapesAllowed.length > 0;
  if (planned) {
    const all = [...new Set(colors.map((e) => e.color))];
    const inks = all.filter((c) => clear(c));
    const at = layoutCells(layout, { seed, rows: gridRows, cols: gridCols, shapes: shapesAllowed, defs: shapeDefs, inks: inks.length > 1 ? inks : all, background });
    const paint = (cell) => {
      if (cell.subCells) return { ...cell, subCells: Object.fromEntries(Object.entries(cell.subCells).map(([k, v]) => [k, paint(v)])) };
      const next = { ...cell };
      if (cell.color) next.color = resolveCellColor(cell.color);
      if (cell.under) next.under = invert ? invertHex(cell.under) : cell.under;
      if (silhouette) delete next.under;
      return next;
    };
    const one = (r, c) => {
      if (!isFilled(r, c)) return { shape: 'blank' };
      const cell = paint(at(r, c));
      if (cell.shape === 'blank' || cell.subCells || !(rng() < subdivisionChance * detailMultiplierFor(ringFor(r, c), maxRing, detailGradient))) return cell;
      const { under, ...piece } = cell;
      return { shape: 'subdivided', subCells: Object.fromEntries(ALL_CORNERS.map((k) => [k, { ...piece }])), ...(under ? { under } : {}) };
    };
    grid = Array.from({ length: gridRows }, () => new Array(gridCols));
    for (let r = 0; r < gridRows; r++)
      for (let c = 0; c < gridCols; c++) {
        if (grid[r][c]) continue;
        const cell = one(r, c);
        if (isRect || symmetry === 'none') grid[r][c] = cell;
        else for (const p of copiesOf(r, c, size, symmetry).reverse()) grid[p.r][p.c] = p.turn || p.flip ? placed(cell, p) : cell;
      }
  } else if (isRect) {
    // grade retangular: sem simetria (espelhar/girar um recorte não-
    // quadrado em torno de um centro comum não tem uma definição única) —
    // cada célula é gerada direto, mas com as MESMAS regras de forma/cor/
    // densidade/anel de sempre, então continua parecendo a mesma
    // "família" visual do ícone quadrado, só que como uma composição
    // própria do tamanho certo.
    grid = Array.from({ length: gridRows }, (_, r) => Array.from({ length: gridCols }, (_, c) => cellFactory(r, c)));
  } else {
    grid = generateSymmetricGrid({ size, symmetry, cellFactory });

    // caso extremo: espelho-total/rotacional com resolução 2 ou 3 tem só 1
    // célula-semente (o resto da grade INTEIRA é cópia dela — ver symmetry.js/
    // remapCell) — cor incluída, não só forma, deixando o ícone de uma cor só.
    // Resoluções maiores têm várias células-semente diferentes se misturando,
    // então não sofrem disso; por isso a correção mira só esse caso (h===1),
    // sem mudar o comportamento geral de simetria (que intencionalmente também
    // espelha cor, não só forma, nas demais resoluções).
    const isDegenerateSeedSymmetry =
      (symmetry === 'mirror-full' || symmetry === 'rotational') && Math.floor(size / 2) === 1;
    if (isDegenerateSeedSymmetry) {
      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          if (r === 0 && c === 0) continue; // célula-semente original, mantém
          const cell = grid[r][c];
          if (cell.shape !== 'blank' && cell.shape !== 'subdivided') {
            grid[r][c] = { ...cell, color: pickColorFor(r, c).color };
          }
        }
      }
    }
  }

  return { grid, size, cols: gridCols, rows: gridRows };
}

// tamanho de ícone "de referência" pro traço em px fazer sentido como valor
// absoluto (ver strokeOutlineWidth abaixo) — é o ICON_SIZE do preview
// principal em index.js; miniaturas (variações/histórico, menores) escalam
// o traço proporcionalmente a essa referência, não à resolução da grade.
const OUTLINE_REFERENCE_ICON_SIZE = 420;

// Segunda etapa: só desenha uma grade já decidida (vinda de buildIconGrid, ou
// editada manualmente depois) — nenhum sorteio acontece aqui.
export function renderGridToSvg({
  grid,
  size,
  cols,
  rows,
  iconSize,
  background,
  fillEnabled = true,
  strokeEnabled = false,
  strokeColor = '#000000',
  strokeWidth = 0.22,
  strokeOutlineWidth = 2,
  gradientFillEnabled = false,
  gradientFillAngle = 45,
  gradientStops = [
    { position: 0, color: '#c1502e' },
    { position: 1, color: '#e0a458' },
  ],
  grainEnabled = false,
  grainIntensity = 0.3,
  grainSize = 0.5,
  grainColor = '#000000',
  rotation = 0,
  appearance = DEFAULT_APPEARANCE,
  customShapeDefs = {},
  // peças soltas (core/loose.js); looseAt: onde este desenho fica num maior
  loose = null,
  looseAt = null,
  // desenho que se repete (Mosaico): a linha da beira fica metade pra cada lado
  bleed = false,
  seed = 0,
}) {
  // cellSize sempre vem do par (size, iconSize) — a referência "quadrada"
  // de sempre (ex.: 420/resolução) — mesmo quando a grade de verdade
  // (gridCols×gridRows) é retangular (quadro de exportação não-quadrado):
  // é o que faz uma célula ocupar o MESMO tamanho físico em ambos os
  // casos, em vez de esticar/encolher célula ao mudar de formato.
  const cellSize = iconSize / size;
  const gridCols = cols ?? size;
  const gridRows = rows ?? size;
  const iconWidth = gridCols * cellSize;
  const iconHeight = gridRows * cellSize;
  const style = { fillEnabled, strokeEnabled, strokeColor, strokeWidth };
  // traço decorativo (contorno): px "de referência" pra uma célula de
  // primeiro nível (não varia com a resolução — 2x2 e 10x10 têm células de
  // tamanhos bem diferentes, mas o contorno deve parecer igual). Escalado
  // pela referência de tamanho do ÍCONE pra miniaturas menores (variações/
  // histórico) mostrarem o traço proporcionalmente mais fino, não gigante.
  const outlineWidthPx = Math.max(0.5, strokeOutlineWidth * (iconSize / OUTLINE_REFERENCE_ICON_SIZE));
  const shapeDefs = formDefs({ ...SHAPES, ...customShapeDefs });
  const { transparentBackground, silhouette, invert, inkColor } = { ...DEFAULT_APPEARANCE, ...appearance };

  // degradê interno: UMA receita só (lista de stops posição+cor, editada
  // livremente pela pessoa — tipo o editor de degradê do Photoshop), a MESMA
  // aplicada em toda forma preenchida. gradientUnits é objectBoundingBox por
  // padrão, então a mesma receita se ajusta à caixa de cada forma sozinha —
  // só precisa de UM <linearGradient> compartilhado, não um por célula/cor.
  const sharedGradientId = gradientFillEnabled ? `grad-fill-${globalClipCounter++}` : null;
  const gradientDefMarkup = sharedGradientId
    ? `<linearGradient id="${sharedGradientId}" gradientTransform="rotate(${gradientFillAngle} 0.5 0.5)">${[...gradientStops]
        .sort((a, b) => a.position - b.position)
        .map((stop) => `<stop offset="${stop.position}" stop-color="${stop.color}" />`)
        .join('')}</linearGradient>`
    : '';

  // grão só existe amarrado ao degradê interno (decisão do usuário) — mesmo
  // que o mecanismo (filtro SVG) funcionasse igual sobre fill sólido.
  const grainActive = gradientFillEnabled && grainEnabled;

  const free = looseOn(loose);
  const place = looseAt?.place || ((x, y) => [x / iconWidth, y / iconHeight]);
  let pieceId = (looseAt?.id ?? seed) >>> 4;
  function drawCell(cell, x, y, cellBoxSize, ox = 0, oy = 0) {
    if (cell.shape === 'blank') return '';
    if (cell.shape === 'subdivided') {
      const half = cellBoxSize / 2;
      const positions = { tl: [0, 0], tr: [half, 0], bl: [0, half], br: [half, half] };
      const inner = Object.entries(cell.subCells)
        .map(([corner, subCell]) => drawCell(subCell, positions[corner][0], positions[corner][1], half, ox + x, oy + y))
        .join('');
      return wrapCellGroup(inner, x, y, cellBoxSize, cell.manualRotation, cell.manualFlip);
    }
    const shapeDef = shapeDefs[cell.shape];
    // forma que sumiu (ícone enviado removido, grade editada antiga): célula vazia
    if (!shapeDef) return '';
    const paintStyle = { ...style, gradientFillId: sharedGradientId };
    // contorno inteiro, com a linha no meio da borda: vizinhas dividem a mesma linha
    let inner = shapeDef.draw(cellBoxSize, cell.color, cell.orientation, style.strokeEnabled && !shapeDef.selfPainted ? { ...paintStyle, paintStrokeWidth: outlineWidthPx } : paintStyle);
    if (free) {
      const [px, py] = place(ox + x + cellBoxSize / 2, oy + y + cellBoxSize / 2);
      const move = looseTransform(loose, { x: px, y: py, id: pieceId++, s: cellBoxSize, wrap: looseAt?.wrap });
      if (!move) return '';
      inner = `<g class="loose" transform="${move}">${inner}</g>`;
    }
    const wrapped = `<g class="cell" data-shape="${cell.shape}" data-s="${cellBoxSize}"${style.strokeEnabled ? ` data-line="${outlineWidthPx}"` : ''}>${inner}</g>`;
    return wrapCellGroup(wrapped, x, y, cellBoxSize, cell.manualRotation, cell.manualFlip);
  }

  // edição manual (arrastar/girar um bloco) gira só aquele bloco inteiro em
  // torno do próprio centro, independente da rotação global do ícone.
  function wrapCellGroup(inner, x, y, cellBoxSize, manualRotation, manualFlip) {
    const rotateAttr = manualRotation ? ` rotate(${manualRotation} ${cellBoxSize / 2} ${cellBoxSize / 2})` : '';
    const flipAttr = manualFlip ? ` translate(${cellBoxSize} 0) scale(-1 1)` : '';
    return `<g transform="translate(${x}, ${y})${rotateAttr}${flipAttr}">${inner}</g>\n`;
  }

  // as cores de trás vão todas antes: assim nenhuma cobre a linha da vizinha
  // e cada uma passa um fio por baixo da próxima, senão aparece uma fresta entre elas
  const underOf = (cell, x, y, s, right, down) => {
    let out = cell.under && !silhouette ? `<rect class="under" x="${x}" y="${y}" width="${s + (right ? 0.4 : 0)}" height="${s + (down ? 0.4 : 0)}" fill="${cell.under}" />\n` : '';
    if (cell.subCells) {
      const half = s / 2;
      for (const [k, [dx, dy]] of Object.entries({ tl: [0, 0], tr: [half, 0], bl: [0, half], br: [half, half] })) if (cell.subCells[k]) out += underOf(cell.subCells[k], x + dx, y + dy, half);
    }
    return out;
  };
  let cellsMarkup = '';
  for (let r = 0; r < gridRows; r++) for (let c = 0; c < gridCols; c++) cellsMarkup += underOf(grid[r][c], c * cellSize, r * cellSize, cellSize, grid[r][c + 1]?.under, grid[r + 1]?.[c]?.under);
  for (let r = 0; r < gridRows; r++) {
    for (let c = 0; c < gridCols; c++) {
      cellsMarkup += drawCell(grid[r][c], c * cellSize, r * cellSize, cellSize);
    }
  }

  const bgColor = silhouette ? (invert ? inkColor : background) : invert ? invertHex(background) : background;
  const backgroundMarkup = transparentBackground
    ? ''
    : `<g id="background"><rect width="${iconWidth}" height="${iconHeight}" fill="${bgColor}" /></g>\n  `;

  // rotação (0/90/180/270°) só se aplica de verdade numa grade QUADRADA —
  // numa retangular, girar 90/270 trocaria largura por altura e o
  // conteúdo vazaria pra fora do viewBox fixo. O quadro de exportação
  // não-quadrado sempre chama esta função com rotation=0 por causa disso
  // (ver buildFramedIconSvg em grid-icons/index.js); o ícone 1:1 normal
  // continua girando livremente, sem mudança nenhuma aqui.
  const rotationAttr = rotation ? ` transform="rotate(${rotation} ${iconWidth / 2} ${iconHeight / 2})"` : '';

  // máscaras dos ícones customizados: um único <mask> por ícone enviado,
  // reaproveitado por todas as células que o usam (maskContentUnits em
  // objectBoundingBox faz o mesmo <image> caber em qualquer tamanho de célula).
  const customMasksMarkup = Object.values(customShapeDefs)
    .filter((def) => def.maskDataUrl)
    .map(
      (def) =>
        `<mask id="${def.maskId}" maskContentUnits="objectBoundingBox"><image href="${def.maskDataUrl}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" /></mask>`
    )
    .join('\n');
  const grainFilterId = grainActive ? `grain-${globalClipCounter++}` : null;
  const grainDefsMarkup = grainFilterId
    ? buildGrainFilterMarkup(grainFilterId, { intensity: grainIntensity, grainSize, color: grainColor })
    : '';
  const allDefsMarkup = customMasksMarkup + gradientDefMarkup + grainDefsMarkup;
  const defsMarkup = allDefsMarkup ? `<defs>\n${allDefsMarkup}</defs>\n  ` : '';
  // a linha da beira não sai cortada: a peça encolhe meia linha de cada lado
  const lip = style.strokeEnabled && !bleed ? outlineWidthPx : 0;
  const fit = lip ? ` transform="translate(${lip / 2} ${lip / 2}) scale(${(iconWidth - lip) / iconWidth} ${(iconHeight - lip) / iconHeight})"` : '';
  const iconFilterAttr = grainFilterId ? ` filter="url(#${grainFilterId})"` : '';

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${iconWidth} ${iconHeight}" width="${iconWidth}" height="${iconHeight}">
  <g${rotationAttr}>
  ${defsMarkup}${backgroundMarkup}<g id="icon"${iconFilterAttr}>
${fit ? `<g${fit}>\n${cellsMarkup}</g>\n` : cellsMarkup}  </g>
  </g>
</svg>`;
}

export function generateIcon(params) {
  const { grid, size, cols, rows } = buildIconGrid(params);
  return renderGridToSvg({ ...params, grid, size, cols, rows });
}

// gera a composição INTEIRA do "quadro" de exportação não-quadrado numa
// passada só — sem repetir/ladrilhar o ícone 1:1 (isso deixava uma
// "costura" visível a cada repetição, e cortava formas ao meio na borda
// do quadro sempre que a proporção não batia com um múltiplo exato do
// ícone). Em vez disso, a MESMA grade é só esticada em colunas ou linhas
// (o eixo que cresce pra alcançar a proporção pedida) — a resolução, o
// tamanho de célula e todas as regras de forma/cor/densidade continuam
// as mesmas de sempre, só aparece mais grade (mais colunas numa
// paisagem, mais linhas num retrato), como se o próprio padrão
// continuasse. Sem guia de imagem (amostrada só em grade quadrada) e sem
// rotação global (giraria o retângulo pra fora do próprio viewBox) — as
// duas coisas continuam funcionando normalmente no ícone 1:1 em si.
// colunas/linhas da composição — exportada separada da função de baixo
// porque quem monta o preview (grid-icons/index.js) precisa saber a
// proporção REAL que vai sair (cols/rows) ANTES de decidir o tamanho da
// caixa do preview. A proporção pedida (ex.: 4:5 exato) quase nunca cai
// num número inteiro de colunas/linhas — arredondar pra cima/baixo aqui é
// o que garante células sempre INTEIRAS, mas isso desvia um pouco da
// proporção nominal (0.8 vira, por ex., 0.75). Se a caixa do preview
// fosse dimensionada pela proporção NOMINAL em vez da REAL (cols/rows), a
// composição saía cortada de um lado ou sobrando vazio do outro — daí a
// caixa do preview tem que sempre seguir esta conta, não o rótulo do
// formato.
export function framedGridDims(size, ratio) {
  const cols = ratio >= 1 ? Math.max(1, Math.round(size * ratio)) : size;
  const rows = ratio >= 1 ? size : Math.max(1, Math.round(size / ratio));
  return { cols, rows };
}

export function generateFramedIcon(params, ratio) {
  const { cols, rows } = framedGridDims(params.size, ratio);
  const { grid } = buildIconGrid({ ...params, cols, rows, imageGuide: null });
  return renderGridToSvg({ ...params, grid, cols, rows, rotation: 0 });
}


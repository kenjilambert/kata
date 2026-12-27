// Desenho PURO do modo Som — só matemática + chamadas de Canvas 2D num
// contexto que recebe de fora. Não toca em `document`/`window` de propósito:
// é importado tanto pelo engine.js (fallback na main thread) quanto pelo
// render.worker.js (Web Worker + OffscreenCanvas) — a MESMA função desenha
// nos dois caminhos.
//
// MESMA lógica de desenho do Espelho (video-tiles) — forma fixa por célula,
// tamanho/cor reagindo a um valor 0-1 por célula — só que a fonte do valor
// por célula não é luminância de um quadro de vídeo — é a MAGNITUDE de uma
// faixa de frequência do áudio (Web Audio API AnalyserNode), que chega aqui
// já amostrada e suavizada (`levels`, ver engine.js).
//
// NÃO é um espectrograma rolando o histórico (1ª versão, corrigida) — é um
// espectrômetro PARADO, tipo equalizador de rádio/hi-fi: cada banda de
// frequência tem uma posição FIXA na grade (uma "barra"), e só a ALTURA
// dessa barra reage ao som agora, subindo/descendo no lugar — igual a
// qualquer visualizador de áudio clássico.
import { finishOn } from '../../core/finish.js';
import { createRng } from '../../core/seed.js';
import { nearestPaletteColor } from '../../core/imageSampling.js';
import { drawVideoShape, fitGrid, VIDEO_SHAPES } from '../video-tiles/shapes.js';

export const GIF_MAX_DIM = 360;
export const GIF_FPS = 12;
export const GIF_MAX_SECONDS = 8;
export const OUTPUT_MAX_DIM = 900;

// teto de quadros/s do próprio DESENHO (não da análise de áudio, que
// acompanha o hardware) — rAF livre roda a 60fps sem necessidade nenhuma
// pra esse efeito (o ouvido/olho não percebe diferença acima disso), e
// cada quadro a menos é uma grade cols×rows inteira a menos pra redesenhar.
export const RENDER_MIN_DT = 1000 / 30;

// teto/piso do lado maior do canvas de saída no formato "Tela cheia" (ver
// gradient-tiles/draw.js, mesma função) — a caixa medida na tela pode ser
// bem maior ou menor que OUTPUT_MAX_DIM, mas sem deixar o canvas virar
// gigante (custo de redesenhar cresce com a área) nem minúsculo demais.
export function clampOutputDim(requested) {
  if (!requested) return OUTPUT_MAX_DIM;
  return Math.max(480, Math.min(1400, Math.round(requested)));
}

export function computeOutputSize(cols, rows, maxDim) {
  if (cols >= rows) {
    return { width: maxDim, height: Math.max(1, Math.round((maxDim * rows) / cols)) };
  }
  return { width: Math.max(1, Math.round((maxDim * cols) / rows)), height: maxDim };
}

function hexToRgb(hex) {
  const n = parseInt(hex.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

// idêntica à do Espelho (video-tiles) — duplicada de propósito, não
// importada: cada motor é autocontido (mesma convenção já usada entre
// Espelho/Gradiente), evita um acoplamento cruzado só por causa de uma
// função pequena.
function interpolateGradient(t, colors) {
  if (!colors.length) return '#000000';
  if (colors.length === 1) return colors[0].color;
  const clamped = Math.min(1, Math.max(0, t));
  const scaled = clamped * (colors.length - 1);
  const i = Math.min(colors.length - 2, Math.floor(scaled));
  const frac = scaled - i;
  const [r1, g1, b1] = hexToRgb(colors[i].color);
  const [r2, g2, b2] = hexToRgb(colors[i + 1].color);
  const r = Math.round(r1 + (r2 - r1) * frac);
  const g = Math.round(g1 + (g2 - g1) * frac);
  const b = Math.round(b1 + (b2 - b1) * frac);
  return `rgb(${r}, ${g}, ${b})`;
}

const CORNERS = ['tl', 'tr', 'br', 'bl'];

// idêntico em espírito ao remapSampleCoord do Espelho (video-tiles/draw.js)
// — só mirror-h/mirror-full aqui (sem 'rotational': um eixo é frequência e
// o outro é altura da barra, então girar 90° trocaria banda por altura, o
// que não faz sentido nenhum pro efeito). "mirror-h" aqui é o clássico
// visualizador simétrico (grave no centro, agudo pras 2 pontas, ou o
// inverso) — espelha de onde vem a ALTURA da barra, não a forma/orientação
// da célula (essas continuam fixas, ver rebuildCellShapesIfNeeded).
function remapGridCoord(r, c, cols, rows, symmetry) {
  if (symmetry === 'none') return [r, c];
  const hc = Math.floor(cols / 2);
  const hr = Math.floor(rows / 2);
  if (symmetry === 'mirror-h') return [r, c < hc ? c : cols - 1 - c];
  if (symmetry === 'mirror-full') return [r < hr ? r : rows - 1 - r, c < hc ? c : cols - 1 - c];
  return [r, c];
}

// qual eixo a simetria dobra: mirror-h dobra as colunas, mirror-full dobra
// colunas e linhas. Se dobra o eixo das bandas, só metade das barras
// aparece; se dobra o da altura, a barra só tem metade das células.
function bandAxisMirrored(options) {
  if (options.symmetry === 'none') return false;
  return options.barsAxis === 'vertical' || options.symmetry === 'mirror-full';
}
function heightAxisMirrored(options) {
  if (options.symmetry === 'none') return false;
  return options.barsAxis === 'horizontal' || options.symmetry === 'mirror-full';
}

// número de barras (bandas) e de células por barra, conforme o eixo — o
// engine usa o mesmo pra dimensionar `levels`. Com o eixo dobrado conta só
// a metade visível: assim o espectro inteiro cabe nela (antes metade das
// bandas, os agudos, nunca aparecia) e a barra enche no mesmo nível.
export function bandCount(options) {
  const n = options.barsAxis === 'vertical' ? options.cols : options.rows;
  return bandAxisMirrored(options) ? Math.ceil(n / 2) : n;
}
export function heightCount(options) {
  const n = options.barsAxis === 'vertical' ? options.rows : options.cols;
  return heightAxisMirrored(options) ? Math.ceil(n / 2) : n;
}

// Como o som vira desenho. 'bars' é o equalizador de sempre.
export const LOOKS = ['bars', 'middle', 'line', 'circle', 'rings', 'scatter'];
export const FEEL = { look: 'bars', rise: 0.6, fall: 0.12, floor: 0, gap: 0, thick: 0.18, hole: 0.18, spin: 0, block: 3, minSize: 0, jitter: 0, empty: 0, contrast: 1 };
const dice = (i, salt) => {
  let h = Math.imul(i + 1, 0x9e3779b1) ^ Math.imul(salt + 7, 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  return ((h ^ (h >>> 13)) >>> 0) / 4294967296;
};
// separa mais o que toca do que está quieto
const punch = (v, cut) => Math.min(1, Math.max(0, (v - cut) / (0.72 - cut)));
// o quanto a casa acende, de 0 a 1. `at` é onde ela está: b = que barra (0..1),
// h = altura nela (0..1), x e y a partir do centro em meios lados
export function lookAt(o, at, level) {
  const inside = (h, lv) => (h < lv ? Math.max(0, 1 - (h / Math.max(lv, 1e-6)) * o.colorResponse) : 0);
  if (o.look === 'middle') return inside(Math.abs(at.h - 0.5) * 2, level(at.b));
  if (o.look === 'line') return Math.max(0, 1 - Math.abs(at.h - level(at.b) * 0.96) / Math.max(0.01, o.thick));
  // sorteado: blocos de casas, cada um preso num pedaço do som
  if (o.look === 'scatter') return punch(level(dice(at.block, 17)), 0.12);
  const r = Math.hypot(at.x, at.y);
  if (o.look === 'rings') return punch(level(Math.min(0.999, r / 1.35)), 0.1);
  // círculo: as barras saem do meio, os dois lados iguais
  if (r < o.hole) return 0;
  const a = Math.abs((((Math.atan2(at.x, -at.y) / Math.PI + (o.spin / 180) + 1) % 2) + 2) % 2 - 1);
  return inside((r - o.hole) / Math.max(0.05, 1.12 - o.hole), level(Math.min(0.999, a)));
}

// "pintor": guarda o cache de formas por célula e expõe paint(). É um
// objeto (não uma função solta) por causa desse cache — quem desenha
// (runtime.js) cria UM pintor e chama paint() a cada quadro.
export function createSoundPainter() {
  let cellAssignments = null;
  let cellAssignmentsKey = '';

  function rebuildCellShapesIfNeeded(options) {
    const pool = options.shapesAllowed.length ? options.shapesAllowed : VIDEO_SHAPES;
    const key = `${options.cols}x${options.rows}|${options.seed}|${pool.join(',')}`;
    if (cellAssignments && cellAssignmentsKey === key) return;
    const rng = createRng(options.seed);
    cellAssignmentsKey = key;
    cellAssignments = Array.from({ length: options.cols * options.rows }, () => ({
      shapeKey: pool[Math.floor(rng() * pool.length)],
      orientation: CORNERS[Math.floor(rng() * CORNERS.length)],
    }));
  }

  // desenha UM quadro inteiro em `ctx` (outW×outH px). `levels` = nível
  // ATUAL (0-1, já suavizado) de cada barra, na ordem das bandas.
  function paint(ctx, outW, outH, options, levels) {
    const { cols, rows } = options;

    // rastro/eco: em vez de apagar o quadro anterior por completo, cobre
    // com o fundo em opacidade parcial — o que sobrar "por baixo" só desbota
    // aos poucos. trail=0 mantém a limpeza total de sempre.
    ctx.globalAlpha = 1 - Math.min(0.95, Math.max(0, options.trail));
    ctx.fillStyle = options.background;
    // sem fundo, o rastro some pela transparência em vez de pela cor
    if (options.clear) ctx.globalCompositeOperation = 'destination-out';
    ctx.fillRect(0, 0, outW, outH);
    if (options.clear) ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;

    const { cell: cellSize, x: offX, y: offY } = fitGrid(outW, outH, cols, rows);
    const hCount = heightCount(options);
    const vertical = options.barsAxis === 'vertical';
    const heightMirrored = heightAxisMirrored(options);
    rebuildCellShapesIfNeeded(options);
    const o = { ...FEEL, ...options };
    const half = Math.max(1, Math.min(cols, rows) / 2);
    const size = Math.max(1, Math.round(o.block)); // lado do bloco, em casas
    const lift = (v) => o.floor + (1 - o.floor) * v;
    const level01 = (b) => lift(levels[Math.min(levels.length - 1, Math.floor(b * levels.length))] || 0);

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        // mapeia (linha,coluna) da grade pra (banda,altura-dentro-da-barra),
        // conforme o eixo escolhido — depois de aplicar a simetria (espelha
        // de ONDE lê a barra, não a célula em si).
        const [sr, sc] = remapGridCoord(r, c, cols, rows, options.symmetry);
        const band = vertical ? sc : sr;
        // posição dentro da barra, 0 = base (rodapé/esquerda) subindo —
        // 'vertical': a LINHA 0 é o topo da grade, mas a barra cresce do
        // RODAPÉ, então inverte (rows-1-linha); 'horizontal': a barra
        // cresce da ESQUERDA, então a própria coluna já é a posição.
        // Com a altura dobrada, a coordenada dobrada já é a distância até a
        // borda mais perto: a barra cresce das 2 bordas pro meio.
        const heightIndex = vertical ? (heightMirrored ? sr : rows - 1 - sr) : sc;
        const id = r * cols + c;
        if (o.empty && dice(id, 5) < o.empty) continue;
        const level = lift(levels[band] || 0); // 0-1, já suavizado

        // célula "acesa" (dentro da altura ATUAL da barra) ou não. A cor
        // segue um gradiente da base (1) até a ponta da barra, normalizado
        // pela altura ATUAL da barra (barHeight), não pela altura máxima da
        // grade (hCount). Essa era a "sensibilidade zuada": uma barra curta
        // (som baixo) media a posição contra o teto INTEIRO da grade, então
        // toda célula acesa caía sempre pertinho de 1 — só uma barra quase
        // no talo alcançava esticar até o fim do gradiente. Agora TODA
        // barra, curta ou alta, percorre o gradiente inteiro na sua própria
        // altura — o quanto disso realmente aparece (`colorResponse`) é o
        // slider "Resposta das cores".
        const barHeight = Math.max(1, Math.round(level * hCount));
        const filled = heightIndex < barHeight;
        let value = filled ? Math.max(0, 1 - (heightIndex / barHeight) * options.colorResponse) : 0;
        if (o.look !== 'bars') {
          const at = { block: Math.floor(r / size) * 4099 + Math.floor(c / size), b: (band + 0.5) / Math.max(1, levels.length), h: vertical ? (rows - 0.5 - r) / rows : (c + 0.5) / cols, x: (c + 0.5 - cols / 2) / half, y: (r + 0.5 - rows / 2) / half };
          value = Math.min(1, lookAt(o, at, level01));
        }
        // vão entre as barras: uma casa vazia a cada tantas
        if (o.gap && ['bars', 'middle', 'line'].includes(o.look) && band % (o.gap + 1) === o.gap) value = 0;
        if (value > 0 && o.jitter) value = Math.min(1, Math.max(0, value + (dice(id, 9) - 0.5) * o.jitter));
        if (value > 0 && o.contrast !== 1) value = Math.min(1, Math.max(0, 0.5 + (value - 0.5) * o.contrast));

        const base = options.invert ? 1 - value : value;
        const scale = options.colorMode === 'gradient' ? options.shapeScale : (value > 0 || options.invert ? o.minSize + (1 - o.minSize) * base : o.minSize * 0.35) * options.shapeScale;
        if (scale <= 0.004) continue;

        let color;
        if (options.colorMode === 'gradient') {
          color = interpolateGradient(base, options.gradientColors);
        } else if (options.colorMode === 'palette' && options.paletteColors.length) {
          color = nearestPaletteColor({ r: Math.round(value * 255), g: Math.round(value * 255), b: Math.round(value * 255) }, options.paletteColors);
        } else if (options.colorMode === 'custom' && options.customPaletteColors.length) {
          color = nearestPaletteColor({ r: Math.round(value * 255), g: Math.round(value * 255), b: Math.round(value * 255) }, options.customPaletteColors);
        } else {
          color = options.inkColor;
        }

        const { shapeKey, orientation } = cellAssignments[id];
        const cx = offX + c * cellSize + cellSize / 2;
        const cy = offY + r * cellSize + cellSize / 2;
        drawVideoShape(ctx, shapeKey, orientation, cx, cy, cellSize, scale, color);
      }
    }
  }

  return { paint };
}

// paleta do GIF: nos modos "cor única"/"paleta" o motor já desenha com um
// conjunto bem pequeno e conhecido de cores — usar essas cores DIRETO como
// paleta do GIF (em vez de escanear pixel por pixel) é exato e instantâneo.
// Só o modo "gradiente" (faixa contínua) precisa escanear os quadros —
// quem chama passa `scanFrames` (ver scanFramesPalette em gifEncoder.js).
export function buildSoundGifPalette(options, frames, scanFrames) {
  if (options.colorMode === 'gradient' || finishOn(options)) return scanFrames(frames, options.background);
  if (options.colorMode === 'palette' && options.paletteColors.length) {
    return [options.background, ...options.paletteColors.map((c) => c.color)];
  }
  if (options.colorMode === 'custom' && options.customPaletteColors.length) {
    return [options.background, ...options.customPaletteColors.map((c) => c.color)];
  }
  return [options.background, options.inkColor];
}


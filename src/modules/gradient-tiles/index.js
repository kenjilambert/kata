import { fresh, freshTheme } from '../../core/shuffle.js';
import { saveVector } from '../../core/vector.js';
import { cleanForms } from '../../core/shapeForm.js';
import { switchOne } from '../../ui/switchList.js';
import { createDial } from '../../ui/controls/dial.js';
import { arrangePanel } from '../../ui/steps.js';
import { FINISH_RANGES, FINISH_ZERO, rollFinish } from '../../core/finish.js';
import { createFinishSection } from '../../ui/finishSection.js';
import { rollUntilSeen } from '../../core/vivid.js';
import { activeBrand } from '../../core/brand.js';
import { t, getLang, onLangChange, words } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { sheetReserve } from '../../ui/phoneSheet.js';
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { createPatternColors, createPatternBackground, createPatternTheme, createPatternHarmonySection } from '../../ui/patternEditors.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { downloadBlob, EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { patternState, fileName, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme } from '../../core/themes.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { framedGridDims, buildCustomShapeDefs } from '../grid-icons/generator.js';
import { withViewTransition } from '../../ui/viewTransition.js';
import { createGradientTilesEngine } from './engine.js';
import { createHistory } from '../../ui/history.js';
import { pickPattern, restorePattern } from '../../core/patternSnapshot.js';
import { createExportSection } from '../../ui/exportSection.js';
import { saveImage, isClear, wantsClear } from '../../core/saveImage.js';
import { createMyPresets } from '../../ui/myPresets.js';
import { createDock } from '../../ui/dock.js';
import { showToast } from '../../ui/toast.js';
import { getPngChoice, setPngSize, getPngSize } from '../../core/exportSize.js';
import { createRng, randomSeed } from '../../core/seed.js';
import { contrastRatio } from '../../core/color.js';
import { rampFor } from '../../core/gradient.js';
import { FORMS, TONE, createGradientPainter } from './draw.js';
import { BLEND, KNOBS, MIST, OWN } from './fields.js';
import { LIVE } from './living.js';
import { KINDS, LOOK_IDS, meshOf, cleanMesh, lookOf, rollMesh, scatter, shuffleColors } from './mesh.js';
import { createMeshEdit } from './meshEdit.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { fitPreview, stageSpace } from '../../ui/fillFormat.js';

const L = {
  pt: {
    form: 'Tipo', cloud: 'Manchas', linear: 'Linear', circle: 'Radial', waves: 'Ondas', spiral: 'Espiral', flower: 'Flor', cross: 'Cruzado', mesh: 'Mesh',
    bars: 'Listras', blocks: 'Blocos', mist: 'Névoa', cells: 'Células', veins: 'Veios', level: 'Curvas', mirror: 'Espelhado', drip: 'Escorrendo', glitch: 'Falha', split: 'Partindo',
    vCells: 'Quantas células', vCellGap: 'Espaço entre elas', vCellFlat: 'Cor chapada em cada uma', vCellWalk: 'Andam',
    vVeins: 'Quantos veios', vVeinThin: 'Finura', vVeinLong: 'Esticados',
    vLvSize: 'Quantos morros', vLvLines: 'Quantas curvas', vLvThin: 'Curvas finas',
    vMirSides: 'Quantos lados', vMirMany: 'Quantos pedaços', vMirHard: 'Pedaços recortados', vMirSpin: 'Gira',
    vDripCols: 'Quantos fios', vDripMany: 'Quantas camadas', vDripLong: 'Comprimento dos fios', vDripSoft: 'Fios grudados',
    vGlMany: 'Quantas manchas', vGlRows: 'Quantas tiras', vGlShift: 'Quanto desloca', vGlHits: 'Tiras com falha', vGlRate: 'Trocas por segundo',
    vSpBig: 'Blocos grandes', vSpDeep: 'Vezes que se partem', vSpHow: 'Quantos se partem', vSpLoose: 'Cores soltas',
    bRows: 'Fileiras', bCols: 'Blocos por fileira', bBars: 'Listras por bloco', bThick: 'Espessura', bFade: 'Engrossa pro lado', bUneven: 'Blocos desiguais', bFlat: 'Blocos cheios', bDots: 'Blocos de pontos', bDuo: 'Fundo de outra cor', bGap: 'Espaço entre blocos', bTurn: 'Giro',
    kCols: 'Colunas', kRows: 'Linhas', kUneven: 'Blocos desiguais', kSoftX: 'Lados macios', kSoftY: 'Topo e base macios', kVary: 'Cores soltas', kDark: 'Blocos apagados',
    mMany: 'Quantas formas', mSize: 'Tamanho', mVary: 'Uma diferente da outra', mSoft: 'Some pra dentro', mThick: 'Espessura', mApart: 'Distância entre elas', mKind: 'Forma', mBlend: 'Quando se cruzam', mLit: 'Lado que some',
    mk_mix: 'Todas', mk_orb: 'Bola', mk_ring: 'Anel', mk_arc: 'Arco', mk_ribbon: 'Fita', mk_drop: 'Gota', mk_beam: 'Feixe', mk_star: 'Estrela', mb_normal: 'Uma cobre a outra', mb_light: 'Somam luz', mb_ink: 'Somam tinta',
    smoothOn: 'Liso, sem formas', knots: 'Cores na imagem', knotHint: 'Arraste os pontos na imagem. Dois cliques no vazio criam outro.', look: 'Começar de', l_beams: 'Feixes', l_horizon: 'Horizonte', l_sun: 'Sol', l_silk: 'Seda', l_cross: 'Cruz de luz', l_spots: 'Manchas',
    addKnot: 'Adicionar', dot: 'Ponto', line: 'Linha', arc: 'Arco', ring: 'Anel', beam: 'Feixe', kind: 'Desenho', reach: 'Alcance', turn: 'Ângulo', long: 'Comprimento', wide: 'Abertura', ringSize: 'Tamanho do anel', knotColor: 'Cor', ground: 'Fundo', del: 'Apagar', meshSoft: 'Suavidade', swap: 'Trocar as cores', spread: 'Espalhar', fromPhoto: 'Pegar de uma foto', showKnots: 'Mostrar os pontos', badPhoto: 'Não deu pra abrir essa foto',
    bands: 'Número de faixas', cx: 'Centro X', cy: 'Centro Y', tone: 'Claro e escuro', contrast: 'Contraste', balance: 'Mais vazio ou mais cheio',
    levels: 'Níveis', smooth: 'Contínuo', jitter: 'Tamanhos variados', minSize: 'Tamanho mínimo', flip: 'Inverter os tamanhos', colorLoop: 'Repete as cores', empty: 'Células vazias', soft: 'Misturar as cores',
    motion: 'Movimento', lucky: 'Sorte', mix: 'Outra mistura', png: 'PNG', video: 'Vídeo', recLoop: 'Gravando…', free: 'Gravação livre', pngFail: 'Não deu pra gerar a imagem', videoFail: 'Não deu pra gravar o vídeo neste navegador' },
  en: {
    form: 'Type', cloud: 'Blobs', linear: 'Linear', circle: 'Radial', waves: 'Waves', spiral: 'Spiral', flower: 'Flower', cross: 'Crossed', mesh: 'Mesh',
    bars: 'Stripes', blocks: 'Blocks', mist: 'Mist', cells: 'Cells', veins: 'Veins', level: 'Contours', mirror: 'Mirrored', drip: 'Dripping', glitch: 'Glitch', split: 'Splitting',
    vCells: 'How many cells', vCellGap: 'Space between cells', vCellFlat: 'Flat color in each', vCellWalk: 'Wander',
    vVeins: 'How many veins', vVeinThin: 'Thinness', vVeinLong: 'Elongated',
    vLvSize: 'How many hills', vLvLines: 'How many lines', vLvThin: 'Thin lines',
    vMirSides: 'How many sides', vMirMany: 'How many pieces', vMirHard: 'Cut-out pieces', vMirSpin: 'Spin',
    vDripCols: 'How many drips', vDripMany: 'How many layers', vDripLong: 'Drip length', vDripSoft: 'Merged drips',
    vGlMany: 'How many blobs', vGlRows: 'How many strips', vGlShift: 'Shift amount', vGlHits: 'Glitched strips', vGlRate: 'Changes per second',
    vSpBig: 'Big blocks', vSpDeep: 'Times they split', vSpHow: 'How many split', vSpLoose: 'Loose colors',
    bRows: 'Rows', bCols: 'Blocks per row', bBars: 'Stripes per block', bThick: 'Thickness', bFade: 'Thicker to one side', bUneven: 'Uneven blocks', bFlat: 'Solid blocks', bDots: 'Dotted blocks', bDuo: 'Second color behind', bGap: 'Space between blocks', bTurn: 'Rotation',
    kCols: 'Columns', kRows: 'Rows', kUneven: 'Uneven blocks', kSoftX: 'Soft sides', kSoftY: 'Soft top and bottom', kVary: 'Loose colors', kDark: 'Blocks turned off',
    mMany: 'How many shapes', mSize: 'Size', mVary: 'Each one different', mSoft: 'Fades inward', mThick: 'Thickness', mApart: 'Distance between them', mKind: 'Shape', mBlend: 'Where they cross', mLit: 'Side that fades',
    mk_mix: 'All', mk_orb: 'Ball', mk_ring: 'Ring', mk_arc: 'Arc', mk_ribbon: 'Ribbon', mk_drop: 'Drop', mk_beam: 'Beam', mk_star: 'Star', mb_normal: 'One covers the other', mb_light: 'Add as light', mb_ink: 'Add as ink',
    smoothOn: 'Smooth, no shapes', knots: 'Colors on the image', knotHint: 'Drag the points on the image. Double-click an empty spot to add one.', look: 'Start from', l_beams: 'Beams', l_horizon: 'Horizon', l_sun: 'Sun', l_silk: 'Silk', l_cross: 'Cross of light', l_spots: 'Spots',
    addKnot: 'Add', dot: 'Point', line: 'Line', arc: 'Arc', ring: 'Ring', beam: 'Beam', kind: 'Shape', reach: 'Reach', turn: 'Angle', long: 'Length', wide: 'Spread', ringSize: 'Ring size', knotColor: 'Color', ground: 'Background', del: 'Delete', meshSoft: 'Softness', swap: 'Swap the colors', spread: 'Scatter', fromPhoto: 'Take from a photo', showKnots: 'Show the points', badPhoto: "Couldn't open that photo",
    bands: 'Number of bands', cx: 'Center X', cy: 'Center Y', tone: 'Light and dark', contrast: 'Contrast', balance: 'Emptier or fuller',
    levels: 'Levels', smooth: 'Smooth', jitter: 'Size variation', minSize: 'Smallest size', flip: 'Flip the sizes', colorLoop: 'Repeat the colors', empty: 'Empty cells', soft: 'Blend the colors',
    motion: 'Motion', lucky: 'Lucky', mix: 'Another mix', png: 'PNG', video: 'Video', recLoop: 'Recording…', free: 'Free recording', pngFail: "Couldn't make the image", videoFail: "Couldn't record the video in this browser" },
};
const tl = (k) => words(L)[k];

// o desenho de cada tipo, pequeno, feito pelo próprio pintor e com a paleta da vez
const icons = new Map();
function formIcon(form, colors, background) {
  const key = form + background + colors.map((c) => c.color);
  let cv = icons.get(key);
  if (!cv) {
    cv = Object.assign(document.createElement('canvas'), { width: 84, height: 56 });
    const few = { vCells: 4, vVeins: 2, vLvSize: 2, vLvLines: 4, vMirMany: 2, vDripCols: 14, vDripMany: 1, vGlRows: 14, vGlMany: 2, vSpBig: 2, vSpDeep: 2, bRows: 2, bCols: 2, bBars: 6, kCols: 4, kRows: 3, mMany: 2, mSize: 120 };
    createGradientPainter().paint(cv.getContext('2d'), 84, 56, { ...TONE, ...few, cols: 24, rows: 16, resolution: 24, form, smooth: true, fine: 84, seed: 21, colors, background, scale: 0.9, turbulence: form === 'cloud' ? 0.5 : 0, direction: form === 'drip' ? 90 : form === 'glitch' ? 0 : 45, shapesAllowed: ['square'], shapeScale: 1, mesh: form === 'mesh' ? lookOf('beams') : [] }, 1.6);
    if (icons.size > 80) icons.delete(icons.keys().next().value);
    icons.set(key, cv);
  }
  // o mesmo canvas não mora em dois lugares: cada botão ganha a cópia dele
  const out = Object.assign(document.createElement('canvas'), { width: 84, height: 56, className: 'gr-form-icon' });
  out.getContext('2d').drawImage(cv, 0, 0);
  return out;
}

const LOOP_SECONDS = 6; // o de fábrica; a peça guarda o dela (gradientState.secs)

// o que o Gradiente usa da receita compartilhada (o resto é gradientState).
// Tema e cores entram porque a Sorte troca o tema: o Voltar devolve tudo.
const PATTERN_KEYS = ['themeKey', 'background', 'colors', 'shapesAllowed', 'shapeForms', 'customShapes', 'customShapeCounter'];

// mesmas 4 opções de Formato do Espelho/Azulejo (ver frameOptions em
// video-tiles/index.js) — função (não lista fixa) pra ler t() de novo a
// cada troca de idioma.
function frameOptions() {
  return [
    // "Tela cheia" não tem proporção fixa: ela é MEDIDA do espaço que sobra
    // na tela (ver computeFullBox) e reage a redimensionar a janela/girar o
    // celular. O ratio aqui serve só pro desenho do iconezinho do seletor —
    // usa a proporção da própria janela pra prévia parecer com o resultado.
    {
      value: 'full',
      ratio: Math.max(0.4, Math.min(2.5, window.innerWidth / Math.max(1, window.innerHeight))),
      label: t('gradientFrameFull'),
      caption: t('frameFullShort'),
    },
    { value: 'square', ratio: EXPORT_FRAME_RATIOS.square, label: t('exportFrame_square'), caption: '1:1' },
    { value: 'portrait', ratio: EXPORT_FRAME_RATIOS.portrait, label: t('exportFrame_portrait'), caption: '4:5' },
    { value: 'poster', ratio: EXPORT_FRAME_RATIOS.poster, label: t('exportFrame_poster'), caption: '2:3' },
    { value: 'paper', ratio: EXPORT_FRAME_RATIOS.paper, label: t('exportFrame_paper'), caption: 'A4' },
    { value: 'story', ratio: EXPORT_FRAME_RATIOS.story, label: t('exportFrame_story'), caption: '9:16' },
    { value: 'landscape', ratio: EXPORT_FRAME_RATIOS.landscape, label: t('exportFrame_landscape'), caption: '16:9' },
  ];
}

// estado só da aba Gradiente — mesmo espírito do videoState (video-tiles/
// index.js): formas vêm do patternState compartilhado (igual ao Espelho),
// mas as CORES do gradiente são próprias daqui (a ordem delas É o
// gradiente, não pesos de sorteio como as cores do Azulejo) — paleta
// inspirada nas cores de referência (fundo bem escuro → ciano → roxo →
// vermelho), parecida com o vídeo de referência que o Kenji mandou.
let branded = ''; // a marca que já entrou no degradê
// a marca entra uma vez: depois a pessoa mexe nas cores à vontade
function useBrand() {
  const b = activeBrand();
  const now = b ? b.bg + b.colors : '';
  if (now === branded) return;
  branded = now;
  if (!b) return;
  gradientState.colors = [b.bg, ...b.colors].slice(0, 6).map((color) => ({ color, weight: 1 })).sort((x, y) => contrastRatio(x.color, b.bg) - contrastRatio(y.color, b.bg));
}
const gradientState = {
  // decide a forma de cada célula e o campo inteiro: guardada aqui, a versão
  // do histórico, da galeria ou do link reabre com o mesmo desenho
  seed: randomSeed(),
  resolution: 40,
  // padrão é "Tela cheia": é o formato com mais impacto visual, e é o que
  // faz a aba parecer uma peça inteira em vez de um quadradinho no meio do
  // vazio. Os formatos fixos continuam ali pra exportar em proporção certa.
  format: 'full',
  ratio: EXPORT_FRAME_RATIOS.square,
  secs: LOOP_SECONDS,
  shapeScale: 1,
  scale: 1,
  turbulence: 0.5,
  direction: 135,
  speed: 1,
  ...TONE,
  ...FINISH_ZERO,
  colors: [], // as do tema, até a pessoa mexer (ver colorsFromTheme)
};

// formas enviadas/desenhadas não vão no link (pesadas, e aqui saem como disco)
function gradientForLink(snap) {
  const known = snap.p.shapesAllowed.filter((k) => Object.hasOwn(SHAPES, k));
  const { themeKey, background, colors, shapeForms } = snap.p;
  return { g: snap.g, p: { themeKey, background, colors, shapeForms, shapesAllowed: known.length ? known : ['disc'] } };
}

// o link é texto de fora: cada valor volta pro limite do controle dele
function cleanGradientLink(snap, themes) {
  const { g, p = {} } = snap;
  if (!g) return null;
  // link de antes dos ajustes novos não traz eles: valem os de fábrica
  const num = (k, min, max, whole) => {
    const v = Math.min(max, Math.max(min, Number.isFinite(g[k]) ? g[k] : (TONE[k] ?? gradientState[k])));
    return whole ? Math.round(v) : v;
  };
  const isHex = (c) => /^#[0-9a-f]{6}$/i.test(c);
  const palette = (list) => {
    const ok = (Array.isArray(list) ? list : [])
      .filter((c) => c && isHex(c.color))
      .slice(0, 16)
      .map((c) => ({ color: c.color, weight: Number.isFinite(c.weight) ? Math.min(10, Math.max(0, c.weight)) : 1 }));
    return ok.length ? ok : null;
  };
  const fixed = Object.hasOwn(EXPORT_FRAME_RATIOS, g.format ?? '');
  const shapes = [...new Set(p.shapesAllowed || [])].filter((k) => Object.hasOwn(SHAPES, k));
  const colors = palette(p.colors);
  return {
    g: {
      ...Object.fromEntries(Object.entries(FINISH_RANGES).map(([k, [min, max]]) => [k, Number.isFinite(g[k]) ? Math.round(Math.min(max, Math.max(min, g[k]))) : FINISH_ZERO[k]])),
      seed: num('seed', 0, 4294967295, true),
      resolution: num('resolution', 8, 96, true),
      format: fixed ? g.format : 'full',
      ratio: fixed ? EXPORT_FRAME_RATIOS[g.format] : gradientState.ratio,
      secs: Number.isFinite(g.secs) ? Math.min(30, Math.max(1, Math.round(g.secs))) : LOOP_SECONDS,
      shapeScale: num('shapeScale', 0.05, 3),
      scale: num('scale', 0.05, 6),
      turbulence: num('turbulence', 0, 4),
      direction: num('direction', 0, 359, true),
      speed: num('speed', 0, 6),
      form: FORMS.includes(g.form) ? g.form : 'cloud',
      bands: num('bands', 1, 40, true),
      cx: num('cx', -0.5, 1.5),
      cy: num('cy', -0.5, 1.5),
      contrast: num('contrast', 0.1, 6),
      balance: num('balance', -1, 1),
      levels: num('levels', 0, 12, true),
      jitter: num('jitter', 0, 2),
      minSize: num('minSize', 0, 1),
      flip: g.flip === true,
      colorLoop: num('colorLoop', 1, 12, true),
      empty: num('empty', 0, 0.95),
      soft: g.soft === true,
      smooth: g.smooth === true,
      mesh: cleanMesh(g.mesh),
      ...Object.fromEntries(Object.values(KNOBS).flat().map(([k, min, max]) => [k, num(k, min, max, true)])),
      mKind: MIST.includes(g.mKind) ? g.mKind : 'mix',
      mBlend: BLEND.includes(g.mBlend) ? g.mBlend : 'normal',
      meshSoft: num('meshSoft', 0, 1),
      colors: palette(g.colors) || gradientState.colors,
    },
    p: {
      themeKey: themes && Object.hasOwn(themes, p.themeKey ?? '') ? p.themeKey : 'custom',
      ...(isHex(p.background) && { background: p.background }),
      ...(colors && { colors }),
      ...(shapes.length && { shapesAllowed: shapes }),
      shapeForms: cleanForms(p.shapeForms),
    },
  };
}

const MESH_LOOK = ['smooth', 'soft', 'turbulence', 'contrast'];
const meshSet = { smooth: true, soft: true, turbulence: 0, contrast: 1 };
let beforeMesh = null; // o que o Mesh trocou ao entrar pela primeira vez, pra devolver na saída
const FRESH = structuredClone(gradientState); // o começo da aba, de onde todo preset pronto parte
let cleanupLang = null;
let cleanupThemeSelect = null;
let cleanupResize = null;
let engine = null;
let recordTimerId = null;
let gifTimerId = null;
let cleanupHistory = null;

/** As cores de uma foto, no lugar onde elas estão. */
async function meshFromPhoto(file) {
  const bmp = await createImageBitmap(file);
  const [w, h] = bmp.width >= bmp.height ? [48, Math.max(8, Math.round((48 * bmp.height) / bmp.width))] : [Math.max(8, Math.round((48 * bmp.width) / bmp.height)), 48];
  const cv = Object.assign(document.createElement('canvas'), { width: w, height: h });
  const g = cv.getContext('2d', { willReadFrequently: true });
  g.drawImage(bmp, 0, 0, w, h);
  bmp.close();
  return meshOf(g.getImageData(0, 0, w, h).data, w, h);
}

function formatSeconds(totalMs) {
  const s = Math.floor(totalMs / 1000);
  const mm = Math.floor(s / 60);
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

// extensão certa conforme o mimeType que o MediaRecorder realmente usou
// (ver pickMimeType em engine.js — tenta MP4 antes de cair pra WebM).
function extensionForMimeType(mimeType) {
  return mimeType?.startsWith('video/mp4') ? 'mp4' : 'webm';
}

export const gradientTilesModule = {
  id: 'gradient',
  label: () => t('tabGradient'),

  async mount(container) {
    // aberta direto (recarga/link) sem o Azulejo ter montado: aplica o tema
    // inicial igual ao Azulejo, senão fundo e formas saem vazios
    // sem rede pros temas, segue com os padrões (o Gradiente abre igual);
    // a Sorte também sorteia entre eles
    const themes = await loadThemes().catch(() => null);
    if (themes && !isPatternStateInitialized()) {
      markPatternStateInitialized();
      const themeKeys = Object.keys(themes);
      applyTheme(themeKeys.find((k) => k !== 'blank') ?? themeKeys[0], themes);
      patternState.resolution = 3; // mesma grade com que o Azulejo abre
    }

    useBrand();

    const root = document.createElement('div');
    root.className = 'mo-layout';

    const sidebar = document.createElement('div');
    // .vt-controls (reaproveitado do Espelho) já dá o "bottom sheet" fixo +
    // aba de categorias no mobile — mesmo mecanismo, ids gt-cat-* aqui.
    sidebar.className = 'mo-controls vt-controls';

    const stage = document.createElement('div');
    stage.className = 'mo-stage';

    const resultTitle = document.createElement('div');
    resultTitle.className = 'mo-result-title';
    resultTitle.textContent = t('tabGradient');

    // mesmo shell de preview do Espelho (fundo quadriculado, canvas 100%,
    // aspect-ratio ajustado por JS conforme o formato) — reaproveitado ao
    // pé da letra, ver .vt-preview-wrap/.vt-canvas em style.css.
    const previewWrap = document.createElement('div');
    previewWrap.className = 'vt-preview-wrap';
    const canvas = document.createElement('canvas');
    canvas.className = 'vt-canvas';
    previewWrap.appendChild(canvas);

    // `eng` é o motor DESTA montagem: depois de um await, o `engine` do módulo
    // pode já ser null ou o da montagem seguinte
    const eng = createGradientTilesEngine(canvas);
    engine = eng;

    // espaço que sobra na tela pro preview no formato "Tela cheia": largura
    // útil do stage e altura daqui (topo do preview) até onde os controles
    // começam. No mobile a sidebar é um "bottom sheet" fixo POR CIMA do
    // conteúdo (ver .vt-controls no media query), então desconta a altura
    // dela + uma folga; no desktop ela é uma coluna ao lado e não disputa
    // altura nenhuma. Mesma ideia do computePreviewBoxSize do Azulejo.
    function computeFullBox() {
      // zera as dimensões aplicadas ANTES de medir. O preview é item flex
      // dentro do stage, então a largura dele influencia a largura do próprio
      // stage — medir com o valor da rodada anterior ainda aplicado criava um
      // laço de realimentação (o preview esticava pra largura da janela toda
      // e o stage encolhia embaixo dele). Com as dimensões limpas, o preview
      // volta pro width:100% do CSS e quem manda na largura é o layout.
      previewWrap.style.width = '';
      previewWrap.style.height = '';
      previewWrap.style.aspectRatio = '';
      previewWrap.style.maxWidth = '';
      // tecla F: a caixa é a tela inteira
      if (document.fullscreenElement === previewWrap) return { w: window.innerWidth, h: window.innerHeight };
      void stage.offsetWidth; // força o reflow antes de ler as medidas
      // no computador e no tablet o palco tem altura certa; medir pelo topo da imagem
      // centralizada deixava metade do vão de fora quando ele é em pé
      if (window.matchMedia('(min-width: 769px)').matches) {
        const { w, h } = stageSpace(stage, previewWrap);
        return { w: Math.round(w), h: Math.round(h) };
      }
      const cs = getComputedStyle(stage);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padBottom = parseFloat(cs.paddingBottom) || 0;
      const w = Math.max(160, (stage.clientWidth || window.innerWidth) - padX);
      const top = previewWrap.getBoundingClientRect().top;
      const sheetH = sheetReserve();
      const h = Math.max(160, window.innerHeight - top - sheetH - padBottom - 12);
      return { w: Math.round(w), h: Math.round(h) };
    }

    // proporção medida no último "Tela cheia" — o rótulo da Resolução
    // mostra a grade de verdade, não a do quadrado
    let lastFullRatio = 1;
    // os pontos do mesh, por cima da imagem
    let showKnots = true;
    const meshEdit = createMeshEdit({
      wrap: previewWrap,
      get: () => ({ on: showKnots && gradientState.form === 'mesh' && !eng.isRecording() && document.fullscreenElement !== previewWrap, mesh: gradientState.mesh, colorOf: (c) => (c < 0 ? patternState.background : gradientState.colors[c % gradientState.colors.length]?.color) || '#0a0a0a' }),
      change: () => applyOptions(),
      done: () => (history.record(), buildSidebar()),
      pick: () => buildSidebar(),
    });
    let resolutionSlider = null;
    let exportSection = null;
    const currentRatio = () => (gradientState.format === 'full' ? lastFullRatio : gradientState.ratio);

    function applyOptions() {
      const isFull = gradientState.format === 'full';
      const box = isFull ? computeFullBox() : null;
      if (isFull) lastFullRatio = box.w / box.h;
      engine.setOptions({
        ...gradientState,
        // no "Tela cheia" a proporção vem da caixa medida, não da lista fixa
        ratio: isFull ? box.w / box.h : gradientState.ratio,
        // e o canvas acompanha o tamanho real (limitado no motor) pra forma
        // não sair borrada esticada por CSS num monitor grande
        maxDim: isFull ? Math.max(box.w, box.h) * Math.min(2, window.devicePixelRatio || 1) : null,
        background: patternState.background || '#0a0a0a',
        shapesAllowed: patternState.shapesAllowed,
        shapeForms: patternState.shapeForms,
      });
      meshEdit.place();
      history.recordSoon();
      exportSection?.refresh();
      // em tela cheia o preview vira a tela, e gravando o canvas fica preso no
      // formato do começo: nos dois casos a caixa não pode esticar o desenho
      canvas.style.objectFit = eng.isRecording() || (document.fullscreenElement === previewWrap && !isFull) ? 'contain' : '';
      // repinta o rótulo cols×rows com a proporção nova
      if (resolutionSlider) resolutionSlider.value = gradientState.resolution;
      const { cols, rows } = engine.getGridSize();
      if (isFull) {
        // largura/altura em px explícitas: aspect-ratio não serve aqui, a
        // ideia é justamente ocupar a caixa toda, não manter proporção.
        previewWrap.style.aspectRatio = '';
        previewWrap.style.maxWidth = '';
        previewWrap.style.width = `${box.w}px`;
        previewWrap.style.height = `${box.h}px`;
      } else {
        previewWrap.style.width = '';
        previewWrap.style.height = '';
        previewWrap.style.aspectRatio = `${cols} / ${rows}`;
        // cabe na largura e na altura livres do palco
        fitPreview(stage, previewWrap, cols / rows);
      }
    }

    // histórico: cada ajuste vira uma versão (Voltar/Avançar + miniaturas)
    const capture = () => ({ g: structuredClone(gradientState), p: pickPattern(PATTERN_KEYS) });
    const restore = (snap) => {
      mine.mark();
      // peça de antes do mesh não traz os pontos nem o liso
      if (snap?.g && typeof snap.g === 'object') Object.assign(gradientState, FINISH_ZERO, { smooth: false, secs: LOOP_SECONDS, meshSoft: TONE.meshSoft }, structuredClone(snap.g), { mesh: cleanMesh(snap.g.mesh) });
      restorePattern(snap?.p);
      mine.sync();
      buildSidebar();
      applyOptions();
    };
    const mine = createMyPresets({
      id: 'gradient',
      wear([, , , theme, { meshSeed, mesh, ...over }, shapes]) {
        const { format, ratio, seed, secs } = gradientState;
        applyTheme(theme, themes);
        if (shapes) patternState.shapesAllowed = shapes;
        colorsFromTheme(!!over.smooth);
        Object.assign(gradientState, structuredClone(FRESH), { format, ratio, seed, secs, colors: gradientState.colors }, over);
        if (mesh) gradientState.mesh = cleanMesh(mesh);
        else if (meshSeed) gradientState.mesh = rollMesh(createRng(meshSeed), Math.max(2, gradientState.colors.length));
        applyOptions();
      }, capture, restore, before: () => history.record(), rebuild: () => (buildSidebar(), history.record()) });
    const history = createHistory({
      id: 'gradient',
      capture,
      restore,
      canvas: () => canvas,
      exportBlob: (long) => eng.exportPNG(long),
      actions: { lucky: () => lucky(), png: () => savePng(), pause: () => togglePause() },
      stage: () => previewWrap,
      forLink: gradientForLink,
      cleanLink: (snap) => cleanGradientLink(snap, themes),
    });
    const offHistoryKeys = history.listenKeys();
    cleanupHistory = () => {
      offHistoryKeys();
      history.destroy();
      meshEdit.destroy();
    };

    let recordButton;
    let gifButton;
    let freezeButton;
    let loopButton;
    let pngButton;
    let luckyButton;
    // início das gravações no escopo do mount: buildSidebar recria os
    // botões no meio de uma gravação e precisa remontar o estado deles
    let recordStartedAt = 0;
    let gifStartedAt = 0;
    const recordLabel = () => recordButton.el.querySelector('.control-button-label');
    const gifLabel = () => gifButton.el.querySelector('.control-button-label');

    function stopRecordTimer() {
      if (recordTimerId) {
        clearInterval(recordTimerId);
        recordTimerId = null;
      }
    }

    function stopGifTimer() {
      if (gifTimerId) {
        clearInterval(gifTimerId);
        gifTimerId = null;
      }
    }

    function togglePause() {
      const next = !eng.isPaused();
      eng.setPaused(next);
      freezeButton.el.querySelector('.control-button-label').textContent = next ? t('videoUnfreezeButton') : t('videoFreezeButton');
      freezeButton.el.classList.toggle('is-on', next);
    }

    // mesma receita, outro desenho
    function remix() {
      history.record(); // cliques rápidos: a mistura atual não se perde
      gradientState.seed = randomSeed();
      applyOptions();
    }

    // a ordem das cores É o gradiente: a que mais salta
    // fica nas formas miúdas, e a que menos salta nas grandes: assim todas aparecem
    if (!gradientState.colors.length) colorsFromTheme();
    function colorsFromTheme(plain = gradientState.smooth) {
      const bg = patternState.background;
      gradientState.colors = rampFor(patternState.colors.map((c) => c.color), bg, plain).map((color) => ({ color, weight: 1 }));
    }

    let luckyTurn = 0;
    async function lucky() {
      mine.clear();
      history.record();
      const turn = ++luckyTurn;
      history.pause();
      try {
        await rollUntilSeen({ roll: rollLucky, canvas: () => canvas, ok: () => turn === luckyTurn && canvas.isConnected, least: 0.16, settle: 160 });
      } finally {
        history.resume();
      }
      if (turn === luckyTurn && canvas.isConnected) history.record();
    }
    function rollLucky() {
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      const between = (min, max) => min + Math.random() * (max - min);
      const step = (v) => Math.round(v * 20) / 20; // os sliders andam de 5 em 5%
      gradientState.seed = randomSeed();
      gradientState.resolution = pick([16, 20, 24, 32, 40, 48, 56, 64]);
      // de 3 a 9 manchas na grade: menos vira cor chapada, mais vira chuvisco
      gradientState.scale = Math.min(2.2, Math.max(0.2, step(between(3, 9) / (gradientState.resolution * 0.15))));
      gradientState.turbulence = step(between(0.2, 1));
      gradientState.direction = 15 * Math.floor(Math.random() * 24);
      gradientState.shapeScale = pick([0.9, 1, 1, 1.1, 1.2, 1.4]);
      Object.assign(gradientState, TONE, {
        form: fresh('gradiente', ['cloud', 'cloud', 'mesh', 'mesh', ...FORMS.slice(1)]),
        bands: pick([1, 2, 2, 3, 4, 6, 9]),
        cx: Math.random() < 0.6 ? 0.5 : pick([0, 0.25, 0.75, 1]),
        cy: Math.random() < 0.6 ? 0.5 : pick([0, 0.25, 0.75, 1]),
        contrast: pick([0.8, 1, 1, 1.3, 2]),
        levels: Math.random() < 0.25 ? pick([3, 4, 5]) : 0,
        jitter: Math.random() < 0.3 ? pick([0.2, 0.4, 0.7]) : 0,
        minSize: Math.random() < 0.2 ? pick([0.2, 0.4]) : 0,
        flip: Math.random() < 0.15,
        colorLoop: Math.random() < 0.25 ? pick([2, 3]) : 1,
      });
      gradientState.smooth = Math.random() < (gradientState.form === 'mesh' ? 0.7 : 0.12);
      gradientState.mesh = gradientState.form === 'mesh' ? rollMesh(Math.random, Math.max(2, gradientState.colors.length)) : [];
      gradientState.meshSoft = between(0.25, 0.75);
      // listras, blocos e névoa: cada ajuste perto do de fábrica, com sobras de surpresa
      for (const [k, min, max, def, , on] of KNOBS[gradientState.form] || []) {
        if (on != null && Math.random() < 0.35) gradientState[k] = Math.random() < 0.5 ? 0 : on;
        else if (Math.random() < 0.6) gradientState[k] = Math.round(Math.min(max, Math.max(min, def * between(0.4, 2.1) + (def ? 0 : between(0, max * 0.4)))));
      }
      if (gradientState.form === 'mist') gradientState.mKind = Math.random() < 0.4 ? 'mix' : pick(MIST.slice(1));
      if (gradientState.form === 'mesh') gradientState.levels = 0;
      rollFinish(gradientState, gradientState.smooth ? 0.7 : 0.25);
      if (gradientState.form !== 'cloud') gradientState.turbulence = pick([0, 0, 0.1, 0.25, 0.5]);
      const themeKeys = Object.keys(themes || {}).filter((k) => k !== 'blank');
      if (themeKeys.length) {
        applyTheme(freshTheme(themes), themes);
        colorsFromTheme();
      }
      // metade das vezes, as formas do tema; na outra, 2 a 4 do catálogo
      if (!themeKeys.length || Math.random() < 0.5) {
        const pool = Object.keys(SHAPES);
        const n = 2 + Math.floor(Math.random() * 3);
        patternState.shapesAllowed = Array.from({ length: n }, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
      }
      const hadFocus = document.activeElement === luckyButton.el;
      buildSidebar();
      if (hadFocus) luckyButton.el.focus({ preventScroll: true });
      applyOptions();
    }

    // ---- listras, blocos e névoa: cada um com os próprios ajustes ----
    function ownEls(G) {
      const row = ([k, min, max, def, unit, on]) => {
        const set = (v) => { G[k] = v; applyOptions(); };
        if (on != null) return switchOne('gradient-tiles:' + k, { label: tl(k), min, max, unit, def: 0, start: on, home: def || on }, () => G[k], (v) => (G[k] = v), applyOptions);
        return (unit === '°' ? createDial : createSlider)({ label: tl(k), min, max, step: 1, def, value: G[k], formatValue: (v) => v + unit, onChange: set }).el;
      };
      const pickOne = (k, list, pre) => createSegmented({ label: tl(k), options: list.map((v) => ({ value: v, label: tl(pre + v) })), value: G[k], onChange: (v) => { history.record(); G[k] = v; if (k === 'mKind') buildSidebar(); applyOptions(); } }).el;
      return [...(G.form === 'mist' ? [pickOne('mKind', MIST, 'mk_')] : []), ...KNOBS[G.form].map(row), ...(G.form === 'mist' ? [pickOne('mBlend', BLEND, 'mb_')] : [])];
    }

    // ---- os pontos do mesh, no painel ----
    const photoIn = Object.assign(document.createElement('input'), { className: 'gm-photo', type: 'file', accept: 'image/*', hidden: true });
    photoIn.addEventListener('change', async () => {
      const file = photoIn.files[0];
      photoIn.value = '';
      if (!file) return;
      try {
        const got = await meshFromPhoto(file);
        if (!canvas.isConnected) return;
        history.record();
        Object.assign(gradientState, got, { form: 'mesh', smooth: true });
        meshEdit.choose(-1);
        buildSidebar();
        applyOptions();
        history.record();
      } catch (err) {
        console.warn('Foto do mesh', err);
        showToast(tl('badPhoto'), { kind: 'error' });
      }
    });
    root.append(photoIn);
    function knotEls() {
      const G = gradientState;
      const again = () => (history.record(), applyOptions(), buildSidebar());
      const row = (...els) => {
        const d = document.createElement('div');
        d.className = 'gm-row';
        d.append(...els);
        return d;
      };
      const btn = (label, onClick) => createButton({ label, onClick }).el;
      const hint = Object.assign(document.createElement('p'), { className: 'control-hint', textContent: tl('knotHint') });
      const i = meshEdit.sel();
      const p = G.mesh[i];
      const mine = [];
      if (p) {
        const live = (key, label, min, max, get, set, unit) => (unit === '°' ? createDial : createSlider)({ label: tl(label), min, max, step: 1, value: get(p[key]), def: get(p[key]), formatValue: (v) => v + unit, onChange: (v) => ((p[key] = set(v)), applyOptions()) }).el;
        const inks = document.createElement('div');
        inks.className = 'gm-inks';
        [...G.colors.map((c, n) => [n, c.color]), [-1, patternState.background]].forEach(([n, hex]) => {
          const b = document.createElement('button');
          b.type = 'button';
          b.style.setProperty('--dot', hex);
          b.setAttribute('aria-label', n < 0 ? tl('ground') : `${tl('knotColor')} ${n + 1}`);
          b.title = b.getAttribute('aria-label');
          b.setAttribute('aria-pressed', String(p.c === n));
          b.addEventListener('click', () => ((p.c = n), again()));
          inks.append(b);
        });
        mine.push(
          inks,
          createSegmented({ label: tl('kind'), options: KINDS.map((v) => ({ value: v, label: tl(v) })), value: p.k, onChange: (v) => ((p.k = v), again()) }).el,
          live('s', 'reach', 5, 600, (v) => Math.round(v * 100), (v) => v / 100, '%'),
          ...(p.k === 'dot' ? [] : [...(p.k === 'ring' ? [] : [live('a', 'turn', 0, 359, (v) => v, (v) => v, '°')]), live('l', p.k === 'beam' ? 'wide' : p.k === 'ring' ? 'ringSize' : 'long', 1, 150, (v) => Math.round(v * 100), (v) => v / 100, '%')]),
          ...(G.mesh.length > 1 ? [btn(tl('del'), () => meshEdit.remove(i))] : [])
        );
        const card = document.createElement('div');
        card.className = 'gm-card';
        card.append(...mine);
        mine.splice(0, mine.length, card);
      }
      return [
        hint,
        ...mine,
        createSegmented({ label: tl('addKnot'), options: KINDS.map((v) => ({ value: v, label: '+ ' + tl(v) })), value: '', onChange: (k) => meshEdit.add({ k, x: 0.2 + Math.random() * 0.6, y: 0.2 + Math.random() * 0.6, c: G.mesh.length % Math.max(1, G.colors.length), a: Math.floor(Math.random() * 360), l: k === 'beam' ? 0.12 : 0.28 }) }).el,
        createSlider({ label: tl('meshSoft'), min: 0, max: 100, step: 1, value: Math.round(G.meshSoft * 100), def: Math.round(FRESH.meshSoft * 100), formatValue: (v) => v + '%', onChange: (v) => ((G.meshSoft = v / 100), applyOptions()) }).el,
        createSegmented({ label: tl('look'), options: LOOK_IDS.map((v) => ({ value: v, label: tl('l_' + v) })), value: '', onChange: (v) => { history.record(); G.mesh = lookOf(v); meshEdit.choose(-1); again(); } }).el,
        row(btn(tl('swap'), () => ((G.mesh = shuffleColors(G.mesh, Math.random)), again())), btn(tl('spread'), () => ((G.mesh = scatter(G.mesh, Math.random, 0.3)), again()))),
        btn(tl('fromPhoto'), () => photoIn.click()),
        createToggleSwitch({ label: tl('showKnots'), value: showKnots, onChange: (v) => ((showKnots = v), meshEdit.place()) }).el,
      ];
    }

    let savingPng = false;
    async function savePng() {
      if (savingPng) return;
      savingPng = true;
      try {
        await saveImage(await eng.exportPNG(getPngSize(), { clear: wantsClear() }), `${fileName(t('tabGradient'))}.png`);
        flashExportSuccess(pngButton.el);
      } catch (err) {
        console.error(err);
        showToast(tl('pngFail'), { kind: 'error' });
      } finally {
        savingPng = false;
      }
    }

    function paintLoopButton() {
      const on = eng.isLooping();
      loopButton.el.querySelector('.control-button-label').textContent = on ? tl('recLoop') : tl('video');
      loopButton.el.classList.toggle('vt-recording', on);
    }

    async function handleLoopClick() {
      if (eng.isBusy()) return;
      const job = eng.recordLoop(gradientState.secs);
      paintLoopButton();
      try {
        const result = await job;
        if (result) {
          downloadBlob(result.blob, `${fileName(t('tabGradient'), 'loop')}.${extensionForMimeType(result.mimeType)}`);
          flashExportSuccess(loopButton.el);
        }
      } catch (err) {
        console.error(err);
        showToast(tl('videoFail'), { kind: 'error' });
      } finally {
        paintLoopButton();
      }
    }

    async function handleRecordClick() {
      if (eng.isRecording()) {
        stopRecordTimer();
        const result = await eng.stopRecording();
        recordLabel().textContent = tl('free');
        recordButton.el.classList.remove('vt-recording');
        // o formato fica preso enquanto grava: agora vale o que foi escolhido
        if (engine === eng) applyOptions();
        if (result?.blob) {
          downloadBlob(result.blob, `${fileName(t('tabGradient'))}.${extensionForMimeType(result.mimeType)}`);
          flashExportSuccess(recordButton.el);
        }
        return;
      }
      if (eng.isBusy()) return;
      try {
        if (!(await eng.startRecording())) return;
      } catch (err) {
        console.error(err);
        showToast(tl('videoFail'), { kind: 'error' });
        return;
      }
      recordButton.el.classList.add('vt-recording');
      recordStartedAt = Date.now();
      recordLabel().textContent = `${t('videoStopRecordButton')} · 0:00`;
      // busca o rótulo a cada tick: o botão pode ter sido recriado
      recordTimerId = setInterval(() => {
        recordLabel().textContent = `${t('videoStopRecordButton')} ${formatSeconds(Date.now() - recordStartedAt)}`;
      }, 500);
    }

    // start e stop separados de propósito. Antes era uma função só e o timer
    // chamava ELA quando o motor batia no teto de 8s — mas nesse instante
    // isGifRecording() já era false, então a chamada caía no ramo de INICIAR:
    // a gravação recomeçava sozinha, um setInterval novo sobrescrevia o
    // anterior sem limpá-lo (acumulando um por ciclo de 8s, pra sempre) e o
    // GIF nunca era baixado. Agora o timer só sabe PARAR.
    async function stopGif() {
      stopGifTimer();
      const blob = await engine.stopGifRecording();
      gifButton.el.querySelector('.control-button-label').textContent = t('videoGifButton');
      gifButton.el.classList.remove('vt-recording');
      if (blob) {
        downloadBlob(blob, `${fileName(t('tabGradient'))}.gif`);
        flashExportSuccess(gifButton.el);
      }
    }

    function startGif() {
      engine.startGifRecording();
      gifButton.el.classList.add('vt-recording');
      gifStartedAt = Date.now();
      gifLabel().textContent = `${t('videoStopGifButton')} · 0:00`;
      stopGifTimer();
      gifTimerId = setInterval(() => {
        gifLabel().textContent = `${t('videoStopGifButton')} ${formatSeconds(Date.now() - gifStartedAt)}`;
        // o motor para de capturar sozinho no teto de duração (ver
        // GIF_MAX_SECONDS em engine.js) — aqui só finaliza e baixa.
        if (!engine.isGifRecording()) stopGif();
      }, 500);
    }

    function handleGifClick() {
      if (engine.isGifRecording() || gifTimerId) stopGif();
      else startGif();
    }

    let lastSpeed = 1; // a velocidade de antes de desligar
    function buildSidebar() {
      const scrollTop = sidebar.scrollTop; // Sorte fica no fim do painel
      cleanupThemeSelect?.();
      cleanupThemeSelect = null;
      sidebar.innerHTML = '';

      const framePicker = createFrameTilePicker({
        options: frameOptions(),
        value: gradientState.format,
        onChange: (value) => {
          gradientState.format = value;
          if (value === 'paper' && typeof getPngChoice() !== 'string') setPngSize('A4');
          // "full" não está na tabela: mantém a última proporção fixa (a de verdade é medida)
          gradientState.ratio = EXPORT_FRAME_RATIOS[value] ?? gradientState.ratio;
          buildSidebar();
          withViewTransition(applyOptions, { element: previewWrap, name: 'format-preview' });
        },
      });
      sidebar.appendChild(createSection(t('formatSectionTitle'), [framePicker.el], { id: 'format' }));

      if (themes) {
        // o mesmo seletor de tema de todas as abas
        const themeSelect = createPatternTheme({
          themes,
          onChange: () => {
            colorsFromTheme();
            buildSidebar();
            applyOptions();
          },
        });
        cleanupThemeSelect = themeSelect.destroy;
        sidebar.appendChild(createSection(t('themeSectionTitle'), [themeSelect.el], { id: 'theme' }));
      }

      resolutionSlider = createSlider({
        label: t('videoResolutionLabel'),
        min: 8,
        max: 96,
        step: 1,
        value: gradientState.resolution,
        def: FRESH.resolution,
        formatValue: (v) => {
          const { cols, rows } = framedGridDims(v, currentRatio());
          return `${cols}×${rows}`;
        },
        onChange: (value) => {
          gradientState.resolution = value;
          applyOptions();
        },
      });
      const shapeSize = () =>
        createSlider({
          label: t('videoShapeScaleLabel'),
          min: 5,
          max: 300,
          step: 1,
          soft: true,
          def: 100,
          value: Math.round(gradientState.shapeScale * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            gradientState.shapeScale = value / 100;
            applyOptions();
          },
        }).el;
      const gridElements = [
        resolutionSlider.el,
      ];
      // estes desenhos não usam casa nem forma do catálogo
      const own = OWN.includes(gradientState.form);
      const plain = gradientState.smooth || own;
      if (!plain) sidebar.appendChild(createSection(t('videoGridSection'), gridElements, { id: 'grid' }));

      // EXATAMENTE o mesmo catálogo/mecanismo do Espelho — liga/desliga aqui
      // reflete no patternState compartilhado (Azulejo/Espelho também veem).
      const shapesGrid = createShapeToggleGrid({
        label: t('shapesSection'),
        shapes: { ...SHAPES, ...buildCustomShapeDefs(patternState.customShapes) },
        value: patternState.shapesAllowed,
        onChange: (value) => {
          patternState.shapesAllowed = value;
          applyOptions();
        },
      });
      if (!plain) sidebar.appendChild(createSection(t('shapesSection'), [shapesGrid.el, shapeSize()], { id: 'shapes' }));

      // desenhos com faixas têm quantidade e centro; as manchas têm tamanho
      const G = gradientState;
      // zero é desligado: a linha é uma chave, e o controle abre com ela ligada
      const some = (key, max, start) => switchOne('gradient-tiles:' + key, { label: tl(key), min: 0, max, unit: '%', def: 0, start }, () => Math.round(G[key] * 100), (v) => (G[key] = v / 100), applyOptions);
      const pct = (key, min, max, more = {}) => createSlider({ label: tl(key), min, max, step: 1, value: Math.round(G[key] * 100), def: Math.round(FRESH[key] * 100), formatValue: (v) => `${v}%`, onChange: (v) => { G[key] = v / 100; applyOptions(); }, ...more }).el;
      const whole = (key, min, max, formatValue = String) => createSlider({ label: tl(key), min, max, step: 1, value: Math.max(min, G[key]), def: Math.max(min, FRESH[key]), formatValue, onChange: (v) => { G[key] = v; applyOptions(); } }).el;
      // fora das manchas, o tamanho delas só conta quando elas entortam a forma
      let scaleRow = null;
      const showScale = () => (scaleRow.hidden = ['bars', 'mist'].includes(G.form) || (!['cloud', 'blocks'].includes(G.form) && !G.turbulence));
      const gradientElements = [
        createSegmented({ label: tl('form'), options: FORMS.map((v) => ({ value: v, label: tl(v), renderIcon: () => formIcon(v, G.colors, patternState.background) })), value: G.form, onChange: (v) => { history.record(); G.form = v; if (v === 'drip' || v === 'glitch') G.direction = v === 'drip' ? 90 : 0; if (LIVE.includes(v)) G.turbulence = 0; if (beforeMesh && v !== 'mesh') (MESH_LOOK.every((k) => G[k] === meshSet[k]) && Object.assign(G, beforeMesh)), (beforeMesh = null); if (v === 'mesh' && !G.mesh.length) (beforeMesh = Object.fromEntries(MESH_LOOK.map((k) => [k, G[k]]))), Object.assign(G, { mesh: lookOf('beams'), smooth: true, soft: true, turbulence: 0, contrast: 1 }); buildSidebar(); applyOptions(); } }).el,
        ...(KNOBS[G.form] ? ownEls(G) : []),
        !own && createToggleSwitch({ label: tl('smoothOn'), value: G.smooth, onChange: (v) => { history.record(); G.smooth = v; buildSidebar(); applyOptions(); } }).el,
        ...(own || ['cloud', 'mesh', ...LIVE].includes(G.form) ? [] : [whole('bands', 1, 40)]),
        ...(['circle', 'spiral', 'flower', 'mirror'].includes(G.form) ? [pct('cx', -50, 150), pct('cy', -50, 150)] : []),
        (scaleRow = createSlider({
          label: t('gradientScaleLabel'),
          min: 5,
          max: 600,
          step: 1,
          soft: true,
          def: 100,
          value: Math.round(gradientState.scale * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            gradientState.scale = value / 100;
            applyOptions();
          },
        }).el),
        !['bars', 'mist'].includes(G.form) && switchOne('gradient-tiles:turbulence', { label: t('gradientTurbulenceLabel'), min: 0, max: 400, unit: '%', def: 0, start: 50, home: 50 }, () => Math.round(gradientState.turbulence * 100), (v) => (gradientState.turbulence = v / 100), () => (showScale(), applyOptions())),
        // no círculo não há lado: girar não muda nada
        ...(['circle', 'mesh', 'bars', 'blocks', 'cells', 'level', 'split'].includes(G.form) || (G.form === 'mist' && G.mKind === 'ring') ? [] : [createDial({
          label: G.form === 'mist' ? tl('mLit') : t('gradientDirectionLabel'),
          min: 0,
          max: 359,
          step: 1,
          value: gradientState.direction,
          def: FRESH.direction,
          onChange: (value) => {
            gradientState.direction = value;
            applyOptions();
          },
        }).el]),
      ].filter(Boolean);
      if (!['cloud', 'blocks'].includes(G.form)) {
        // aparece e some com a Turbulência: embaixo dela, pra não empurrar o slider na mão
        gradientElements.splice(gradientElements.indexOf(scaleRow), 1);
        gradientElements.push(scaleRow);
      }
      showScale();
      sidebar.appendChild(createSection(t('gradientSectionTitle'), gradientElements, { id: 'gradient' }));
      if (gradientState.speed > 0) lastSpeed = gradientState.speed;
      sidebar.appendChild(createSection(tl('motion'), [
        createToggleSwitch({ label: tl('motion'), value: gradientState.speed > 0, onChange: (v) => ((gradientState.speed = v ? lastSpeed : 0), applyOptions(), buildSidebar()) }).el,
        ...(gradientState.speed > 0 ? [createSlider({
          label: t('gradientSpeedLabel'),
          min: 0,
          max: 600,
          step: 1,
          soft: true,
          def: 100,
          value: Math.round(gradientState.speed * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            gradientState.speed = value / 100;
            if (value) lastSpeed = gradientState.speed;
            applyOptions();
          },
        }).el] : []),
      ], { id: 'gr-motion', lead: true }));
      if (G.form === 'mesh') sidebar.appendChild(createSection(tl('knots'), knotEls(), { id: 'gr-knots' }));
      if (!['bars', 'mist'].includes(G.form)) sidebar.appendChild(createSection(tl('tone'), [
        pct('contrast', 10, 600, { soft: true, def: 100 }),
        pct('balance', -100, 100, { formatValue: (v) => `${v > 0 ? '+' : ''}${v}%` }),
        ...(own || G.form === 'mesh' ? [] : [whole('levels', 1, 12, (v) => (v < 2 ? tl('smooth') : String(v)))]),
        ...(plain ? [] : [some('jitter', 200, 40), pct('minSize', 0, 100), some('empty', 95, 25)]),
        ...(own || G.form === 'mesh' ? [] : [whole('colorLoop', 1, 12)]),
        ...(plain ? [] : [createToggleSwitch({ label: tl('flip'), value: G.flip, onChange: (v) => { G.flip = v; applyOptions(); } }).el]),
      ], { id: 'gr-tone' }));
      const finishBox = createFinishSection({ state: G, update: applyOptions, rebuild: buildSidebar, svg: true, moves: () => G.speed > 0 });

      // o mesmo bloco de cores das outras abas, só que as cores são o gradiente
      const gradientColorEls = createPatternColors({
        background: false,
        label: t('videoGradientLabel'),
        source: { get: () => gradientState.colors, set: (c) => (gradientState.colors = c) },
        onChange: applyOptions,
        onRebuild: buildSidebar,
      });
      if (!plain) gradientColorEls.push(createToggleSwitch({ label: tl('soft'), value: G.soft, onChange: (v) => { G.soft = v; applyOptions(); } }).el);
      gradientColorEls.push(createPatternBackground({ onChange: applyOptions }));
      sidebar.appendChild(createSection(t('colorsSection'), gradientColorEls, { id: 'colors' }));
      sidebar.appendChild(createPatternHarmonySection({ source: { get: () => gradientState.colors, set: (c) => (gradientState.colors = c) }, onChange: applyOptions, onRebuild: buildSidebar }));
      sidebar.appendChild(finishBox);

      freezeButton = createButton({
        label: engine.isPaused() ? t('videoUnfreezeButton') : t('videoFreezeButton'),
        onClick: togglePause,
      });
      freezeButton.el.classList.toggle('is-on', !!engine.isPaused());
      luckyButton = createButton({ label: tl('lucky'), onClick: lucky });
      const mixButton = createButton({ label: tl('mix'), onClick: remix });
      // um loop que emenda (o fim funde com o começo) e baixa sozinho
      loopButton = createButton({ label: tl('video'), variant: 'primary', onClick: handleLoopClick });
      paintLoopButton();
      recordButton = createButton({
        label: tl('free'),
        onClick: handleRecordClick,
      });
      gifButton = createButton({
        label: t('videoGifButton'),
        onClick: handleGifClick,
      });
      // gravação em curso sobrevive à reconstrução do painel
      if (engine.isRecording()) {
        recordButton.el.classList.add('vt-recording');
        recordLabel().textContent = `${t('videoStopRecordButton')} ${formatSeconds(Date.now() - recordStartedAt)}`;
      }
      if (engine.isGifRecording() || gifTimerId) {
        gifButton.el.classList.add('vt-recording');
        gifLabel().textContent = `${t('videoStopGifButton')} ${formatSeconds(Date.now() - gifStartedAt)}`;
      }
      pngButton = createButton({ label: tl('png'), variant: 'primary', onClick: savePng });
      const svgButton = createButton({
        label: 'SVG',
        onClick: async () => {
          await saveVector(await eng.exportSVG(isClear()), `${fileName(t('tabGradient'))}.svg`, gradientState);
          flashExportSuccess(svgButton.el);
        },
      });
      const dock = createDock({ history, preset: mine.select(), presetName: mine.nameField(), savePreset: mine.saveButton(), deletePreset: mine.deleteButton(), lucky: luckyButton, make: [mixButton, freezeButton], other: [svgButton, gifButton], png: pngButton, video: loopButton, studio: { still: (long) => eng.exportPNG(long), canvas: () => canvas, seconds: () => gradientState.secs } });
      sidebar.appendChild(dock);
      exportSection = createExportSection({ ratio: currentRatio, video: true, toTexture: (long) => eng.exportPNG(long), clear: true, extra: [recordButton.el], seconds: () => gradientState.secs, length: [gradientState.secs, (v) => ((gradientState.secs = v), history.recordSoon())] });
      sidebar.appendChild(exportSection.el);
      arrangePanel(sidebar, createSection);
      history.refresh();
      
      sidebar.scrollTop = scrollTop;
    }

    buildSidebar();

    stage.appendChild(resultTitle);
    stage.appendChild(previewWrap);
    root.appendChild(sidebar);
    root.appendChild(stage);
    container.appendChild(root);

    // applyOptions() SÓ depois de inserir na página: o formato "Tela cheia"
    // mede o espaço disponível de verdade (computeFullBox), e num elemento
    // ainda fora do documento toda medida é 0 — o preview saía do tamanho da
    // janela inteira, estourando o stage.
    applyOptions();

    engine.start();

    // "Tela cheia" precisa remedir quando a janela muda de tamanho (ou o
    // celular gira). Passa por rAF pra não recalcular a grade dezenas de
    // vezes durante o arraste do canto da janela; e é removido no unmount —
    // listener de window sobrevive à troca de aba se ninguém tirar.
    let resizeRaf = null;
    const onResize = () => {
      relayout(); // formato fixo também depende da altura da janela
    };
    const relayout = () => {
      if (resizeRaf != null) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        applyOptions();
      });
    };
    window.addEventListener('resize', onResize);
    // entrar/sair da tela cheia (F) muda a caixa em qualquer formato
    document.addEventListener('fullscreenchange', relayout);
    cleanupResize = () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', relayout);
      if (resizeRaf != null) cancelAnimationFrame(resizeRaf);
      resizeRaf = null;
    };

    cleanupLang = onLangChange(() => {
      resultTitle.textContent = t('tabGradient');
      buildSidebar();
    });
  },

  unmount() {
    if (cleanupHistory) {
      cleanupHistory();
      cleanupHistory = null;
    }
    if (recordTimerId) {
      clearInterval(recordTimerId);
      recordTimerId = null;
    }
    if (gifTimerId) {
      clearInterval(gifTimerId);
      gifTimerId = null;
    }
    if (engine) {
      // gravando ainda: o vídeo até aqui baixa antes de fechar
      const eng = engine;
      if (eng.isRecording()) {
        eng.stopRecording()
          .then((r) => r?.blob?.size && downloadBlob(r.blob, `${fileName(t('tabGradient'))}.${extensionForMimeType(r.mimeType)}`))
          .catch((err) => console.error(err))
          .finally(() => eng.destroy());
      } else eng.destroy();
      engine = null;
    }
    if (cleanupResize) {
      cleanupResize();
      cleanupResize = null;
    }
    cleanupThemeSelect?.();
    cleanupThemeSelect = null;
    if (cleanupLang) {
      cleanupLang();
      cleanupLang = null;
    }
  },
};


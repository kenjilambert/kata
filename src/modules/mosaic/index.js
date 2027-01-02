import { fresh, freshTheme } from '../../core/shuffle.js';
import { weldText, createSvgView } from '../../core/vector.js';
import { showToast } from '../../ui/toast.js';
import { createDial } from '../../ui/controls/dial.js';
import { arrangePanel } from '../../ui/steps.js';
import { LOOSE, rollLoose } from '../../core/loose.js';
import { createLooseSection } from '../../ui/looseSection.js';
import { t, onLangChange, getLang, words } from '../../core/i18n.js';
import { keepDrawing } from '../../core/palette.js';
import { showError } from '../../ui/toast.js';
import { sheetReserve } from '../../ui/phoneSheet.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createStepper } from '../../ui/controls/stepper.js';
import { createIconSelect } from '../../ui/controls/iconSelect.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { exportSvgString, rasterizeSvgToPng, EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { getPngSize, getPngChoice, setPngSize } from '../../core/exportSize.js';
import { createExportSection } from '../../ui/exportSection.js';
import { saveImage } from '../../core/saveImage.js';
import { print, setPrint, printPixels, svgInCm, PRINT_CM, PRINT_DPI } from '../../core/printSize.js';
import { createScene, SCENES } from './scene.js';
import { createMyPresets } from '../../ui/myPresets.js';
import { createDock } from '../../ui/dock.js';
import { motionSvg } from './motionSvg.js';
import { createTileMotionKit, pickMotion, restoreMotion } from '../../ui/tileMotionKit.js';
import { sanitizeSnapshot, clampNumber } from '../grid-icons/snapshot.js';
import { withViewTransition } from '../../ui/viewTransition.js';
import { exportSeamlessPatternAsAi } from '../../core/aiPatternExport.js';
import { listenForPaste, loadImageAsset } from '../../core/clipboard-input.js';
import { openDrawCanvas } from '../../ui/drawCanvas.js';
import { randomSeed } from '../../core/seed.js';
import { patternState, fileName, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { gradientPreviewBackground } from '../../core/gradient.js';
import { buildMosaicSvg, closeCycle, cycleOf, seamOf, pickSome, ARRANGES, OFFSETS } from './generator.js';
import { loadThemes, applyTheme } from '../../core/themes.js';
import { createPatternShapes, createPatternColors, createPatternTheme, createPatternHarmonySection } from '../../ui/patternEditors.js';
import { createHistory } from '../../ui/history.js';
import { pickPattern, restorePattern } from '../../core/patternSnapshot.js';

// tudo o que o Mosaico lê da receita do Azulejo (ver buildMosaicSvg) — as
// imagens (guia/estrutura) ficam de fora: o histórico guarda só valores.
const PATTERN_KEYS = [
  'themeKey', 'seed', 'resolution', 'fillDensity', 'subdivisionChance', 'detailGradient',
  'fillEnabled', 'strokeEnabled', 'strokeColor', 'strokeWidth', 'strokeOutlineWidth',
  'gradientFillEnabled', 'gradientFillAngle', 'gradientStops',
  'grainEnabled', 'grainIntensity', 'grainSize', 'grainColor',
  'rotation', 'loose', 'symmetry', 'background', 'colors', 'shapesAllowed', 'shapeForms', 'customShapes', 'customShapeCounter',
  'harmonyBaseColor', 'harmonyCount', 'harmonyKind', 'transparentBg', 'blackIcon', 'invertColors',
];
// do mosaicState, só a imagem da máscara (elemento/URL) não entra
let looseOpen = true; // fica como a pessoa deixou
const MOSAIC_SKIP = ['maskImageUrl', 'maskImageEl'];

const L = {
  pt: {
    seam_on: 'Repete sem emenda, com {n} azulejos por repetição.',
    seam_ok: 'O desenho atual já repete sem emenda.',
    seam_count: 'O desenho atual não repete: com {n} o arranjo não fecha. Ligue pra acertar colunas e linhas.',
    seam_gap: 'O desenho atual não repete: falta espaço na borda. Ligue pra manter o mesmo espaço entre as repetições.',
    seam_mask: 'O desenho atual não repete: a densidade muda de uma borda pra outra. Ligue pra igualar as bordas.',
    seam_cut: 'O desenho atual não repete: há peças cortadas na borda. Ligue pra elas continuarem do outro lado.',
  },
  en: {
    seam_on: 'Repeats without a seam, {n} tiles per repeat.',
    seam_ok: 'The current drawing already repeats without a seam.',
    seam_count: 'The current drawing doesn’t repeat: with {n} the arrangement doesn’t close. Turn on to fix columns and rows.',
    seam_gap: 'The current drawing doesn’t repeat: there is no gap at the edge. Turn on to keep the same gap between repeats.',
    seam_mask: 'The current drawing doesn’t repeat: density changes from one edge to the other. Turn on to match the edges.',
    seam_cut: 'The current drawing doesn’t repeat: some pieces are cut at the edge. Turn on so they continue on the other side.',
  },
};
const tl = (k) => words(L)[k];
const MAX_GAP = 120;
const MAX_CELLS = 8;
const GRADIENT_SHAPES = ['linear', 'radial', 'reflected'];
// direção/ângulo faz sentido pra linear e refletido; só o radial usa um
// centro fixo em vez disso.
const SHAPES_WITH_ANGLE = ['linear', 'reflected'];

function renderGradientShapeIcon(shape) {
  const icon = document.createElement('span');
  icon.className = 'mo-gradient-icon';
  icon.style.background = gradientPreviewBackground(shape);
  return icon;
}

// creme da marca: vai atrás do que sai sem fundo e sumiria no escuro
const CREAM = '#f1eec0';
const TILE_SIZE = 80;
const MIN_TILES = 2;
const MAX_TILES = 16;

// mesmas proporções do Azulejo/Espelho/Gradiente/Som + "Tela cheia" — o
// Mosaico não tem um motor ao vivo redesenhando quadro a quadro (é um SVG
// estático, recalculado só quando algum controle muda, ver render()), mas
// como SVG escala sem perder nitidez, "Tela cheia" aqui é mais simples que
// nos outros módulos: só precisa CASAR a proporção da grade (tilesX/tilesY)
// com a caixa medida na tela (ver computeFullBox), não controlar pixels de
// um canvas.
function frameOptions() {
  return [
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

// área MÍNIMA usada como referência ao trocar de formato — sem isso, logo
// com uma grade pequena na mão (2×2), a conta de baixo tentava preservar uma área de só 4 ladrilhos:
// pra proporções perto de 1:1 (como 4:5), arredondar sqrt(4/0.8)≈2 e
// 2×0.8≈2 devolvia os MESMOS 2×2 de antes — parecia que o botão não fazia
// nada. Com uma área de referência maior, toda troca de formato reorganiza
// a grade de um jeito visível.
const MIN_FORMAT_AREA = 48;
// colunas e linhas escolhidas na mão: nenhum formato manda nelas
const OWN_GRID = 'own';

// recalcula tilesX/tilesY pra bater com a proporção pedida, preservando (o
// mais perto possível) o número TOTAL de ladrilhos que já estava em uso —
// trocar de formato reorganiza a grade, não some com metade dos ladrilhos
// nem dobra a densidade de repente.
// minArea 0 = só reajusta a proporção mantendo a área que a pessoa escolheu
// (usado no resize da janela, que não deve inflar uma grade pequena).
function tilesForFormat(ratio, currentTilesX, currentTilesY, { minArea = MIN_FORMAT_AREA, exact = false, by = { x: 1, y: 1 } } = {}) {
  const area = Math.max(minArea, currentTilesX * currentTilesY);
  if (exact) {
    // 2:3 sai 2:3: entre as grades que dão a proporção certa, a de tamanho mais perto
    let best = null;
    for (let y = MIN_TILES; y <= MAX_TILES; y++) {
      const x = Math.round(y * ratio);
      if (x % by.x || y % by.y) continue; // sem emenda: só grades que fecham o desenho
      if (x < MIN_TILES || x > MAX_TILES || Math.abs(x / y / ratio - 1) > 0.011) continue;
      const off = Math.abs(y - Math.sqrt(area / ratio));
      const times = (x * y) / area;
      const far = times >= 2.3 || times <= 0.43; // só quando não há outra
      if (!best || (far === best.far ? off < best.off : best.far)) best = { off, far, tilesX: x, tilesY: y };
    }
    if (best) return { tilesX: best.tilesX, tilesY: best.tilesY };
  }
  let tilesY = Math.round(Math.sqrt(area / ratio));
  let tilesX = Math.round(tilesY * ratio);
  tilesX = Math.max(MIN_TILES, Math.min(MAX_TILES, tilesX));
  tilesY = Math.max(MIN_TILES, Math.min(MAX_TILES, tilesY));
  return { tilesX, tilesY };
}

// estado só do Mosaico (tamanho da grade, máscara de densidade) — igual ao
// patternState do Azulejo, vive no escopo do módulo (não dentro de mount())
// pra sobreviver a trocar de aba e voltar, em vez de resetar toda vez.
const mosaicState = {
  format: 'full',
  tilesX: 8,
  tilesY: 8,
  gap: 0,
  mosaicSeed: randomSeed(),
  // por padrão o mosaico é uniforme (mesma densidade em todo tile, só
  // escalando o fillDensity do Azulejo pra cima ou pra baixo). O gradiente
  // de densidade (variação por posição) é opt-in via densityMask.enabled.
  uniformDensity: 1,
  // como os azulejos se repetem, e quanto cabe em cada um (0 = igual ao Azulejo)
  arrange: 'all',
  offset: 'none', // reta, tijolo ou meio salto
  cells: 0,
  shapeCount: 0,
  tileColors: 0,
  densityMask: {
    enabled: false,
    source: 'gradient',
    shape: 'linear',
    angleDeg: 0,
    centerX: 0.5,
    centerY: 0.5,
    mode: 'center-out',
    smoothness: 0.5,
  },
  maskImageUrl: null,
  maskImageEl: null,
  // "Padrão sem emenda": trava gap em 0 (o espaçamento não tem margem espelhada
  // na borda externa da imagem, então repetir a imagem lado a lado mostraria
  // um espaçamento inconsistente bem na emenda) e restringe a máscara de
  // densidade a formas que realmente casam nos dois lados (ver
  // core/gradient.js: linear pula de 1 pra 0 na emenda; refletido só casa
  // se o eixo for 0°/90°; radial já é seguro pois esta UI não expõe
  // centerX/centerY, então o centro fica sempre travado em 0.5/0.5).
  // Os valores anteriores ficam guardados aqui pra restaurar ao desligar.
  seamless: false,
  gapBeforeSeamless: 0,
  densityMaskBeforeSeamless: null,
};

// O link leva só valores: a imagem da máscara e as formas enviadas pela pessoa
// não cabem nele. Sem a imagem, a máscara segue pelo gradiente.
function mosaicForLink(snap) {
  delete snap.p.customShapes;
  delete snap.p.customShapeCounter;
  delete snap.m.densityMaskBeforeSeamless;
  if (snap.m.densityMask.source !== 'gradient') snap.m.densityMask.source = 'gradient';
  return snap;
}

// O que chega por link é texto de fora: cada valor volta pra faixa do seu
// controle. A receita passa pela mesma limpeza do Azulejo. null = recusa.
function cleanMosaicLink(snap, themeKeys) {
  const p = sanitizeSnapshot(snap?.p, themeKeys);
  if (!p) return null;
  const src = snap.m && typeof snap.m === 'object' ? snap.m : {};
  const m = { densityMaskBeforeSeamless: null };
  const number = (from, to, key, min, max, integer = false) => {
    const v = clampNumber(from[key], min, max, integer);
    if (v !== undefined) to[key] = v;
  };
  const option = (from, to, key, allowed) => {
    if (allowed.includes(from[key])) to[key] = from[key];
  };
  option(src, m, 'format', ['full', OWN_GRID, ...Object.keys(EXPORT_FRAME_RATIOS)]);
  option(src, m, 'seamless', [true, false]);
  number(src, m, 'tilesX', MIN_TILES, MAX_TILES, true);
  number(src, m, 'tilesY', MIN_TILES, MAX_TILES, true);
  number(src, m, 'gap', 0, MAX_GAP, true);
  number(src, m, 'gapBeforeSeamless', 0, MAX_GAP, true);
  option(src, m, 'arrange', ARRANGES);
  option(src, m, 'offset', OFFSETS);
  number(src, m, 'cells', 0, MAX_CELLS, true);
  number(src, m, 'shapeCount', 0, 60, true);
  number(src, m, 'tileColors', 0, 16, true);
  number(src, m, 'mosaicSeed', 0, 4294967295, true);
  number(src, m, 'uniformDensity', 0, 2);
  const mask = src.densityMask && typeof src.densityMask === 'object' ? src.densityMask : {};
  m.densityMask = { source: 'gradient' };
  option(mask, m.densityMask, 'enabled', [true, false]);
  option(mask, m.densityMask, 'shape', GRADIENT_SHAPES);
  option(mask, m.densityMask, 'mode', ['center-out', 'edge-out']);
  number(mask, m.densityMask, 'angleDeg', 0, 359, true);
  number(mask, m.densityMask, 'centerX', 0, 1);
  number(mask, m.densityMask, 'centerY', 0, 1);
  number(mask, m.densityMask, 'smoothness', 0, 1);
  // o movimento confere as próprias faixas (restoreMotion)
  return { m, p, t: snap.t };
}

let mountedOnce = false;
let cleanupPaste = null;
// o começo da aba, de onde todo preset pronto parte
const FRESH = { gap: 0, uniformDensity: 1, arrange: 'all', offset: 'none', cells: 0, shapeCount: 0, tileColors: 0, seamless: false };
const MIX = [2016275657, 2025948376];
const FRESH_MASK = structuredClone(mosaicState.densityMask);
let cleanupLang = null;
let cleanupGradientShapeSelect = null;
let cleanupResize = null;
let cleanupHistory = null;
let cleanupScene = null;
// o que é do mount e não tem outro dono: listeners de document do combo de
// Tema e o blob URL da prévia de repetição
let cleanupMount = null;

export const mosaicModule = {
  id: 'mosaic',
  label: () => t('tabMosaic'),

  async mount(container) {
    // tema, formas e cores: os mesmos do Azulejo, editáveis daqui também
    const themes = await loadThemes();
    // a aba pode abrir sem o Azulejo ter montado antes (link/recarga direto
    // no Mosaico): aplica o tema inicial igual ao Azulejo, senão sai vazio
    if (!isPatternStateInitialized()) {
      markPatternStateInitialized();
      const themeKeys = Object.keys(themes);
      applyTheme(themeKeys.find((k) => k !== 'blank') ?? themeKeys[0], themes);
      patternState.resolution = 3; // mesma grade com que o Azulejo abre
    }
    let destroyTheme = null;
    let themeSelect = null;
    let builtTheme = '';
    let lentHand = false;
    // pattern = a "receita" do Azulejo, sempre lida ao vivo (é o mesmo
    // objeto compartilhado — qualquer mudança feita na aba Azulejo aparece
    // aqui na próxima vez que esta aba for montada, e vice-versa).
    const pattern = patternState;
    const state = mosaicState;

    // só na primeira vez que abre: trocar de aba e voltar não pode desmanchar
    if (!mountedOnce) {
      // com 2 × 2, uma tela 4:3 passava por "já cabe" e abria quase vazio e quadrado
      state.tilesX = Math.round(Math.sqrt(MIN_FORMAT_AREA));
      state.tilesY = state.tilesX;
      state.uniformDensity = 0.5;
    }
    mountedOnce = true;

    const root = document.createElement('div');
    root.className = 'mo-layout';

    const sidebar = document.createElement('div');
    sidebar.className = 'mo-controls';

    const stage = document.createElement('div');
    stage.className = 'mo-stage';

    const resultTitle = document.createElement('div');
    resultTitle.className = 'mo-result-title';
    resultTitle.textContent = t('mosaicResultTitle');

    const previewWrap = document.createElement('div');
    previewWrap.className = 'mo-preview-wrap';
    const preview = document.createElement('div');
    preview.className = 'mo-preview';
    previewWrap.appendChild(preview);

    // espaço que sobra na tela pro preview no formato "Tela cheia" — MESMA
    // conta de computeFullBox em video-tiles/gradient-tiles/sound-tiles.
    // Diferente deles, aqui só precisamos da RAZÃO w/h (o Mosaico é SVG,
    // que já escala sem perder nitidez via width:100%/height:auto no CSS —
    // ver .mo-preview svg — então "caber na tela" é só casar tilesX/tilesY
    // com essa proporção, não controlar pixel nenhum de canvas).
    // última proporção usada no "Tela cheia" e tamanho da janela nessa hora:
    // o resize só refaz a grade quando a proporção muda de verdade
    let lastFullRatio = 0;
    const lastWindow = { w: 0, h: 0 };
    function rememberFullRatio(ratio) {
      lastFullRatio = ratio;
      lastWindow.w = window.innerWidth;
      lastWindow.h = window.innerHeight;
    }

    function computeFullBox() {
      void stage.offsetWidth; // força o reflow antes de ler as medidas
      const cs = getComputedStyle(stage);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padBottom = parseFloat(cs.paddingBottom) || 0;
      const w = Math.max(160, (stage.clientWidth || window.innerWidth) - padX);
      const wide = window.matchMedia('(min-width: 769px)').matches;
      // no computador a arte fica no meio do palco: medir o topo dela fazia a
      // conta depender da altura de agora, e a grade crescia a cada medida
      const title = resultTitle.offsetParent ? resultTitle.offsetHeight + (parseFloat(cs.rowGap) || 0) : 0;
      const top = wide ? stage.getBoundingClientRect().top + stage.clientTop + (parseFloat(cs.paddingTop) || 0) + title : previewWrap.getBoundingClientRect().top;
      // no computador o palco já tem altura certa: passar dela espremia a imagem
      const free = wide ? stage.getBoundingClientRect().top + stage.clientTop + stage.clientHeight - padBottom - top : Infinity;
      const h = Math.max(160, Math.min(free, window.innerHeight - top - sheetReserve() - padBottom - (sheetReserve() ? 40 : 12)));
      return { w: Math.round(w), h: Math.round(h) };
    }

    // o mosaico inteiro cabe no palco, como nas outras abas: os azulejos são
    // inteiros, então a proporção nunca bate exata com a da área livre
    function fitHeight() {
      const vb = preview.querySelector('svg')?.viewBox.baseVal;
      preview.style.margin = '0 auto';
      preview.style.maxWidth = vb?.height && !document.fullscreenElement ? `${Math.floor((computeFullBox().h * vb.width) / vb.height)}px` : '';
    }

    function shuffle() {
      // cada sorteio é uma versão própria no histórico
      history.record();
      state.mosaicSeed = randomSeed();
      render();
      rasterThumb().then(() => history.record());
    }

    // Sorte: muda o jeito inteiro, não só os desenhos
    function lucky() {
      mine.clear();
      history.record();
      const pick = (a) => a[Math.floor(Math.random() * a.length)];
      const r = (a, b) => a + Math.random() * (b - a);
      if (Math.random() < 0.6) applyTheme(freshTheme(themes), themes);
      state.mosaicSeed = randomSeed();
      state.arrange = fresh('mosaico', ARRANGES);
      state.offset = pick(['none', 'none', 'none', 'brick', 'drop']);
      state.cells = pick([1, 2, 2, 3, 3, 4, 5]);
      state.shapeCount = Math.min(pick([0, 1, 2, 2, 3, 4]), Math.max(1, (pattern.shapesAllowed?.length || 1) - 1));
      state.tileColors = Math.min(pick([0, 0, 1, 2]), Math.max(1, (pattern.colors?.length || 1) - 1));
      state.uniformDensity = Math.round(r(100, 200)) / 100;
      state.gap = pick([0, 0, 0, 0, 4, 12, 30]);
      patternState.loose = rollLoose();
      const mask = state.densityMask;
      // a máscara de imagem ou desenho é da pessoa: fica
      if (mask.source === 'gradient' || !state.maskImageEl) {
        Object.assign(mask, { source: 'gradient', enabled: Math.random() < 0.3, shape: pick(GRADIENT_SHAPES), angleDeg: Math.floor(r(0, 360)), mode: pick(['center-out', 'edge-out']), smoothness: Math.round(r(3, 10)) / 10 });
        if (state.seamless && mask.enabled) sanitizeDensityMaskForSeamless();
      }
      const box = state.format === 'full' ? computeFullBox() : null;
      const ratio = box ? box.w / box.h : (EXPORT_FRAME_RATIOS[state.format] ?? sheetRatio());
      Object.assign(state, tilesForFormat(ratio, 1, 1, { exact: !box, minArea: pick(state.cells > 3 ? [6, 12, 24] : [12, 24, 48, 96]) }));
      rememberFullRatio(ratio);
      buildSidebar();
      render();
      rasterThumb().then(() => history.record());
    }

    // o preview é SVG (não canvas): a miniatura do histórico sai de um
    // canvas pequeno redesenhado a partir do SVG logo depois de cada render
    const thumbCanvas = document.createElement('canvas');
    let lastSvg = '';
    const showArt = createSvgView(preview);
    let thumbTimer = 0;
    let thumbToken = 0;
    let thumbDrawn = false;
    function rasterThumb() {
      clearTimeout(thumbTimer);
      const token = ++thumbToken;
      const svg = lastSvg;
      return new Promise((resolve) => {
        if (!svg) return resolve();
        const img = new Image();
        // blob URL em vez de data URI: o SVG pode ter MBs, e encodeURIComponent
        // dobraria isso na memória
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        img.onload = () => {
          URL.revokeObjectURL(url);
          if (token === thumbToken) {
            const w = img.naturalWidth || state.tilesX * TILE_SIZE;
            const h = img.naturalHeight || state.tilesY * TILE_SIZE;
            const k = 160 / Math.max(w, h, 1);
            thumbCanvas.width = Math.max(1, Math.round(w * k));
            thumbCanvas.height = Math.max(1, Math.round(h * k));
            const ctx = thumbCanvas.getContext('2d');
            // a miniatura vira JPEG, sem alfa: sem fundo, a silhueta preta sumia
            ctx.fillStyle = CREAM;
            ctx.fillRect(0, 0, thumbCanvas.width, thumbCanvas.height);
            ctx.drawImage(img, 0, 0, thumbCanvas.width, thumbCanvas.height);
            motion.dressCanvas(thumbCanvas);
            thumbDrawn = true;
          }
          resolve();
        };
        img.onerror = () => {
          URL.revokeObjectURL(url);
          resolve();
        };
        img.src = url;
      });
    }

    // silhueta preta sai sem fundo (ver buildMosaicSvg)
    const isBlackSilhouette = () => pattern.blackIcon && !pattern.invertColors;

    // PNG do mosaico na tela (long = lado maior)
    function pngBlob(long, background = null) {
      flushRender();
      return motion.dress(rasterizeSvgToPng(lastSvg, { targetSize: long, background }));
    }

    // refeitos a cada buildSidebar
    let exportSection = null;
    let cmSlider = null;
    let pngButtonEl = null;
    let exportingPng = false;
    function sheetRatio() {
      const out = state.seamless ? 0 : state.gap; // sem emenda, meio espaço de cada lado
      return (state.tilesX * (TILE_SIZE + state.gap) - out) / (state.tilesY * (TILE_SIZE + state.gap) - out);
    }
    function sayCm(v) {
      return String(Math.round(v * 10) / 10).replace('.', getLang() === 'en' ? '.' : ',');
    }
    /** quantos centímetros tem uma repetição, pra PNG, SVG e padrão do Illustrator */
    function printControls() {
      const on = createToggleSwitch({ label: t('mosaicPrint'), value: print.on, onChange: (v) => (setPrint({ on: v }), buildSidebar()) }).el;
      if (!print.on) return [on];
      const wide = (cmSlider = createSlider({ label: t('mosaicPrintWide'), min: PRINT_CM[0], max: PRINT_CM[1], step: 0.5, value: print.cm, formatValue: (v) => `${sayCm(v)} cm`, onChange: (v) => (setPrint({ cm: v }), exportSection?.refresh(), (wornSize.value = v), wornScene?.size(v)) }));
      const dpi = createSegmented({ label: t('mosaicPrintDpi'), options: PRINT_DPI.map((v) => ({ value: String(v), label: String(v) })), value: String(print.dpi), onChange: (v) => (setPrint({ dpi: +v }), exportSection?.refresh()) });
      return [on, wide.el, dpi.el];
    }
    function printNote() {
      if (!print.on) return false;
      const p = printPixels(print, sheetRatio());
      return [p.size, t(p.cut ? 'mosaicPrintCut' : 'mosaicPrintNote').replace('{a}', sayCm(print.cm)).replace('{b}', sayCm(p.high)).replace('{d}', Math.round(p.dpi))];
    }
    async function downloadPng() {
      if (exportingPng) return;
      exportingPng = true;
      try {
        flushRender();
        const paper = print.on ? printPixels(print, sheetRatio()) : null;
        await saveImage(await motion.dress(rasterizeSvgToPng(lastSvg, { targetSize: paper ? Math.max(...paper.size) : getPngSize() })), `${fileName(t('tabMosaic'))}.png`, { dpi: paper?.dpi || 0 });
        if (pngButtonEl) flashExportSuccess(pngButtonEl);
      } catch (err) {
        showError('exportPngErrorToast', err);
      } finally {
        exportingPng = false;
      }
    }

    const capture = () => {
        const m = {};
        for (const [k, v] of Object.entries(state)) if (!MOSAIC_SKIP.includes(k)) m[k] = v && typeof v === 'object' ? structuredClone(v) : v;
        return { m, p: pickPattern(PATTERN_KEYS), t: pickMotion() };
    };
    const restore = (snap) => {
      mine.mark();
        const m = snap?.m && typeof snap.m === 'object' ? snap.m : {};
        for (const [k, v] of Object.entries(m)) {
          if (MOSAIC_SKIP.includes(k) || !(k in state)) continue;
          if (k === 'densityMask' && v && typeof v === 'object') Object.assign(state.densityMask, v);
          else state[k] = v;
        }
        if (!OFFSETS.includes(m.offset)) state.offset = 'none'; // peça de antes da Repetição
        restorePattern(snap?.p);
        restoreMotion(snap?.t);
        mine.sync();
        buildSidebar();
        render();
    };
    const mine = createMyPresets({
      id: 'mosaic',
      wear([id, , , theme, { area, mask, ...over }, pattern = {}]) {
        motion.clearEffects();
        applyTheme(theme, themes);
        // os prontos têm número fixo: o que a pessoa escolheu abre sempre igual
        const mix = id === 'mosaic' ? [randomSeed(), randomSeed()] : MIX;
        [patternState.seed, state.mosaicSeed] = mix;
        Object.assign(patternState, { loose: {}, shapeForms: {} }, pattern);
        const box = state.format === 'full' ? computeFullBox() : null;
        const ratio = box ? box.w / box.h : (EXPORT_FRAME_RATIOS[state.format] ?? sheetRatio());
        Object.assign(state, FRESH, over, tilesForFormat(ratio, 1, 1, { exact: !box, minArea: area }));
        Object.assign(state.densityMask, FRESH_MASK, mask);
        rememberFullRatio(ratio);
        render();
      }, capture, restore, before: () => history.record(), rebuild: () => (buildSidebar(), history.record()) });
    const history = createHistory({
      id: 'mosaic',
      capture,
      restore,
      canvas: () => (thumbDrawn ? thumbCanvas : null),
      exportBlob: (long) => pngBlob(long),
      actions: { lucky, png: downloadPng, pause: () => motion.toggle() },
      stage: () => previewWrap,
      forLink: mosaicForLink,
      // só o que saiu do padrão mora em loose: o link pode trazer qualquer um
      linkShape: (snap) => ((snap.p.loose = { ...Object.fromEntries(LOOSE.map((l) => [l[0], 0])), mix: 0 }), snap),
      cleanLink: (snap) => cleanMosaicLink(snap, Object.keys(themes)),
    });
    const offHistoryKeys = history.listenKeys();
    cleanupHistory = () => {
      clearTimeout(thumbTimer);
      offHistoryKeys();
      history.destroy();
    };

    // ao estilo da prévia de padrão do Illustrator: 3x3 cópias do mesmo
    // tile, a do meio em opacidade cheia (é o resultado real) e as 8 ao
    // redor em 50% (mostram a repetição sem chamar mais atenção que o
    // próprio padrão) — em vez de um background-repeat genérico, deixa
    // claro que aquilo ali é a mesma arte se repetindo.
    const repeatPreviewWrap = document.createElement('div');
    repeatPreviewWrap.className = 'mo-repeat-preview-wrap';
    const repeatPreview = document.createElement('div');
    repeatPreview.className = 'mo-repeat-preview';
    const repeatCanvas = document.createElement('canvas');
    const repeatEdge = document.createElement('span');
    repeatEdge.className = 'mo-repeat-edge';
    repeatPreview.append(repeatCanvas, repeatEdge);
    // cada módulo ocupa pixels inteiros: em fração, o navegador deixava um fio
    // claro entre uma repetição e outra
    let treatedTile = null; // com efeito ligado, a repetição mostra o que o PNG leva
    async function paintRepeat() {
      const url = repeatUrl;
      if (!url || worn) return;
      const img = new Image();
      img.src = treatedTile || url;
      await img.decode().catch(() => {});
      const box = repeatPreview.getBoundingClientRect();
      if (url !== repeatUrl || (treatedTile && img.src !== treatedTile) || !img.naturalWidth || !box.width) return;
      const dpr = Math.min(3, window.devicePixelRatio || 1);
      const W = (repeatCanvas.width = Math.round(box.width * dpr));
      const H = (repeatCanvas.height = Math.round(box.height * dpr));
      const ratio = state.tilesX / state.tilesY;
      const w = Math.max(4, Math.round(Math.min(W / 2.6, (H / 1.7) * ratio)));
      const h = Math.max(4, Math.round(w / ratio));
      const one = document.createElement('canvas');
      one.width = w;
      one.height = h;
      one.getContext('2d').drawImage(img, 0, 0, w, h);
      const g = repeatCanvas.getContext('2d');
      const x0 = Math.round((W - w) / 2);
      const y0 = Math.round((H - h) / 2);
      for (let y = y0 - Math.ceil(y0 / h) * h; y < H; y += h) for (let x = x0 - Math.ceil(x0 / w) * w; x < W; x += w) g.drawImage(one, x, y);
      Object.assign(repeatEdge.style, { left: `${x0 / dpr}px`, top: `${y0 / dpr}px`, width: `${w / dpr}px`, height: `${h / dpr}px` });
    }
    // a mesma estampa em tecido, papel e parede, na medida em cm
    let worn = '';
    let wornScene = null;
    const makeSize = () => createSlider({ label: t('mosaicPrintWide'), min: PRINT_CM[0], max: PRINT_CM[1], step: 0.5, value: print.cm, formatValue: (v) => `${sayCm(v)} cm`, onChange: (v) => (setPrint({ cm: v }), wornScene?.size(v), cmSlider && (cmSlider.value = v), exportSection?.refresh()) });
    const wornBox = document.createElement('div');
    wornBox.className = 'mo-worn';
    let wornSize = makeSize();
    const makePick = () => createSegmented({
      label: t('mosaicWorn'),
      options: ['', ...SCENES].map((v) => ({ value: v, label: t('mosaicWorn_' + (v || 'flat')) })),
      value: worn,
      onChange: (v) => {
        worn = v;
        if (v && !wornScene) {
          wornScene = createScene();
          wornBox.append(wornScene.el, wornSize.el);
        }
        paintWorn();
        if (v && !wornScene.show(v)) {
          showToast(t('mosaicWornFail'), { kind: 'error' });
          worn = '';
          paintWorn();
        }
      },
    });
    let wornPick = makePick();
    function renameWorn() {
      const [pick, size] = [makePick(), makeSize()];
      wornPick.el.replaceWith(pick.el);
      wornSize.el.replaceWith(size.el);
      [wornPick, wornSize] = [pick, size];
    }
    function paintWorn() {
      repeatPreview.hidden = !!worn;
      wornBox.hidden = !worn;
      if (!worn) return void paintRepeat();
      if (!wornScene || !lastSvg) return;
      const colors = pattern.colors.map((c) => c.color);
      const light = [...colors, pattern.background].reduce((a, b) => (parseInt(b.slice(3, 5), 16) > parseInt(a.slice(3, 5), 16) ? b : a));
      const inks = colors.filter((c) => c !== light && c !== pattern.background);
      wornSize.value = print.cm;
      wornScene.size(print.cm);
      wornScene.art(lastSvg, sheetRatio(), [inks[0] || light, inks[1] || light, inks[2] || inks[0] || light, light]);
    }
    // no celular ela mora na folha, fechada junto com a aba: pinta quando ganha tamanho
    const sized = new ResizeObserver(() => repeatPreview.clientWidth && paintRepeat());
    sized.observe(repeatPreview);
    const small = matchMedia('(max-width: 768px)');
    const moveRepeat = () => (small.matches || stage.insertBefore(repeatPreviewWrap, previewWrap.nextSibling), buildSidebar());
    small.addEventListener('change', moveRepeat);
    cleanupScene = () => (wornScene?.destroy(), sized.disconnect(), small.removeEventListener('change', moveRepeat));
    wornBox.hidden = true;
    repeatPreviewWrap.append(wornPick.el, repeatPreview, wornBox);

    // blob URL (não data URI) da prévia de repetição: um só por render,
    // revogado no seguinte e no unmount
    let repeatUrl = null;
    function setRepeatUrl(url) {
      if (repeatUrl) URL.revokeObjectURL(repeatUrl);
      repeatUrl = url;
    }

    // sliders e seletor de cor disparam a cada pointermove/input: junta
    // tudo num render por quadro (o SVG em grade grande tem MBs)
    let renderRaf = null;
    // trocar tema, somar ou tirar cor só pinta: o desenho sorteado fica
    let painted = { colors: patternState.colors, background: patternState.background };
    function paintOnly() {
      patternState.colors = keepDrawing(painted.colors, patternState.colors, painted.background);
      painted = { colors: patternState.colors, background: patternState.background };
    }
    const recolored = () => {
      paintOnly();
      // as bolinhas do Tema seguem a cor que está sendo mexida
      if (patternState.themeKey === 'custom' && builtTheme === 'custom') themeSelect.value = 'custom';
      // somou ou tirou uma cor: o Tema já não é o de fábrica
      else if (patternState.themeKey !== builtTheme && document.activeElement?.tagName !== 'INPUT') queueMicrotask(() => root.isConnected && buildSidebar());
      paintMix?.();
      scheduleRender();
    };
    function scheduleRender() {
      if (renderRaf != null) return;
      renderRaf = requestAnimationFrame(() => {
        renderRaf = null;
        render();
      });
    }
    // exportar lê o preview: garante que não há render pendente
    function flushRender() {
      if (renderRaf == null) return;
      cancelAnimationFrame(renderRaf);
      renderRaf = null;
      render();
    }

    function render() {
      if (renderRaf != null) {
        cancelAnimationFrame(renderRaf);
        renderRaf = null;
      }
      // "sem emenda" só é verdade com o ciclo do arranjo inteiro na grade
      if (state.seamless) {
        const whole = closeCycle(state, MAX_TILES);
        if (whole.tilesX !== state.tilesX || whole.tilesY !== state.tilesY) {
          Object.assign(state, whole);
          if (columnsSlider) columnsSlider.value = state.tilesX;
          if (rowsSlider) rowsSlider.value = state.tilesY;
        }
      }
      painted = { colors: patternState.colors, background: patternState.background };
      const svg = buildMosaicSvg({
        wrap: state.seamless,
        pattern,
        tilesX: state.tilesX,
        tilesY: state.tilesY,
        tileSize: TILE_SIZE,
        gap: state.gap,
        mosaicSeed: state.mosaicSeed,
        uniformDensity: state.uniformDensity,
        arrange: state.arrange,
        offset: state.offset,
        cells: state.cells,
        shapeCount: state.shapeCount,
        tileColors: state.tileColors,
        densityMask: state.densityMask,
        maskImageEl: state.maskImageEl,
      });
      showArt(svg, (text) => {
        if (!repeatUrl) return;
        const next = URL.createObjectURL(new Blob([text], { type: 'image/svg+xml' }));
        repeatPreview.style.setProperty('--mo-tile', `url("${next}")`);
        setRepeatUrl(next);
      });
      sayRepeat();
      fitHeight();
      // creme atrás da silhueta preta, só na tela: no escuro ela não aparecia
      preview.style.background = isBlackSilhouette() ? CREAM : '';
      exportSection?.refresh();
      lastSvg = svg;
      motion.sync();
      clearTimeout(thumbTimer);
      thumbTimer = setTimeout(rasterThumb, 150);
      history.recordSoon();

      repeatPreviewWrap.style.display = state.seamless ? '' : 'none';
      if (state.seamless) {
        const url = URL.createObjectURL(new Blob([svg], { type: 'image/svg+xml' }));
        setRepeatUrl(url);
        paintWorn();
      } else if (repeatUrl) {
        setRepeatUrl(null);
      }
    }

    // chamada sempre que seamless+máscara estão ativos ao mesmo tempo,
    // não só ao ligar o toggle — assim qualquer caminho que deixe a máscara
    // numa forma incompatível (ex.: ativar o gradiente DEPOIS de já estar em
    // modo Sem Costura, quando o padrão inicial da forma é 'linear') se
    // autocorrige no próximo render, em vez de só no momento do toggle.
    function sanitizeDensityMaskForSeamless() {
      if (state.densityMask.source === 'image' || state.densityMask.source === 'draw') {
        state.densityMask.source = 'gradient';
        state.densityMask.shape = 'reflected';
        state.densityMask.angleDeg = 0;
      } else if (state.densityMask.shape === 'linear') {
        state.densityMask.shape = 'reflected';
        state.densityMask.angleDeg = 0;
      } else if (state.densityMask.shape === 'reflected' && state.densityMask.angleDeg !== 0 && state.densityMask.angleDeg !== 90) {
        // refletido é simétrico a cada 180° — só existem dois eixos
        // possíveis que casam nas duas bordas, então trava no mais perto.
        const mod = state.densityMask.angleDeg % 180;
        state.densityMask.angleDeg = mod < 45 || mod >= 135 ? 0 : 90;
      }
      // radial: nada a fazer — já é seguro (sem controle de
      // centerX/centerY nesta UI, o centro fica sempre em 0.5/0.5).
    }

    const repeatNote = document.createElement('p');
    repeatNote.className = 'control-hint';
    repeatNote.setAttribute('aria-live', 'polite');
    function sayRepeat() {
      const why = state.seamless ? 'on' : seamOf({ ...state, pattern, shapes: pickSome(pattern.shapesAllowed, state.shapeCount, `s${state.mosaicSeed}`) }, MAX_TILES);
      const text = tl(`seam_${why || 'ok'}`).replace('{n}', `${state.tilesX} × ${state.tilesY}`);
      if (repeatNote.textContent !== text) repeatNote.textContent = text;
    }

    let gridBefore = null; // colunas e linhas de antes de fechar o ciclo
    function setSeamless(value) {
      if (value) {
        const whole = closeCycle(state, MAX_TILES);
        gridBefore = { from: { tilesX: state.tilesX, tilesY: state.tilesY }, to: whole };
        if (state.densityMask.enabled) {
          state.densityMaskBeforeSeamless = {
            source: state.densityMask.source,
            shape: state.densityMask.shape,
            angleDeg: state.densityMask.angleDeg,
          };
          sanitizeDensityMaskForSeamless();
        }
      } else {
        // ninguém mexeu na grade no meio do caminho: volta a que estava
        if (gridBefore && gridBefore.to.tilesX === state.tilesX && gridBefore.to.tilesY === state.tilesY) Object.assign(state, gridBefore.from);
        gridBefore = null;
        if (state.densityMaskBeforeSeamless) {
          Object.assign(state.densityMask, state.densityMaskBeforeSeamless);
          state.densityMaskBeforeSeamless = null;
        }
      }
      state.seamless = value;
      buildSidebar();
      render();
    }

    async function handleMaskImage(blob) {
      let asset;
      try {
        asset = await loadImageAsset(blob);
      } catch (err) {
        showError('imageLoadErrorToast', err);
        return;
      }
      if (state.maskImageUrl) URL.revokeObjectURL(state.maskImageUrl);
      state.maskImageUrl = asset.url;
      state.maskImageEl = asset.img;
      // no modo desenho a sidebar mostra uma miniatura + botão de remover
      // que dependem de maskImageUrl — precisa reconstruir pra eles aparecerem.
      buildSidebar();
      render();
    }

    // guardados pra o resize atualizar a grade sem reconstruir o painel
    let paintMix = null; // o máximo das misturas muda com as formas e as cores
    let columnsSlider = null;
    let rowsSlider = null;

    const motion = createTileMotionKit({
      tab: 'mosaic',
      paper: () => (pattern.transparentBg || pattern.invertColors || isBlackSilhouette() ? '' : pattern.background),
      host: previewWrap,
      treated: (cv) => {
        const had = treatedTile;
        treatedTile = cv && state.seamless ? cv.toDataURL('image/png') : null;
        if (had !== treatedTile && state.seamless) paintRepeat();
      },
      svg: () => (flushRender(), motionSvg(lastSvg)),
      backdrop: () => (pattern.transparentBg || isBlackSilhouette() ? CREAM : null),
      name: { toString: () => fileName(t('tabMosaic')) }, // a língua pode mudar com a aba aberta
      changed: (rebuild) => {
        if (rebuild) buildSidebar();
        history.recordSoon();
      },
    });

    function buildSidebar() {
      destroyTheme?.();
      destroyTheme = null;
      sidebar.innerHTML = '';

      const framePicker = createFrameTilePicker({
        options: frameOptions(),
        value: state.format,
        onChange: (value) => {
          state.format = value;
          // "Tela cheia" usa a proporção MEDIDA da caixa disponível na tela
          // (não uma das 4 razões fixas) — ver computeFullBox.
          let ratio = EXPORT_FRAME_RATIOS[value] ?? 1;
          if (value === 'full') {
            const box = computeFullBox();
            ratio = box.w / box.h;
          }
          const { tilesX, tilesY } = tilesForFormat(ratio, state.tilesX, state.tilesY, { exact: value !== 'full', by: state.seamless ? cycleOf(state) : undefined });
          state.tilesX = tilesX;
          state.tilesY = tilesY;
          rememberFullRatio(ratio);
          if (value === 'paper' && typeof getPngChoice() !== 'string') setPngSize('A4');
          buildSidebar();
          // preview morfa pra grade nova com um cross-fade rápido (ver
          // ui/viewTransition.js) em vez de pular direto.
          withViewTransition(render, { element: previewWrap, name: 'format-preview' });
        },
      });
      sidebar.appendChild(createSection(t('formatSectionTitle'), [framePicker.el], { id: 'format' }));

      const ownGrid = () => {
        if (state.format === OWN_GRID) return;
        state.format = OWN_GRID;
        framePicker.setValue('');
      };
      // sem emenda, a grade anda de ciclo em ciclo
      const by = state.seamless ? cycleOf(state) : { x: 1, y: 1 };
      const span = (k) => ({ min: Math.ceil(MIN_TILES / k) * k, max: Math.floor(MAX_TILES / k) * k, step: k });
      columnsSlider = createSlider({
        label: t('mosaicColumnsLabel'),
        ...span(by.x),
        value: state.tilesX,
        formatValue: (v) => `${v}`,
        onChange: (value) => {
          state.tilesX = value;
          ownGrid();
          scheduleRender();
        },
      });
      rowsSlider = createSlider({
        label: t('mosaicRowsLabel'),
        ...span(by.y),
        value: state.tilesY,
        formatValue: (v) => `${v}`,
        onChange: (value) => {
          state.tilesY = value;
          ownGrid();
          scheduleRender();
        },
      });
      const arrangeEl = createSegmented({
        label: t('mosaicArrange'),
        options: ARRANGES.map((value) => ({ value, label: t(`mosaicArrange_${value}`) })),
        value: state.arrange,
        onChange: (value) => {
          state.arrange = value;
          render();
          if (state.seamless) buildSidebar();
        },
      }).el;
      const count = (key, label, max, first) =>
        createStepper({
          label: t(label),
          min: 0,
          max,
          step: 1,
          value: state[key] > max ? 0 : state[key], // pediu mais do que há: são todas
          formatValue: (v) => (v ? String(v) : t(first)),
          onChange: (v) => {
            state[key] = v;
            scheduleRender();
          },
        }).el;
      const offsetEl = createSegmented({
        label: t('mosaicOffset'),
        options: OFFSETS.map((value) => ({ value, label: t(`mosaicOffset_${value}`) })),
        value: state.offset,
        onChange: (value) => {
          state.offset = value;
          render();
          if (state.seamless) buildSidebar();
        },
      }).el;
      const gridElements = [arrangeEl, offsetEl, columnsSlider.el, rowsSlider.el, count('cells', 'mosaicCells', MAX_CELLS, 'mosaicAsTile')];
      if (state.seamless) {
        const gapHint = document.createElement('p');
        gapHint.className = 'control-hint';
        gapHint.textContent = t('mosaicSeamlessGapHint');
        gridElements.push(gapHint);
      }
      gridElements.push(
          createSlider({
            label: t('mosaicGapLabel'),
            min: 0,
            max: MAX_GAP,
            step: 1,
            value: state.gap,
            def: 0,
            formatValue: (v) => `${v}px`,
            onChange: (value) => {
              state.gap = value;
              scheduleRender();
            },
          }).el
      );
      sidebar.appendChild(createSection(t('mosaicGridSection'), gridElements, { id: 'ms-grid' }));

      // recriado a cada rebuild da sidebar — sempre limpa o listener do
      // combo anterior antes de montar de novo (ou de trocar pro modo
      // imagem, que nem mostra esse combo), senão acumula um listener de
      // "clicar fora" por rebuild.
      if (cleanupGradientShapeSelect) {
        cleanupGradientShapeSelect();
        cleanupGradientShapeSelect = null;
      }

      // sempre visível, independente do gradiente estar ligado ou não —
      // escala pra cima ou pra baixo o fillDensity já configurado no
      // Azulejo, uniformemente em todo tile; o gradiente (se ligado) varia
      // em cima dessa base, não substitui ela.
      const mixBox = document.createElement('div');
      mixBox.className = 'mo-mix';
      const densityElements = [
        createSlider({
          label: t('mosaicUniformDensityLabel'),
          min: 0,
          max: pattern.fillDensity >= 1 ? 100 : 200, // já cheio: não há o que encher
          step: 1,
          def: 100,
          value: Math.round(Math.min(state.uniformDensity, pattern.fillDensity >= 1 ? 1 : 2) * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            state.uniformDensity = value / 100;
            scheduleRender();
          },
        }).el,
        mixBox,
      ];
      paintMix = () =>
        mixBox.replaceChildren(
          // com uma forma ou uma cor só não há mistura pra contar
          ...(pattern.shapesAllowed?.length > 1 ? [count('shapeCount', 'mosaicShapeCount', pattern.shapesAllowed.length - 1, 'mosaicEvery')] : []),
          ...(pattern.colors?.length > 1 ? [count('tileColors', 'mosaicTileColors', pattern.colors.length - 1, 'mosaicEvery')] : [])
        );
      paintMix();
      sidebar.appendChild(createSection(t('mosaicDensitySection'), densityElements, { id: 'ms-density' }));

      const maskElements = [];
      maskElements.push(
        createToggleSwitch({
          label: t('mosaicEnableGradientLabel'),
          value: state.densityMask.enabled,
          onChange: (checked) => {
            state.densityMask.enabled = checked;
            buildSidebar();
            render();
          },
        }).el
      );

      if (state.densityMask.enabled) {
        if (state.seamless) {
          sanitizeDensityMaskForSeamless();
          const maskSourceHint = document.createElement('p');
          maskSourceHint.className = 'control-hint';
          maskSourceHint.textContent = t('mosaicSeamlessMaskSourceHint');
          maskElements.push(maskSourceHint);
        } else {
          maskElements.push(
            createToggleSwitch({
              label: t('mosaicUseImageMaskLabel'),
              value: state.densityMask.source === 'image',
              onChange: (checked) => {
                state.densityMask.source = checked ? 'image' : 'gradient';
                buildSidebar();
                render();
              },
            }).el
          );
          maskElements.push(
            createToggleSwitch({
              label: t('mosaicDrawMaskLabel'),
              value: state.densityMask.source === 'draw',
              onChange: (checked) => {
                state.densityMask.source = checked ? 'draw' : 'gradient';
                buildSidebar();
                render();
              },
            }).el
          );
        }

        if (state.densityMask.source === 'image') {
          const hint = document.createElement('p');
          hint.className = 'control-hint';
          hint.textContent = t('mosaicImageMaskHint');
          maskElements.push(hint);

          const uploadInput = document.createElement('input');
          uploadInput.type = 'file';
          uploadInput.accept = 'image/*';
          uploadInput.hidden = true;
          uploadInput.addEventListener('change', () => {
            const file = uploadInput.files?.[0];
            if (file) handleMaskImage(file);
          });
          maskElements.push(createButton({ label: t('uploadImage'), onClick: () => uploadInput.click() }).el, uploadInput);
        } else if (state.densityMask.source === 'draw') {
          const drawRow = document.createElement('div');
          drawRow.className = 'reference-row';

          if (state.maskImageUrl) {
            const thumb = document.createElement('img');
            thumb.className = 'reference-thumb';
            thumb.src = state.maskImageUrl;
            thumb.alt = t('mosaicDrawMaskLabel');
            drawRow.appendChild(thumb);
          }

          const drawMaskButton = createButton({
            label: t('drawButton'),
            onClick: () =>
              openDrawCanvas({
                initialImageEl: state.maskImageEl,
                onConfirm: (blob) => handleMaskImage(blob),
              }),
          });
          drawRow.appendChild(drawMaskButton.el);

          if (state.maskImageUrl) {
            const removeDrawButton = createButton({
              label: t('removeImageButton'),
              onClick: () => {
                if (state.maskImageUrl) URL.revokeObjectURL(state.maskImageUrl);
                state.maskImageUrl = null;
                state.maskImageEl = null;
                buildSidebar();
                render();
              },
            });
            drawRow.appendChild(removeDrawButton.el);
          }

          maskElements.push(drawRow);
        } else {
          // Linear sempre pula de cheio pra vazio na emenda — não tem jeito
          // de fazer casar, então some do seletor enquanto Sem Costura
          // está ativo (ver core/gradient.js: signedLinearProjection não
          // tem wraparound nenhum).
          const availableShapes = state.seamless
            ? GRADIENT_SHAPES.filter((shape) => shape !== 'linear')
            : GRADIENT_SHAPES;
          const shapeSelect = createIconSelect({
            label: t('mosaicShapeLabel'),
            options: availableShapes.map((shape) => ({
              value: shape,
              label: t(`mosaicShape_${shape}`),
              renderIcon: () => renderGradientShapeIcon(shape),
            })),
            value: state.densityMask.shape,
            onChange: (value) => {
              state.densityMask.shape = value;
              buildSidebar();
              render();
            },
          });
          cleanupGradientShapeSelect = shapeSelect.destroy;
          maskElements.push(shapeSelect.el);

          if (state.seamless) {
            const shapeHint = document.createElement('p');
            shapeHint.className = 'control-hint';
            shapeHint.textContent = t('mosaicSeamlessMaskShapeHint');
            maskElements.push(shapeHint);
          }

          if (state.seamless && state.densityMask.shape === 'reflected') {
            // refletido só casa nas duas bordas se o eixo de reflexão for
            // exatamente horizontal ou vertical — um ângulo livre quebraria
            // a costura em uma das duas direções.
            maskElements.push(
              createSelect({
                label: t('mosaicSeamlessAxisLabel'),
                options: [
                  { value: '0', label: t('mosaicSeamlessAxisHorizontal') },
                  { value: '90', label: t('mosaicSeamlessAxisVertical') },
                ],
                value: String(state.densityMask.angleDeg),
                onChange: (value) => {
                  state.densityMask.angleDeg = Number(value);
                  render();
                },
              }).el
            );
          } else if (SHAPES_WITH_ANGLE.includes(state.densityMask.shape)) {
            maskElements.push(
              createDial({
                label: t('mosaicAngleLabel'),
                min: 0,
                max: 359,
                step: 1,
                value: state.densityMask.angleDeg,
                onChange: (value) => {
                  state.densityMask.angleDeg = value;
                  scheduleRender();
                },
              }).el
            );
          }
          if (state.densityMask.shape === 'radial') {
            maskElements.push(
              createSelect({
                label: t('mosaicRadialModeLabel'),
                options: [
                  { value: 'center-out', label: t('mosaicRadialCenterOut') },
                  { value: 'edge-out', label: t('mosaicRadialEdgeOut') },
                ],
                value: state.densityMask.mode,
                onChange: (value) => {
                  state.densityMask.mode = value;
                  render();
                },
              }).el
            );
          }
        }

        maskElements.push(
          createSlider({
            label: t('mosaicSmoothnessLabel'),
            min: 0,
            max: 100,
            step: 5,
            value: Math.round(state.densityMask.smoothness * 100),
            formatValue: (v) => `${v}%`,
            onChange: (value) => {
              state.densityMask.smoothness = value / 100;
              scheduleRender();
            },
          }).el
        );
      }

      sidebar.appendChild(createSection(t('mosaicMaskSection'), maskElements, { id: 'ms-mask', lead: true }));

      const seamlessElements = [
        createToggleSwitch({
          label: t('mosaicSeamlessLabel'),
          value: state.seamless,
          onChange: (checked) => setSeamless(checked),
        }).el,
      ];
      if (state.seamless) {
        const aiHint = document.createElement('p');
        aiHint.className = 'control-hint';
        aiHint.textContent = t('mosaicExportAiHint');
        // no computador a prévia fica embaixo da arte; no celular, aqui junto da chave
        if (small.matches) seamlessElements.push(repeatPreviewWrap);
        seamlessElements.push(aiHint);
      }
      repeatNote.dataset.keep = ''; // desligado, o aviso continua dizendo se já repete
      seamlessElements.splice(1, 0, repeatNote);
      sayRepeat();
      sidebar.appendChild(createSection(t('mosaicSeamlessSectionTitle'), seamlessElements, { id: 'ms-seam', lead: true }));

      // aqui o tema só troca as cores: a grade e as formas são do mosaico
      if (!patternState.shapesByHand) (lentHand = true), (patternState.shapesByHand = true);
      builtTheme = patternState.themeKey;
      themeSelect = createPatternTheme({ themes, onChange: () => (paintOnly(), render(), buildSidebar()) });
      destroyTheme = themeSelect.destroy;
      sidebar.appendChild(createSection(t('themeSectionTitle'), [themeSelect.el], { id: 'theme' }));
      sidebar.appendChild(createSection(t('shapesSection'), [createPatternShapes({ onChange: () => ((lentHand = false), paintMix?.(), scheduleRender()) })], { id: 'shapes' }));
      sidebar.appendChild(createSection(t('colorsSection'), createPatternColors({ onChange: recolored, onRebuild: buildSidebar }), { id: 'colors' }));
      sidebar.appendChild(createPatternHarmonySection({ onChange: recolored, onRebuild: buildSidebar }));
      sidebar.appendChild(createLooseSection({ changed: scheduleRender, rebuild: buildSidebar, options: { collapsed: !looseOpen, onToggleCollapse: (v) => (looseOpen = !v) } }));
      sidebar.appendChild(motion.section());
      sidebar.appendChild(motion.effects());
      const clearOnly = (el) => ((el.dataset.clear = '1'), el);
      exportSection = createExportSection({
        ratio: sheetRatio,
        fixed: printNote,
        extra: [
          clearOnly(createToggleSwitch({ label: t('transparentBgLabel'), value: !!pattern.transparentBg, onChange: (v) => ((pattern.transparentBg = v), scheduleRender(), history.recordSoon?.()) }).el),
          ...printControls(),
        ],
        video: motion.isOn(),
        // sem fundo, a arte escura sumiria na Textura
        toTexture: (long) => pngBlob(long, pattern.transparentBg || isBlackSilhouette() ? CREAM : null),
      });
      sidebar.appendChild(exportSection.el);

      const exportSvgButton = createButton({
        label: t('exportSvgButton'),
        onClick: async () => {
          flushRender();
          await exportSvgString(print.on ? svgInCm(lastSvg, print.cm) : lastSvg, `${fileName(t('tabMosaic'))}.svg`);
          flashExportSuccess(exportSvgButton.el);
        },
      });
      const exportPngButton = createButton({
        label: t('exportPngButton'),
        variant: 'primary',
        onClick: downloadPng,
      });
      pngButtonEl = exportPngButton.el;
      let exportAiButton = null;
      if (state.seamless) {
        exportAiButton = createButton({
          label: t('mosaicExportAiButton'),
          onClick: async () => {
            flushRender();
            const whole = await weldText(lastSvg);
            exportSeamlessPatternAsAi(whole, `${fileName(t('tabMosaic'))}.ai`, print.on ? print.cm : 0, whole !== lastSvg);
            flashExportSuccess(exportAiButton.el);
          },
        });
      }
      sidebar.appendChild(
        createDock({
          history,
          preset: mine.select(),
          presetName: mine.nameField(),
          savePreset: mine.saveButton(),
          deletePreset: mine.deleteButton(),
          lucky: createButton({ label: t('luckyButton'), onClick: lucky }),
          make: [createButton({ label: t('mosaicShuffleButton'), onClick: shuffle })],
          other: [exportAiButton, exportSvgButton, motion.gif()],
          png: exportPngButton,
          video: motion.video(),
          studio: { ...motion.studio(), still: (long) => pngBlob(long, pattern.transparentBg || isBlackSilhouette() ? CREAM : null), from: () => stage },
        })
      );
      arrangePanel(sidebar, createSection);
      history.refresh();
    }

    buildSidebar();
    stage.appendChild(resultTitle);
    stage.appendChild(previewWrap);
    if (!small.matches) stage.appendChild(repeatPreviewWrap);
    root.appendChild(sidebar);
    root.appendChild(stage);
    container.appendChild(root);

    render();

    // "Tela cheia" precisa remedir quando a janela muda de tamanho (ou o
    // celular gira) — mesma lógica do Espelho/Gradiente/Som, só que aqui
    // recalcula tilesX/tilesY (a "razão" da grade) em vez de pixels de
    // canvas.
    let resizeRaf = null;
    let base = null;
    const onResize = () => {
      fitHeight();
      if (state.format !== 'full') return;
      if (resizeRaf != null) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        // a prévia em tela cheia (tecla F) não muda a grade
        if (document.fullscreenElement) return;
        // no celular a barra de endereço some/volta ao rolar e dispara
        // resize só na altura: não é mudança de tela, ignora
        const sameWidth = window.innerWidth === lastWindow.w;
        if (sameWidth && Math.abs(window.innerHeight - lastWindow.h) < 120) return;
        const box = computeFullBox();
        const ratio = box.w / box.h;
        if (lastFullRatio && Math.abs(ratio / lastFullRatio - 1) <= 0.05) return;
        // sem piso de área: mantém o tamanho de grade que a pessoa escolheu
        // a conta parte sempre da grade escolhida: arredondar em cima do
        // arredondado fazia as colunas crescerem sozinhas a cada mudança
        if (!base || state.tilesX !== base.nowX || state.tilesY !== base.nowY) base = { ratio: lastFullRatio || ratio, x: state.tilesX, y: state.tilesY };
        const { tilesX, tilesY } = Math.abs(ratio / base.ratio - 1) <= 0.05 ? { tilesX: base.x, tilesY: base.y } : tilesForFormat(ratio, base.x, base.y, { minArea: 0 });
        Object.assign(base, { nowX: tilesX, nowY: tilesY });
        rememberFullRatio(ratio);
        state.tilesX = tilesX;
        state.tilesY = tilesY;
        // atualiza só os dois sliders: reconstruir o painel tiraria o
        // ponteiro de um slider sendo arrastado
        if (columnsSlider) columnsSlider.value = tilesX;
        if (rowsSlider) rowsSlider.value = tilesY;
        history.amend();
        render();
      });
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onResize);
    // abre ocupando a área toda: mede a caixa depois do primeiro layout
    // (com o piso de área, igual a escolher "Tela cheia" no seletor)
    if (state.format === 'full') {
      requestAnimationFrame(() => {
        if (state.format !== 'full' || !root.isConnected) return;
        const box = computeFullBox();
        const ratio = box.w / box.h;
        rememberFullRatio(ratio);
        // voltou pra aba (ou abriu o que estava salvo): a grade que já cabe fica
        if (Math.abs(state.tilesX - state.tilesY * ratio) <= 0.75 || Math.abs(state.tilesY - state.tilesX / ratio) <= 0.75) return render();
        const { tilesX, tilesY } = tilesForFormat(ratio, state.tilesX, state.tilesY);
        state.tilesX = tilesX;
        state.tilesY = tilesY;
        history.amend();
        buildSidebar();
        render();
      });
    }
    cleanupResize = () => {
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onResize);
      if (resizeRaf != null) cancelAnimationFrame(resizeRaf);
      resizeRaf = null;
    };

    // cor solta no fim do gesto: o Tema passa a dizer Personalizado
    sidebar.addEventListener('change', (e) => {
      if (e.target.type === 'color' && patternState.themeKey !== builtTheme) buildSidebar();
    });
    cleanupMount = () => {
      if (lentHand) patternState.shapesByHand = false;
      motion.destroy();
      destroyTheme?.();
      destroyTheme = null;
      if (renderRaf != null) cancelAnimationFrame(renderRaf);
      renderRaf = null;
      setRepeatUrl(null);
    };

    cleanupPaste = listenForPaste(window, { onImage: (file) => handleMaskImage(file) });
    cleanupLang = onLangChange(() => {
      resultTitle.textContent = t('mosaicResultTitle');
      renameWorn();
      buildSidebar();
    });
  },

  unmount() {
    cleanupScene?.();
    cleanupScene = null;
    if (cleanupHistory) {
      cleanupHistory();
      cleanupHistory = null;
    }
    if (cleanupPaste) {
      cleanupPaste();
      cleanupPaste = null;
    }
    if (cleanupLang) {
      cleanupLang();
      cleanupLang = null;
    }
    if (cleanupGradientShapeSelect) {
      cleanupGradientShapeSelect();
      cleanupGradientShapeSelect = null;
    }
    if (cleanupResize) {
      cleanupResize();
      cleanupResize = null;
    }
    if (cleanupMount) {
      cleanupMount();
      cleanupMount = null;
    }
  },
};


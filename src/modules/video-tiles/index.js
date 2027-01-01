import { saveVector } from '../../core/vector.js';
import { withWhy } from '../../core/whyFailed.js';
import { switchOne } from '../../ui/switchList.js';
import { arrangePanel } from '../../ui/steps.js';
import { FINISH_ZERO, rollFinish } from '../../core/finish.js';
import { createFinishSection } from '../../ui/finishSection.js';
import { createStageView } from '../../ui/stageView.js';
import { createPad } from '../../ui/controls/pad.js';
import { t, getLang, onLangChange, words } from '../../core/i18n.js';
import { randomSeed } from '../../core/seed.js';
import { getPngSize, sizeFor, videoSize } from '../../core/exportSize.js';
import { createSlider } from '../../ui/controls/slider.js';
import { sheetReserve } from '../../ui/phoneSheet.js';
import { createSelect } from '../../ui/controls/select.js';
import { createIconSelect } from '../../ui/controls/iconSelect.js';
import { createPatternColors, createPatternBackground, createPatternTheme, createPatternHarmonySection } from '../../ui/patternEditors.js';
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createColorSwatches } from '../../ui/controls/colorSwatches.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { createButton, flashExportSuccess, setButtonLabel } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { SEES, TONE } from './tone.js';
import { rollUntilSeen } from '../../core/vivid.js';
import { downloadBlob, EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { patternState, fileName, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { SYMMETRY_VALUES } from '../../core/symmetry.js';
import { hexToHsl, hslToHex, inkOn } from '../../core/color.js';
import { loadThemes, applyTheme, themePreviewColorsFor } from '../../core/themes.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { framedGridDims, buildCustomShapeDefs } from '../grid-icons/generator.js';
import { withViewTransition } from '../../ui/viewTransition.js';
import { createVideoTilesEngine } from './engine.js';
import { createHistory } from '../../ui/history.js';
import { createExportSection } from '../../ui/exportSection.js';
import { saveImage, isClear, wantsClear } from '../../core/saveImage.js';
import { createMyPresets } from '../../ui/myPresets.js';
import { createDock } from '../../ui/dock.js';
import { showToast } from '../../ui/toast.js';
import { videoExt } from './recorder.js';
import { between, cleanPattern, cleanSettings, linkPattern, luckyTheme, pick, themeGradient } from './recipe.js';
import { pickPattern, restorePattern } from '../../core/patternSnapshot.js';
import { fitPreview } from '../../ui/fillFormat.js';

// o que o Espelho lê da receita compartilhada (o resto é videoState)
const PATTERN_KEYS = ['themeKey', 'background', 'colors', 'shapesAllowed', 'shapeForms', 'customShapes', 'customShapeCounter', 'harmonyBaseColor', 'harmonyCount', 'harmonyKind'];

// mesmas 4 opções do seletor "Formato" do Azulejo (ver frameTileOptions em
// grid-icons/index.js) — reaproveitadas ao pé da letra (mesmo componente
// visual, createFrameTilePicker) pra ficar fiel às proporções reais de
// vídeo mais comuns (quadrado, retrato de feed, story/reels, paisagem).
// Função (não uma lista fixa) pelo mesmo motivo de lá: os rótulos (label)
// precisam ler t() de novo a cada troca de idioma, não travar no que
// existia quando o módulo carregou.
function frameOptions() {
  return [
    // "Tela cheia" não tem proporção fixa — é MEDIDA do espaço que sobra na
    // tela (ver computeFullBox) e reage a redimensionar a janela/girar o
    // celular. O ratio aqui só serve pro ícone do seletor (usa a proporção
    // da própria janela pra prévia parecer com o resultado) — mesma ideia
    // de gradient-tiles/index.js.
    {
      value: 'full',
      ratio: Math.max(0.4, Math.min(2.5, window.innerWidth / Math.max(1, window.innerHeight))),
      label: t('gradientFrameFull'),
      caption: t('frameFullShort'),
    },
    { value: 'square', ratio: EXPORT_FRAME_RATIOS.square, label: t('exportFrame_square'), caption: '1:1' },
    { value: 'portrait', ratio: EXPORT_FRAME_RATIOS.portrait, label: t('exportFrame_portrait'), caption: '4:5' },
    { value: 'poster', ratio: EXPORT_FRAME_RATIOS.poster, label: t('exportFrame_poster'), caption: '2:3' },
    { value: 'story', ratio: EXPORT_FRAME_RATIOS.story, label: t('exportFrame_story'), caption: '9:16' },
    { value: 'landscape', ratio: EXPORT_FRAME_RATIOS.landscape, label: t('exportFrame_landscape'), caption: '16:9' },
  ];
}

// estado só do modo Espelho — mesmo espírito do mosaicState (mosaic/index.js):
// vive no escopo do módulo, sobrevive a trocar de aba e voltar. Formas,
// cores, fundo e tema NÃO moram aqui — vêm direto do patternState
// (compartilhado com o Azulejo, ver applyOptionsAndMaybePalette), pelo mesmo
// motivo do Mosaico: editar aqui deve refletir lá e vice-versa, sem cópia
// nenhuma pra dessincronizar.
const videoState = {
  seed: randomSeed(), // qual forma cai em cada célula: guardada, reabre igual
  resolution: 32,
  // formato/proporção real — "Tela cheia" por padrão (mesmo padrão do
  // Gradiente) — dá mais impacto que o quadrado de sempre.
  format: 'full',
  ratio: EXPORT_FRAME_RATIOS.square,
  shapeScale: 1,
  colorMode: 'palette',
  inkColor: '#f1eec0',
  // paleta própria do Espelho (modo "Paleta personalizada") — independente
  // do patternState.colors do Azulejo, pra quem quiser uma paleta só pra
  // esse efeito sem mexer na do Azulejo. Mesmo formato de patternState.colors
  // ({color, weight}) só pra reaproveitar createColorSwatches sem adaptar nada.
  customPaletteColors: [
    { color: '#ea4530', weight: 1 },
    { color: '#3aa1d8', weight: 1 },
  ],
  // paradas do modo "Gradiente", em ORDEM (a ordem é o que define o
  // gradiente — ver interpolateGradient em engine.js). Padrão usa as
  // próprias cores da marca (fundo escuro → vermelho → creme).
  gradientColors: [
    { color: '#0a0a0a', weight: 1 },
    { color: '#ea4530', weight: 1 },
    { color: '#f1eec0', weight: 1 },
  ],
  invert: false,
  trail: 0,
  speed: 1,
  symmetry: 'none',
  ...TONE,
  ...FINISH_ZERO,
};

const FRESH = structuredClone(videoState); // o começo da aba, de onde todo preset pronto parte
let cleanupLang = null;
let cleanupHistory = null;
let engine = null;
let kept = null; // o vídeo enviado: continua aqui depois de passar por outra aba
let recordTimerId = null;
let gifTimerId = null;
// destroy() do combo de Tema (createIconSelect) — ele registra 2 listeners em
// `document` já na CRIAÇÃO, e buildSidebar() recria o combo a cada ajuste
// (formato, modo de cor, tema, girar cores...). Sem chamar destroy antes de
// recriar, cada ajuste deixava +2 listeners pendurados pra sempre, cada um
// segurando uma subárvore de DOM já descartada — mesmo cuidado que o Mosaico
// já tem com o select dele (ver cleanupGradientShapeSelect em mosaic/index.js).
let cleanupThemeSelect = null;
let cleanupResize = null;

// textos só do Espelho: motivo de a câmera/arquivo não abrir, em vez do
// nome técnico do erro (NotAllowedError...) em inglês
const L = {
  pt: {
    dark: 'Crescer no escuro', speed: 'Velocidade', picture: 'Imagem', sees: 'O que vira forma', light: 'Claros e escuros', edges: 'Contorno', motion: 'Movimento', gain: 'Força',
    bright: 'Brilho', contrast: 'Contraste', cut: 'Esconder o escuro', levels: 'Níveis de luz', vivid: 'Cores vivas', sharp: 'Nitidez', smooth: 'Contínuo',
    zoom: 'Zoom', crop: 'Enquadrar', place: 'Lugar', cropTip: 'Na imagem: arraste pra mudar de lugar, rodinha dá zoom.', cropTouch: 'Na imagem: um dedo muda de lugar, dois dão zoom.',
    detail: 'Detalhe das formas', minSize: 'Tamanho mínimo', jitter: 'Grão', empty: 'Células vazias',
    camDenied: 'A câmera foi bloqueada. Libere o acesso nas permissões do navegador.',
    camNotFound: 'Nenhuma câmera encontrada.',
    camBusy: 'A câmera está em uso por outro app.',
    camInsecure: 'A câmera só abre em https ou localhost.',
    camLost: 'A câmera foi desligada.',
    fileError: 'Não deu pra abrir esse vídeo.',
    lucky: 'Sorte',
    remix: 'Outra mistura',
    formatLater: 'O formato muda quando a gravação terminar.',
    recordFail: 'Este navegador não deixou gravar o vídeo',
    pngFail: 'Não deu pra gerar a imagem. Tente um tamanho menor.',
  },
  en: {
    dark: 'Grow in the darks', speed: 'Speed', picture: 'Picture', sees: 'What becomes shapes', light: 'Lights and darks', edges: 'Outline', motion: 'Motion', gain: 'Strength',
    bright: 'Brightness', contrast: 'Contrast', cut: 'Hide the darks', levels: 'Light levels', vivid: 'Vivid colors', sharp: 'Sharpness', smooth: 'Smooth',
    zoom: 'Zoom', crop: 'Crop', place: 'Place', cropTip: 'On the image: drag to move it, scroll to zoom.', cropTouch: 'On the image: one finger moves it, two zoom.',
    detail: 'Shape details', minSize: 'Smallest size', jitter: 'Grain', empty: 'Empty cells',
    camDenied: 'Camera blocked. Allow access in the browser permissions.',
    camNotFound: 'No camera found.',
    camBusy: 'The camera is in use by another app.',
    camInsecure: 'The camera only opens on https or localhost.',
    camLost: 'The camera was turned off.',
    fileError: "Couldn't open this video.",
    lucky: 'Lucky',
    remix: 'Another mix',
    formatLater: 'The format changes when the recording ends.',
    recordFail: "This browser didn't allow recording the video",
    pngFail: "Couldn't make the image. Try a smaller size.",
  },
};
const tl = (k) => words(L)[k] ?? L.pt[k] ?? k;

function webcamErrorText(err) {
  const name = err?.name;
  if (name === 'NotAllowedError') return tl('camDenied');
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return tl('camNotFound');
  if (name === 'NotReadableError' || name === 'AbortError') return tl('camBusy');
  if (name === 'SecurityError' || !navigator.mediaDevices) return tl('camInsecure');
  return withWhy(t('videoWebcamError'), err, getLang());
}

function formatSeconds(totalMs) {
  const s = Math.floor(totalMs / 1000);
  const mm = Math.floor(s / 60);
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const videoTilesModule = {
  id: 'video',
  label: () => t('tabVideo'),

  async mount(container) {
    // mesmo dicionário de temas do Azulejo (ver core/themes.js) — carregado
    // de novo aqui (fetch é barato/cacheado) em vez de depender da aba
    // Azulejo já ter carregado antes.
    const themes = await loadThemes();
    // aberta direto (recarga/link) sem o Azulejo ter montado: sem o tema inicial
    // não há cores, e as que vêm no link seriam descartadas (ver matchShape)
    if (!isPatternStateInitialized()) {
      markPatternStateInitialized();
      const themeKeys = Object.keys(themes);
      applyTheme(themeKeys.find((k) => k !== 'blank') ?? themeKeys[0], themes);
      patternState.resolution = 3; // mesma grade com que o Azulejo abre
    }

    const root = document.createElement('div');
    root.className = 'mo-layout';

    const sidebar = document.createElement('div');
    // .vt-controls (além de .mo-controls) só entra em ação dentro do
    // media query mobile (ver style.css) — vira o "bottom sheet" fixo com
    // aba de categorias; no desktop não muda nada (.mo-controls sozinho já
    // dá conta).
    sidebar.className = 'mo-controls vt-controls';

    const stage = document.createElement('div');
    stage.className = 'mo-stage';

    const resultTitle = document.createElement('div');
    resultTitle.className = 'mo-result-title';
    resultTitle.textContent = t('videoResultTitle');

    let zoomBar = null;
    let placePad = null;
    const previewWrap = document.createElement('div');
    previewWrap.className = 'vt-preview-wrap';
    const canvas = document.createElement('canvas');
    canvas.className = 'vt-canvas';
    previewWrap.appendChild(canvas);

    const sourceHint = document.createElement('button');
    sourceHint.type = 'button';
    sourceHint.className = 'vt-source-hint';
    sourceHint.textContent = t('videoSourceHint');
    // leu, tocou, sumiu
    let hintShut = false;
    let edited = false; // mexeu em qualquer ajuste: o aviso já cumpriu o papel
    sourceHint.addEventListener('click', () => ((hintShut = true), (sourceHint.hidden = true)));
    previewWrap.appendChild(sourceHint);
    // arrastar a imagem começa no pointerdown e levaria o clique embora
    previewWrap.addEventListener('pointerdown', (e) => e.target === sourceHint && e.stopImmediatePropagation(), true);
    let touched = false;
    for (const type of ['pointerdown', 'keydown']) sidebar.addEventListener(type, () => (touched = true), true);
    let before = '';
    function noteEdit() {
      const now = JSON.stringify([videoState, patternState.colors, patternState.background, patternState.shapesAllowed]);
      if (touched && before && now !== before) edited = true;
      before = now;
      updateSourceHint();
    }

    const errorMsg = document.createElement('p');
    errorMsg.className = 'control-hint vt-error';
    errorMsg.hidden = true;

    engine = createVideoTilesEngine(canvas);
    engine.setOptions(videoState);
    // o <video> nunca é exibido (o canvas é o que aparece) mas precisa
    // existir no DOM mesmo assim — alguns navegadores pausam/desaceleram a
    // decodificação de um <video> totalmente fora da árvore (nunca
    // inserido), mesmo sem display:none.
    engine.video.className = 'vt-source-video';
    previewWrap.appendChild(engine.video);

    // espaço que sobra na tela pro preview no formato "Tela cheia" — MESMA
    // conta de computeFullBox em gradient-tiles/sound-tiles/index.js. Ver o
    // comentário lá pro porquê de zerar as dimensões ANTES de medir.
    function computeFullBox() {
      previewWrap.style.width = '';
      previewWrap.style.height = '';
      // a proporção do formato anterior encolhia o palco na hora de medir
      previewWrap.style.aspectRatio = '';
      previewWrap.style.maxWidth = '';
      void stage.offsetWidth; // força o reflow antes de ler as medidas
      const cs = getComputedStyle(stage);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padBottom = parseFloat(cs.paddingBottom) || 0;
      // tecla F: a prévia é a tela inteira
      if (document.fullscreenElement === previewWrap) return { w: window.innerWidth, h: window.innerHeight };
      const w = Math.max(160, (stage.clientWidth || window.innerWidth) - padX);
      const top = previewWrap.getBoundingClientRect().top;
      const sheetH = sheetReserve();
      // no computador o palco já tem altura certa: passar dela espremia a imagem
      const free = window.matchMedia('(min-width: 769px)').matches ? stage.getBoundingClientRect().top + stage.clientTop + stage.clientHeight - padBottom - top : Infinity;
      const h = Math.max(160, Math.min(free, window.innerHeight - top - sheetH - padBottom - 12));
      return { w: Math.round(w), h: Math.round(h) };
    }

    function measureLayout() {
      const isFull = videoState.format === 'full';
      const box = isFull ? computeFullBox() : null;
      return { isFull, box, ratio: isFull ? box.w / box.h : videoState.ratio };
    }

    function applyOptionsAndMaybePalette() {
      noteEdit();
      // shapesAllowed/colors vêm sempre ao vivo do patternState (a mesma
      // "receita" que a aba Azulejo edita) — não uma cópia tirada uma vez só
      // no mount, então mudar as formas/cores lá enquanto já se está na aba
      // Vídeo reflete aqui na hora, do mesmo jeito que o Mosaico já faz.
      const { isFull, box, ratio } = recLayout || measureLayout();
      if (isFull) {
        lastFullRatio = ratio;
        // repinta o rótulo "colunas×linhas" com a proporção medida agora
        if (resolutionSlider) resolutionSlider.value = resolutionSlider.value;
      }
      engine.setOptions({
        ...videoState,
        ratio,
        maxDim: isFull ? Math.max(box.w, box.h) * Math.min(2, window.devicePixelRatio || 1) : null,
        background: patternState.background || '#0a0a0a',
        paletteColors: patternState.colors,
        shapesAllowed: patternState.shapesAllowed,
      });
      history?.recordSoon();
      exportSection?.refresh();
      const { cols, rows } = engine.getGridSize();
      if (isFull) {
        // largura/altura em px explícitas — ocupar a caixa toda, não manter
        // uma proporção fixa (aspect-ratio não serve aqui).
        previewWrap.style.aspectRatio = '';
        previewWrap.style.maxWidth = '';
        previewWrap.style.width = `${box.w}px`;
        previewWrap.style.height = `${box.h}px`;
        return;
      }
      previewWrap.style.width = '';
      previewWrap.style.height = '';
      // o preview segue o formato ESCOLHIDO (retrato/story/paisagem não são
      // quadrados) — cols/rows já vêm arredondados pelo motor (framedGridDims),
      // então o aspect-ratio do preview usa exatamente os mesmos números da
      // grade, sem repetir a conta aqui.
      previewWrap.style.aspectRatio = `${cols} / ${rows}`;
      // cabe na largura e na altura livres do palco
      fitPreview(stage, previewWrap, cols / rows);
    }

    // proporção da última caixa medida em "Tela cheia" — o rótulo de
    // Resolução usa isso (Tela cheia não tem ratio fixo, dava "32×NaN")
    let lastFullRatio = 1;
    let resolutionSlider = null;
    let exportSection = null;
    let recLayout = null; // {isFull, box, ratio} congelados enquanto grava

    // proporção do que está na tela: vale pro PNG e pro vídeo
    const currentRatio = () => (recLayout ? recLayout.ratio : videoState.format === 'full' ? lastFullRatio : videoState.ratio);

    function updateSourceHint() {
      sourceHint.hidden = hintShut || edited || engine.hasSource();
    }

    function showError(text) {
      errorMsg.textContent = text;
      errorMsg.hidden = false;
    }

    // botão/dica/seletor sempre a partir do estado real do motor (a câmera
    // pode ter caído, um pedido pode ter falhado no meio)
    let paceEl = null; // Velocidade: some com a câmera, que é ao vivo
    function syncSourceUi() {
      if (!engine) return;
      if (paceEl) paceEl.hidden = Boolean(engine.isWebcamActive());
      const labelEl = webcamButton?.el.querySelector('.control-button-label');
      if (labelEl) labelEl.textContent = engine.isWebcamActive() ? t('videoWebcamStopButton') : t('videoWebcamButton');
      updateSourceHint();
      refreshCameraSelect();
    }

    engine.setOnSourceChange((reason) => {
      if (reason === 'file-error') kept = null;
      showError(reason === 'file-error' ? tl('fileError') : tl('camLost'));
      syncSourceUi();
    });

    // pedido de câmera em andamento: ignora cliques repetidos até ele voltar
    let webcamPending = false;
    async function turnOnWebcam(deviceId) {
      if (webcamPending) return;
      const eng = engine;
      webcamPending = true;
      errorMsg.hidden = true;
      try {
        await eng.enableWebcam(deviceId);
        kept = null;
      } catch (err) {
        // saiu da aba no meio do pedido: nada a mostrar
        if (engine !== eng) return;
        // mostra o motivo REAL (permissão negada, sem câmera, câmera em uso
        // por outro app...), que pedem soluções bem diferentes (alguns
        // navegadores, como o Brave, bloqueiam via Shields mesmo depois de
        // aceitar o prompt do site).
        showError(webcamErrorText(err));
      } finally {
        webcamPending = false;
        if (engine === eng) syncSourceUi();
      }
    }

    // histórico: cada ajuste vira uma versão (Voltar/Avançar + miniaturas).
    // Guarda só os ajustes — a fonte (câmera/vídeo) fica a que estiver tocando.
    const capture = () => ({ s: structuredClone(videoState), p: pickPattern(PATTERN_KEYS) });
    const restore = (snap) => {
      mine.mark();
      if (snap?.s && typeof snap.s === 'object') Object.assign(videoState, FINISH_ZERO, snap.s);
      restorePattern(snap?.p);
      mine.sync();
      buildSidebar();
      applyOptionsAndMaybePalette();
    };
    const mine = createMyPresets({
      id: 'video',
      wear([, , , theme, over, shapes]) {
        const kept = Object.fromEntries(['format', 'ratio', 'seed', 'zoom', 'panX', 'panY', 'inkColor'].map((k) => [k, videoState[k]]));
        applyTheme(theme, themes);
        if (shapes) patternState.shapesAllowed = shapes;
        Object.assign(videoState, structuredClone(FRESH), kept, over);
        if (over.colorMode === 'gradient') videoState.gradientColors = themeGradient();
        applyOptionsAndMaybePalette();
      }, capture, restore, before: () => history.record(), rebuild: () => (buildSidebar(), history.record()) });
    const history = createHistory({
      id: 'video',
      capture,
      restore,
      canvas: () => canvas,
      exportBlob,
      actions: { lucky: () => lucky(), png: () => downloadPng(), pause: () => toggleFreeze() },
      stage: () => previewWrap,
      forLink: (snap) => ({ s: snap.s, p: linkPattern(snap.p) }),
      cleanLink: (snap) => {
        if (!snap.s) return null;
        const lists = {
          colorMode: ['grayscale', 'source', 'palette', 'custom', 'gradient'],
          symmetry: SYMMETRY_VALUES,
          sees: SEES,
        };
        return { s: cleanSettings(snap.s, { shapeScale: [0.05, 3], gain: [0.1, 8], bright: [-1, 1], contrast: [0.1, 6], cut: [0, 1], levels: [0, 12], vivid: [0, 5], sharp: [0, 5], minSize: [0, 1], jitter: [0, 2], empty: [0, 0.95], zoom: [1, 8], panX: [0, 1], panY: [0, 1] }, lists), p: cleanPattern(snap.p, themes) };
      },
    });
    const offHistoryKeys = history.listenKeys();
    cleanupHistory = () => {
      offHistoryKeys();
      history.destroy();
    };

    let recordButton;
    let gifButton;
    // início de cada gravação fora do botão: buildSidebar recria o botão e o
    // tempo precisa continuar contando
    let recBusy = false;
    let recordStartedAt = 0;
    let gifStartedAt = 0;
    let freezeButton;
    let frameButton;
    let webcamButton;
    let cameraSelectSlot;

    // PNG repintado no tamanho pedido (lado maior)
    async function exportBlob(long, how) {
      const blob = await engine.renderStill(...sizeFor(currentRatio(), long), how);
      if (!blob) throw new Error('Falha ao gerar PNG');
      return blob;
    }
    let pngBusy = false;
    async function downloadSvg(btn) {
      try {
        await saveVector(await engine.renderStill(...sizeFor(currentRatio(), 1500), { svg: true, clear: isClear() }), `${fileName(t('tabVideo'))}.svg`, videoState);
        flashExportSuccess(btn.el);
      } catch (err) {
        console.error(err);
        showToast(tl('pngFail'), { kind: 'error' });
      }
    }
    // trocar de arquivo volta o vídeo pra velocidade padrão dele: as duas mudam juntas
    const setPace = () => (engine.video.defaultPlaybackRate = engine.video.playbackRate = Math.min(4, Math.max(0.1, videoState.speed || 1)));
    async function downloadPng() {
      if (pngBusy) return;
      pngBusy = true;
      try {
        await saveImage(await exportBlob(getPngSize(), { clear: wantsClear() }), `${fileName(t('tabVideo'))}.png`);
        flashExportSuccess(frameButton.el);
      } catch (err) {
        console.error(err);
        showToast(tl('pngFail'), { kind: 'error' });
      } finally {
        pngBusy = false;
      }
    }

    function toggleFreeze() {
      const next = !engine.isPaused();
      engine.setPaused(next);
      freezeButton.el.querySelector('.control-button-label').textContent = next ? t('videoUnfreezeButton') : t('videoFreezeButton');
      freezeButton.el.classList.toggle('is-on', next);
    }

    function remix() {
      history.record(); // cliques rápidos: a versão atual não se perde
      videoState.seed = randomSeed();
      applyOptionsAndMaybePalette();
    }

    // Sorte: só o visual, em faixas em que a imagem ainda se reconhece. A
    // câmera e o vídeo ficam como estão.
    let luckyTurn = 0;
    async function lucky() {
      mine.clear();
      const turn = ++luckyTurn;
      history.record(); // cliques rápidos: a versão atual não se perde
      history.pause();
      try {
        await rollUntilSeen({ roll: rollLucky, canvas: () => canvas, ok: () => turn === luckyTurn && canvas.isConnected, least: 0.17, settle: 120 });
      } finally {
        history.resume();
      }
      if (turn === luckyTurn && canvas.isConnected) history.record();
    }
    function rollLucky() {
      luckyTheme(themes);
      const mode = pick(['palette', 'palette', 'gradient', 'source']);
      Object.assign(videoState, {
        seed: randomSeed(),
        resolution: Math.round(between(24, 60)),
        shapeScale: Math.round(between(17, 25)) / 20,
        trail: Math.random() < 0.35 ? Math.round(between(6, 15)) / 20 : 0,
        symmetry: pick(['none', 'none', 'none', 'mirror-h', 'mirror-full']),
        colorMode: mode,
        invert: false,
        // o enquadramento é da pessoa: fica
        ...Object.fromEntries(Object.entries(TONE).filter(([k]) => !['zoom', 'panX', 'panY'].includes(k))),
        sees: pick(['light', 'light', 'light', 'edges']),
        gain: 1.6,
        contrast: pick([1, 1, 1.3, 1.8]),
        levels: Math.random() < 0.25 ? pick([3, 4, 5]) : 0,
        vivid: pick([1, 1, 1.5, 2]),
        minSize: Math.random() < 0.3 ? pick([0.15, 0.3]) : 0,
        jitter: Math.random() < 0.25 ? pick([0.2, 0.5]) : 0,
      });
      if (mode === 'gradient') videoState.gradientColors = themeGradient();
      rollFinish(videoState, 0.25);
      buildSidebar();
      applyOptionsAndMaybePalette();
    }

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

    async function handleRecordClick() {
      if (recBusy) return;
      if (engine.isRecording()) {
        engine.stopRecording();
        return;
      }
      const eng = engine;
      recBusy = true;
      // enquanto grava, proporção e caixa ficam as de agora
      recLayout = measureLayout();
      // medir zera o tamanho da prévia: devolve, senão ela grava achatada na tela
      applyOptionsAndMaybePalette();
      try {
        const job = await eng.startRecording(videoSize(recLayout.ratio));
        if (engine !== eng) return;
        if (!job) return releaseRecording();
        recordStartedAt = Date.now();
        stopRecordTimer();
        recordTimerId = setInterval(syncRecordButtons, 500);
        syncRecordButtons();
        // termina por aqui sempre: botão, erro do gravador ou troca de aba
        job.done.then((blob) => {
          if (blob?.size) downloadBlob(blob, `${fileName(t('tabVideo'))}.${videoExt(blob)}`);
          else showToast(tl('recordFail'), { kind: 'error' });
          if (engine !== eng) return; // saiu da aba: só o arquivo interessa
          releaseRecording();
          if (blob) flashExportSuccess(recordButton.el);
        });
      } catch (err) {
        console.error(err);
        if (engine !== eng) return;
        releaseRecording();
        showToast(tl('recordFail'), { kind: 'error' });
      } finally {
        recBusy = false;
      }
    }

    // volta a prévia ao tamanho dela e aplica o que esperou a gravação acabar
    function releaseRecording() {
      stopRecordTimer();
      recLayout = null;
      syncRecordButtons();
      applyOptionsAndMaybePalette();
    }

    // busca o botão a cada tique: buildSidebar troca o elemento no meio
    function syncRecordButtons() {
      if (!engine || !recordButton) return;
      setButtonLabel(recordButton.el, recordLabel());
      recordButton.el.classList.toggle('vt-recording', engine.isRecording());
    }

    function recordLabel() {
      return engine?.isRecording() ? `${t('videoStopRecordButton')} ${formatSeconds(Date.now() - recordStartedAt)}` : t('videoRecordButton');
    }

    function gifLabel() {
      return engine?.isGifRecording() || gifTimerId ? `${t('videoStopGifButton')} ${formatSeconds(Date.now() - gifStartedAt)}` : t('videoGifButton');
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
        downloadBlob(blob, `${fileName(t('tabVideo'))}.gif`);
        flashExportSuccess(gifButton.el);
      }
    }

    function startGif() {
      engine.startGifRecording();
      gifButton.el.classList.add('vt-recording');
      gifStartedAt = Date.now();
      stopGifTimer();
      gifTimerId = setInterval(() => {
        const labelEl = gifButton?.el.querySelector('.control-button-label');
        if (labelEl) labelEl.textContent = gifLabel();
        // o motor para de capturar sozinho no teto de duração (ver
        // GIF_MAX_SECONDS em engine.js) — aqui só finaliza e baixa.
        if (!engine.isGifRecording()) stopGif();
      }, 500);
      gifButton.el.querySelector('.control-button-label').textContent = gifLabel();
    }

    function handleGifClick() {
      if (engine.isGifRecording() || gifTimerId) stopGif();
      else startGif();
    }

    // enumerateDevices() só devolve os deviceId/label de verdade depois de
    // uma permissão de câmera já concedida — por isso só monta esse seletor
    // depois de ligar a webcam ao menos uma vez, nunca antes.
    async function refreshCameraSelect() {
      if (!engine || !cameraSelectSlot) return;
      const slot = cameraSelectSlot;
      slot.innerHTML = '';
      if (!engine.isWebcamActive()) return;
      const cameras = await engine.listCameras();
      // a aba pode ter fechado (ou a sidebar sido refeita) durante o await
      if (!engine || slot !== cameraSelectSlot || !engine.isWebcamActive()) return;
      slot.innerHTML = '';
      if (cameras.length < 2) return;
      const select = createSelect({
        label: t('videoCameraLabel'),
        options: cameras.map((cam, i) => ({ value: cam.deviceId, label: cam.label || `${t('videoCameraLabel')} ${i + 1}` })),
        value: engine.getActiveDeviceId() || cameras[0].deviceId,
        onChange: (deviceId) => turnOnWebcam(deviceId),
      });
      slot.appendChild(select.el);
    }

    function buildSidebar() {
      if (cleanupThemeSelect) {
        cleanupThemeSelect();
        cleanupThemeSelect = null;
      }
      sidebar.innerHTML = '';

      const uploadInput = document.createElement('input');
      uploadInput.type = 'file';
      uploadInput.accept = 'video/*';
      uploadInput.className = 'mo-file-input vt-file-input';
      uploadInput.addEventListener('change', () => {
        const file = uploadInput.files?.[0];
        // zera o campo: escolher o MESMO arquivo de novo também dispara change
        uploadInput.value = '';
        if (!file) return;
        errorMsg.hidden = true;
        engine.stopWebcam();
        webcamButton.el.querySelector('.control-button-label').textContent = t('videoWebcamButton');
        engine.loadFile(file);
        kept = { file, at: 0 };
        syncSourceUi();
      });
      const uploadButton = createButton({
        label: t('videoUploadButton'),
        variant: 'accent2',
        onClick: () => uploadInput.click(),
      });

      // rótulo a partir do estado real: buildSidebar roda com a câmera ligada
      webcamButton = createButton({
        label: engine.isWebcamActive() ? t('videoWebcamStopButton') : t('videoWebcamButton'),
        variant: 'primary',
        onClick: () => {
          if (webcamPending) return;
          if (engine.isWebcamActive()) {
            engine.stopWebcam();
            syncSourceUi();
            return;
          }
          turnOnWebcam();
        },
      });

      const sourceRow = document.createElement('div');
      sourceRow.className = 'vt-source-row';
      sourceRow.appendChild(uploadButton.el);
      sourceRow.appendChild(webcamButton.el);
      cameraSelectSlot = document.createElement('div');
      cameraSelectSlot.className = 'vt-slot';
      sidebar.appendChild(createSection(t('videoSourceSection'), [sourceRow, cameraSelectSlot, uploadInput, errorMsg], { id: 'source' }));
      // reconstrói o seletor de câmeras a cada rebuild da sidebar também
      // (troca de idioma, etc.) — sem isso ele sumiria (a sidebar inteira é
      // reconstruída do zero) mesmo com a webcam continuando ativa por trás.
      refreshCameraSelect();

      const framePicker = createFrameTilePicker({
        options: frameOptions(),
        value: videoState.format,
        onChange: (value) => {
          // o arquivo não pode mudar de tamanho no meio
          if (recLayout) showToast(tl('formatLater'));
          videoState.format = value;
          // "Tela cheia" não tem ratio fixo: mantém o último (é medido na tela)
          videoState.ratio = EXPORT_FRAME_RATIOS[value] ?? videoState.ratio;
          // reconstrói a sidebar inteira (não só aplica as opções) — o
          // rótulo do slider de Resolução mostra "colsxrows" calculado a
          // partir do ratio (ver formatValue mais abaixo); sem recriar o
          // slider, ele ficava mostrando o par antigo até a próxima vez que
          // a pessoa arrastasse o próprio slider.
          buildSidebar();
          // preview morfa pro tamanho/proporção novos com um cross-fade
          // rápido (ver ui/viewTransition.js) em vez de pular direto.
          withViewTransition(applyOptionsAndMaybePalette, { element: previewWrap, name: 'format-preview' });
        },
      });
      sidebar.appendChild(createSection(t('formatSectionTitle'), [framePicker.el], { id: 'format' }));

      resolutionSlider = createSlider({
          label: t('videoResolutionLabel'),
          min: 8,
          max: 96,
          step: 1,
          value: videoState.resolution,
          // calcula cols×rows na hora (mesma conta do motor, framedGridDims)
          // em vez de ler o que o motor já aplicou — assim o número mostrado
          // acompanha o dedo arrastando o slider sem ficar 1 passo atrasado
          // (onChange só dispara depois que o rótulo já foi atualizado).
          formatValue: (v) => {
            const { cols, rows } = framedGridDims(v, videoState.format === 'full' ? lastFullRatio : videoState.ratio);
            return `${cols}×${rows}`;
          },
          onChange: (value) => {
            videoState.resolution = value;
            applyOptionsAndMaybePalette();
          },
        });
      const gridElements = [
        resolutionSlider.el,
        createSlider({
          label: t('videoShapeScaleLabel'),
          min: 15,
          max: 300,
          step: 1,
          soft: true,
          def: 100,
          value: Math.round(videoState.shapeScale * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            videoState.shapeScale = value / 100;
            applyOptionsAndMaybePalette();
          },
        }).el,
        createToggleSwitch({
          label: tl('dark'),
          value: videoState.invert,
          onChange: (checked) => {
            videoState.invert = checked;
            applyOptionsAndMaybePalette();
          },
        }).el,
      ];
      sidebar.appendChild(createSection(t('videoGridSection'), gridElements, { id: 'grid' }));

      // EXATAMENTE o mesmo seletor de formas do Azulejo (mesmo componente,
      // mesmo catálogo inteiro — incluindo ícones personalizados enviados
      // por lá) — não um recorte só das ativas. `value` começa com as que
      // já estão ligadas no Azulejo (patternState.shapesAllowed), mas dali
      // pra frente é um multi-seleção de verdade: liga/desliga aqui muda o
      // patternState direto, então volta refletido no Azulejo também (a
      // mesma "receita" compartilhada, igual cores/tema abaixo).
      const shapesGrid = createShapeToggleGrid({
        label: t('shapesSection'),
        shapes: { ...SHAPES, ...buildCustomShapeDefs(patternState.customShapes) },
        value: patternState.shapesAllowed,
        onChange: (value) => {
          patternState.shapesAllowed = value;
          applyOptionsAndMaybePalette();
        },
      });
      sidebar.appendChild(createSection(t('shapesSection'), [shapesGrid.el], { id: 'shapes' }));

      // zero é desligado: a linha é uma chave, e o controle abre com ela ligada
      const some = (key, max, start) => switchOne('video-tiles:' + key, { label: tl(key), min: 0, max, unit: '%', def: 0, start }, () => Math.round(videoState[key] * 100), (v) => (videoState[key] = v / 100), applyOptionsAndMaybePalette);
      const pct = (key, min, max, more = {}) => createSlider({ label: tl(key), min, max, step: 1, value: Math.round(videoState[key] * 100), formatValue: (v) => `${v}%`, onChange: (v) => { videoState[key] = v / 100; applyOptionsAndMaybePalette(); }, ...more }).el;
      const pictureElements = [
        createSegmented({ label: tl('sees'), options: SEES.map((v) => ({ value: v, label: tl(v) })), value: videoState.sees, onChange: (v) => { history.record(); videoState.sees = v; buildSidebar(); applyOptionsAndMaybePalette(); } }).el,
        ...(videoState.sees !== 'light' ? [pct('gain', 10, 800, { soft: true, def: 100 })] : []),
        pct('bright', -100, 100),
        pct('contrast', 10, 600, { soft: true, def: 100 }),
        some('cut', 100, 30),
        createSlider({ label: tl('levels'), min: 1, max: 12, step: 1, value: videoState.levels || 1, formatValue: (v) => (v > 1 ? String(v) : tl('smooth')), onChange: (v) => { videoState.levels = v > 1 ? v : 0; applyOptionsAndMaybePalette(); } }).el,
        // com uma cor só, a cor do vídeo não aparece
        ...(videoState.colorMode === 'custom' ? [] : [pct('vivid', 0, 500, { soft: true, def: 100 })]),
        some('sharp', 500, 100),
      ];
      // o enquadramento: na imagem, arrastar muda de lugar e a rodinha dá zoom
      const spot = (k) => ({ min: 0, max: 100, step: 1, value: Math.round(videoState[k] * 100), def: 50, unit: '%' });
      zoomBar = createSlider({ label: tl('zoom'), min: 100, max: 800, step: 1, soft: true, def: 100, value: Math.round(videoState.zoom * 100), formatValue: (v) => `${v}%`, onChange: (v) => ((videoState.zoom = v / 100), view.paint(), freePlace(), applyOptionsAndMaybePalette()) });
      placePad = createPad({ label: tl('place'), x: spot('panX'), y: spot('panY'), down: true, onChange: (x, y) => ((videoState.panX = x / 100), (videoState.panY = y / 100), applyOptionsAndMaybePalette()) });
      const tip = document.createElement('p');
      tip.className = 'control-hint';
      tip.textContent = tl(matchMedia('(pointer: coarse)').matches ? 'cropTouch' : 'cropTip');
      sidebar.appendChild(createSection(tl('crop'), [zoomBar.el, tip, placePad.el], { id: 'vid-crop' }));
      freePlace();
      sidebar.appendChild(createSection(tl('picture'), pictureElements, { id: 'vid-picture' }));
      const effectsElements = [
        createSelect({
          label: t('symmetryLabel'),
          options: SYMMETRY_VALUES.map((value) => ({ value, label: t(`symmetry_${value}`) })),
          value: videoState.symmetry,
          onChange: (value) => {
            videoState.symmetry = value;
            applyOptionsAndMaybePalette();
          },
        }).el,
      ];
      // o ritmo do arquivo; a câmera é ao vivo, não tem o que acelerar
      const pace = createSlider({ label: tl('speed'), min: 10, max: 400, step: 5, soft: true, def: 100, value: Math.round((videoState.speed || 1) * 100), formatValue: (v) => `${v}%`, onChange: (v) => ((videoState.speed = v / 100), setPace(), applyOptionsAndMaybePalette()) });
      paceEl = pace.el;
      pace.el.hidden = Boolean(engine.isWebcamActive?.());
      setPace();
      sidebar.appendChild(createSection(tl('motion'), [
        pace.el,
        switchOne('video-tiles:trail', { label: t('videoTrailLabel'), min: 0, max: 95, unit: '%', def: 0, start: 50 }, () => Math.round(videoState.trail * 100), (v) => (videoState.trail = v / 100), applyOptionsAndMaybePalette),
      ], { id: 'vid-motion' }));
      sidebar.appendChild(createSection(t('videoEffectsSection'), effectsElements, { id: 'effects' }));
      sidebar.appendChild(createSection(tl('detail'), [...(videoState.colorMode === 'gradient' ? [] : [pct('minSize', 0, 100)]), some('jitter', 200, 40), some('empty', 95, 25)], { id: 'vid-detail' }));
      const finishBox = createFinishSection({ state: videoState, update: applyOptionsAndMaybePalette, rebuild: buildSidebar, svg: true });

      // "Tema" — mesmo dicionário/lógica do Azulejo (core/themes.js):
      // aplica direto no patternState compartilhado, então troca de tema
      // aqui também aparece se voltar pro Azulejo (e vice-versa). Prévia
      // com bolinhas de cor, igual ao combo de lá — só o mecanismo do
      // dropdown em si é o genérico (createIconSelect) em vez do combo
      // com posicionamento próprio do Azulejo, pra não duplicar aquele
      // tanto de código só pra isso.
      // o mesmo seletor de tema de todas as abas
      const themeSelect = createPatternTheme({
        themes,
        onChange: () => {
          buildSidebar();
          applyOptionsAndMaybePalette();
        },
      });
      cleanupThemeSelect = themeSelect.destroy;
      sidebar.appendChild(createSection(t('themeSectionTitle'), [themeSelect.el], { id: 'theme' }));

      const colorElements = [
        createSelect({
          label: t('videoColorModeLabel'),
          options: [
            { value: 'grayscale', label: t('videoColorModeGrayscale') },
            { value: 'source', label: t('videoColorModeSource') },
            { value: 'palette', label: t('videoColorModePalette') },
            ...(videoState.colorMode === 'custom' ? [{ value: 'custom', label: t('videoColorModeCustom') }] : []),
            { value: 'gradient', label: t('videoColorModeGradient') },
          ],
          value: videoState.colorMode,
          onChange: (value) => {
            videoState.colorMode = value;
            buildSidebar();
            applyOptionsAndMaybePalette();
          },
        }).el,
      ];
      if (videoState.colorMode === 'grayscale') {
        const inkRow = document.createElement('div');
        inkRow.className = 'control control-stroke-color';
        const inkLabel = document.createElement('span');
        inkLabel.className = 'control-label';
        inkLabel.textContent = t('videoInkColorLabel');
        const inkInput = document.createElement('input');
        inkInput.type = 'color';
        inkInput.className = 'stroke-color-input';
        inkInput.value = inkOn(videoState.inkColor, patternState.background);
        inkInput.addEventListener('input', () => {
          videoState.inkColor = inkInput.value;
          applyOptionsAndMaybePalette();
        });
        inkRow.appendChild(inkLabel);
        inkRow.appendChild(inkInput);
        colorElements.push(inkRow);
      }
      if (videoState.colorMode === 'palette') {
        // MESMOS controles de cor do Azulejo (createColorSwatches + girar
        // matiz), editando o patternState.colors compartilhado direto —
        // não uma paleta separada só do Espelho.
        // paleta e girar cores: o mesmo bloco de todas as abas
        colorElements.push(...createPatternColors({ background: false, onChange: applyOptionsAndMaybePalette, onRebuild: buildSidebar }));
      }
      if (videoState.colorMode === 'custom') {
        // paleta própria do Espelho — mesmo controle (createColorSwatches),
        // mas editando videoState.customPaletteColors, não o patternState
        // compartilhado do Azulejo.
        const customSwatches = createColorSwatches({
          label: t('videoColorModeCustom'),
          colors: videoState.customPaletteColors,
          onChange: (colors) => {
            videoState.customPaletteColors = colors;
            applyOptionsAndMaybePalette();
          },
        });
        colorElements.push(customSwatches.el);
      }
      if (videoState.colorMode === 'gradient') {
        // mesmo controle de sempre, mas aqui a ORDEM das cores É o gradiente
        // (não pesos de sorteio) — célula escura puxa pra primeira cor,
        // clara puxa pra última, o meio interpola (ver interpolateGradient
        // em engine.js). "Tamanho das formas" para de reagir à luminância
        // nesse modo — quem reage é só a cor.
        const gradientSwatches = createColorSwatches({
          label: t('videoGradientLabel'),
          colors: videoState.gradientColors,
          onChange: (colors) => {
            videoState.gradientColors = colors;
            applyOptionsAndMaybePalette();
          },
        });
        colorElements.push(gradientSwatches.el);
      }
      colorElements.push(createPatternBackground({ onChange: applyOptionsAndMaybePalette }));
      sidebar.appendChild(createSection(t('videoColorSection'), colorElements, { id: 'colors' }));
      sidebar.appendChild(finishBox);
      // gerar paleta a partir de 1 cor: só faz sentido com a paleta do tema
      if (videoState.colorMode === 'palette') sidebar.appendChild(createPatternHarmonySection({ onChange: applyOptionsAndMaybePalette, onRebuild: buildSidebar }));

      freezeButton = createButton({
        label: engine.isPaused() ? t('videoUnfreezeButton') : t('videoFreezeButton'),
        onClick: toggleFreeze,
      });
      freezeButton.el.classList.toggle('is-on', !!engine.isPaused());
      // rótulo e pulso a partir do estado real: buildSidebar roda no meio
      // de uma gravação (troca de formato, cor, idioma...)
      recordButton = createButton({
        label: recordLabel(),
        variant: 'primary',
        onClick: () => handleRecordClick(),
      });
      if (engine.isRecording()) recordButton.el.classList.add('vt-recording');
      gifButton = createButton({
        label: gifLabel(),
        onClick: handleGifClick,
      });
      if (engine.isGifRecording() || gifTimerId) gifButton.el.classList.add('vt-recording');
      frameButton = createButton({
        label: t('videoDownloadFrameButton'),
        onClick: downloadPng,
      });
      const svgButton = createButton({ label: 'SVG', onClick: () => downloadSvg(svgButton) });
      const dock = createDock({
        history,
        lucky: createButton({ label: tl('lucky'), onClick: lucky }),
        make: [createButton({ label: tl('remix'), onClick: remix }), freezeButton],
        preset: mine.select(),
        presetName: mine.nameField(),
        savePreset: mine.saveButton(),
        deletePreset: mine.deleteButton(),
        other: [svgButton, gifButton],
        png: frameButton,
        video: recordButton,
        studio: { still: exportBlob, canvas: () => canvas },
      });
      sidebar.appendChild(dock);
      exportSection = createExportSection({ ratio: currentRatio, video: true, toTexture: exportBlob, clear: true, rate: false });
      sidebar.appendChild(exportSection.el);
      arrangePanel(sidebar, createSection);
      history.refresh();
    }

    buildSidebar();
    if (kept) {
      const { at } = kept;
      engine.loadFile(kept.file);
      engine.video.addEventListener('loadedmetadata', () => engine && (engine.video.currentTime = at), { once: true });
    }
    updateSourceHint();

    stage.appendChild(resultTitle);
    stage.appendChild(previewWrap);
    // quanto da imagem aparece em cada eixo com um zoom z (1 = inteira)
    function shows(z) {
      const { videoWidth: vw, videoHeight: vh } = engine.video;
      const r = canvas.width / canvas.height;
      const wide = vw && vh ? vw / vh : r;
      return wide > r ? [r / wide / z, 1 / z] : [1 / z, wide / r / z];
    }
    // imagem inteira na tela não tem pra onde andar: o lugar só aparece com sobra
    function freePlace() {
      if (placePad) placePad.el.hidden = shows(videoState.zoom).every((k) => k > 0.999);
    }
    engine.video.addEventListener('loadedmetadata', freePlace);
    const slide = (k, v) => (videoState[k] = Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000);
    const showCrop = () => {
      if (zoomBar) zoomBar.value = Math.round(videoState.zoom * 100);
      placePad?.set(Math.round(videoState.panX * 100), Math.round(videoState.panY * 100));
      freePlace();
      view.paint();
      applyOptionsAndMaybePalette();
    };
    const view = createStageView({
      stage: previewWrap, area: () => canvas, range: [1, 8], history, drag: true,
      zoom: () => videoState.zoom,
      setZoom: (z, u, v) => {
        const [was, now] = [shows(videoState.zoom), shows(z)];
        // o ponto embaixo do mouse não sai do lugar
        [['panX', u, 0], ['panY', v, 1]].forEach(([k, m, i]) => {
          const at = (1 - was[i]) * videoState[k] + m * was[i];
          if (now[i] < 0.999) slide(k, (at - m * now[i]) / (1 - now[i]));
        });
        videoState.zoom = z;
        showCrop();
      },
      pan: (du, dv) => {
        const s = shows(videoState.zoom);
        [['panX', du, 0], ['panY', dv, 1]].forEach(([k, d, i]) => s[i] < 0.999 && slide(k, videoState[k] - (d * s[i]) / (1 - s[i])));
        showCrop();
      },
      home: () => (Object.assign(videoState, { zoom: 1, panX: 0.5, panY: 0.5 }), showCrop()),
    });
    root.appendChild(sidebar);
    root.appendChild(stage);
    container.appendChild(root);

    // SÓ depois de inserir na página: o formato "Tela cheia" mede o espaço
    // disponível de verdade (computeFullBox) — antes disso, com o elemento
    // ainda fora do documento, toda medida é 0.
    applyOptionsAndMaybePalette();

    engine.start();

    // "Tela cheia" precisa remedir quando a janela muda de tamanho (ou o
    // celular gira) — mesma lógica do Gradiente/Som.
    let resizeRaf = null;
    const onResize = () => {
      if (resizeRaf != null) return;
      resizeRaf = requestAnimationFrame(() => {
        resizeRaf = null;
        applyOptionsAndMaybePalette();
      });
    };
    // tela cheia (F): a caixa vira a tela inteira; sem isto o CSS esticaria o desenho
    const onFullscreen = () => {
      canvas.style.objectFit = document.fullscreenElement === previewWrap ? 'contain' : '';
      onResize();
    };
    window.addEventListener('resize', onResize);
    document.addEventListener('fullscreenchange', onFullscreen);
    cleanupResize = () => {
      view.destroy();
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFullscreen);
      if (resizeRaf != null) cancelAnimationFrame(resizeRaf);
      resizeRaf = null;
    };

    cleanupLang = onLangChange(() => {
      resultTitle.textContent = t('videoResultTitle');
      sourceHint.textContent = t('videoSourceHint');
      buildSidebar();
      updateSourceHint();
    });
  },

  unmount() {
    if (cleanupHistory) {
      cleanupHistory();
      cleanupHistory = null;
    }
    stopRecordTimerCleanup();
    stopGifTimerCleanup();
    if (engine) {
      // sair da aba no meio da gravação não joga o arquivo fora: destroy()
      // para o gravador e handleRecordClick baixa o que já foi gravado
      engine.stopGifRecording().then((blob) => blob && downloadBlob(blob, `${fileName(t('tabVideo'))}.gif`));
      if (kept) kept.at = engine.video.currentTime || 0;
      engine.destroy();
      engine = null;
    }
    if (cleanupResize) {
      cleanupResize();
      cleanupResize = null;
    }
    if (cleanupThemeSelect) {
      cleanupThemeSelect();
      cleanupThemeSelect = null;
    }
    if (cleanupLang) {
      cleanupLang();
      cleanupLang = null;
    }
  },
};

function stopRecordTimerCleanup() {
  if (recordTimerId) {
    clearInterval(recordTimerId);
    recordTimerId = null;
  }
}

function stopGifTimerCleanup() {
  if (gifTimerId) {
    clearInterval(gifTimerId);
    gifTimerId = null;
  }
}


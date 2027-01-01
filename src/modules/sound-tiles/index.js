import { fresh } from '../../core/shuffle.js';
import { saveVector } from '../../core/vector.js';
import { withWhy } from '../../core/whyFailed.js';
import { switchOne } from '../../ui/switchList.js';
import { createDial } from '../../ui/controls/dial.js';
import { arrangePanel } from '../../ui/steps.js';
import { FINISH_ZERO, rollFinish } from '../../core/finish.js';
import { createFinishSection } from '../../ui/finishSection.js';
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
import { withIcons } from '../../ui/optionIcons.js';
import { FEEL, LOOKS } from './draw.js';
import { rollUntilSeen } from '../../core/vivid.js';
import { downloadBlob, EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { patternState, fileName, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { hexToHsl, hslToHex, inkOn } from '../../core/color.js';
import { loadThemes, applyTheme, themePreviewColorsFor } from '../../core/themes.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { framedGridDims, buildCustomShapeDefs } from '../grid-icons/generator.js';
import { withViewTransition } from '../../ui/viewTransition.js';
import { createSoundTilesEngine } from './engine.js';
import { createHistory } from '../../ui/history.js';
import { createExportSection } from '../../ui/exportSection.js';
import { saveImage, isClear, wantsClear } from '../../core/saveImage.js';
import { createMyPresets } from '../../ui/myPresets.js';
import { createDock } from '../../ui/dock.js';
import { showToast } from '../../ui/toast.js';
import { videoExt } from '../video-tiles/recorder.js';
import { between, cleanPattern, cleanSettings, linkPattern, luckyTheme, pick, themeGradient } from '../video-tiles/recipe.js';
import { pickPattern, restorePattern } from '../../core/patternSnapshot.js';
import { fitPreview } from '../../ui/fillFormat.js';

// textos só desta aba (pt/en)
const L = {
  pt: {
    look: 'Visual', bars: 'Barras', middle: 'Do meio', line: 'Linha', circle: 'Círculo', rings: 'Anéis', scatter: 'Aleatório',
    rise: 'Rapidez pra subir', fall: 'Rapidez pra descer', floor: 'Altura mínima', gap: 'Espaço entre as barras', thick: 'Espessura da linha', hole: 'Buraco no meio', spin: 'Girar o círculo', block: 'Tamanho do bloco',
    detail: 'Detalhe das formas', minSize: 'Tamanho mínimo', jitter: 'Grão', empty: 'Células vazias', contrast: 'Contraste', none: 'Sem espaço', every: '1 a cada {n}',
    tapPlay: 'Áudio pronto. Aperte o play.',
    fileError: 'Não deu pra tocar este arquivo. Tente outro formato (MP3, WAV, OGG).',
    quiet: 'Crescer no silêncio', lucky: 'Sorte',
    remix: 'Outra mistura',
    whole: 'Gravar a música inteira',
    wholeCancel: 'Cancelar gravação',
    keepVisible: 'Gravando a música inteira. Deixe esta aba à vista até acabar.',
    formatLater: 'O formato muda quando a gravação terminar.',
    recordFail: 'Este navegador não deixou gravar o vídeo',
    pngFail: 'Não deu pra gerar a imagem. Tente um tamanho menor.',
  },
  en: {
    look: 'Look', bars: 'Bars', middle: 'Middle', line: 'Line', circle: 'Circle', rings: 'Rings', scatter: 'Random',
    rise: 'Rise speed', fall: 'Fall speed', floor: 'Lowest height', gap: 'Gap between bars', thick: 'Line thickness', hole: 'Hole in the middle', spin: 'Rotate the circle', block: 'Block size',
    detail: 'Shape details', minSize: 'Smallest size', jitter: 'Grain', empty: 'Empty cells', contrast: 'Contrast', none: 'No gap', every: '1 in every {n}',
    tapPlay: 'Audio ready. Press play.',
    fileError: "Couldn't play this file. Try another format (MP3, WAV, OGG).",
    quiet: 'Grow in the quiet', lucky: 'Lucky',
    remix: 'Another mix',
    whole: 'Record the whole song',
    wholeCancel: 'Cancel recording',
    keepVisible: 'Recording the whole song. Keep this tab in view until it ends.',
    formatLater: 'The format changes when the recording ends.',
    recordFail: "This browser didn't allow recording the video",
    pngFail: "Couldn't make the image. Try a smaller size.",
  },
};
const tl = (k) => words(L)[k] ?? k;

// pedido que perdeu a vez (outro clique, troca de fonte, saiu da aba)
const isAbort = (err) => err?.name === 'AbortError';

// o que o Som lê da receita compartilhada (o resto é soundState)
const PATTERN_KEYS = ['themeKey', 'background', 'colors', 'shapesAllowed', 'shapeForms', 'customShapes', 'customShapeCounter', 'harmonyBaseColor', 'harmonyCount', 'harmonyKind'];

// mesmas 4 proporções do Espelho/Gradiente + "Tela cheia" (ver frameOptions
// em gradient-tiles/index.js) — "full" não tem proporção fixa: o ratio aqui
// só serve pro ícone do seletor (usa a proporção da própria janela), o
// tamanho de verdade vem de computeFullBox() medindo o espaço na tela.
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
    { value: 'story', ratio: EXPORT_FRAME_RATIOS.story, label: t('exportFrame_story'), caption: '9:16' },
    { value: 'landscape', ratio: EXPORT_FRAME_RATIOS.landscape, label: t('exportFrame_landscape'), caption: '16:9' },
  ];
}

// estado só da aba Som — mesmo espírito de videoState/gradientState: formas
// vêm do patternState compartilhado (igual Espelho/Gradiente), o resto é
// próprio daqui.
const soundState = {
  seed: randomSeed(), // qual forma cai em cada célula: guardada, reabre igual
  resolution: 32,
  format: 'full',
  ratio: EXPORT_FRAME_RATIOS.square,
  shapeScale: 1,
  colorMode: 'palette', // 'grayscale' | 'palette' | 'custom' | 'gradient' (sem 'source' — não existe "cor do áudio")
  inkColor: '#f1eec0',
  customPaletteColors: [
    { color: '#ea4530', weight: 1 },
    { color: '#3aa1d8', weight: 1 },
  ],
  gradientColors: [
    { color: '#0a0a0a', weight: 1 },
    { color: '#ea4530', weight: 1 },
    { color: '#f1eec0', weight: 1 },
  ],
  invert: false,
  trail: 0,
  symmetry: 'none',
  barsAxis: 'vertical',
  sensitivity: 1.4,
  smoothing: 0.75,
  colorResponse: 0.6,
  ...FEEL,
  ...FINISH_ZERO,
};

const FRESH = structuredClone(soundState); // o começo da aba, de onde todo preset pronto parte
let cleanupLang = null;
let cleanupHistory = null;
let engine = null;
let kept = null; // o áudio enviado: continua aqui depois de passar por outra aba
let recordTimerId = null;
let gifTimerId = null;
let cleanupThemeSelect = null;
let cleanupResize = null;
let cleanupAudioProgress = null;
let cleanupVolumePopover = null;

function formatSeconds(totalMs) {
  const s = Math.floor(totalMs / 1000);
  const mm = Math.floor(s / 60);
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export const soundTilesModule = {
  id: 'sound',
  label: () => t('tabSound'),

  async mount(container) {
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
    // reaproveita EXATAMENTE o mesmo mecanismo de "bottom sheet + abas de
    // categoria no mobile" do Espelho/Gradiente (ver .vt-controls no
    // style.css) — os ids das abas usam prefixo st-cat-* (ver mais abaixo)
    // pra não colidir com vt-cat-*/gt-cat-* dos outros dois.
    sidebar.className = 'mo-controls vt-controls';

    const stage = document.createElement('div');
    stage.className = 'mo-stage';

    const resultTitle = document.createElement('div');
    resultTitle.className = 'mo-result-title';
    resultTitle.textContent = t('soundResultTitle');

    const previewWrap = document.createElement('div');
    previewWrap.className = 'vt-preview-wrap';
    const canvas = document.createElement('canvas');
    canvas.className = 'vt-canvas';
    previewWrap.appendChild(canvas);

    const sourceHint = document.createElement('button');
    sourceHint.type = 'button';
    sourceHint.className = 'vt-source-hint';
    sourceHint.textContent = t('soundSourceHint');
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
      const now = JSON.stringify([soundState, patternState.colors, patternState.background, patternState.shapesAllowed]);
      if (touched && before && now !== before) edited = true;
      before = now;
      updateSourceHint();
    }

    const errorMsg = document.createElement('p');
    errorMsg.className = 'control-hint vt-error';
    errorMsg.hidden = true;

    engine = createSoundTilesEngine(canvas);
    engine.setOptions(soundState);

    // espaço que sobra na tela pro preview no formato "Tela cheia" — MESMA
    // conta de computeFullBox em gradient-tiles/index.js (largura útil do
    // stage, altura daqui até onde os controles começam/o bottom sheet do
    // mobile cobre). Ver o comentário lá pro porquê de zerar as dimensões
    // ANTES de medir (evita o laço de realimentação de o preview esticar
    // pra largura da janela toda).
    function computeFullBox() {
      previewWrap.style.width = '';
      previewWrap.style.height = '';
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
      const isFull = soundState.format === 'full';
      const box = isFull ? computeFullBox() : null;
      return { isFull, box, ratio: isFull ? box.w / box.h : soundState.ratio };
    }

    function applyOptionsAndMaybePalette() {
      noteEdit();
      const { isFull, box, ratio } = recLayout || measureLayout();
      engine.setOptions({
        ...soundState,
        ratio,
        maxDim: isFull ? Math.max(box.w, box.h) * Math.min(2, window.devicePixelRatio || 1) : null,
        background: patternState.background || '#0a0a0a',
        paletteColors: patternState.colors,
        shapesAllowed: patternState.shapesAllowed,
        shapeForms: patternState.shapeForms,
      });
      history?.recordSoon();
      const { cols, rows } = engine.getGridSize();
      // em "Tela cheia" a proporção vem da tela: o rótulo da resolução relê
      if (isFull) {
        fullRatio = ratio;
        if (resolutionSlider) resolutionSlider.value = soundState.resolution;
      }
      exportSection?.refresh();
      if (isFull) {
        // largura/altura em px explícitas — a ideia é ocupar a caixa toda,
        // não manter uma proporção fixa (aspect-ratio não serve aqui).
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

    // proporção medida do "Tela cheia" (soundState.ratio não vale nele)
    let fullRatio = 1;
    let resolutionSlider = null;
    let exportSection = null;
    let recLayout = null; // {isFull, box, ratio} congelados enquanto grava

    // proporção do que está na tela: vale pro PNG e pro vídeo
    const currentRatio = () => (recLayout ? recLayout.ratio : soundState.format === 'full' ? fullRatio : soundState.ratio);

    function updateSourceHint() {
      sourceHint.hidden = hintShut || edited || engine.hasSource();
    }

    // histórico: cada ajuste vira uma versão (Voltar/Avançar + miniaturas).
    // Guarda só os ajustes — a fonte (áudio/microfone) fica a que estiver tocando.
    const capture = () => ({ s: structuredClone(soundState), p: pickPattern(PATTERN_KEYS) });
    const restore = (snap) => {
      mine.mark();
      if (snap?.s && typeof snap.s === 'object') Object.assign(soundState, FINISH_ZERO, snap.s);
      restorePattern(snap?.p);
      mine.sync();
      buildSidebar();
      applyOptionsAndMaybePalette();
    };
    const mine = createMyPresets({
      id: 'sound',
      wear([, , , theme, over, shapes]) {
        const kept = Object.fromEntries(['format', 'ratio', 'seed', 'rise', 'fall', 'floor', 'sensitivity', 'smoothing', 'inkColor'].map((k) => [k, soundState[k]]));
        applyTheme(theme, themes);
        if (shapes) patternState.shapesAllowed = shapes;
        Object.assign(soundState, structuredClone(FRESH), kept, over);
        if (over.colorMode === 'gradient') soundState.gradientColors = themeGradient();
        applyOptionsAndMaybePalette();
      }, capture, restore, before: () => history.record(), rebuild: () => (buildSidebar(), history.record()) });
    const history = createHistory({
      id: 'sound',
      capture,
      restore,
      canvas: () => canvas,
      exportBlob,
      actions: { lucky: () => lucky(), png: () => downloadPng(), pause: () => toggleFreeze() },
      stage: () => previewWrap,
      forLink: (snap) => ({ s: snap.s, p: linkPattern(snap.p) }),
      cleanLink: (snap) => {
        if (!snap.s) return null;
        const ranges = { sensitivity: [0.1, 10], colorResponse: [0.2, 1.5], smoothing: [0, 0.95], shapeScale: [0.05, 3], rise: [0.02, 1], fall: [0.005, 1], floor: [0, 1], gap: [0, 8], thick: [0.01, 1], hole: [0, 1], spin: [0, 360], block: [1, 16], minSize: [0, 1], jitter: [0, 2], empty: [0, 0.95], contrast: [0.1, 6] };
        const lists = {
          colorMode: ['grayscale', 'palette', 'custom', 'gradient'],
          symmetry: ['none', 'mirror-h', 'mirror-full'],
          barsAxis: ['vertical', 'horizontal'],
          look: LOOKS,
        };
        return { s: cleanSettings(snap.s, ranges, lists), p: cleanPattern(snap.p, themes) };
      },
    });
    const offHistoryKeys = history.listenKeys();
    cleanupHistory = () => {
      offHistoryKeys();
      history.destroy();
    };

    let recordButton;
    let wholeButton;
    let gifButton;
    // fora dos botões: buildSidebar recria os botões e o tempo segue contando
    let recBusy = false;
    let recordStartedAt = 0;
    let gifStartedAt = 0;
    let freezeButton;
    let frameButton;
    let playButton;
    let micButton;
    let micSelectSlot;

    // PNG repintado no tamanho pedido (lado maior)
    async function exportBlob(long, how) {
      const blob = await engine.renderStill(...sizeFor(currentRatio(), long), how);
      if (!blob) throw new Error('Falha ao gerar PNG');
      return blob;
    }
    let pngBusy = false;
    async function downloadSvg(btn) {
      try {
        await saveVector(await engine.renderStill(...sizeFor(currentRatio(), 1500), { svg: true, clear: isClear() }), `${fileName(t('tabSound'))}.svg`, soundState);
        flashExportSuccess(btn.el);
      } catch (err) {
        console.error(err);
        showToast(tl('pngFail'), { kind: 'error' });
      }
    }
    async function downloadPng() {
      if (pngBusy) return;
      pngBusy = true;
      try {
        await saveImage(await exportBlob(getPngSize(), { clear: wantsClear() }), `${fileName(t('tabSound'))}.png`);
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
      soundState.seed = randomSeed();
      applyOptionsAndMaybePalette();
    }

    // Sorte: só o visual, em faixas que funcionam. A fonte, o volume, a
    // sensibilidade e a suavização são de quem está ouvindo: ficam.
    let luckyTurn = 0;
    async function lucky() {
      mine.clear();
      const turn = ++luckyTurn;
      history.record(); // cliques rápidos: a versão atual não se perde
      history.pause();
      try {
        await rollUntilSeen({ roll: rollLucky, canvas: () => canvas, ok: () => turn === luckyTurn && canvas.isConnected, least: 0.15, settle: 160 });
      } finally {
        history.resume();
      }
      if (turn === luckyTurn && canvas.isConnected) history.record();
    }
    function rollLucky() {
      luckyTheme(themes);
      const gradient = Math.random() < 0.35;
      Object.assign(soundState, {
        seed: randomSeed(),
        resolution: Math.round(between(14, 44)),
        shapeScale: Math.round(between(16, 24)) / 20,
        colorResponse: Math.round(between(8, 24)) / 20,
        trail: Math.random() < 0.4 ? Math.round(between(6, 16)) / 20 : 0,
        symmetry: pick(['none', 'mirror-h', 'mirror-h', 'mirror-full']),
        barsAxis: pick(['vertical', 'vertical', 'horizontal']),
        colorMode: gradient ? 'gradient' : 'palette',
        invert: false,
        // subida, descida e altura mínima são de quem está ouvindo
        ...FEEL,
        rise: soundState.rise,
        fall: soundState.fall,
        floor: soundState.floor,
        look: fresh('som', ['bars', 'bars', 'middle', 'line', 'circle', 'circle', 'rings', 'scatter']),
        gap: Math.random() < 0.3 ? pick([1, 2, 3]) : 0,
        thick: pick([0.1, 0.18, 0.3]),
        hole: pick([0, 0.18, 0.3, 0.5]),
        block: pick([2, 3, 4, 5]),
        minSize: Math.random() < 0.25 ? pick([0.2, 0.4]) : 0,
        jitter: Math.random() < 0.25 ? pick([0.2, 0.5]) : 0,
      });
      if (gradient) soundState.gradientColors = themeGradient();
      rollFinish(soundState, 0.25);
      if (Math.random() < 0.6) soundState.fHear = 100;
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

    let dropped = false; // a pessoa cancelou a gravação
    async function handleRecordClick(whole = false) {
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
        const wasPaused = whole && eng.isPaused();
        if (wasPaused) toggleFreeze();
        const job = await eng.startRecording(videoSize(recLayout.ratio), { whole });
        if (engine !== eng) return;
        if (!job) {
          if (wasPaused) toggleFreeze();
          return releaseRecording();
        }
        recordStartedAt = Date.now();
        stopRecordTimer();
        recordTimerId = setInterval(syncRecordButtons, 500);
        syncRecordButtons();
        if (whole) showToast(tl('keepVisible'), { duration: 6000 });
        // termina por aqui sempre: botão, fim da música, erro do gravador ou troca de aba
        dropped = false;
        job.done.then((blob) => {
          if (!blob?.size && !dropped) showToast(tl('recordFail'), { kind: 'error' });
          if (blob?.size) downloadBlob(blob, `${fileName(t('tabSound'))}.${videoExt(blob)}`);
          if (engine !== eng) return; // saiu da aba: só o arquivo interessa
          releaseRecording();
          if (wasPaused && !eng.isPaused()) toggleFreeze(); // estava parado antes de gravar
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

    function recordLabel() {
      if (!engine.isRecording()) return t('videoRecordButton');
      const total = engine.isRecordingWhole() ? ` / ${formatSeconds(engine.getDuration() * 1000)}` : '';
      return `${t('videoStopRecordButton')} ${formatSeconds(Date.now() - recordStartedAt)}${total}`;
    }
    function gifLabel() {
      return engine.isGifRecording() || gifTimerId ? `${t('videoStopGifButton')} ${formatSeconds(Date.now() - gifStartedAt)}` : t('videoGifButton');
    }
    // os dois botões de gravar a partir do estado real do motor
    function syncRecordButtons() {
      if (!engine || !recordButton || !wholeButton) return;
      const rec = engine.isRecording();
      const whole = engine.isRecordingWhole();
      setButtonLabel(recordButton.el, recordLabel());
      recordButton.el.classList.toggle('vt-recording', rec);
      setButtonLabel(wholeButton.el, tl(whole ? 'wholeCancel' : 'whole'));
      // só existe com um arquivo carregado, e não no meio de outra gravação
      wholeButton.el.hidden = !whole && (rec || !engine.hasSource() || engine.isMicActive());
    }

    async function stopGif() {
      stopGifTimer();
      const blob = await engine.stopGifRecording();
      gifButton.el.querySelector('.control-button-label').textContent = t('videoGifButton');
      gifButton.el.classList.remove('vt-recording');
      if (blob) {
        downloadBlob(blob, `${fileName(t('tabSound'))}.gif`);
        flashExportSuccess(gifButton.el);
      }
    }
    function startGif() {
      engine.startGifRecording();
      gifButton.el.classList.add('vt-recording');
      gifStartedAt = Date.now();
      stopGifTimer();
      // busca o botão a cada tique: buildSidebar troca o elemento no meio
      gifTimerId = setInterval(() => {
        setButtonLabel(gifButton.el, gifLabel());
        if (!engine.isGifRecording()) stopGif();
      }, 500);
      setButtonLabel(gifButton.el, gifLabel());
    }
    function handleGifClick() {
      if (engine.isGifRecording() || gifTimerId) stopGif();
      else startGif();
    }

    // enumerateDevices() só devolve deviceId/label de verdade depois de já
    // ter permissão de microfone concedida ao menos uma vez nesta sessão —
    // mesma regra do refreshCameraSelect do Espelho (video-tiles/index.js),
    // só que pra microfone. Some sozinho se só existir 1 (nada pra
    // escolher).
    async function refreshMicSelect() {
      micSelectSlot.innerHTML = '';
      // .control-section-body-inner usa `gap` (não margin) entre os filhos
      // — um <div> vazio ainda CONTA pro gap dos dois lados dele, mesmo
      // sem conteúdo nenhum (só `display:none`/[hidden] tira do fluxo de
      // verdade). Sem isso aqui, esse slot ficava 0px de altura mas ainda
      // "roubava" 2x o gap da seção (antes E depois dele) sempre que não
      // tinha 2+ microfones pra listar — era esse o "espaço desnecessário"
      // enorme entre a fileira de botões e o cartão do player.
      micSelectSlot.hidden = true;
      if (!engine.isMicActive()) return;
      const mics = await engine.listMics();
      if (mics.length < 2) return;
      // 'default' não está mais na lista: cai no aparelho de mesmo groupId
      const activeId = engine.getActiveMicDeviceId();
      const activeMic =
        mics.find((m) => m.deviceId === activeId) || mics.find((m) => m.groupId && m.groupId === engine.getActiveMicGroupId());
      const select = createSelect({
        label: t('soundMicDeviceLabel'),
        options: mics.map((mic, i) => ({ value: mic.deviceId, label: mic.label || `${t('soundMicDeviceLabel')} ${i + 1}` })),
        value: activeMic?.deviceId || mics[0].deviceId,
        onChange: async (deviceId) => {
          try {
            await engine.enableMic(deviceId);
          } catch (err) {
            if (isAbort(err)) return;
            errorMsg.textContent = withWhy(t('soundMicError'), err, getLang());
            errorMsg.hidden = false;
          }
        },
      });
      micSelectSlot.appendChild(select.el);
      micSelectSlot.hidden = false;
    }

    let openFile = null; // abre um áudio: do computador ou o que ficou de antes
    function buildSidebar() {
      if (cleanupThemeSelect) {
        cleanupThemeSelect();
        cleanupThemeSelect = null;
      }
      if (cleanupAudioProgress) {
        cleanupAudioProgress();
        cleanupAudioProgress = null;
      }
      if (cleanupVolumePopover) {
        cleanupVolumePopover();
        cleanupVolumePopover = null;
      }
      sidebar.innerHTML = '';

      // botões de ícone só (sem rótulo de texto) — mesmo componente de
      // sempre (createButton), só que sem `label` nenhum de sobra: o ícone
      // sozinho já é claro (rebobinar/avançar/repetir), igual qualquer
      // player de música de verdade (ver referência que a Kenji mandou).
      function iconButton({ icon, ariaLabel, onClick, extraClass = '' }) {
        const btn = createButton({ label: '', icon, onClick });
        btn.el.className += ` sound-player-icon-button ${extraClass}`.trimEnd();
        btn.el.setAttribute('aria-label', ariaLabel);
        btn.el.querySelector('.control-button-label').remove();
        return btn;
      }

      // toda `icon` aqui precisa vir com o <svg> já em volta — createButton
      // (ui/controls/button.js) só joga a string crua dentro de uma <span>
      // via innerHTML; um <path>/<rect> sozinho, sem o elemento <svg> pai,
      // não é um elemento SVG de verdade (o navegador ignora, invisível) —
      // foi exatamente esse bug na primeira versão daqui (ícones sumidos).
      function svgIcon(inner) {
        return `<svg viewBox="0 0 24 24">${inner}</svg>`;
      }

      let hasFileLoaded = engine.hasSource() && !engine.isMicActive();

      const uploadInput = document.createElement('input');
      uploadInput.type = 'file';
      uploadInput.accept = 'audio/*';
      uploadInput.className = 'mo-file-input vt-file-input';
      uploadInput.addEventListener('change', () => {
        const file = uploadInput.files?.[0];
        // limpa já: escolher o MESMO arquivo de novo precisa disparar 'change'
        uploadInput.value = '';
        if (file) openFile(file);
      });
      openFile = async (file, back = null) => {
        errorMsg.hidden = true;
        micButton.el.querySelector('.control-button-label').textContent = t('soundMicButton');
        try {
          await engine.loadFile(file);
          kept = { file, at: 0, on: true };
          // voltou de outra aba: no mesmo ponto, e calado se estava pausado
          if (back) {
            engine.seekTo(back.at);
            if (!back.on && engine.isFilePlaying()) engine.toggleFilePlayback();
          }
        } catch (err) {
          if (isAbort(err)) return;
          kept = null;
          // formato que o navegador não toca: a fonte já foi limpa no motor
          hasFileLoaded = false;
          updateUploadButtonAppearance();
          playerBlock.hidden = true;
          updateSourceHint();
          refreshMicSelect();
          errorMsg.textContent = withWhy(tl('fileError'), err, getLang());
          errorMsg.hidden = false;
          return;
        }
        updateSourceHint();
        refreshMicSelect();
        const playing = engine.isFilePlaying();
        if (!playing && !back) showToast(tl('tapPlay'));
        playButton.el.setAttribute('aria-label', playing ? t('soundPauseButton') : t('soundPlayButton'));
        playButton.el.querySelector('.control-button-icon').innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
        playerBlock.hidden = false;
        fileNameEl.textContent = engine.getFileName();
        updatePlayerProgress();
        hasFileLoaded = true;
        updateUploadButtonAppearance();
      };
      // "Enviar áudio" vira "Cancelar" enquanto há um arquivo carregado —
      // MESMO botão, não dois; clicar cancela em vez de abrir o seletor de
      // arquivo de novo (só faz sentido enviar um novo depois de tirar o
      // atual, um clique só nunca faz as duas coisas). No estado
      // "Cancelar" o botão troca de visual (ver .sound-player-cancel-
      // button em style.css) pro mesmo tom do cartão azul do player —
      // sinaliza "isso desfaz o que já foi enviado", não mais uma ação
      // "principal" tipo enviar de novo.
      function updateUploadButtonAppearance() {
        uploadButton.el.querySelector('.control-button-label').textContent = hasFileLoaded
          ? t('soundCancelButton')
          : t('soundUploadButton');
        uploadButton.el.classList.toggle('sound-player-cancel-button', hasFileLoaded);
        syncRecordButtons();
      }
      const uploadButton = createButton({
        label: t('soundUploadButton'),
        variant: 'accent2',
        onClick: () => {
          if (hasFileLoaded) {
            engine.clearFile();
            kept = null;
            hasFileLoaded = false;
            updateUploadButtonAppearance();
            playerBlock.hidden = true;
            updateSourceHint();
            return;
          }
          uploadInput.click();
        },
      });
      updateUploadButtonAppearance();

      micButton = createButton({
        // do estado real: buildSidebar roda com o microfone ligado
        label: engine.isMicActive() ? t('soundMicStopButton') : t('soundMicButton'),
        variant: 'primary',
        onClick: async () => {
          const labelEl = micButton.el.querySelector('.control-button-label');
          if (engine.isMicActive()) {
            engine.stopMic();
            labelEl.textContent = t('soundMicButton');
            updateSourceHint();
            refreshMicSelect();
            return;
          }
          // travado enquanto o aviso de permissão está aberto: 2 cliques
          // abririam 2 microfones
          if (micButton.el.disabled) return;
          micButton.el.disabled = true;
          try {
            errorMsg.hidden = true;
            await engine.enableMic();
            labelEl.textContent = t('soundMicStopButton');
            // microfone não tem arquivo/duração/posição pra arrastar nem
            // volume próprio (é o ambiente, não tem "tocar mais alto") — o
            // player (nome/progresso/volume) só faz sentido pra uma fonte
            // 'file', some enquanto o mic estiver ativo. hasFileLoaded some
            // junto (engine.enableMic já chama clearSource por baixo) — o
            // botão Enviar áudio volta a dizer isso mesmo, não "Cancelar".
            hasFileLoaded = false;
            kept = null;
            updateUploadButtonAppearance();
            playerBlock.hidden = true;
            updateSourceHint();
            refreshMicSelect();
          } catch (err) {
            if (isAbort(err)) return;
            errorMsg.textContent = withWhy(t('soundMicError'), err, getLang());
            errorMsg.hidden = false;
          } finally {
            micButton.el.disabled = false;
          }
        },
      });

      const sourceRow = document.createElement('div');
      sourceRow.className = 'vt-source-row';
      sourceRow.appendChild(uploadButton.el);
      sourceRow.appendChild(micButton.el);
      micSelectSlot = document.createElement('div');
      micSelectSlot.hidden = true;

      // player — layout de player de música de verdade (nome da faixa em
      // cima, barra de progresso com tempo nas PONTAS, transporte com botão
      // de tocar grande no centro), dentro de um cartão próprio (ver
      // .sound-player em style.css) que engloba tudo visualmente, separado
      // da fileira Enviar/Ativar. Só existe (visível) enquanto a fonte é um
      // ARQUIVO enviado, nunca com o microfone.
      const fileNameEl = document.createElement('div');
      fileNameEl.className = 'sound-player-title';
      fileNameEl.textContent = engine.getFileName();

      // slider trabalha em FRAÇÃO (0-1), não segundos — a duração real só
      // fica disponível depois de 'loadedmetadata' (às vezes depois do
      // slider já criado), e createSlider não permite mudar min/max depois
      // de criado; fração evita esse problema por completo (nunca precisa
      // mudar o teto). Rótulo/caixinha de valor escondidos (ver hideLabel/
      // hideValueBox em ui/controls/slider.js) — o tempo aparece nas PONTAS
      // da trilha (timeCurrentEl/timeDurationEl), não como um label+valor
      // de slider comum.
      let playerCurrentSec = 0;
      let playerDurationSec = 0;
      const progressSlider = createSlider({
        label: t('soundProgressLabel'),
        min: 0,
        max: 1,
        step: 0.001,
        value: 0,
        formatValue: () => '',
        hideLabel: true,
        hideValueBox: true,
        onChange: (fraction) => engine.seekTo(fraction * engine.getDuration()),
      });

      const timeCurrentEl = document.createElement('span');
      timeCurrentEl.className = 'sound-player-time';
      const timeDurationEl = document.createElement('span');
      timeDurationEl.className = 'sound-player-time';

      const progressRow = document.createElement('div');
      progressRow.className = 'sound-player-progress';
      progressRow.appendChild(timeCurrentEl);
      progressRow.appendChild(progressSlider.el);
      progressRow.appendChild(timeDurationEl);

      function updatePlayerProgress() {
        playerDurationSec = engine.getDuration();
        playerCurrentSec = engine.getCurrentTime();
        // com o dedo no ponteiro, quem manda é o dedo
        if (!progressSlider.el.querySelector('.dragging') && !progressSlider.el.classList.contains('dragging')) progressSlider.value = playerDurationSec > 0 ? playerCurrentSec / playerDurationSec : 0;
        timeCurrentEl.textContent = formatSeconds(playerCurrentSec * 1000);
        timeDurationEl.textContent = formatSeconds(playerDurationSec * 1000);
      }
      const offAudioProgress = engine.onAudioProgress(updatePlayerProgress);

      // rebobinar/avançar 15s — o "skip 15" clássico de qualquer player de
      // podcast/música: seta circular com o número dentro, não uma seta
      // dupla genérica.
      function skip15Icon({ mirrored }) {
        const arrow = mirrored
          ? '<path d="M12 5V2L7 6l5 4V7a5 5 0 1 1-5 5H5a7 7 0 1 0 7-7z" fill="currentColor"/>'
          : '<path d="M12 5V2L17 6l-5 4V7a5 5 0 1 0 5 5H19a7 7 0 1 1-7-7z" fill="currentColor"/>';
        return svgIcon(
          `${arrow}<text x="12" y="16.5" font-size="7.5" font-weight="700" text-anchor="middle" fill="currentColor">15</text>`
        );
      }

      const rewindButton = iconButton({
        icon: skip15Icon({ mirrored: true }),
        ariaLabel: t('soundRewindButton'),
        onClick: () => engine.seekTo(Math.max(0, engine.getCurrentTime() - 15)),
      });

      const forwardButton = iconButton({
        icon: skip15Icon({ mirrored: false }),
        ariaLabel: t('soundForwardButton'),
        onClick: () => engine.seekTo(Math.min(engine.getDuration(), engine.getCurrentTime() + 15)),
      });

      const PLAY_ICON = svgIcon('<path d="M8 5v14l11-7z" fill="currentColor"/>');
      const PAUSE_ICON = svgIcon(
        '<rect x="6" y="5" width="4" height="14" rx="1" fill="currentColor"/><rect x="14" y="5" width="4" height="14" rx="1" fill="currentColor"/>'
      );
      playButton = iconButton({
        icon: engine.isFilePlaying() ? PAUSE_ICON : PLAY_ICON,
        ariaLabel: t('soundPauseButton'),
        extraClass: 'sound-player-play-button',
        onClick: () => {
          engine.toggleFilePlayback();
          const playing = engine.isFilePlaying();
          playButton.el.setAttribute('aria-label', playing ? t('soundPauseButton') : t('soundPlayButton'));
          playButton.el.querySelector('.control-button-icon').innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
        },
      });

      // repetir — alterna audio.loop (padrão ligado, ver engine.js); estado
      // ativo marcado por cor (.sound-player-icon-button.active), não por
      // texto (o botão não tem rótulo nenhum). Fica na PONTA ESQUERDA da
      // fileira (position:absolute, ver .sound-player-repeat em style.css)
      // — espelhando o volume na ponta direita, já que o grupo central
      // (voltar/tocar/avançar) sozinho deixava aquele lado vazio à toa.
      const repeatButton = iconButton({
        icon: svgIcon(
          '<path d="M17 2l4 4-4 4" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M3 11V9a4 4 0 0 1 4-4h14" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M7 22l-4-4 4-4" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/><path d="M21 13v2a4 4 0 0 1-4 4H3" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
        ),
        ariaLabel: t('soundRepeatButton'),
        extraClass: 'sound-player-repeat',
        onClick: () => {
          engine.setLoop(!engine.getLoop());
          repeatButton.el.classList.toggle('active', engine.getLoop());
        },
      });
      repeatButton.el.classList.toggle('active', engine.getLoop());

      // fim da faixa sem repetir ou tecla de mídia também trocam o ícone
      function syncPlayButton() {
        const playing = engine.isFilePlaying();
        playButton.el.setAttribute('aria-label', playing ? t('soundPauseButton') : t('soundPlayButton'));
        playButton.el.querySelector('.control-button-icon').innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
      }
      const offPlaybackChange = engine.onPlaybackChange(syncPlayButton);
      cleanupAudioProgress = () => {
        offAudioProgress();
        offPlaybackChange();
      };

      // volume — NÃO é mais um slider horizontal gigante sempre visível: é
      // um botão de alto-falante que abre um popover flutuante com um
      // FADER VERTICAL comprido do lado (ver createSlider orientation:
      // 'vertical'), igual volume de player de música/mesa de som de
      // verdade. Sem rótulo "Volume" nem caixinha de porcentagem — só o
      // fader (ver hideLabel/hideValueBox). O botão de alto-falante DENTRO
      // do popover (não o de fora, que só abre/fecha) muta/desmuta.
      const MUTE_ICON = svgIcon(
        '<path d="M4 9v6h4l5 5V4L8 9H4z" fill="currentColor"/><path d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>'
      );
      const VOLUME_ICON = svgIcon(
        '<path d="M4 9v6h4l5 5V4L8 9H4z" fill="currentColor"/><path d="M16.5 8.5a5 5 0 0 1 0 7" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M19 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linecap="round"/>'
      );

      const volumeSlider = createSlider({
        label: t('soundVolumeLabel'),
        min: 0,
        max: 100,
        step: 1,
        value: Math.round((engine.getVolume() ?? 1) * 100),
        formatValue: (v) => `${v}%`,
        hideLabel: true,
        hideValueBox: true,
        orientation: 'vertical',
        onChange: (v) => {
          engine.setVolume(v / 100);
          sayVolume();
        },
      });

      // os dois alto-falantes, o de fora e o de dentro, dizem se está mudo
      const sayVolume = () => [muteButton, volumeButton].forEach((b) => (b.el.querySelector('.control-button-icon').innerHTML = engine.getVolume() > 0 ? VOLUME_ICON : MUTE_ICON));
      let volumeBeforeMute = engine.getVolume() || 1;
      const muteButton = iconButton({
        icon: engine.getVolume() > 0 ? VOLUME_ICON : MUTE_ICON,
        ariaLabel: t('soundVolumeButton'),
        extraClass: 'sound-player-mute-button',
        onClick: () => {
          const muting = engine.getVolume() > 0;
          if (muting) volumeBeforeMute = engine.getVolume();
          const next = muting ? 0 : volumeBeforeMute || 1;
          engine.setVolume(next);
          volumeSlider.value = Math.round(next * 100);
          sayVolume();
        },
      });

      const volumePopover = document.createElement('div');
      volumePopover.className = 'sound-player-volume-popover';
      volumePopover.appendChild(muteButton.el);
      volumePopover.appendChild(volumeSlider.el);
      volumePopover.hidden = true;

      let closeVolumePopoverOnOutsideClick = null;
      function closeVolumePopover() {
        volumePopover.hidden = true;
        if (closeVolumePopoverOnOutsideClick) {
          document.removeEventListener('pointerdown', closeVolumePopoverOnOutsideClick);
          closeVolumePopoverOnOutsideClick = null;
        }
      }
      // guardado no nível de módulo (ver cleanupVolumePopover no topo do
      // arquivo) — sem isso, reconstruir a sidebar (troca de idioma, tema
      // etc.) enquanto o popover está aberto deixava um listener de
      // 'pointerdown' órfão no document, referenciando nós já removidos.
      cleanupVolumePopover = closeVolumePopover;
      const volumeWrap = document.createElement('div');
      volumeWrap.className = 'sound-player-volume';
      const volumeButton = iconButton({
        icon: engine.getVolume() > 0 ? VOLUME_ICON : MUTE_ICON,
        ariaLabel: t('soundVolumeButton'),
        onClick: () => {
          if (!volumePopover.hidden) {
            closeVolumePopover();
            return;
          }
          volumePopover.hidden = false;
          // fecha ao clicar fora — registrado só enquanto aberto (não um
          // listener permanente no documento a troca de aba toda).
          closeVolumePopoverOnOutsideClick = (e) => {
            if (!volumeWrap.contains(e.target)) closeVolumePopover();
          };
          // setTimeout 0: o MESMO clique que abriu o popover não pode
          // também ser lido como "clique fora" pelo listener que acabou de
          // ser registrado (pointerdown já disparou, mas o listener só
          // entra depois desse handler terminar — sem o atraso, tudo bem
          // na prática, mas o 0ms aqui deixa a intenção explícita).
          setTimeout(() => document.addEventListener('pointerdown', closeVolumePopoverOnOutsideClick), 0);
        },
      });
      volumeWrap.appendChild(volumeButton.el);
      volumeWrap.appendChild(volumePopover);

      // grupo central (voltar/tocar/avançar) — mesma proporção nos 3;
      // repetir e volume ficam FORA do grupo, cada um na sua ponta (ver
      // .sound-player-repeat/.sound-player-volume em style.css), não
      // disputando espaço com o trio central.
      const playerCenterGroup = document.createElement('div');
      playerCenterGroup.className = 'sound-player-center-group';
      playerCenterGroup.appendChild(rewindButton.el);
      playerCenterGroup.appendChild(playButton.el);
      playerCenterGroup.appendChild(forwardButton.el);

      const playerTransportRow = document.createElement('div');
      playerTransportRow.className = 'sound-player-transport';
      playerTransportRow.appendChild(repeatButton.el);
      playerTransportRow.appendChild(playerCenterGroup);
      playerTransportRow.appendChild(volumeWrap);

      const playerBlock = document.createElement('div');
      playerBlock.className = 'sound-player';
      playerBlock.appendChild(fileNameEl);
      playerBlock.appendChild(progressRow);
      playerBlock.appendChild(playerTransportRow);
      playerBlock.hidden = !hasFileLoaded;
      updatePlayerProgress();

      sidebar.appendChild(
        createSection(t('soundSourceSection'), [sourceRow, micSelectSlot, uploadInput, errorMsg, playerBlock], {
          id: 'source',
        })
      );
      // reconstrói o seletor de microfones a cada rebuild da sidebar também
      // (troca de idioma, tema...) — mesmo padrão do refreshCameraSelect no
      // Espelho.
      refreshMicSelect();

      const framePicker = createFrameTilePicker({
        options: frameOptions(),
        value: soundState.format,
        onChange: (value) => {
          // o arquivo não pode mudar de tamanho no meio
          if (recLayout) showToast(tl('formatLater'));
          soundState.format = value;
          // "full" não tem proporção fixa (ver fullRatio)
          if (value !== 'full') soundState.ratio = EXPORT_FRAME_RATIOS[value];
          buildSidebar();
          withViewTransition(applyOptionsAndMaybePalette, { element: previewWrap, name: 'format-preview' });
        },
      });
      sidebar.appendChild(createSection(t('formatSectionTitle'), [framePicker.el], { id: 'format' }));

      resolutionSlider = createSlider({
        label: t('videoResolutionLabel'),
        min: 8,
        max: 96,
        step: 1,
        value: soundState.resolution,
        formatValue: (v) => {
          const { cols, rows } = framedGridDims(v, soundState.format === 'full' ? fullRatio : soundState.ratio);
          return `${cols}×${rows}`;
        },
        onChange: (value) => {
          soundState.resolution = value;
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
          value: Math.round(soundState.shapeScale * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            soundState.shapeScale = value / 100;
            applyOptionsAndMaybePalette();
          },
        }).el,
        createToggleSwitch({
          label: tl('quiet'),
          value: soundState.invert,
          onChange: (checked) => {
            soundState.invert = checked;
            applyOptionsAndMaybePalette();
          },
        }).el,
      ];
      sidebar.appendChild(createSection(t('videoGridSection'), gridElements, { id: 'grid' }));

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

      // controles próprios do áudio — sensibilidade (o microfone quase
      // sempre chega baixo), resposta das cores (quão cedo a cor troca —
      // ver comentário grandão em engine.js sobre colorResponse), suavização
      // (repassada direto pro AnalyserNode.smoothingTimeConstant — sem isso
      // o padrão "treme" quadro a quadro) e o eixo das barras.
      // zero é desligado: a linha é uma chave, e o controle abre com ela ligada
      const some = (key, max, start) => switchOne('sound-tiles:' + key, { label: tl(key), min: 0, max, unit: '%', def: 0, start }, () => Math.round(soundState[key] * 100), (v) => (soundState[key] = v / 100), applyOptionsAndMaybePalette);
      const pct = (key, min, max, more = {}) => createSlider({ label: tl(key), min, max, step: 1, value: Math.round(soundState[key] * 100), formatValue: (v) => `${v}%`, onChange: (v) => { soundState[key] = v / 100; applyOptionsAndMaybePalette(); }, ...more }).el;
      const look = soundState.look;
      const striped = ['bars', 'middle', 'line'].includes(look);
      const lookElements = [
        createSegmented({ label: tl('look'), options: withIcons('sound', LOOKS.map((v) => ({ value: v, label: tl(v) }))), value: look, onChange: (v) => { history.record(); soundState.look = v; buildSidebar(); applyOptionsAndMaybePalette(); } }).el,
        ...(striped ? [createSlider({ label: tl('gap'), min: 0, max: 8, step: 1, value: soundState.gap, formatValue: (v) => (v ? tl('every').replace('{n}', v + 1) : tl('none')), onChange: (v) => { soundState.gap = v; applyOptionsAndMaybePalette(); } }).el] : []),
        ...(look === 'scatter' ? [createSlider({ label: tl('block'), min: 1, max: 16, step: 1, value: soundState.block, onChange: (v) => { soundState.block = v; applyOptionsAndMaybePalette(); } }).el] : []),
        ...(look === 'line' ? [pct('thick', 1, 100)] : []),
        ...(look === 'circle' ? [pct('hole', 0, 100), createDial({ label: tl('spin'), min: 0, max: 360, step: 1, value: soundState.spin, onChange: (v) => { soundState.spin = v; applyOptionsAndMaybePalette(); } }).el] : []),
      ];
      sidebar.appendChild(createSection(tl('look'), lookElements, { id: 'snd-look' }));
      const audioElements = [
        createSlider({
          label: t('soundSensitivityLabel'),
          min: 10,
          max: 1000,
          step: 1,
          soft: true,
          def: 140,
          value: Math.round(soundState.sensitivity * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            soundState.sensitivity = value / 100;
            applyOptionsAndMaybePalette();
          },
        }).el,
        ['bars', 'middle', 'circle'].includes(look) &&
          createSlider({
          label: t('soundColorResponseLabel'),
          min: 20,
          max: 150,
          step: 1,
          // quanto do gradiente base→ponta a barra percorre — MENOR = fica
          // mais perto da cor da base o tempo todo (pouca variação),
          // MAIOR = a ponta da barra chega mais longe no gradiente, mesmo
          // numa barra curta (mais variação, mais cedo).
          value: Math.round(soundState.colorResponse * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            soundState.colorResponse = value / 100;
            applyOptionsAndMaybePalette();
          },
        }).el,
        createSlider({
          label: t('soundSmoothingLabel'),
          min: 0,
          max: 95,
          step: 1,
          value: Math.round(soundState.smoothing * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            soundState.smoothing = value / 100;
            applyOptionsAndMaybePalette();
          },
        }).el,
        striped && createSelect({
          label: t('soundScrollAxisLabel'),
          options: [
            { value: 'vertical', label: t('soundScrollAxisVertical') },
            { value: 'horizontal', label: t('soundScrollAxisHorizontal') },
          ],
          value: soundState.barsAxis,
          onChange: (value) => {
            soundState.barsAxis = value;
            applyOptionsAndMaybePalette();
          },
        }).el,
        switchOne('sound-tiles:trail', { label: t('videoTrailLabel'), min: 0, max: 95, unit: '%', def: 0, start: 50 }, () => Math.round(soundState.trail * 100), (v) => (soundState.trail = v / 100), applyOptionsAndMaybePalette),
        (striped || look === 'scatter') &&
          createSelect({
          label: t('symmetryLabel'),
          options: ['none', 'mirror-h', 'mirror-full'].map((value) => ({ value, label: t(`symmetry_${value}`) })),
          value: soundState.symmetry,
          onChange: (value) => {
            soundState.symmetry = value;
            applyOptionsAndMaybePalette();
          },
        }).el,
      ];
      audioElements.splice(3, 0, pct('rise', 2, 100), pct('fall', 1, 100), pct('floor', 0, 100));
      sidebar.appendChild(createSection(t('soundAudioSection'), audioElements.filter(Boolean), { id: 'audio' }));
      sidebar.appendChild(createSection(tl('detail'), [pct('contrast', 10, 600, { soft: true, def: 100 }), ...(soundState.colorMode === 'gradient' ? [] : [pct('minSize', 0, 100)]), some('jitter', 200, 40), some('empty', 95, 25)], { id: 'snd-detail' }));
      const finishBox = createFinishSection({ state: soundState, update: applyOptionsAndMaybePalette, rebuild: buildSidebar, svg: true, hears: true });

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
            { value: 'palette', label: t('videoColorModePalette') },
            ...(soundState.colorMode === 'custom' ? [{ value: 'custom', label: t('videoColorModeCustom') }] : []),
            { value: 'gradient', label: t('videoColorModeGradient') },
          ],
          value: soundState.colorMode,
          onChange: (value) => {
            soundState.colorMode = value;
            buildSidebar();
            applyOptionsAndMaybePalette();
          },
        }).el,
      ];
      if (soundState.colorMode === 'grayscale') {
        const inkRow = document.createElement('div');
        inkRow.className = 'control control-stroke-color';
        const inkLabel = document.createElement('span');
        inkLabel.className = 'control-label';
        inkLabel.textContent = t('videoInkColorLabel');
        const inkInput = document.createElement('input');
        inkInput.type = 'color';
        inkInput.className = 'stroke-color-input';
        inkInput.value = inkOn(soundState.inkColor, patternState.background);
        inkInput.addEventListener('input', () => {
          soundState.inkColor = inkInput.value;
          applyOptionsAndMaybePalette();
        });
        inkRow.appendChild(inkLabel);
        inkRow.appendChild(inkInput);
        colorElements.push(inkRow);
      }
      if (soundState.colorMode === 'palette') {
        // paleta e girar cores: o mesmo bloco de todas as abas
        colorElements.push(...createPatternColors({ background: false, onChange: applyOptionsAndMaybePalette, onRebuild: buildSidebar }));
      }
      if (soundState.colorMode === 'custom') {
        const customSwatches = createColorSwatches({
          label: t('videoColorModeCustom'),
          colors: soundState.customPaletteColors,
          onChange: (colors) => {
            soundState.customPaletteColors = colors;
            applyOptionsAndMaybePalette();
          },
        });
        colorElements.push(customSwatches.el);
      }
      if (soundState.colorMode === 'gradient') {
        const gradientSwatches = createColorSwatches({
          label: t('videoGradientLabel'),
          colors: soundState.gradientColors,
          onChange: (colors) => {
            soundState.gradientColors = colors;
            applyOptionsAndMaybePalette();
          },
        });
        colorElements.push(gradientSwatches.el);
      }
      colorElements.push(createPatternBackground({ onChange: applyOptionsAndMaybePalette }));
      sidebar.appendChild(createSection(t('videoColorSection'), colorElements, { id: 'colors' }));
      sidebar.appendChild(finishBox);
      // gerar paleta a partir de 1 cor: só faz sentido com a paleta do tema
      if (soundState.colorMode === 'palette') sidebar.appendChild(createPatternHarmonySection({ onChange: applyOptionsAndMaybePalette, onRebuild: buildSidebar }));

      freezeButton = createButton({
        label: engine.isPaused() ? t('videoUnfreezeButton') : t('videoFreezeButton'),
        onClick: toggleFreeze,
      });
      freezeButton.el.classList.toggle('is-on', !!engine.isPaused());
      recordButton = createButton({
        label: recordLabel(),
        variant: 'primary',
        onClick: () => handleRecordClick(),
      });
      wholeButton = createButton({
        label: tl('whole'),
        onClick: () => (engine.isRecordingWhole() ? ((dropped = true), engine.stopRecording(true)) : handleRecordClick(true)),
      });
      syncRecordButtons();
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
      exportSection = createExportSection({ ratio: currentRatio, video: true, toTexture: exportBlob, clear: true, extra: [wholeButton.el], rate: false });
      sidebar.appendChild(exportSection.el);
      arrangePanel(sidebar, createSection);
      history.refresh();
    }

    buildSidebar();
    if (kept) openFile(kept.file, { at: kept.at, on: kept.on });
    updateSourceHint();

    stage.appendChild(resultTitle);
    stage.appendChild(previewWrap);
    root.appendChild(sidebar);
    root.appendChild(stage);
    container.appendChild(root);

    // SÓ depois de inserir na página: o formato "Tela cheia" mede o espaço
    // disponível de verdade (computeFullBox) — antes disso, com o elemento
    // ainda fora do documento, toda medida é 0 (ver mesmo comentário em
    // gradient-tiles/index.js).
    applyOptionsAndMaybePalette();

    engine.start();

    // "Tela cheia" precisa remedir quando a janela muda de tamanho (ou o
    // celular gira) — mesma lógica do Gradiente: passa por rAF pra não
    // recalcular a grade repetidas vezes durante o arraste do canto da
    // janela, e é removido no unmount (listener de window sobrevive a
    // trocar de aba sozinho, senão).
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
      window.removeEventListener('resize', onResize);
      document.removeEventListener('fullscreenchange', onFullscreen);
      if (resizeRaf != null) cancelAnimationFrame(resizeRaf);
      resizeRaf = null;
    };

    cleanupLang = onLangChange(() => {
      resultTitle.textContent = t('soundResultTitle');
      sourceHint.textContent = t('soundSourceHint');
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
      if (kept) kept = { file: kept.file, at: engine.getCurrentTime(), on: engine.isFilePlaying() };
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
    if (cleanupAudioProgress) {
      cleanupAudioProgress();
      cleanupAudioProgress = null;
    }
    if (cleanupVolumePopover) {
      cleanupVolumePopover();
      cleanupVolumePopover = null;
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


import { FINISH_RANGES, FINISH_ZERO, rollFinish } from '../../core/finish.js';
import { createFinishSection } from '../../ui/finishSection.js';
import { rollUntilSeen } from '../../core/vivid.js';
import { activeBrand } from '../../core/brand.js';
import { t, getLang, onLangChange } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { sheetReserve } from '../../ui/phoneSheet.js';
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { createPatternColors, createPatternBackground, createPatternTheme, orderSections } from '../../ui/patternEditors.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { downloadBlob, EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { patternState, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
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
import { getPngSize } from '../../core/exportSize.js';
import { randomSeed } from '../../core/seed.js';
import { contrastRatio } from '../../core/color.js';
import { FORMS, TONE } from './draw.js';
import { createSegmented } from '../../ui/controls/segmented.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';

const L = {
  pt: {
    form: 'Desenho', cloud: 'Manchas', linear: 'Reta', circle: 'Círculo', waves: 'Ondas', spiral: 'Espiral', flower: 'Flor', cross: 'Cruzado',
    bands: 'Quantas faixas', cx: 'Centro na horizontal', cy: 'Centro na vertical', tone: 'Claro e escuro', contrast: 'Contraste', balance: 'Mais vazio ou mais cheio',
    levels: 'Degraus', smooth: 'Liso', jitter: 'Granulado', minSize: 'Tamanho mínimo', flip: 'Inverter os tamanhos', colorLoop: 'Repete as cores', empty: 'Casas vazias', soft: 'Misturar as cores',
    lucky: 'Sorte', mix: 'Outra mistura', png: 'PNG', video: 'Vídeo', recLoop: 'Gravando…', free: 'Gravação livre', pngFail: 'Não deu pra gerar a imagem', videoFail: 'Não deu pra gravar o vídeo neste navegador' },
  en: {
    form: 'Drawing', cloud: 'Blobs', linear: 'Straight', circle: 'Circle', waves: 'Waves', spiral: 'Spiral', flower: 'Flower', cross: 'Crossed',
    bands: 'How many bands', cx: 'Center, sideways', cy: 'Center, up and down', tone: 'Light and dark', contrast: 'Contrast', balance: 'Emptier or fuller',
    levels: 'Steps', smooth: 'Smooth', jitter: 'Grain', minSize: 'Smallest size', flip: 'Flip the sizes', colorLoop: 'Repeat the colors', empty: 'Empty cells', soft: 'Blend the colors',
    lucky: 'Lucky', mix: 'Another mix', png: 'PNG', video: 'Video', recLoop: 'Recording…', free: 'Free recording', pngFail: "Couldn't make the image", videoFail: "Couldn't record the video in this browser" },
};
const tl = (k) => (L[getLang()] || L.pt)[k];

const LOOP_SECONDS = 6;

// o que o Gradiente usa da receita compartilhada (o resto é gradientState).
// Tema e cores entram porque a Sorte troca o tema: o Voltar devolve tudo.
const PATTERN_KEYS = ['themeKey', 'background', 'colors', 'shapesAllowed', 'customShapes', 'customShapeCounter'];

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
  const { themeKey, background, colors } = snap.p;
  return { g: snap.g, p: { themeKey, background, colors, shapesAllowed: known.length ? known : ['disc'] } };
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
      colors: palette(g.colors) || gradientState.colors,
    },
    p: {
      themeKey: themes && Object.hasOwn(themes, p.themeKey ?? '') ? p.themeKey : 'custom',
      ...(isHex(p.background) && { background: p.background }),
      ...(colors && { colors }),
      ...(shapes.length && { shapesAllowed: shapes }),
    },
  };
}

let cleanupLang = null;
let cleanupThemeSelect = null;
let cleanupResize = null;
let engine = null;
let recordTimerId = null;
let gifTimerId = null;
let cleanupHistory = null;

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
      // tecla F: a caixa é a tela inteira
      if (document.fullscreenElement === previewWrap) return { w: window.innerWidth, h: window.innerHeight };
      void stage.offsetWidth; // força o reflow antes de ler as medidas
      const cs = getComputedStyle(stage);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padBottom = parseFloat(cs.paddingBottom) || 0;
      const w = Math.max(160, (stage.clientWidth || window.innerWidth) - padX);
      const top = previewWrap.getBoundingClientRect().top;
      const sheetH = sheetReserve();
      // no computador o palco já tem altura certa: passar dela espremia a imagem
      const free = window.matchMedia('(min-width: 769px)').matches ? stage.getBoundingClientRect().top + stage.clientTop + stage.clientHeight - padBottom - top : Infinity;
      const h = Math.max(160, Math.min(free, window.innerHeight - top - sheetH - padBottom - 12));
      return { w: Math.round(w), h: Math.round(h) };
    }

    // proporção medida no último "Tela cheia" — o rótulo da Resolução
    // mostra a grade de verdade, não a do quadrado
    let lastFullRatio = 1;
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
      });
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
        const maxWidthFromHeight = window.innerHeight * 0.78 * (cols / rows);
        previewWrap.style.maxWidth = `${Math.round(maxWidthFromHeight)}px`;
      }
    }

    // histórico: cada ajuste vira uma versão (Voltar/Avançar + miniaturas)
    const capture = () => ({ g: structuredClone(gradientState), p: pickPattern(PATTERN_KEYS) });
    const restore = (snap) => {
      mine.clear();
      if (snap?.g && typeof snap.g === 'object') Object.assign(gradientState, FINISH_ZERO, snap.g);
      restorePattern(snap?.p);
      buildSidebar();
      applyOptions();
    };
    const mine = createMyPresets({ id: 'gradient', capture, restore, before: () => history.record(), rebuild: () => (buildSidebar(), history.record()) });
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
    function colorsFromTheme() {
      const bg = patternState.background;
      gradientState.colors = patternState.colors
        .map((c) => ({ color: c.color, weight: 1 }))
        .sort((a, b) => contrastRatio(b.color, bg) - contrastRatio(a.color, bg));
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
        form: pick(['cloud', 'cloud', ...FORMS.slice(1)]),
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
      rollFinish(gradientState, 0.25);
      if (gradientState.form !== 'cloud') gradientState.turbulence = pick([0, 0, 0.1, 0.25, 0.5]);
      const themeKeys = Object.keys(themes || {}).filter((k) => k !== 'blank');
      if (themeKeys.length) {
        applyTheme(pick(themeKeys), themes);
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

    let savingPng = false;
    async function savePng() {
      if (savingPng) return;
      savingPng = true;
      try {
        await saveImage(await eng.exportPNG(getPngSize(), { clear: wantsClear() }), 'kata-gradiente.png');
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
      const job = eng.recordLoop(LOOP_SECONDS);
      paintLoopButton();
      try {
        const result = await job;
        if (result) {
          downloadBlob(result.blob, `kata-gradiente-loop.${extensionForMimeType(result.mimeType)}`);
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
          downloadBlob(result.blob, `kata-gradiente.${extensionForMimeType(result.mimeType)}`);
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
        recordLabel().textContent = `${t('videoStopRecordButton')} · ${formatSeconds(Date.now() - recordStartedAt)}`;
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
        downloadBlob(blob, 'kata-gradiente.gif');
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
        gifLabel().textContent = `${t('videoStopGifButton')} · ${formatSeconds(Date.now() - gifStartedAt)}`;
        // o motor para de capturar sozinho no teto de duração (ver
        // GIF_MAX_SECONDS em engine.js) — aqui só finaliza e baixa.
        if (!engine.isGifRecording()) stopGif();
      }, 500);
    }

    function handleGifClick() {
      if (engine.isGifRecording() || gifTimerId) stopGif();
      else startGif();
    }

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
        formatValue: (v) => {
          const { cols, rows } = framedGridDims(v, currentRatio());
          return `${cols}×${rows}`;
        },
        onChange: (value) => {
          gradientState.resolution = value;
          applyOptions();
        },
      });
      const gridElements = [
        resolutionSlider.el,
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
        }).el,
      ];
      sidebar.appendChild(createSection(t('videoGridSection'), gridElements, { id: 'grid' }));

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
      sidebar.appendChild(createSection(t('shapesSection'), [shapesGrid.el], { id: 'shapes' }));

      // desenhos com faixas têm quantidade e centro; as manchas têm tamanho
      const G = gradientState;
      const pct = (key, min, max, more = {}) => createSlider({ label: tl(key), min, max, step: 1, value: Math.round(G[key] * 100), formatValue: (v) => `${v}%`, onChange: (v) => { G[key] = v / 100; applyOptions(); }, ...more }).el;
      const whole = (key, min, max, formatValue = String) => createSlider({ label: tl(key), min, max, step: 1, value: G[key], formatValue, onChange: (v) => { G[key] = v; applyOptions(); } }).el;
      // fora das manchas, o tamanho delas só conta quando elas entortam a forma
      let scaleRow = null;
      const showScale = () => (scaleRow.hidden = G.form !== 'cloud' && !G.turbulence);
      const gradientElements = [
        createSegmented({ label: tl('form'), options: FORMS.map((v) => ({ value: v, label: tl(v) })), value: G.form, onChange: (v) => { history.record(); G.form = v; buildSidebar(); applyOptions(); } }).el,
        ...(G.form === 'cloud' ? [] : [whole('bands', 1, 40)]),
        ...(['circle', 'spiral', 'flower'].includes(G.form) ? [pct('cx', -50, 150), pct('cy', -50, 150)] : []),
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
        createSlider({
          label: t('gradientTurbulenceLabel'),
          min: 0,
          max: 400,
          step: 1,
          soft: true,
          def: 50,
          value: Math.round(gradientState.turbulence * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            gradientState.turbulence = value / 100;
            showScale();
            applyOptions();
          },
        }).el,
        // no círculo não há lado: girar não muda nada
        ...(G.form === 'circle' ? [] : [createSlider({
          label: t('gradientDirectionLabel'),
          min: 0,
          max: 359,
          step: 1,
          value: gradientState.direction,
          formatValue: (v) => `${v}°`,
          onChange: (value) => {
            gradientState.direction = value;
            applyOptions();
          },
        }).el]),
        createSlider({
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
            applyOptions();
          },
        }).el,
      ];
      showScale();
      sidebar.appendChild(createSection(t('gradientSectionTitle'), gradientElements, { id: 'gradient' }));
      sidebar.appendChild(createSection(tl('tone'), [
        pct('contrast', 10, 600, { soft: true, def: 100 }),
        pct('balance', -100, 100, { formatValue: (v) => `${v > 0 ? '+' : ''}${v}` }),
        whole('levels', 0, 12, (v) => (v < 2 ? tl('smooth') : String(v))),
        pct('jitter', 0, 200, { soft: true, def: 0 }),
        pct('minSize', 0, 100),
        pct('empty', 0, 95),
        whole('colorLoop', 1, 12),
        createToggleSwitch({ label: tl('flip'), value: G.flip, onChange: (v) => { G.flip = v; applyOptions(); } }).el,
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
      gradientColorEls.push(createToggleSwitch({ label: tl('soft'), value: G.soft, onChange: (v) => { G.soft = v; applyOptions(); } }).el);
      gradientColorEls.push(createPatternBackground({ onChange: applyOptions }));
      sidebar.appendChild(createSection(t('colorsSection'), gradientColorEls, { id: 'colors' }));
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
        recordLabel().textContent = `${t('videoStopRecordButton')} · ${formatSeconds(Date.now() - recordStartedAt)}`;
      }
      if (engine.isGifRecording() || gifTimerId) {
        gifButton.el.classList.add('vt-recording');
        gifLabel().textContent = `${t('videoStopGifButton')} · ${formatSeconds(Date.now() - gifStartedAt)}`;
      }
      pngButton = createButton({ label: tl('png'), variant: 'primary', onClick: savePng });
      const svgButton = createButton({
        label: 'SVG',
        onClick: async () => {
          downloadBlob(await eng.exportSVG(isClear()), 'kata-gradiente.svg');
          flashExportSuccess(svgButton.el);
        },
      });
      const dock = createDock({ history, preset: mine.select(), savePreset: mine.saveButton(), deletePreset: mine.deleteButton(), lucky: luckyButton, make: [mixButton, freezeButton], other: [svgButton, gifButton], png: pngButton, video: loopButton, studio: { still: (long) => eng.exportPNG(long), canvas: () => canvas, seconds: () => LOOP_SECONDS } });
      sidebar.appendChild(dock);
      exportSection = createExportSection({ ratio: currentRatio, video: true, toTexture: (long) => eng.exportPNG(long), clear: true, extra: [recordButton.el] });
      sidebar.appendChild(exportSection.el);
      history.refresh();
      orderSections(sidebar);
      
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
      if (gradientState.format === 'full') relayout();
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
          .then((r) => r?.blob?.size && downloadBlob(r.blob, `kata-gradiente.${extensionForMimeType(r.mimeType)}`))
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


import { t, getLang, onLangChange } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { createPatternColors, createPatternBackground, orderSections } from '../../ui/patternEditors.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { downloadBlob, EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { patternState, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme } from '../../core/themes.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { framedGridDims, buildCustomShapeDefs } from '../grid-icons/generator.js';
import { CATEGORY_ICONS } from '../../ui/categoryIcons.js';
import { withViewTransition } from '../../ui/viewTransition.js';
import { createGradientTilesEngine } from './engine.js';
import { createHistory } from '../../ui/history.js';
import { pickPattern, restorePattern } from '../../core/patternSnapshot.js';
import { createExportSection } from '../../ui/exportSection.js';
import { createDock } from '../../ui/dock.js';
import { showToast } from '../../ui/toast.js';
import { getPngSize } from '../../core/exportSize.js';
import { randomSeed } from '../../core/seed.js';
import { contrastRatio } from '../../core/color.js';

const L = {
  pt: { lucky: 'Sorte', mix: 'Outra mistura', png: 'PNG', video: 'Vídeo', recLoop: 'Gravando…', free: 'Gravação livre', pngFail: 'Não deu pra gerar a imagem', videoFail: 'Não deu pra gravar o vídeo neste navegador' },
  en: { lucky: 'Lucky', mix: 'Another mix', png: 'PNG', video: 'Video', recLoop: 'Recording…', free: 'Free recording', pngFail: "Couldn't make the image", videoFail: "Couldn't record the video in this browser" },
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
  colors: [
    { color: '#150a22', weight: 1 },
    { color: '#2fb6e0', weight: 1 },
    { color: '#8a5cf0', weight: 1 },
    { color: '#ff5d4a', weight: 1 },
  ],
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
  const num = (k, min, max, whole) => {
    const v = Math.min(max, Math.max(min, Number.isFinite(g[k]) ? g[k] : gradientState[k]));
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
      seed: num('seed', 0, 4294967295, true),
      resolution: num('resolution', 8, 96, true),
      format: fixed ? g.format : 'full',
      ratio: fixed ? EXPORT_FRAME_RATIOS[g.format] : gradientState.ratio,
      shapeScale: num('shapeScale', 0.2, 1.4),
      scale: num('scale', 0.2, 2.2),
      turbulence: num('turbulence', 0, 1),
      direction: num('direction', 0, 359, true),
      speed: num('speed', 0, 3),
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
    const isMobileViewport = window.matchMedia('(max-width: 768px)').matches;
    let mobileActiveCategoryId = null;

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
      const sheetH = isMobileViewport ? sidebar.getBoundingClientRect().height + 14 : 0;
      const h = Math.max(160, window.innerHeight - top - sheetH - padBottom - 12);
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
    const history = createHistory({
      id: 'gradient',
      capture: () => ({ g: structuredClone(gradientState), p: pickPattern(PATTERN_KEYS) }),
      restore: (snap) => {
        if (snap?.g && typeof snap.g === 'object') Object.assign(gradientState, snap.g);
        restorePattern(snap?.p);
        buildSidebar();
        applyOptions();
      },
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

    function lucky() {
      history.record();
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
      const themeKeys = Object.keys(themes || {}).filter((k) => k !== 'blank');
      if (themeKeys.length) {
        applyTheme(pick(themeKeys), themes);
        // a ordem das cores É o gradiente: do que some no fundo ao que salta
        const bg = patternState.background;
        gradientState.colors = patternState.colors
          .map((c) => ({ color: c.color, weight: 1 }))
          .sort((a, b) => contrastRatio(a.color, bg) - contrastRatio(b.color, bg));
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
      // a versão nova entra pelo recordSoon do applyOptions: gravar já pegaria
      // a miniatura do desenho anterior (o worker ainda não pintou este)
      applyOptions();
    }

    let savingPng = false;
    async function savePng() {
      if (savingPng) return;
      savingPng = true;
      try {
        downloadBlob(await eng.exportPNG(getPngSize()), 'kata-gradiente.png');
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
          min: 20,
          max: 140,
          step: 5,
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

      const gradientElements = [
        createSlider({
          label: t('gradientScaleLabel'),
          min: 20,
          max: 220,
          step: 5,
          value: Math.round(gradientState.scale * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            gradientState.scale = value / 100;
            applyOptions();
          },
        }).el,
        createSlider({
          label: t('gradientTurbulenceLabel'),
          min: 0,
          max: 100,
          step: 5,
          value: Math.round(gradientState.turbulence * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            gradientState.turbulence = value / 100;
            applyOptions();
          },
        }).el,
        createSlider({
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
        }).el,
        createSlider({
          label: t('gradientSpeedLabel'),
          min: 0,
          max: 300,
          step: 10,
          value: Math.round(gradientState.speed * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            gradientState.speed = value / 100;
            applyOptions();
          },
        }).el,
      ];
      sidebar.appendChild(createSection(t('gradientSectionTitle'), gradientElements, { id: 'gradient' }));

      // o mesmo bloco de cores das outras abas, só que as cores são o gradiente
      const gradientColorEls = createPatternColors({
        background: false,
        label: t('videoGradientLabel'),
        source: { get: () => gradientState.colors, set: (c) => (gradientState.colors = c) },
        onChange: applyOptions,
        onRebuild: buildSidebar,
      });
      gradientColorEls.push(createPatternBackground({ onChange: applyOptions }));
      sidebar.appendChild(createSection(t('colorsSection'), gradientColorEls, { id: 'colors' }));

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
      const dock = createDock({ history, lucky: luckyButton, make: [mixButton, freezeButton], other: [gifButton], png: pngButton, video: loopButton, studio: { still: (long) => eng.exportPNG(long), canvas: () => canvas, seconds: () => LOOP_SECONDS } });
      // no computador a barra fica presa no fim do painel; no celular ela é a
      // categoria Salvar da barra de ícones
      if (isMobileViewport) sidebar.appendChild(createSection(t('videoRecordSection'), [dock], { id: 'record' }));
      else sidebar.appendChild(dock);
      exportSection = createExportSection({ ratio: currentRatio, video: true, toTexture: (long) => eng.exportPNG(long), extra: [recordButton.el] });
      sidebar.appendChild(exportSection.el);
      history.refresh();
      orderSections(sidebar);

      // aba de categorias no mobile — mesmo mecanismo do Espelho (ver
      // comentário grandão em video-tiles/index.js / grid-icons/index.js),
      // ids gt-cat-* pra escopar só essa aba (ver style.css).
      if (isMobileViewport) {
        const categorySections = Array.from(sidebar.querySelectorAll('.control-section[data-section-id]'));
        if (categorySections.length) {
          const categoryTabs = document.createElement('div');
          categoryTabs.className = 'gi-mobile-category-tabs';
          categorySections.forEach((section) => {
            const sectionId = section.dataset.sectionId;
            // aqui quem abre é a aba: recolhida (Exportar, Harmonia), a seção
            // ficaria à vista mas sem aceitar toque
            section.querySelector('.control-section-body-inner').inert = false;
            const title = section.querySelector('.control-section-title')?.textContent ?? sectionId;
            const inputId = `gt-cat-${sectionId}`;

            const input = document.createElement('input');
            input.type = 'radio';
            input.name = 'gt-category-tab';
            input.id = inputId;
            input.className = 'gi-mobile-category-tabs-input';
            input.checked = sectionId === mobileActiveCategoryId;

            const tabLabel = document.createElement('label');
            tabLabel.htmlFor = inputId;
            tabLabel.className = 'gi-mobile-category-tabs-label';
            const iconMarkup = CATEGORY_ICONS[sectionId];
            tabLabel.innerHTML =
              (iconMarkup ? `<span class="gi-mobile-category-tabs-icon">${iconMarkup}</span>` : '') +
              `<span class="gi-mobile-category-tabs-text">${title}</span>`;

            tabLabel.addEventListener('click', (e) => {
              if (input.checked) {
                e.preventDefault();
                input.checked = false;
                mobileActiveCategoryId = null;
                categoryTabs.dispatchEvent(new Event('change', { bubbles: true }));
              } else {
                mobileActiveCategoryId = sectionId;
              }
            });

            categoryTabs.appendChild(input);
            categoryTabs.appendChild(tabLabel);
          });
          sidebar.appendChild(categoryTabs);

          categoryTabs.addEventListener('change', () => {
            const checkedInput = categoryTabs.querySelector('.gi-mobile-category-tabs-input:checked');
            mobileActiveCategoryId = checkedInput ? checkedInput.id.replace('gt-cat-', '') : null;
            if (!checkedInput) return;
            sidebar.querySelector(`[data-section-id="${mobileActiveCategoryId}"]`)?.scrollTo?.({ top: 0, behavior: 'smooth' });
          });
        }
      }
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
      engine.destroy();
      engine = null;
    }
    if (cleanupResize) {
      cleanupResize();
      cleanupResize = null;
    }
    if (cleanupLang) {
      cleanupLang();
      cleanupLang = null;
    }
  },
};

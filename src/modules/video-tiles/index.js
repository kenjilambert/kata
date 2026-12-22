import { t, getLang, onLangChange } from '../../core/i18n.js';
import { randomSeed } from '../../core/seed.js';
import { getPngSize, sizeFor, videoSize } from '../../core/exportSize.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createIconSelect } from '../../ui/controls/iconSelect.js';
import { createPatternColors, createPatternBackground, createPatternTheme, createPatternHarmonySection, orderSections } from '../../ui/patternEditors.js';
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createColorSwatches } from '../../ui/controls/colorSwatches.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { createButton, flashExportSuccess, setButtonLabel } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { downloadBlob, EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { patternState, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { SYMMETRY_VALUES } from '../../core/symmetry.js';
import { hexToHsl, hslToHex } from '../../core/color.js';
import { loadThemes, applyTheme, themePreviewColorsFor } from '../../core/themes.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { framedGridDims, buildCustomShapeDefs } from '../grid-icons/generator.js';
import { CATEGORY_ICONS } from '../../ui/categoryIcons.js';
import { withViewTransition } from '../../ui/viewTransition.js';
import { createVideoTilesEngine } from './engine.js';
import { createHistory } from '../../ui/history.js';
import { createExportSection } from '../../ui/exportSection.js';
import { createDock } from '../../ui/dock.js';
import { showToast } from '../../ui/toast.js';
import { videoExt } from './recorder.js';
import { between, cleanPattern, cleanSettings, linkPattern, luckyTheme, pick, themeGradient } from './recipe.js';
import { pickPattern, restorePattern } from '../../core/patternSnapshot.js';

// o que o Espelho lê da receita compartilhada (o resto é videoState)
const PATTERN_KEYS = ['themeKey', 'background', 'colors', 'shapesAllowed', 'customShapes', 'customShapeCounter', 'harmonyBaseColor', 'harmonyCount'];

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
  inkColor: '#f5efe4',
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
    { color: '#141210', weight: 1 },
    { color: '#ea4530', weight: 1 },
    { color: '#f5efe4', weight: 1 },
  ],
  invert: false,
  trail: 0,
  symmetry: 'none',
};

let cleanupLang = null;
let cleanupHistory = null;
let engine = null;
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
const tl = (k) => (L[getLang()] || L.pt)[k] ?? L.pt[k] ?? k;

function webcamErrorText(err) {
  const name = err?.name;
  if (name === 'NotAllowedError') return tl('camDenied');
  if (name === 'NotFoundError' || name === 'OverconstrainedError') return tl('camNotFound');
  if (name === 'NotReadableError' || name === 'AbortError') return tl('camBusy');
  if (name === 'SecurityError' || !navigator.mediaDevices) return tl('camInsecure');
  return `${t('videoWebcamError')} (${name || err?.message || err})`;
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
    // aba de categorias (ícone em cima, nome embaixo) só no mobile — mesmo
    // mecanismo do Azulejo (ver .vt-controls/.gi-mobile-category-tabs no
    // style.css), calculado 1x no mount (não muda se girar a tela depois,
    // mesma decisão já tomada no Azulejo).
    const isMobileViewport = window.matchMedia('(max-width: 768px)').matches;
    // qual categoria está aberta AGORA no mobile — precisa sobreviver a um
    // buildSidebar() (rebuild completo a cada ajuste), senão mexer em
    // qualquer coisa fechava o painel sozinho.
    let mobileActiveCategoryId = null;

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

    const previewWrap = document.createElement('div');
    previewWrap.className = 'vt-preview-wrap';
    const canvas = document.createElement('canvas');
    canvas.className = 'vt-canvas';
    previewWrap.appendChild(canvas);

    const sourceHint = document.createElement('div');
    sourceHint.className = 'vt-source-hint';
    sourceHint.textContent = t('videoSourceHint');
    previewWrap.appendChild(sourceHint);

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
      void stage.offsetWidth; // força o reflow antes de ler as medidas
      const cs = getComputedStyle(stage);
      const padX = (parseFloat(cs.paddingLeft) || 0) + (parseFloat(cs.paddingRight) || 0);
      const padBottom = parseFloat(cs.paddingBottom) || 0;
      // tecla F: a prévia é a tela inteira
      if (document.fullscreenElement === previewWrap) return { w: window.innerWidth, h: window.innerHeight };
      const w = Math.max(160, (stage.clientWidth || window.innerWidth) - padX);
      const top = previewWrap.getBoundingClientRect().top;
      // só a parte fixa do bottom sheet (barra de ícones + padding 16+16 +
      // borda): a altura do painel aberto variava e espremia a grade numa
      // faixa deitada; o painel aberto passa por cima do preview.
      const tabsH = isMobileViewport ? sidebar.querySelector('.gi-mobile-category-tabs')?.getBoundingClientRect().height ?? 0 : 0;
      const sheetH = isMobileViewport ? tabsH + 33 + 14 : 0;
      const h = Math.max(160, window.innerHeight - top - sheetH - padBottom - 12);
      return { w: Math.round(w), h: Math.round(h) };
    }

    function measureLayout() {
      const isFull = videoState.format === 'full';
      const box = isFull ? computeFullBox() : null;
      return { isFull, box, ratio: isFull ? box.w / box.h : videoState.ratio };
    }

    function applyOptionsAndMaybePalette() {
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
        background: patternState.background || '#141210',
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
      // limita a LARGURA (não só a altura) num formato bem vertical (story
      // 9:16): só travar max-height deixaria width:100% esticando/cortando
      // o canvas, já que aspect-ratio sozinho não "encolhe de volta" a
      // largura quando a altura bate no teto. Calculando o max-width em px
      // a partir da altura disponível (78% da viewport) as duas travas
      // (largura do stage E altura da tela) valem ao mesmo tempo.
      const maxWidthFromHeight = window.innerHeight * 0.78 * (cols / rows);
      previewWrap.style.maxWidth = `${Math.round(maxWidthFromHeight)}px`;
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
      sourceHint.hidden = engine.hasSource();
    }

    function showError(text) {
      errorMsg.textContent = text;
      errorMsg.hidden = false;
    }

    // botão/dica/seletor sempre a partir do estado real do motor (a câmera
    // pode ter caído, um pedido pode ter falhado no meio)
    function syncSourceUi() {
      if (!engine) return;
      const labelEl = webcamButton?.el.querySelector('.control-button-label');
      if (labelEl) labelEl.textContent = engine.isWebcamActive() ? t('videoWebcamStopButton') : t('videoWebcamButton');
      updateSourceHint();
      refreshCameraSelect();
    }

    engine.setOnSourceChange((reason) => {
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
    const history = createHistory({
      id: 'video',
      capture: () => ({ s: structuredClone(videoState), p: pickPattern(PATTERN_KEYS) }),
      restore: (snap) => {
        if (snap?.s && typeof snap.s === 'object') Object.assign(videoState, snap.s);
        restorePattern(snap?.p);
        buildSidebar();
        applyOptionsAndMaybePalette();
      },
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
        };
        return { s: cleanSettings(snap.s, {}, lists), p: cleanPattern(snap.p, themes) };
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
    async function exportBlob(long) {
      const blob = await engine.renderStill(...sizeFor(currentRatio(), long));
      if (!blob) throw new Error('Falha ao gerar PNG');
      return blob;
    }
    let pngBusy = false;
    async function downloadPng() {
      if (pngBusy) return;
      if (!engine.hasSource()) return showToast(t('videoSourceHint'));
      pngBusy = true;
      try {
        downloadBlob(await exportBlob(getPngSize()), 'kata-video-quadro.png');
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
    function lucky() {
      history.record(); // cliques rápidos: a versão atual não se perde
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
      });
      if (mode === 'gradient') videoState.gradientColors = themeGradient();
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
      if (!engine.hasSource()) return showToast(t('videoSourceHint'));
      const eng = engine;
      recBusy = true;
      // enquanto grava, proporção e caixa ficam as de agora
      recLayout = measureLayout();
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
          if (blob) downloadBlob(blob, `kata-video.${videoExt(blob)}`);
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
      return engine?.isRecording() ? `${t('videoStopRecordButton')} · ${formatSeconds(Date.now() - recordStartedAt)}` : t('videoRecordButton');
    }

    function gifLabel() {
      return engine?.isGifRecording() || gifTimerId ? `${t('videoStopGifButton')} · ${formatSeconds(Date.now() - gifStartedAt)}` : t('videoGifButton');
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
        downloadBlob(blob, 'kata-video.gif');
        flashExportSuccess(gifButton.el);
      }
    }

    function startGif() {
      if (!engine.hasSource()) return;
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
        updateSourceHint();
        refreshCameraSelect();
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
          min: 20,
          max: 140,
          step: 5,
          value: Math.round(videoState.shapeScale * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            videoState.shapeScale = value / 100;
            applyOptionsAndMaybePalette();
          },
        }).el,
        createToggleSwitch({
          label: t('invertColorsLabel'),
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

      const effectsElements = [
        createSlider({
          label: t('videoTrailLabel'),
          min: 0,
          max: 95,
          step: 5,
          value: Math.round(videoState.trail * 100),
          formatValue: (v) => `${v}%`,
          onChange: (value) => {
            videoState.trail = value / 100;
            applyOptionsAndMaybePalette();
          },
        }).el,
        createSelect({
          label: t('symmetryTypeLabel'),
          options: SYMMETRY_VALUES.map((value) => ({ value, label: t(`symmetry_${value}`) })),
          value: videoState.symmetry,
          onChange: (value) => {
            videoState.symmetry = value;
            applyOptionsAndMaybePalette();
          },
        }).el,
      ];
      sidebar.appendChild(createSection(t('videoEffectsSection'), effectsElements, { id: 'effects' }));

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
        inkInput.value = videoState.inkColor;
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
      const dock = createDock({
        history,
        lucky: createButton({ label: tl('lucky'), onClick: lucky }),
        make: [createButton({ label: tl('remix'), onClick: remix }), freezeButton],
        other: [gifButton],
        png: frameButton,
        video: recordButton,
        studio: { still: exportBlob, canvas: () => canvas },
      });
      // no computador a barra fica presa no fim do painel; no celular ela é a
      // categoria Salvar da barra de ícones
      if (isMobileViewport) sidebar.appendChild(createSection(t('videoRecordSection'), [dock], { id: 'record' }));
      else sidebar.appendChild(dock);
      history.refresh();
      exportSection = createExportSection({ ratio: currentRatio, video: true, toTexture: exportBlob });
      sidebar.appendChild(exportSection.el);
      orderSections(sidebar);

      // --- aba de categorias (só no mobile) --- mesmo mecanismo de
      // :has() + radio escondido do Azulejo (ver comentário grandão em
      // grid-icons/index.js) — ícone por seção (ui/categoryIcons.js),
      // reaproveitando as MESMAS classes CSS (.gi-mobile-category-tabs*),
      // só que a visibilidade é controlada por .vt-controls (não
      // .gi-controls), escopado só pro Espelho.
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
            const inputId = `vt-cat-${sectionId}`;

            const input = document.createElement('input');
            input.type = 'radio';
            input.name = 'vt-category-tab';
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

            // tocar de novo no ícone já ativo FECHA o painel (mesmo truque
            // do Azulejo — radio nativo não desmarca sozinho ao clicar de
            // novo nele).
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
            mobileActiveCategoryId = checkedInput ? checkedInput.id.replace('vt-cat-', '') : null;
            if (!checkedInput) return;
            sidebar.querySelector(`[data-section-id="${mobileActiveCategoryId}"]`)?.scrollTo?.({ top: 0, behavior: 'smooth' });
          });
        }
      }
    }

    buildSidebar();
    updateSourceHint();

    stage.appendChild(resultTitle);
    stage.appendChild(previewWrap);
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
      if (videoState.format !== 'full') return;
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
      engine.stopGifRecording().then((blob) => blob && downloadBlob(blob, 'kata-video.gif'));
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

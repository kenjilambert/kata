import { fresh } from '../../core/shuffle.js';
import { createSvgView } from '../../core/vector.js';
import { rollLoose } from '../../core/loose.js';
import { createDial } from '../../ui/controls/dial.js';
import { arrangePanel } from '../../ui/steps.js';
import { createLooseSection } from '../../ui/looseSection.js';
import { changeBlock, turnBlock, mirrorBlock, swapBlocks } from './blocks.js';
import { getPngChoice, setPngSize } from '../../core/exportSize.js';
import { PRESETS, clonePreset, recolor, freshColors, keepDrawing } from '../../core/palette.js';
import { hexToHsl, hslToHex, generateHarmoniousPalette, harmonize, contrastRatio, relativeLuminance } from '../../core/color.js';
import { randomSeed } from '../../core/seed.js';
import {
  patternState,
  PATTERN_START,
  patternHistory,
  isPatternStateInitialized,
  markPatternStateInitialized,
  fileName,
  themeInFile,
} from '../../core/patternState.js';
import { SYMMETRY_VALUES } from '../../core/symmetry.js';
import { loadThemes, applyTheme as applyThemeShared, themePreviewColorsFor as themePreviewColorsForShared } from '../../core/themes.js';
import { exportSvgString, rasterizeSvgToPng, copyPngToClipboard, EXPORT_FRAME_RATIOS } from '../../core/export.js';
import { getPngSize } from '../../core/exportSize.js';
import { createExportSection } from '../../ui/exportSection.js';
import { saveImage } from '../../core/saveImage.js';
import { sheetReserve } from '../../ui/phoneSheet.js';
import { createDock } from '../../ui/dock.js';
import { createTileMotionKit, packMotion, pickMotion, restoreMotion } from '../../ui/tileMotionKit.js';
import { createHistoryRow, confirmIcon, setThumb } from '../../ui/history.js';
import { bindShortcuts } from '../../ui/shortcuts.js';
import { listenForPaste, loadImageAsset } from '../../core/clipboard-input.js';
import { openDrawCanvas } from '../../ui/drawCanvas.js';
import { extractPaletteFromBlob } from '../../core/imagePalette.js';
import { sampleImageGrid } from '../../core/imageSampling.js';
import { t, getLang, onLangChange, words } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createIconSelect } from '../../ui/controls/iconSelect.js';
import { createColorSwatches } from '../../ui/controls/colorSwatches.js';
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton, setButtonLabel, flashExportSuccess } from '../../ui/controls/button.js';
import { createPressButton } from '../../ui/controls/pressButton.js';
import { createSection } from '../../ui/controls/section.js';
import { createFrameTilePicker } from '../../ui/controls/frameTilePicker.js';
import { withViewTransition } from '../../ui/viewTransition.js';
import { TOOLBAR_ICONS } from '../../ui/toolbarIcons.js';
import { showToast, showError } from '../../ui/toast.js';
import { switchOne } from '../../ui/switchList.js';
import { createLayoutPicker } from './layoutPicker.js';
import { LAYOUTS, LAYOUT_KEYS, layoutSize } from './layouts.js';
import { scoreComposition } from '../../core/composition.js';
import { brandButton, harmonyParts, colorChip } from '../../ui/patternEditors.js';
import { SHAPES } from './shapes.js';
import {
  generateIcon,
  generateFramedIcon,
  framedGridDims,
  buildIconGrid,
  renderGridToSvg,
  buildCustomShapeDefs as buildCustomShapeDefsFromList,
  invertedSilhouetteInk,
  invertHex,
} from './generator.js';
import { createShapeUpload } from '../../ui/ownShape.js';
import { LINEAR_GRADIENT_DIRECTIONS, sanitizeSnapshot, packBlocks, readBlocks } from './snapshot.js';
import { saveWork, loadWork, wasReloaded, KEEP } from '../../core/work.js';
import { setPiece } from '../../core/desktop.js';
import { isFigma } from '../../core/figma.js';
import { createMyPresets } from '../../ui/myPresets.js';
import { addToGallery, removeFromGallery, takeOpenedId, openTab, thumbFromSvg, takePendingOpen } from '../../core/gallery.js';

const L = {
  pt: { backs: 'Cor atrás das formas', seen: 'Contraste com o fundo', copy: 'Copiar imagem', copyOk: 'Imagem copiada: é só colar', squareTurns: 'Rotação e simetria só mudam o desenho no formato 1:1.', squareOnly: 'Os blocos que você moveu só aparecem no formato 1:1', copyFail: 'Este navegador não deixou copiar a imagem',
    editHint: 'Clique numa peça pra trocar cor e forma, girar ou espelhar. Arraste pra trocar duas peças de lugar.', editHintTouch: 'Toque numa peça pra trocar cor e forma, girar ou espelhar. Arraste pra trocar duas peças de lugar.', editPairs: 'Com a simetria ligada, a mudança vale também pras cópias.', samePiece: 'Com a simetria ligada, estas duas são cópias da mesma peça',
    turnPiece: 'Girar 90°', flipPiece: 'Espelhar', flipPieceUp: 'Espelhar de cabeça pra baixo', toMosaic: 'Levar pro Mosaico', themeAll: 'O tema troca as cores, as formas e o grid.', themeInk: 'O tema troca só as cores: as formas foram escolhidas à mão.' },
  en: { backs: 'Color behind shapes', seen: 'Contrast with background', copy: 'Copy image', copyOk: 'Image copied: just paste it', squareTurns: 'Rotation and symmetry only change the drawing in the 1:1 format.', squareOnly: 'The blocks you moved only show in the 1:1 format', copyFail: "This browser didn't allow copying the image",
    editHint: 'Click a piece to change its color and shape, rotate or mirror it. Drag to swap two pieces.', editHintTouch: 'Tap a piece to change its color and shape, rotate or mirror it. Drag to swap two pieces.', editPairs: 'With symmetry on, the change also applies to the copies.', samePiece: 'With symmetry on, these two are copies of the same piece',
    turnPiece: 'Rotate 90°', flipPiece: 'Mirror', flipPieceUp: 'Mirror upside down', toMosaic: 'Send to Mosaic', themeAll: 'The theme changes the colors, the shapes and the grid.', themeInk: 'The theme only changes the colors: the shapes were picked by hand.' },
};
const tl = (k) => words(L)[k];

// creme da marca: vai atrás do que sai sem fundo e sumiria no escuro
const CREAM = '#f1eec0';
// lado maior da imagem copiada (o mesmo das outras abas)
const COPY_SIZE = 2000;
const ICON_SIZE = 420;
const VARIATION_SIZE = 96;
const VARIATION_COUNT = 6;
const HISTORY_THUMB_SIZE = 88;
const HISTORY_LIMIT = 24;
// quantas seeds o "Estou com sorte" compara antes de escolher (ver randomizeAll).
const LUCKY_CANDIDATES = 12;
const ARROW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7" fill="none" stroke="currentColor" stroke-width="2.4"/></svg>';
const PRESETS_STORAGE_KEY = 'gpg-grid-icons-presets';

function loadSavedPresets() {
  try {
    const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    // valida CADA item, não só o array: antes bastava um item inválido
    // (null, número, objeto sem `name`) pra o `preset.name` estourar dentro
    // do mount() e a aba Azulejo não renderizar NADA — silenciosamente
    // (rejeição não tratada) e pra sempre, já que fica no localStorage.
    return parsed.filter(
      (p) => p && typeof p === 'object' && typeof p.name === 'string' && p.snapshot && typeof p.snapshot === 'object'
    );
  } catch (err) {
    return [];
  }
}

function persistSavedPresets(list) {
  try {
    localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(list));
  } catch (err) {
    throw err; // quem chamou avisa que não coube
  }
}

let cleanupPaste = null;
let cleanupWork = null;
let cleanupSteps = null;
let workLoaded = false; // o que ficou da outra vez entra uma vez só
let cleanupLang = null;
let cleanupThemeDropdown = null;
let cleanupColorMenu = null;
let cleanupPaletteSwapSelect = null;
let cleanupKeyboardShortcuts = null;
let cleanupFrameResize = null;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function randomFloat(min, max) {
  return Math.random() * (max - min) + min;
}

function randomChoice(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export const gridIconsModule = {
  id: 'grid-icons',
  label: () => t('tabGridIcons'),

  async mount(container) {
    // carregar/aplicar tema agora mora em core/themes.js — compartilhado com
    // o Espelho, que também tem seu próprio seletor de tema (ver
    // video-tiles/index.js). "Limpo" (entrada sintética) já vem incluído.
    const themes = await loadThemes();
    const themeKeys = Object.keys(themes);

    // state/history vivem em core/patternState.js (singleton de módulo) —
    // sobrevivem a mount()/unmount() repetidos (trocar de aba e voltar) e são
    // lidos ao vivo pelo módulo Mosaico. Aliasar pra `state`/`history` aqui
    // evita ter que renomear as centenas de usos existentes no resto do arquivo.
    const state = patternState;
    const history = patternHistory;
    // tudo aberto por padrão ao entrar/voltar pra aba, em qualquer tamanho
    // de tela — a ideia de começar tudo recolhido (só pra descobrir
    // clicando) acabou escondendo os próprios ajustes de quem visita o
    // site pela primeira vez; melhor deixar tudo à vista de cara. No
    // mobile isso já valia (calculado 1x no mount — não muda se a pessoa
    // girar a tela ou redimensionar depois); agora vale igual no desktop.
    // checagem AO VIVO: o CSS troca de layout em 768px a qualquer momento
    // (janela encaixada na metade da tela, tablet girando). Antes a estrutura
    // da sidebar era fixada na montagem, e cruzar os 768px deixava o painel
    // mobile sem a barra de categorias — nenhum ajuste aparecia. A sidebar é
    // refeita quando a media query muda (ver mobileQuery mais abaixo).
    const mobileQuery = window.matchMedia('(max-width: 768px)');
    const isMobileNow = () => mobileQuery.matches;
    const collapsedSections = {
      reference: false,
      grid: false,
      detail: false,
      fill: false,
      gradient: false,
      shapes: false,
      colors: false,
      harmony: false,
      appearance: false,
      presets: false,
      share: false,
    };
    let selectedGradientStopIndex = 0;
    // formato de exportação do PNG (o SVG sempre sai quadrado) — só
    // interessa na hora de exportar, não faz parte da "receita" do ícone,
    // então fica fora do state/snapshot (não polui presets). O histórico guarda
    // à parte: desfazer e recarregar voltam pro formato de antes.
    // o Azulejo sempre abre quadrado (1:1); Tela fica como opção
    let exportFrame = 'square';
    let formatPickerRef = null;
    // seção Exportar (o tamanho do PNG é um só pra todas as abas) e os botões
    // que os atalhos E e Ctrl+C também acionam; refeitos a cada buildSidebar
    let exportSection = null;
    let pngButtonEl = null;
    let exportingPng = false;
    let copyingImage = false;
    // pilha de "refazer" do Ctrl+Z: a galeria de Histórico já é a pilha de
    // desfazer (cada entrada é o estado ANTES de uma mudança); desfazer tira
    // a entrada mais recente de lá e guarda o estado atual aqui, pra o
    // Ctrl+Shift+Z/Ctrl+Y conseguir voltar. Qualquer mudança nova (que passa
    // por pushToHistory) zera isso — refazer só faz sentido logo depois de
    // desfazer.
    let redoStack = [];
    // guarda o ícone "cru" (sempre quadrado 1:1, o resultado editável de
    // sempre) — nunca muda com o "Formato de exportação".
    let currentIconSvg = '';
    // cache do preview: redimensionar a janela só muda o tamanho da caixa, não
    // precisa gerar nem parsear a composição de novo (ver updatePreviewFrame)
    let framedSvgDirty = true;
    let lastFramedRatio = null;
    let lastFullRatio = 0; // última proporção medida no formato Tela
    let shownPreviewSvg = null;
    // já com o "Formato de exportação" aplicado — igual a currentIconSvg
    // quando o formato é quadrado; nos outros formatos é uma composição
    // própria gerada por generateFramedIcon (ver updatePreviewFrame). É o
    // que os botões de exportar (SVG/PNG) usam de verdade.
    let currentFramedIconSvg = '';

    function suggestedPresetName(list) {
      const theme = state.themeKey === 'custom' ? t('customThemeLabel') : t(`theme_${state.themeKey}`);
      const base = `${theme} ${state.resolution}×${state.resolution}, ${Math.round(state.fillDensity * 100)}%`;
      // evita dois presets com o mesmo nome automático: "… 2", "… 3"...
      let name = base;
      let n = 2;
      while (list.some((p) => p.name === name)) name = `${base} ${n++}`;
      return name;
    }

    // presets salvos (localStorage) ou histórico de sessões antigas (antes do
    // fill/stroke virarem independentes) só têm `fillMode` — Object.assign
    // não zera fillEnabled/strokeEnabled/strokeColor sozinho, então sem isso
    // o valor ATUAL (de antes de aplicar o preset) vazaria por cima.
    function normalizeFillStrokeFields(snapshot) {
      if (!('strokeOutlineWidth' in snapshot)) state.strokeOutlineWidth = 1;
      // nada fora do alcance do controle
      state.strokeOutlineWidth = Math.min(12, state.strokeOutlineWidth ?? 1);
      if (!('gradientStops' in snapshot)) {
        state.gradientStops = [
          { position: 0, color: '#c1502e' },
          { position: 1, color: '#e0a458' },
        ];
      }
      // peça guardada antes disso: igual ao que era
      if (!('layout' in snapshot)) state.layout = 'none';
      if (!('backs' in snapshot)) state.backs = 0;
      if (!('seen' in snapshot)) state.seen = 1;
      if (!('loose' in snapshot)) state.loose = {};
      if (!('shapeForms' in snapshot)) state.shapeForms = {};
      if (!('grainColor' in snapshot)) state.grainColor = '#000000';
      if ('fillEnabled' in snapshot) return;
      state.fillEnabled = true;
      state.strokeEnabled = snapshot.fillMode === 'outline';
      state.strokeColor = state.strokeColor || '#000000';
      state.gradientFillEnabled = false;
      state.grainEnabled = false;
    }

    // usado tanto por presets salvos (applyPreset) quanto pelo código
    // compartilhável (ver seção "Compartilhar") — os dois carregam o mesmo
    // formato de snapshot (buildBaseSnapshot), só a origem dele muda.
    function applySnapshot(rawSnapshot) {
      // presets/Galeria (localStorage) e links são de fora: só entra o que
      // passa pela limpeza. Devolve false se não sobrou nada aproveitável.
      const snapshot = sanitizeSnapshot(rawSnapshot, themeKeys);
      if (!snapshot) return false;
      pushToHistory();
      const { blocks } = snapshot;
      delete snapshot.blocks;
      Object.assign(state, snapshot);
      // a peça guardada não depende da imagem que está aberta agora
      state.useImageGuide = false;
      // cópia própria: o editor de degradê muta a lista no lugar, e sem isso
      // mexer num stop alterava o preset salvo (e o localStorage) junto
      if (Array.isArray(snapshot.gradientStops)) state.gradientStops = snapshot.gradientStops.map((s) => ({ ...s }));
      // fallbacks nas 3 listas: um snapshot sem elas (código compartilhado
      // truncado, preset de uma versão antiga do app) estourava TypeError
      // AQUI — depois do Object.assign acima, ou seja, com o state já
      // mutado e sem buildSidebar()/render() rodarem: o app ficava pela
      // metade, e o erro nem caía na mensagem de "código inválido".
      state.colors = Array.isArray(snapshot.colors) ? snapshot.colors.map((c) => ({ ...c })) : state.colors;
      state.shapesAllowed = Array.isArray(snapshot.shapesAllowed) ? [...snapshot.shapesAllowed] : state.shapesAllowed;
      state.customShapes = Array.isArray(snapshot.customShapes) ? snapshot.customShapes.map((s) => ({ ...s })) : [];
      normalizeFillStrokeFields(snapshot);
      restoreMotion(rawSnapshot.motion);
      const placed = blocks && readBlocks(blocks, state.resolution, () => true);
      if (placed) {
        state.gridOverride = placed;
        state.gridOverrideSignature = generationSignature();
      } else refreshGridOverrideIfEditing();
      buildSidebar();
      render();
      return true;
    }

    const mine = createMyPresets({
      id: 'tile',
      capture: wholePiece,
      restore: applySnapshot,
      before: () => {}, // vestir ou abrir um guardado já grava o de antes
      rebuild: () => buildSidebar(),
      suggest: suggestedPresetName,
      box: {
        load: () => loadSavedPresets().map((p) => ({ id: p.id, name: p.name, snap: p.snapshot, pic: p.pic })),
        save: (l) => persistSavedPresets(l.map((p) => ({ id: p.id || `preset-${Date.now()}`, name: p.name, snapshot: p.snap, pic: p.pic }))),
      },
      wear([, , , theme, over]) {
        pushToHistory();
        state.useImageGuide = false;
        motion.clearEffects();
        applyTheme(theme);
        Object.assign(state, { loose: {}, shapeForms: {}, transparentBg: false, densityGradient: 'none', gridOverride: null, layout: 'none', backs: 0, seen: PATTERN_START.seen }, over);
        refreshGridOverrideIfEditing();
        render();
      },
    });

    // composição pronta traz as formas e a grade dela; a paleta fica a da pessoa
    function takeLayout(key) {
      state.layout = key;
      if (key === 'none') return;
      Object.assign(state, { shapesAllowed: [...LAYOUTS[key].shapes], shapesByHand: false, resolution: key === 'poster' ? 4 : layoutSize(key), symmetry: 'none', symmetryBeforeImageGuide: 'none', densityGradient: 'none', fillDensity: 1, subdivisionChance: 0, rotation: 0, backs: 0, seed: 0 });
    }

    function sectionOptions(id, onRandomize) {
      return {
        id,
        // no mobile a seção não colapsa mais sozinha — ver
        // .gi-mobile-category-tabs: lá é a aba de categoria que decide
        // qual seção aparece, não o chevron de cada uma.
        collapsed: isMobileNow() ? false : !!collapsedSections[id],
        onToggleCollapse: (collapsed) => {
          collapsedSections[id] = collapsed;
        },
        onRandomize,
      };
    }

    function applyTheme(themeKey, keepShapes = false) {
      // lógica de verdade mora em core/themes.js (compartilhada com o
      // Espelho) — só o que é específico do Azulejo (o override de grade do
      // modo de edição manual) continua aqui.
      applyThemeShared(themeKey, themes, { keepShapes });
      refreshGridOverrideIfEditing();
    }

    // que paleta pronta está na tela agora, pelas cores
    const paletteInUse = () =>
      Object.keys(PRESETS).find((k) => PRESETS[k].background.toLowerCase() === String(state.background).toLowerCase() && PRESETS[k].colors.length === state.colors.length && PRESETS[k].colors.every((c, i) => c.color.toLowerCase() === state.colors[i].color.toLowerCase())) || 'custom';

    function applyPaletteOnly(key) {
      // "Personalizado" no dropdown é só o status atual, não uma paleta de
      // verdade — selecionar ela nesse estado não deve fazer nada.
      if (key === 'custom') return;
      const preset = clonePreset(PRESETS[key]);
      pushToHistory();
      state.themeKey = 'custom';
      // mesma quantidade de cor e todas aparecendo no fundo: só pinta de novo
      const same = preset.colors.length === state.colors.length && preset.colors.every((c) => contrastRatio(c.color, preset.background) >= 1.4);
      const before = [...state.colors];
      const seen = preset.colors.every((c) => contrastRatio(c.color, preset.background) >= 1.4);
      state.colors = same ? recolor(state.colors, preset.colors.map((c) => c.color), state.background) : seen ? keepDrawing(before, preset.colors, state.background) : preset.colors;
      state.background = preset.background;
      if (same || seen) repaintBlocks(before);
      // mesma razão do applyTheme: escolher uma paleta com nome deve mostrar
      // as cores dela de verdade, não uma versão invertida/silhueta que
      // ficou ligada de antes.
      state.invertColors = false;
      state.blackIcon = false;
      buildSidebar();
      render();
    }

    // --- randomização por seção: cada uma mexe só nos próprios campos de
    // state, sem histórico/render — quem chama decide quando aplicar isso
    // (botão "Estou com sorte" chama todas, cada seção chama só a sua).

    function randomizeGridSettings() {
      // numa composição, sortear a grade abria buraco no desenho: sorteia outra composição
      if (state.layout !== 'none') return takeLayout(fresh('azulejo-plano', LAYOUT_KEYS));
      state.resolution = randomInt(4, 10);
      state.fillDensity = randomFloat(0.35, 1);
      state.rotation = randomChoice([0, 90, 180, 270]);
      if (!state.useImageGuide && state.densityGradient === 'none') {
        state.symmetry = randomChoice(SYMMETRY_VALUES);
        state.symmetryBeforeImageGuide = state.symmetry;
      }
    }

    function randomizeDetailSettings() {
      state.subdivisionChance = randomFloat(0, 0.4);
      state.detailGradient = randomChoice(['uniform', 'edge', 'center']);
    }

    function randomizeFillSettings() {
      // nunca sorteia os dois desligados — pelo menos um sempre fica ligado.
      const mode = randomChoice(['fill', 'stroke', 'both']);
      state.fillEnabled = mode !== 'stroke';
      state.strokeEnabled = mode !== 'fill';
      state.strokeWidth = randomFloat(0.1, 0.36);
      if (state.strokeEnabled) {
        state.strokeColor = hslToHex(randomFloat(0, 360), randomInt(20, 90), randomInt(10, 40));
        state.strokeOutlineWidth = randomFloat(0.3, 1.5);
      }
      state.gradientFillEnabled = state.fillEnabled && Math.random() < 0.5;
      if (state.gradientFillEnabled) {
        state.gradientFillAngle = randomInt(0, 23) * 15;
        // sorteia de 2 a 4 stops (posições espalhadas + uma cor aleatória da
        // paleta cada) pra receita de degradê.
        const palette = state.colors.map((c) => c.color);
        const stopCount = Math.min(palette.length, randomInt(2, 4));
        state.gradientStops = Array.from({ length: stopCount }, (_, i) => ({
          position: stopCount === 1 ? 0 : i / (stopCount - 1),
          color: randomChoice(palette),
        }));
      }
    }

    // só com contorno, a linha é o desenho inteiro: grossa o bastante e na cor
    // da paleta que mais aparece no fundo
    let lentLine = null; // o contorno que entrou só porque o preenchimento saiu
    function seeLine() {
      state.strokeOutlineWidth = Math.max(2.5, state.strokeOutlineWidth);
      if (contrastRatio(state.strokeColor, state.background) >= 4) return;
      const all = [...state.colors.map((c) => c.color), '#f2eec0', '#0a0a0a'];
      const good = all.filter((c) => contrastRatio(c, state.background) >= 4);
      state.strokeColor = good[0] || all.at(-1);
    }
    function keepLineVisible() {
      if (state.fillEnabled || !state.strokeEnabled) return;
      state.strokeOutlineWidth = randomFloat(2.5, 6);
      state.invertColors = false;
      state.transparentBg = false;
      seeLine();
    }

    function randomizeGradientSettings() {
      if (state.useImageGuide) return;
      state.densityGradient = randomChoice(['none', 'linear', 'linear', 'radial']);
      state.gradientDirection =
        state.densityGradient === 'radial'
          ? randomChoice(['center-out', 'edge-out'])
          : randomChoice(LINEAR_GRADIENT_DIRECTIONS);
      state.gradientStrength = randomFloat(0.5, 1);
    }

    function randomizeShapesSettings() {
      const nativeKeys = Object.keys(SHAPES);
      const shuffledNative = [...nativeKeys].sort(() => Math.random() - 0.5);
      const pickCount = randomInt(3, Math.min(6, nativeKeys.length));
      const customKeys = state.customShapes.map((s) => s.key).filter(() => Math.random() < 0.5);
      state.shapesAllowed = [...shuffledNative.slice(0, pickCount), ...customKeys];
      if (state.shapesAllowed.length === 0) state.shapesAllowed = [randomChoice(nativeKeys)];
    }

    function randomizeColorSettings() {
      const baseHue = (Number(fresh('azulejo', ['0', '30', '60', '90', '120', '150', '180', '210', '240', '270', '300', '330'], { like: (h) => Math.floor(h / 60) })) + randomFloat(-15, 15) + 360) % 360;
      const baseColor = hslToHex(baseHue, randomInt(50, 85), randomInt(45, 60));
      state.colors = generateHarmoniousPalette(baseColor, randomInt(2, 6));
      state.harmonyBaseColor = baseColor;
      const bgIsDark = Math.random() < 0.5;
      state.background = hslToHex(baseHue, randomInt(15, 35), bgIsDark ? randomInt(8, 16) : randomInt(90, 97));
      state.themeKey = 'custom';
      // mesma razão do applyTheme/applyPaletteOnly — ver comentário lá. Em
      // "Estou com sorte" isso roda antes de randomizeAppearanceSettings, que
      // pode religar invertColors por conta própria, então não conflita.
      state.invertColors = false;
      state.blackIcon = false;
    }

    function randomizeAppearanceSettings() {
      state.transparentBg = Math.random() < 0.15;
      state.blackIcon = Math.random() < 0.15;
      state.invertColors = Math.random() < 0.2;
    }

    function randomizeSection(randomizeFn) {
      pushToHistory();
      randomizeFn();
      refreshGridOverrideIfEditing();
      buildSidebar();
      // as formas novas entram com um cross-fade rápido (ver
      // ui/viewTransition.js) em vez de trocar seco — escopado só ao
      // PREVIEW (não a sidebar/página inteira, ver o comentão em
      // ui/viewTransition.js sobre por que isso importa de verdade).
      withViewTransition(render, { element: preview, name: 'shapes-preview' });
    }

    function randomizeAll() {
      pushToHistory();
      state.layout = 'none';
      randomizeGridSettings();
      randomizeDetailSettings();
      randomizeFillSettings();
      randomizeGradientSettings();
      randomizeShapesSettings();
      randomizeColorSettings();
      randomizeAppearanceSettings();
      state.loose = rollLoose();
      // na maioria das vezes segue uma composição, que nunca repete a anterior
      takeLayout(!state.useImageGuide && Math.random() < 0.7 ? fresh('azulejo-plano', LAYOUT_KEYS) : 'none');
      if (state.layout !== 'none') Object.assign(state, { fillEnabled: true, strokeEnabled: false, transparentBg: false, blackIcon: false, invertColors: false, gradientFillEnabled: false, loose: {} });
      else state.backs = Math.random() < 0.35 ? randomFloat(0.3, 1) : 0;
      state.seen = Math.max(state.seen, PATTERN_START.seen);
      keepLineVisible();
      // tudo preto só em fundo claro
      if (relativeLuminance(state.background) < 0.3) state.blackIcon = false;
      // "Estou com sorte" curado: em vez de UMA seed aleatória, sorteia
      // várias por baixo dos panos e fica com a de melhor composição (ver
      // core/composition.js: equilíbrio de cor, contraste com o fundo,
      // variedade de formas, peso centrado, pouca repetição vizinha). O
      // botão continua surpreendendo — só erra menos. Grades são pequenas
      // (≤10x10), 12 sorteios custam poucos milissegundos.
      state.colors = freshColors(state.colors);
      state.seed = pickBestSeed(LUCKY_CANDIDATES);
      refreshGridOverrideIfEditing();
      buildSidebar();
      withViewTransition(render, { element: preview, name: 'shapes-preview' });
      showToast(t('luckyCuratedToast').replace('{n}', String(LUCKY_CANDIDATES)), { duration: 1600 });
    }

    function pickBestSeed(count) {
      let best = null;
      for (let i = 0; i < count; i++) {
        const seed = randomSeed();
        const params = iconParams(seed);
        const { grid } = buildIconGrid(params);
        const score = scoreComposition({
          grid,
          colors: params.colors,
          background: params.background,
          shapesAllowed: params.shapesAllowed,
        });
        if (!best || score > best.score) best = { seed, score };
      }
      return best.seed;
    }

    // só aplica o tema padrão na primeiríssima montagem — em remontagens
    // (voltar da aba Mosaico, por exemplo) o patternState já tem tudo que o
    // usuário configurou, e reaplicar o tema por cima apagaria isso.
    if (!isPatternStateInitialized()) {
      markPatternStateInitialized();
      // "Limpo" é o primeiro do array (pra aparecer primeiro no dropdown/
      // ciclo de setas), mas não deve ser o tema que a pessoa vê na
      // primeiríssima visita — pula pro primeiro tema "de verdade".
      applyTheme(themeKeys.find((key) => key !== 'blank') ?? themeKeys[0]);
      // o Azulejo sempre abre numa grade 3×3
      state.resolution = 3;
    }

    const root = document.createElement('div');
    root.className = 'gi-layout';

    const sidebar = document.createElement('div');
    sidebar.className = 'gi-controls';

    const stage = document.createElement('div');
    stage.className = 'gi-stage';

    const resultTitle = document.createElement('div');
    resultTitle.className = 'gi-result-title';
    resultTitle.textContent = t('resultTitle');

    const previewWrap = document.createElement('div');
    previewWrap.className = 'gi-preview-wrap';

    const preview = document.createElement('div');
    preview.className = 'gi-preview';
    const showArt = createSvgView(preview);
    previewWrap.appendChild(preview);

    const motion = createTileMotionKit({
      tab: 'grid-icons',
      paper: () => (state.invertColors ? '' : backdropColor()),
      host: previewWrap,
      svg: () => currentFramedIconSvg,
      backdrop: () => backdropColor() ?? (state.transparentBg ? CREAM : null),
      name: { toString: () => fileName(t('tabGridIcons')) }, // a língua pode mudar com a aba aberta
      // arrastando bloco, a peça fica parada
      hold: () => canEditBlocks(),
      before: () => pushToHistory(),
      changed: (rebuild) => rebuild && buildSidebar(),
    });

    // botão de pressionar (não switch, não pílula) — precisa ser
    // visivelmente diferente das abas Resultado/Variações/Histórico (que
    // ficam do lado dele agora, na mesma linha) pra não confundir os dois
    // tipos de controle. "Editar" sempre curto (a explicação completa do
    // gesto de arraste continua acessível via aria-label/title).
    const editHint = document.createElement('p');
    editHint.className = 'control-hint gi-edit-hint';
    editHint.setAttribute('role', 'status');
    const themeHint = document.createElement('p');
    themeHint.className = 'control-hint';
    function sayHints() {
      const text = canEditBlocks() ? [tl(window.matchMedia('(pointer: coarse)').matches ? 'editHintTouch' : 'editHint'), ...(editSymmetry() === 'none' ? [] : [tl('editPairs')])].join(' ') : '';
      if (editHint.textContent !== text) editHint.textContent = text;
      editHint.hidden = !text;
      themeHint.textContent = tl(state.shapesByHand ? 'themeInk' : 'themeAll');
    }

    const gridEditToggleRow = createPressButton({
      label: t('fineControlLabelShort'),
      value: state.gridEditEnabled,
      onChange: (v) => {
        // editar é na peça grande: sai das miniaturas
        if (v && !resultTabInput.checked) {
          resultTabInput.checked = true;
          resultTabInput.dispatchEvent(new Event('change', { bubbles: true }));
        }
        setGridEditEnabled(v);
      },
    });
    gridEditToggleRow.el.classList.add('gi-grid-edit-toggle');
    gridEditToggleRow.el.title = t('fineControlLabel');
    gridEditToggleRow.el.setAttribute('aria-label', t('fineControlLabel'));

    function createCollapsibleGallerySection(labelKey, row) {
      const header = document.createElement('div');
      header.className = 'gi-gallery-header';

      const toggle = document.createElement('button');
      toggle.type = 'button';
      toggle.className = 'gi-gallery-toggle';
      const chevron = document.createElement('span');
      chevron.className = 'gi-gallery-chevron';
      const label = document.createElement('span');
      label.className = 'gi-section-label';
      label.textContent = t(labelKey);
      toggle.appendChild(chevron);
      toggle.appendChild(label);

      let collapsed = false;
      toggle.addEventListener('click', () => {
        collapsed = !collapsed;
        row.style.display = collapsed ? 'none' : '';
        toggle.classList.toggle('collapsed', collapsed);
      });

      header.appendChild(toggle);
      return { header, label };
    }

    const variationsRow = document.createElement('div');
    variationsRow.className = 'gi-variations';
    const variationsSection = createCollapsibleGallerySection('variationsLabel', variationsRow);

    const historyRow = document.createElement('div');
    historyRow.className = 'gi-history';
    const historySection = createCollapsibleGallerySection('historyLabel', historyRow);
    const historyLabel = historySection.label;
    const variationsLabel = variationsSection.label;

    // agrupados num wrapper cada (em vez de soltos direto dentro de
    // .gi-gallery) só pra ter um seletor estável — no mobile, cada bloco
    // vira o conteúdo de uma aba própria (Variações / Histórico), ver
    // .gi-mobile-tabs em style.css.
    const variationsBlock = document.createElement('div');
    variationsBlock.className = 'gi-gallery-block gi-gallery-block--variations';
    variationsBlock.appendChild(variationsSection.header);
    variationsBlock.appendChild(variationsRow);

    const historyBlock = document.createElement('div');
    historyBlock.className = 'gi-gallery-block gi-gallery-block--history';
    historyBlock.appendChild(historySection.header);
    historyBlock.appendChild(historyRow);

    const gallery = document.createElement('div');
    gallery.className = 'gi-gallery';
    gallery.appendChild(variationsBlock);
    gallery.appendChild(historyBlock);

    // as mesmas ações na barra do fim do painel (computador, ver createDock)
    // e na trilha de ícones embaixo do preview (celular).
    function handleRegenerate() {
      // o azulejo novo aparece em Resultado: noutra aba o botão parecia morto
      if (!resultTabInput.checked) {
        resultTabInput.checked = true;
        resultTabInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
      pushToHistory();
      state.seed = randomSeed();
      state.colors = freshColors(state.colors);
      refreshGridOverrideIfEditing();
      render();
    }
    // as variações moram na aba "Variações" (escondida enquanto "Resultado"
    // está aberta) — gera e já mostra a aba, senão o clique parecia não fazer nada
    function handleShowVariations() {
      renderVariations();
      variationsTabInput.checked = true;
      variationsTabInput.dispatchEvent(new Event('change', { bubbles: true }));
    }
    function handleLucky() {
      mine.clear();
      randomizeAll();
    }

    // guardar na galeria: o mesmo snapshot dos presets + miniatura do SVG
    // de novo na mesma peça: tira. Lembra por peça, então voltar no histórico
    // pra uma guardada acende o marcador outra vez.
    const savedPieces = new Map(); // estado -> número na galeria
    const pieceKey = () => JSON.stringify(wholePiece());
    let savingPiece = false;
    async function handleSaveToGallery() {
      if (savingPiece) return;
      savingPiece = true;
      try {
        const key = pieceKey();
        if (savedPieces.has(key)) {
          await removeFromGallery(savedPieces.get(key));
          savedPieces.delete(key);
          showToast(t('galleryRemovedToast'), { duration: 1800 });
        } else {
          const thumb = await motion.dressUrl(thumbFromSvg(currentFramedIconSvg));
          savedPieces.set(key, await addToGallery({ tab: 'grid-icons', snap: JSON.parse(key), thumb, ratio: EXPORT_FRAME_RATIOS[exportFrame] || 1 }));
          showToast(t('gallerySavedToast'), { kind: 'success', duration: 1800 });
        }
        paintSaved();
      } catch (err) {
        console.error(err);
        showToast(t('gallerySaveFailToast'), { kind: 'error' });
      } finally {
        savingPiece = false;
      }
    }
    function paintSaved() {
      const on = savedPieces.size > 0 && savedPieces.has(pieceKey());
      historyBar.setSaved(on);
      saveRailButton.classList.toggle('is-saved', on);
      saveRailButton.setAttribute('aria-pressed', String(on));
    }
    // aberto/fechado pelo número da barra (3/5): a aba Histórico do palco
    function toggleHistoryTab() {
      const next = historyTabInput.checked ? resultTabInput : historyTabInput;
      next.checked = true;
      next.dispatchEvent(new Event('change', { bubbles: true }));
      paintHistoryRow();
    }
    setThumb(() => thumbFromSvg(currentFramedIconSvg, 160).catch(() => ''));
    const historyBar = createHistoryRow({
      back: () => undo(),
      forward: () => redo(),
      list: toggleHistoryTab,
      save: () => handleSaveToGallery(),
      link: () => copyLink(),
      copy: () => copyImage(),
    });
    const historyWrap = document.createElement('div');
    historyWrap.className = 'kh-history'; // mede a largura: a palavra some na barra estreita
    historyWrap.appendChild(historyBar.el);
    // history guarda os estados ANTES de cada mudança; redoStack, os desfeitos
    function paintHistoryRow() {
      historyBar.paint(history.length, history.length + 1 + redoStack.length, historyTabInput.checked);
    }

    // no mobile, os mesmos 3 botões viram ícones numa trilha vertical à
    // ESQUERDA do preview (em vez de pílulas com texto embaixo dele) — dá
    // mais altura livre pro painel de ajustes logo abaixo (ver
    // .gi-stage-toolbar-rail/.gi-preview-row em style.css; a pílula com
    // texto continua existindo no DOM pro desktop, só fica display:none
    // no mobile).
    function createToolbarRailButton(iconSvg, label, variant, onClick) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'gi-toolbar-rail-button' + (variant === 'primary' ? ' gi-toolbar-rail-button-primary' : '');
      btn.innerHTML = iconSvg;
      btn.title = label;
      btn.setAttribute('aria-label', label);
      btn.addEventListener('click', onClick);
      return btn;
    }

    const toolbarRail = document.createElement('div');
    toolbarRail.className = 'gi-stage-toolbar-rail';
    // mesmos ícones que a pílula com texto do desktop agora usa também
    // (seta circular/quadrados sobrepostos/estrela) — os dois tamanhos de
    // tela usam o mesmo jogo de ícones pra mesma ação.
    const regenerateRailButton = createToolbarRailButton(
      TOOLBAR_ICONS.regenerate,
      t('regenerateButton'),
      'primary',
      handleRegenerate
    );
    const variationsRailButton = createToolbarRailButton(
      TOOLBAR_ICONS.variations,
      t('variationsButton'),
      'default',
      handleShowVariations
    );
    const luckyRailButton = createToolbarRailButton(TOOLBAR_ICONS.lucky, t('luckyButton'), 'default', handleLucky);
    toolbarRail.appendChild(regenerateRailButton);
    toolbarRail.appendChild(variationsRailButton);
    toolbarRail.appendChild(luckyRailButton);
    const saveRailButton = createToolbarRailButton(TOOLBAR_ICONS.save, t('gallerySaveButton'), 'default', () =>
      handleSaveToGallery()
    );
    toolbarRail.appendChild(saveRailButton);

    // aba "Resultado / Variações / Histórico" — no desktop vira uma trilha
    // vertical à direita do preview; no mobile, uma barra de pílulas em
    // cima (ver .gi-stage-tabs em style.css — mesmo markup, só a posição/
    // orientação muda por CSS). Só um dos 3 blocos aparece por vez, via
    // :has() (ver .gi-stage:has(#gi-stage-tab-... :checked) em style.css) —
    // funciona independente de onde a trilha esteja no DOM.
    const stageTabs = document.createElement('div');
    stageTabs.className = 'gi-stage-tabs';

    function createStageTabInput(id, checked) {
      const input = document.createElement('input');
      input.type = 'radio';
      input.name = 'gi-stage-tab';
      input.id = id;
      input.className = 'gi-stage-tabs-input';
      input.checked = checked;
      return input;
    }

    function createStageTabLabel(forId, text) {
      const label = document.createElement('label');
      label.htmlFor = forId;
      label.className = 'gi-stage-tabs-label';
      label.textContent = text;
      return label;
    }

    const resultTabInput = createStageTabInput('gi-stage-tab-result', true);
    const variationsTabInput = createStageTabInput('gi-stage-tab-variations', false);
    const historyTabInput = createStageTabInput('gi-stage-tab-history', false);
    // o número da barra acende enquanto o Histórico está aberto
    for (const input of [resultTabInput, variationsTabInput, historyTabInput]) input.addEventListener('change', () => paintHistoryRow());
    // abrir a aba Variações direto (sem o botão) também mostra algo
    variationsTabInput.addEventListener('change', () => {
      if (variationsTabInput.checked && !variationsRow.childElementCount) renderVariations();
    });

    const resultTabLabel = createStageTabLabel(resultTabInput.id, t('resultTitle'));
    const variationsTabLabel = createStageTabLabel(variationsTabInput.id, t('variationsLabel'));
    const historyTabLabel = createStageTabLabel(historyTabInput.id, t('historyLabel'));

    stageTabs.append(
      resultTabInput,
      resultTabLabel,
      variationsTabInput,
      variationsTabLabel,
      historyTabInput,
      historyTabLabel
    );

    // trilha de abas + botão "Editar" numa linha só — Editar sempre à
    // ESQUERDA de tudo (não à direita), então vem primeiro no DOM.
    const stageTabsRow = document.createElement('div');
    stageTabsRow.className = 'gi-stage-tabs-row';
    stageTabsRow.appendChild(gridEditToggleRow.el);
    queueMicrotask(() => stageTabsRow.appendChild(editHint));
    stageTabsRow.appendChild(stageTabs);

    // "Resultado" (preview + botões) agrupado num wrapper próprio — junto
    // com .gi-gallery, são os 2 "conteúdos" possíveis da área principal; a
    // aba decide qual dos dois aparece.
    const previewRow = document.createElement('div');
    previewRow.className = 'gi-preview-row';
    previewRow.appendChild(previewWrap);

    const resultBlock = document.createElement('div');
    resultBlock.className = 'gi-result-block';
    resultBlock.appendChild(resultTitle);
    // no celular, a trilha de ícones (toolbarRail) fica embaixo do preview
    resultBlock.appendChild(previewRow);
    resultBlock.appendChild(toolbarRail);

    const stageContent = document.createElement('div');
    stageContent.className = 'gi-stage-content';
    stageContent.appendChild(resultBlock);
    stageContent.appendChild(gallery);

    stage.appendChild(stageTabsRow);
    stage.appendChild(stageContent);

    function buildCustomShapeDefs() {
      return buildCustomShapeDefsFromList(state.customShapes);
    }

    function iconParams(seed, size = ICON_SIZE) {
      const imageGuide =
        state.useImageGuide && state.structureImageEl
          ? { grid: sampleImageGrid(state.structureImageEl, state.resolution) }
          : null;
      // simetria espelha/rotaciona a partir de uma única célula-semente — isso
      // confinaria o gradiente a um quadrante e o resultado pareceria "quebrado"
      // em vez de uma varredura única pela grade inteira.
      const effectiveSymmetry = state.densityGradient !== 'none' ? 'none' : state.symmetry;
      return {
        seed,
        size: state.resolution,
        iconSize: size,
        symmetry: effectiveSymmetry,
        fillDensity: state.fillDensity,
        subdivisionChance: state.subdivisionChance,
        detailGradient: state.detailGradient,
        fillEnabled: state.fillEnabled,
        strokeEnabled: state.strokeEnabled,
        strokeColor: state.strokeColor,
        strokeWidth: state.strokeWidth,
        strokeOutlineWidth: state.strokeOutlineWidth,
        gradientFillEnabled: state.gradientFillEnabled,
        gradientFillAngle: state.gradientFillAngle,
        gradientStops: state.gradientStops,
        grainEnabled: state.grainEnabled,
        grainIntensity: state.grainIntensity,
        grainSize: state.grainSize,
        grainColor: state.grainColor,
        rotation: state.rotation,
        loose: state.loose,
        shapeForms: state.shapeForms,
        shapesAllowed: state.shapesAllowed,
        background: state.background,
        colors: state.colors,
        imageGuide,
        customShapeDefs: buildCustomShapeDefs(),
        densityGradient: state.densityGradient,
        gradientDirection: state.gradientDirection,
        gradientStrength: state.gradientStrength,
        layout: state.layout,
        backs: state.backs,
        seen: state.seen,
        appearance: {
          // silhueta invertida desenha o próprio fundo (a "tinta"); sem ele as
          // células, pintadas na cor do fundo do tema, sumiam
          transparentBackground: state.transparentBg || (state.blackIcon && !state.invertColors),
          silhouette: state.blackIcon,
          invert: state.invertColors,
          inkColor: silhouetteInkColor(),
        },
      };
    }

    function silhouetteInkColor() {
      return state.blackIcon && state.invertColors ? invertedSilhouetteInk(state.background) : '#000000';
    }

    // o que fica ATRÁS do SVG (preview e export). Silhueta preta sai com fundo
    // transparente; no preview ganha creme atrás pra não sumir no escuro.
    function backdropColor({ forExport = false } = {}) {
      if (state.blackIcon && !state.invertColors) return forExport ? null : CREAM;
      if (state.transparentBg) return null;
      return state.background || null;
    }

    // PNG do que está na tela, já no formato escolhido (long = lado maior)
    function pngBlob(long, background = backdropColor({ forExport: true })) {
      return motion.dress(rasterizeSvgToPng(currentFramedIconSvg, { background, targetSize: long }));
    }

    async function downloadPng() {
      if (exportingPng) return;
      exportingPng = true;
      try {
        await saveImage(await pngBlob(getPngSize()), `${fileName(t('tabGridIcons'), themeInFile())}.png`);
        if (pngButtonEl) flashExportSuccess(pngButtonEl);
      } catch (err) {
        // sem isso, uma falha (ex.: navegador bloqueando canvas/blob)
        // não dava sinal nenhum pra quem clicou — parecia que o botão
        // simplesmente não fazia nada.
        showError('exportPngErrorToast', err);
        const button = pngButtonEl;
        if (button) {
          setButtonLabel(button, t('copyCodeButtonError'));
          setTimeout(() => setButtonLabel(button, t('exportPngButton')), 2000);
        }
      } finally {
        exportingPng = false;
      }
    }

    // o mesmo código de "Copiar código", já dentro de um link: quem abrir vê
    // exatamente este azulejo (ver applySnapshotFromLocationHash, na montagem)
    async function copyLink() {
      const code = encodeShareCode(wholePiece());
      if (!code) return;
      try {
        await navigator.clipboard.writeText(`${location.origin}/#k=${encodeURIComponent(code)}`);
        confirmIcon(historyBar.linkBtn);
        showToast(t('copyLinkButtonCopied'), { kind: 'success', duration: 1800 });
      } catch (err) {
        console.error(err);
        showToast(t('copyCodeButtonError'), { kind: 'error' });
      }
    }

    async function copyImage() {
      if (copyingImage) return;
      copyingImage = true;
      try {
        await copyPngToClipboard(pngBlob(COPY_SIZE));
        confirmIcon(historyBar.copyBtn);
        showToast(tl('copyOk'), { kind: 'success', duration: 1800 });
      } catch (err) {
        console.error(err);
        showToast(tl('copyFail'), { kind: 'error' });
      } finally {
        copyingImage = false;
      }
    }

    function iconSvg(seed, size = ICON_SIZE) {
      return generateIcon(iconParams(seed, size));
    }

    // "impressão digital" dos ajustes que afetam a geração — se qualquer um
    // deles mudar depois que a grade foi congelada pra edição manual, a edição
    // deixa de fazer sentido (ex: resolução mudou, a grade nem tem mais o mesmo
    // tamanho) e a gente descarta o congelamento pra voltar a gerar ao vivo.
    // Rotação fica de fora de propósito: só gira o resultado editado junto,
    // não invalida a edição. Idem tudo que só muda o DESENHO (contorno,
    // degradê interno, grão, fundo transparente) — buildIconGrid nem lê
    // esses campos, e antes mexer neles apagava os blocos editados à mão.
    // Silhueta/inverter ficam: resolveCellColor grava a cor na célula.
    function generationSignature() {
      return JSON.stringify({
        resolution: state.resolution,
        fillDensity: state.fillDensity,
        subdivisionChance: state.subdivisionChance,
        detailGradient: state.detailGradient,
        symmetry: state.symmetry,
        shapesAllowed: state.shapesAllowed,
        background: state.background,
        colors: state.colors,
        densityGradient: state.densityGradient,
        gradientDirection: state.gradientDirection,
        gradientStrength: state.gradientStrength,
        layout: state.layout,
        backs: state.backs,
        seen: state.seen,
        useImageGuide: state.useImageGuide,
        structureImageUrl: state.structureImageUrl,
        customShapes: state.customShapes.map((s) => s.key),
        blackIcon: state.blackIcon,
        invertColors: state.invertColors,
      });
    }

    // core/symmetry.js reaproveita o MESMO objeto de célula entre cópias
    // espelhadas/rotacionadas sempre que ela não tem orientação (ex: quadrado,
    // círculo, prisma) — economiza trabalho na geração normal (que nunca muta
    // uma célula depois de desenhada), mas quebra a edição manual: recolorir
    // ou girar um bloco mutava o objeto e todo mundo que compartilhava aquela
    // referência mudava junto. Clonar tudo ao congelar garante que cada
    // posição da grade editável seja um objeto independente.
    function cloneGridCell(cell) {
      if (cell.shape === 'subdivided') {
        const subCells = {};
        for (const corner of Object.keys(cell.subCells)) subCells[corner] = cloneGridCell(cell.subCells[corner]);
        return { ...cell, subCells };
      }
      return { ...cell };
    }

    function cloneGrid(grid) {
      return grid.map((row) => row.map((cell) => cloneGridCell(cell)));
    }

    function freezeGridOverride() {
      state.gridOverride = cloneGrid(buildIconGrid(iconParams(state.seed, ICON_SIZE)).grid);
      state.gridOverrideSignature = generationSignature();
    }

    // trocar cor não desfaz o que foi arrumado à mão: os blocos só mudam de cor
    const paletteNow = () => state.colors.map((c) => c.color);
    function repaintBlocks(before) {
      if (!state.gridOverride || state.blackIcon) return;
      const ink = (c) => (state.invertColors ? invertHex(c) : c);
      let map;
      if (before.length === state.colors.length) map = new Map(before.map((c, i) => [ink(c.color ?? c), ink(state.colors[i].color)]));
      else {
        // somou ou tirou cor: ninguém mexeu nos blocos, é só gerar de novo
        const now = state.colors;
        state.colors = before;
        const fresh = JSON.stringify(packBlocks(buildIconGrid(iconParams(state.seed, ICON_SIZE)).grid));
        state.colors = now;
        if (JSON.stringify(packBlocks(state.gridOverride)) === fresh) return freezeGridOverride();
        // a cor que saiu vai pra quem ficou com o lugar dela no desenho
        const from = (e) => (e.was || e).color;
        map = new Map(before.map((e) => [ink(e.color), ink((now.find((n) => n.was && [n.was, ...(n.more || [])].some((d) => d.color === from(e))) || now.find((n) => n.color === e.color) || now[0]).color)]));
      }
      const paint = (cell) => {
        if (cell.subCells) Object.values(cell.subCells).forEach(paint);
        else if (map.has(cell.color)) cell.color = map.get(cell.color);
        if (map.has(cell.under)) cell.under = map.get(cell.under);
      };
      state.gridOverride.flat().forEach(paint);
      state.gridOverrideSignature = generationSignature();
    }

    function clearGridOverride() {
      state.gridOverride = null;
      state.gridOverrideSignature = null;
    }

    // congela (ou descongela) a grade atual pra edição manual — chamada toda
    // vez que o resultado muda de direção (novo seed, tema, preset, variação).
    function refreshGridOverrideIfEditing() {
      if (state.gridEditEnabled) freezeGridOverride();
      else clearGridOverride();
    }

    // a simetria só está valendo quando nada na peça depende do lugar
    const editSymmetry = () => (state.useImageGuide || state.densityGradient !== 'none' ? 'none' : state.symmetry);

    function setGridEditEnabled(value) {
      state.gridEditEnabled = value;
      // o controle de blocos só existe no quadrado: liga e já vai pro 1:1
      if (value && exportFrame !== 'square') {
        exportFrame = 'square';
        formatPickerRef?.setValue('square');
        updatePreviewFrame();
      }
      // desligar só esconde a grade de arrastar — o resultado editado continua
      // sendo o que aparece na tela até uma ação de "nova direção" descartá-lo.
      if (value && !state.gridOverride) freezeGridOverride();
      render();
    }

    function swapGridCells(r1, c1, r2, c2, rotationDelta) {
      if (!state.gridOverride) return;
      if (r1 === r2 && c1 === c2) {
        if (!(rotationDelta % 360)) return;
        // edição à mão também entra no histórico (Ctrl+Z desfaz o bloco)
        pushToHistory();
        turnBlock(state.gridOverride, r1, c1, editSymmetry(), rotationDelta);
        render();
        return;
      }
      const next = [...state.gridOverride.map((row) => [...row])];
      if (!swapBlocks(next, { r: r1, c: c1 }, { r: r2, c: c2 }, editSymmetry(), rotationDelta)) return showToast(tl('samePiece'));
      pushToHistory();
      state.gridOverride = next;
      render();
    }

    // pré-visualização do bloco sendo arrastado: renderiza só essa célula
    // isolada (com a rotação acumulada do mouse) num SVG minúsculo à parte.
    function ghostCellSvg(cell, rotationDelta, boxSize) {
      const base = iconParams(state.seed, boxSize);
      const rotatedCell = { ...cell, manualRotation: ((cell.manualRotation || 0) + rotationDelta + 360) % 360 };
      // mantém a rotação global do ícone (state.rotation) igual ao resto da
      // grade — sem isso o bloco fantasma aparecia "virado" em relação a como
      // a mesma peça é exibida no ícone (que já está rotacionado como um todo).
      return renderGridToSvg({
        ...base,
        size: 1,
        grid: [[rotatedCell]],
        background: 'transparent',
        appearance: { ...base.appearance, transparentBackground: true },
      });
    }

    function recolorGridCell(r, c, color) {
      if (!state.gridOverride) return;
      pushToHistory();
      changeBlock(state.gridOverride, r, c, editSymmetry(), (cell) => {
        if (cell.shape === 'subdivided') {
          Object.values(cell.subCells).forEach((sub) => {
            if (sub.shape !== 'blank') sub.color = color;
          });
        } else if (cell.shape !== 'blank') {
          cell.color = color;
        }
        return cell;
      });
      render();
    }

    // troca a forma do bloco (vira sempre um bloco simples, não subdividido)
    // mantendo a cor que ele já tinha.
    function reshapeGridCell(r, c, shapeKey, shapeDef) {
      if (!state.gridOverride) return;
      pushToHistory();
      const cell = state.gridOverride[r][c];
      const previousColor =
        cell.shape === 'subdivided'
          ? Object.values(cell.subCells).find((s) => s.shape !== 'blank')?.color
          : cell.color;
      changeBlock(state.gridOverride, r, c, editSymmetry(), (_, p) => ({
        shape: shapeKey,
        color: previousColor ?? state.colors[0]?.color ?? '#000000',
        ...(cell.under ? { under: cell.under } : {}),
        orientation: shapeDef.oriented ? 'tl' : undefined,
        manualRotation: p.turn,
        ...(p.flip ? { manualFlip: true } : {}),
      }));
      render();
    }

    function shapePreviewMarkup(def, size) {
      const inner = def.maskDataUrl
        ? `<defs><mask id="${def.maskId}-menu" maskContentUnits="objectBoundingBox"><image href="${def.maskDataUrl}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" /></mask></defs>` +
          `<rect x="0" y="0" width="${size}" height="${size}" fill="currentColor" mask="url(#${def.maskId}-menu)" />`
        : def.draw(size, 'currentColor', 'tl');
      return `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${inner}</svg>`;
    }

    let colorMenuEl = null;
    cleanupColorMenu = () => closeColorMenu();

    function handleColorMenuOutsideClick(e) {
      if (colorMenuEl && !colorMenuEl.contains(e.target)) closeColorMenu();
    }

    // Esc fecha o menu de cor/forma (aberto com botão direito ou toque
    // longo num bloco) — antes só fechava clicando fora.
    function handleColorMenuKeydown(e) {
      if (e.key === 'Escape') closeColorMenu();
    }

    function closeColorMenu() {
      if (!colorMenuEl) return;
      colorMenuEl.remove();
      colorMenuEl = null;
      gridEditorOverlayEl?.querySelector('.is-on')?.classList.remove('is-on');
      document.removeEventListener('pointerdown', handleColorMenuOutsideClick, true);
      document.removeEventListener('keydown', handleColorMenuKeydown, true);
    }

    // botão direito num bloco (com o controle de blocos ligado) abre um
    // mini-menu com as cores da paleta atual (recolorir) e todas as formas
    // disponíveis (trocar a forma daquele bloco só).
    function openColorMenu(x, y, r, c) {
      closeColorMenu();
      const menu = document.createElement('div');
      menu.className = 'gi-color-menu';

      const colorRow = document.createElement('div');
      colorRow.className = 'gi-color-menu-row';
      state.colors.forEach((entry) => {
        const swatch = document.createElement('button');
        swatch.type = 'button';
        swatch.className = 'gi-color-menu-swatch';
        swatch.style.background = entry.color;
        swatch.title = entry.color;
        swatch.addEventListener('click', () => {
          recolorGridCell(r, c, entry.color);
          closeColorMenu();
        });
        colorRow.appendChild(swatch);
      });
      menu.appendChild(colorRow);

      const divider = document.createElement('div');
      divider.className = 'gi-color-menu-divider';
      menu.appendChild(divider);

      const shapeRow = document.createElement('div');
      shapeRow.className = 'gi-color-menu-row';
      const allShapeDefs = { ...SHAPES, ...buildCustomShapeDefs() };
      Object.entries(allShapeDefs).forEach(([key, def]) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gi-color-menu-shape';
        btn.title = key.startsWith('custom:') ? t('customShapeLabel') : t(`shape_${key}`);
        btn.innerHTML = shapePreviewMarkup(def, 20);
        btn.addEventListener('click', () => {
          reshapeGridCell(r, c, key, def);
          closeColorMenu();
        });
        shapeRow.appendChild(btn);
      });
      menu.appendChild(shapeRow);

      const poseRow = document.createElement('div');
      poseRow.className = 'gi-color-menu-row';
      // a peça aparece girada junto com o ícone inteiro
      const lying = state.rotation % 180 === 90;
      for (const [label, icon, act] of [
        [tl('turnPiece'), '<path d="M19 12a7 7 0 1 1-2.2-5.1M19 3v5h-5"/>', (grid) => turnBlock(grid, r, c, editSymmetry(), 90)],
        [tl('flipPiece'), '<path d="M12 3v18M9 7v10H3zM15 7v10h6z"/>', (grid) => mirrorBlock(grid, r, c, editSymmetry(), lying)],
        [tl('flipPieceUp'), '<path d="M3 12h18M7 9h10V3zM7 15h10v6z"/>', (grid) => mirrorBlock(grid, r, c, editSymmetry(), !lying)],
      ]) {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.className = 'gi-color-menu-shape';
        btn.title = label;
        btn.setAttribute('aria-label', label);
        btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" stroke-linecap="round">${icon}</svg>`;
        btn.addEventListener('click', () => {
          if (!state.gridOverride) return;
          pushToHistory();
          act(state.gridOverride);
          render();
          // fica aberto: girar costuma pedir mais de um clique
          openColorMenu(x, y, r, c);
        });
        poseRow.appendChild(btn);
      }
      menu.append(divider.cloneNode(), poseRow);
      gridEditorOverlayEl?.children[r * state.resolution + c]?.classList.add('is-on');

      menu.style.left = `${x}px`;
      menu.style.top = `${y}px`;
      document.body.appendChild(menu);
      colorMenuEl = menu;

      // em telas estreitas o menu (aberto na posição do toque/clique) pode
      // estourar a borda da viewport — reposiciona pra dentro sem mudar o
      // transform que centraliza ele no ponto de abertura.
      const margin = 8;
      const rect = menu.getBoundingClientRect();
      let dx = 0;
      let dy = 0;
      if (rect.left < margin) dx = margin - rect.left;
      else if (rect.right > window.innerWidth - margin) dx = window.innerWidth - margin - rect.right;
      if (rect.top < margin) dy = margin - rect.top;
      else if (rect.bottom > window.innerHeight - margin) dy = window.innerHeight - margin - rect.bottom;
      if (dx || dy) {
        menu.style.left = `${x + dx}px`;
        menu.style.top = `${y + dy}px`;
      }

      // adia um tick pra não fechar o menu com o mesmo clique que abriu ele
      setTimeout(() => document.addEventListener('pointerdown', handleColorMenuOutsideClick, true), 0);
      document.addEventListener('keydown', handleColorMenuKeydown, true);
    }

    let gridEditorOverlayEl = null;

    function buildGridEditorOverlay() {
      const overlay = document.createElement('div');
      overlay.className = 'gi-grid-editor';
      const size = state.resolution;
      overlay.style.gridTemplateColumns = `repeat(${size}, 1fr)`;
      overlay.style.gridTemplateRows = `repeat(${size}, 1fr)`;
      // acompanha a rotação global do ícone (0/90/180/270°) pra que cada
      // divisão clicável continue exatamente sobre o bloco que ela representa.
      if (state.rotation) overlay.style.transform = `rotate(${state.rotation}deg)`;

      for (let r = 0; r < size; r++) {
        for (let c = 0; c < size; c++) {
          const cellEl = document.createElement('div');
          cellEl.className = 'gi-grid-editor-cell';
          cellEl.addEventListener('pointerdown', (e) => startBlockDrag(e, r, c));
          cellEl.addEventListener('contextmenu', (e) => {
            e.preventDefault();
            openColorMenu(e.clientX, e.clientY, r, c);
          });
          overlay.appendChild(cellEl);
        }
      }

      function startBlockDrag(e, r, c) {
        e.preventDefault();
        if (!state.gridOverride || e.button) return; // o botão direito tem o contextmenu
        const sourceCell = state.gridOverride[r][c];
        const boxSize = overlay.clientWidth / size;
        let rotationDelta = 0;
        let ghost = null;
        let dragStarted = false;
        let longPressTimer = null;
        const startX = e.clientX;
        const startY = e.clientY;
        // no touch não existe botão direito pra abrir o menu de cor/forma —
        // um toque longo parado (sem arrastar) abre o mesmo menu do
        // contextmenu. No mouse o arraste começa no primeiro movimento, sem
        // essa espera (DRAG_THRESHOLD abaixo cobre os dois casos).
        const isTouch = e.pointerType === 'touch';
        const DRAG_THRESHOLD = 6;
        const LONG_PRESS_MS = 450;

        function beginDrag() {
          if (dragStarted) return;
          dragStarted = true;
          clearLongPress();
          ghost = document.createElement('div');
          ghost.className = 'gi-grid-drag-ghost';
          ghost.style.width = `${boxSize}px`;
          ghost.style.height = `${boxSize}px`;
          ghost.innerHTML = ghostCellSvg(sourceCell, rotationDelta, boxSize);
          document.body.appendChild(ghost);
          moveGhost(startX, startY);
        }

        function moveGhost(x, y) {
          if (!ghost) return;
          ghost.style.left = `${x}px`;
          ghost.style.top = `${y}px`;
        }
        function clearLongPress() {
          if (longPressTimer) {
            clearTimeout(longPressTimer);
            longPressTimer = null;
          }
        }
        function onMove(ev) {
          if (!dragStarted) {
            const dx = ev.clientX - startX;
            const dy = ev.clientY - startY;
            if (Math.hypot(dx, dy) <= DRAG_THRESHOLD) return;
            beginDrag();
          }
          moveGhost(ev.clientX, ev.clientY);
        }
        function onWheel(ev) {
          if (!dragStarted) return;
          ev.preventDefault();
          // giros inteiros de 90° só — em ângulos quebrados a forma (quadrada)
          // estoura a caixa da célula e o SVG corta as pontas na borda do viewBox.
          rotationDelta += ev.deltaY > 0 ? 90 : -90;
          ghost.innerHTML = ghostCellSvg(sourceCell, rotationDelta, boxSize);
        }
        function cleanup() {
          window.removeEventListener('pointermove', onMove);
          window.removeEventListener('pointerup', onUp);
          window.removeEventListener('pointercancel', onUp);
          window.removeEventListener('wheel', onWheel);
          clearLongPress();
          if (ghost) ghost.remove();
        }
        function onUp(ev) {
          cleanup();
          // clique ou toque simples abre: botão direito e segurar não aparecem escritos em lugar nenhum
          if (!dragStarted && ev.type === 'pointerup' && ev.button === 0) return openColorMenu(startX, startY, r, c);
          if (!dragStarted) return;
          const target = document.elementFromPoint(ev.clientX, ev.clientY);
          const targetCellEl = target && target.closest('.gi-grid-editor-cell');
          if (targetCellEl) {
            const cells = Array.from(overlay.children);
            const targetIndex = cells.indexOf(targetCellEl);
            const tr = Math.floor(targetIndex / size);
            const tc = targetIndex % size;
            swapGridCells(r, c, tr, tc, rotationDelta);
          }
        }
        window.addEventListener('pointermove', onMove);
        window.addEventListener('pointerup', onUp);
        window.addEventListener('pointercancel', onUp);
        window.addEventListener('wheel', onWheel, { passive: false });

        if (isTouch) {
          longPressTimer = setTimeout(() => {
            if (dragStarted) return;
            cleanup();
            openColorMenu(startX, startY, r, c);
          }, LONG_PRESS_MS);
        }
      }

      return overlay;
    }

    // em tela cheia (tecla F) a caixa não é quadrada: os blocos ficariam fora do lugar
    function canEditBlocks() {
      return state.gridEditEnabled && exportFrame === 'square' && !document.fullscreenElement;
    }

    function syncGridEditorOverlay() {
      closeColorMenu();
      if (gridEditorOverlayEl) {
        gridEditorOverlayEl.remove();
        gridEditorOverlayEl = null;
      }
      // o controle de blocos edita células da grade QUADRADA (state.
      // gridOverride, sempre resolution×resolution) — num formato não-
      // quadrado o preview mostra uma composição GERADA fresca, do
      // tamanho certo (ver generateFramedIcon em generator.js), não mais
      // aquela grade repetida; não tem mais um "bloco" 1-pra-1 pra editar
      // ali. Só mostra o overlay no formato quadrado.
      if (!canEditBlocks()) return;
      gridEditorOverlayEl = buildGridEditorOverlay();
      previewWrap.appendChild(gridEditorOverlayEl);
      updateGridEditorOverlayGeometry();
    }

    // o controle de blocos só existe no formato quadrado (ver
    // syncGridEditorOverlay — formatos não-quadrados mostram uma
    // composição GERADA fresca, sem um "bloco" 1-pra-1 editável), então
    // aqui o overlay sempre cobre o preview inteiro. boxW/boxH (opcionais)
    // são o tamanho ALVO que updatePreviewFrame acabou de calcular — .gi-
    // preview-wrap tem transition de width/height (0.35s), então ler
    // getBoundingClientRect() logo depois de mudar o estilo pega o
    // tamanho NO MEIO da animação, não o final; sem os parâmetros, a
    // geometria do overlay ficava um passo atrasada. Só cai no
    // getBoundingClientRect() (settled) quando chamada fora de
    // updatePreviewFrame — ver syncGridEditorOverlay, ao ligar o controle.
    function updateGridEditorOverlayGeometry(boxW, boxH) {
      if (!gridEditorOverlayEl) return;
      const wrapRect =
        boxW != null && boxH != null ? { width: boxW, height: boxH } : previewWrap.getBoundingClientRect();
      gridEditorOverlayEl.style.top = '0px';
      gridEditorOverlayEl.style.left = '0px';
      gridEditorOverlayEl.style.width = `${wrapRect.width}px`;
      gridEditorOverlayEl.style.height = `${wrapRect.height}px`;
    }

    let layoutPicker = null;
    let lookWait = 0;
    function render() {
      // as miniaturas seguem as cores, sem pesar enquanto arrasta
      clearTimeout(lookWait);
      if (layoutPicker) lookWait = setTimeout(() => layoutPicker?.refresh(), 250);
      // com as variações na frente, o ajuste do painel mudava uma peça escondida
      if (variationsTabInput?.checked) {
        resultTabInput.checked = true;
        resultTabInput.dispatchEvent(new Event('change', { bubbles: true }));
      }
      if (savedPieces.size) queueMicrotask(paintSaved);
      // qualquer ajuste (resolução, densidade, formas, cores...) feito depois
      // de congelar a grade invalida a edição manual — sem isso os sliders
      // pareciam "parar de funcionar" porque o render ignorava tudo e sempre
      // reexibia a grade congelada.
      if (state.gridOverride && generationSignature() !== state.gridOverrideSignature) {
        // se o controle de blocos ainda está ligado, recongela com os novos
        // ajustes na hora — sem isso, a grade ficava nula e arrastar parecia
        // "travado" até a pessoa desligar e ligar o controle de novo.
        if (state.gridEditEnabled) freezeGridOverride();
        else clearGridOverride();
      }
      if (state.gridOverride) {
        currentIconSvg = renderGridToSvg({ ...iconParams(state.seed, ICON_SIZE), grid: state.gridOverride });
      } else {
        currentIconSvg = iconSvg(state.seed);
      }
      // conteúdo mudou: updatePreviewFrame recompõe o formato e põe no preview
      // (antes o SVG era parseado duas vezes a cada ajuste)
      framedSvgDirty = true;
      syncGridEditorOverlay();
      sayHints();
      updatePreviewFrame();
    }

    // tamanho (em px) que o preview pode ocupar sem estourar a tela — nunca
    // só um teto de largura (540px): numa proporção alta/estreita (Story
    // 9:16, por ex.) um preview de 540px de largura ia querer 960px de
    // altura, o que sobrava pra fora da viewport e escondia Variações/
    // Histórico embaixo. Mede a posição real do preview na tela (depois do
    // layout) e limita pela altura que ainda cabe até o fim da viewport,
    // encolhendo a largura junto (mantendo a proporção) quando precisa.
    function computePreviewBoxSize(ratio) {
      // .gi-stage agora tem moldura própria (padding:24px dos 4 lados,
      // igual ao Mosaico) — clientWidth INCLUI esse padding, então o
      // espaço de verdade disponível pros filhos é clientWidth menos ele
      // (senão o preview calculado ficava largo demais e vazava pra fora
      // da moldura).
      const stageStyle = getComputedStyle(stage);
      const stagePadX = parseFloat(stageStyle.paddingLeft) + parseFloat(stageStyle.paddingRight);
      const stagePadBottom = parseFloat(stageStyle.paddingBottom) || 0;
      // a trilha de ícones (Novo azulejo/Criar variações/Estou com sorte)
      // não disputa mais LARGURA com o preview em tamanho nenhum de tela —
      // no mobile ela ficava ao lado (tomando espaço da própria arte),
      // agora fica embaixo (ver appendChild em index.js); no desktop os
      // mesmos 3 botões (pílula com texto) viraram uma linha própria ACIMA.
      // SEM teto fixo de 540px — numa janela larga a moldura (.gi-stage)
      // fica bem maior que isso, e o preview precisa crescer proporcional
      // até o limite real (largura do stage, ou altura da tela via maxH
      // logo abaixo), não sobrar pequeno com um vão vazio gigante em volta.
      const maxW = Math.max(160, (stage.clientWidth || 540) - stagePadX);

      const top = previewWrap.getBoundingClientRect().top || 0;
      // abaixo do preview fica a pílula de ação — no desktop a pílula com
      // texto (.gi-stage-toolbar), no mobile a trilha de ícones
      // (toolbarRail) — margem generosa (não só a altura atual): o
      // conteúdo pode crescer depois desse cálculo (troca de idioma,
      // fonte terminando de carregar), e sem folga sobrava só o
      // suficiente pro tamanho de ANTES, cortando o que vem embaixo do
      // preview quando aquilo cresce.
      const belowReserved =
        (isMobileNow() ? toolbarRail.offsetHeight + 20 : 24) + stagePadBottom;
      // no mobile (.gi-layout em coluna) o preview e a sidebar de ajustes
      // disputam a MESMA altura de tela — sem reservar um mínimo pra
      // sidebar aqui, um preview quadrado grande podia tomar quase a tela
      // inteira num celular com pouca altura (ou navegador "baixo"), e o
      // painel de ajustes (com o menu de categorias, ver .gi-mobile-
      // category-tabs) sobrava espremido a uns 40-50px de altura — sticky
      // não ajuda se o CONTAINER dele já não tem altura nenhuma: o menu
      // ficava parcialmente (ou totalmente) fora da tela, sem como rolar
      // até ele (body é overflow:hidden). No desktop a sidebar é uma
      // coluna ao LADO do stage inteiro (não compete por altura).
      // O painel de ajustes virou um "bottom sheet" (position:fixed, ver
      // .gi-controls no mobile) que flutua POR CIMA do preview quando
      // aberto, em vez de empurrá-lo — só reserva a altura da barra de
      // categorias sempre visível (fechada), não o painel inteiro; isso
      // já é reservado sozinho por causa do overlay, não precisa de mais
      // altura reservada aqui.
      const controlsMinHeight = sheetReserve();
      const maxH = Math.max(160, window.innerHeight - top - belowReserved - controlsMinHeight - (isFigma ? 60 : 0));
      let w = maxW;
      let h = w / ratio;
      if (h > maxH) {
        h = maxH;
        w = h * ratio;
      }
      return { w: Math.round(w), h: Math.round(h) };
    }

    // reflete o "Formato de exportação" no preview de verdade, ao vivo — o
    // espaço extra NUNCA fica vazio, mas também não é preenchido repetindo
    // (ladrilhando) o ícone quadrado: isso deixava uma "costura" visível a
    // cada repetição e cortava forma ao meio sempre que a proporção não
    // batia com um múltiplo exato do ícone (o pedido explícito era "os
    // shapes sempre têm que estar INTEIROS"). Em vez disso, formatos não-
    // quadrados geram uma composição PRÓPRIA, do tamanho certo, esticando
    // a MESMA grade em mais colunas (paisagem) ou mais linhas (retrato) —
    // ver generateFramedIcon em generator.js. A transição suave de
    // tamanho é só CSS (ver .gi-preview-wrap em style.css).
    // proporção da área livre do palco: a maior largura e a maior altura
    // que o preview pode ter (computePreviewBoxSize com proporções extremas)
    function fullFrameRatio() {
      const w = computePreviewBoxSize(50).w;
      const h = computePreviewBoxSize(0.02).h;
      const r = Math.max(0.4, Math.min(2.6, w / Math.max(1, h)));
      // perto de quadrado vira quadrado: a grade fica inteira e o controle
      // de blocos continua valendo
      return Math.abs(r - 1) < 0.04 ? 1 : r;
    }

    function updatePreviewFrame() {
      // em tela cheia (tecla F) o palco não vale de medida: mantém a proporção
      // de antes, senão a composição mudava só de entrar e sair
      const inFullscreen = document.fullscreenElement === previewWrap;
      if (exportFrame === 'full' && (!inFullscreen || !lastFullRatio)) lastFullRatio = fullFrameRatio();
      const nominalRatio = exportFrame === 'full' ? lastFullRatio : EXPORT_FRAME_RATIOS[exportFrame] ?? 1;
      // a proporção pedida (nominalRatio, ex.: 4:5 exato) quase nunca cai
      // num número inteiro de colunas/linhas — a composição de verdade
      // (ver generateFramedIcon) usa a proporção REAL que sobra depois de
      // arredondar pra célula inteira (ex.: 0.75, não 0.8). Dimensionar a
      // caixa do preview pela nominal cortava um lado (ou sobrava vazio
      // do outro) porque a caixa e o conteúdo tinham proporções
      // ligeiramente diferentes — aqui sempre usa a REAL, então a caixa
      // bate exatamente com o que a composição realmente é.
      const ratio = nominalRatio === 1 ? 1 : (() => {
        const { cols, rows } = framedGridDims(state.resolution, nominalRatio);
        return cols / rows;
      })();
      const { w, h } = computePreviewBoxSize(ratio);
      if (!inFullscreen) {
        previewWrap.style.width = `${w}px`;
        previewWrap.style.height = `${h}px`;
      }
      // a pílula de botões embaixo do preview (Novo azulejo/Criar
      // variações/Estou com sorte) tinha um max-width fixo (540px),
      // independente do preview de verdade — quando o preview encolhia
      // (janela baixa, formato retrato/story, etc.) a pílula continuava do
      // tamanho de sempre e ficava enorme/desproporcional do lado de um
      // preview pequeno. Essa variável deixa a largura MÁXIMA da pílula
      // sempre acompanhando a largura atual do preview (ver
      // .gi-stage-toolbar em style.css).
      if (!inFullscreen) stage.style.setProperty('--gi-preview-w', `${w}px`);
      previewWrap.style.background = backdropColor() || '';
      preview.style.width = '100%';
      preview.style.height = '100%';
      if (ratio === 1) {
        currentFramedIconSvg = currentIconSvg;
      } else if (framedSvgDirty || ratio !== lastFramedRatio) {
        currentFramedIconSvg = generateFramedIcon(iconParams(state.seed, ICON_SIZE), ratio);
      }
      framedSvgDirty = false;
      lastFramedRatio = ratio;
      exportSection?.refresh();
      if (currentFramedIconSvg !== shownPreviewSvg) {
        showArt(currentFramedIconSvg);
        shownPreviewSvg = currentFramedIconSvg;
      }
      motion.sync();
      // o controle de blocos só existe no formato quadrado (ver
      // syncGridEditorOverlay) — se essa condição mudou desde a última vez
      // (trocou de/para quadrado), precisa criar ou remover o overlay de
      // verdade; senão (só o tamanho mudou, ex. redimensionar a janela)
      // basta reposicionar o que já existe, sem recriar.
      const shouldShowOverlay = canEditBlocks();
      if (shouldShowOverlay !== !!gridEditorOverlayEl) {
        syncGridEditorOverlay();
      } else {
        updateGridEditorOverlayGeometry(w, h);
      }
    }

    // opções do seletor de formato — usadas pela seção "Formato" (sempre a
    // primeira da sidebar, ver mais abaixo, perto de onde ela é montada).
    function frameTileOptions() {
      return [
        { value: 'full', ratio: stage.isConnected && stage.clientWidth > 200 ? fullFrameRatio() : 1.4, label: t('gradientFrameFull'), caption: t('frameFullShort') },
        { value: 'square', ratio: EXPORT_FRAME_RATIOS.square, label: t('exportFrame_square'), caption: '1:1' },
        { value: 'portrait', ratio: EXPORT_FRAME_RATIOS.portrait, label: t('exportFrame_portrait'), caption: '4:5' },
        { value: 'poster', ratio: EXPORT_FRAME_RATIOS.poster, label: t('exportFrame_poster'), caption: '2:3' },
        { value: 'paper', ratio: EXPORT_FRAME_RATIOS.paper, label: t('exportFrame_paper'), caption: 'A4' },
        { value: 'story', ratio: EXPORT_FRAME_RATIOS.story, label: t('exportFrame_story'), caption: '9:16' },
        { value: 'landscape', ratio: EXPORT_FRAME_RATIOS.landscape, label: t('exportFrame_landscape'), caption: '16:9' },
      ];
    }

    function onFrameChange(value) {
      const turned = (value === 'square') !== (exportFrame === 'square');
      exportFrame = value;
      if (turned) buildSidebar(); // rotação e simetria só existem no 1:1
      if (value === 'paper' && typeof getPngChoice() !== 'string') setPngSize('A4');
      if (value !== 'square' && wholePiece().blocks && state.gridOverride) showToast(tl('squareOnly'));
      // troca de formato com cross-fade rápido (ver ui/viewTransition.js)
      // em vez de o preview pular direto pro tamanho/proporção novos —
      // escopado só à CAIXA do preview, não à página inteira.
      withViewTransition(updatePreviewFrame, { element: previewWrap, name: 'format-preview' });
    }

    function renderVariations() {
      variationsRow.innerHTML = '';
      for (let i = 0; i < VARIATION_COUNT; i++) {
        const variationSeed = randomSeed();
        const thumb = document.createElement('button');
        thumb.type = 'button';
        thumb.className = 'gi-variation-thumb';
        // no mesmo formato da tela: o que se vê aqui é o que entra
        const ratio = lastFramedRatio || 1;
        thumb.innerHTML = ratio === 1 ? iconSvg(variationSeed, VARIATION_SIZE) : generateFramedIcon(iconParams(variationSeed, VARIATION_SIZE), ratio);
        // o lado maior vem do style.css e acompanha a tela
        thumb.style.width = `calc(var(--thumb) * ${Math.min(1, ratio).toFixed(4)})`;
        thumb.style.height = `calc(var(--thumb) * ${(1 / Math.max(1, ratio)).toFixed(4)})`;
        thumb.addEventListener('click', () => {
          pushToHistory();
          state.seed = variationSeed;
          refreshGridOverrideIfEditing();
          withViewTransition(render, { element: preview, name: 'shapes-preview' });
        });
        variationsRow.appendChild(thumb);
      }
    }

    function createHistoryThumb(entry) {
      const thumb = document.createElement('button');
      thumb.type = 'button';
      thumb.className = 'gi-history-thumb';
      thumb.innerHTML = entry.svg;
      if (entry.snapshot?.blackIcon && !entry.snapshot.invertColors) thumb.style.background = CREAM;
      // guarda o estado atual antes de voltar (sliders não geram histórico
      // sozinhos — sem isso o ajuste fino se perdia ao clicar numa miniatura)
      thumb.addEventListener('click', () => {
        // a miniatura clicada pode ser a mais antiga e sair pelo limite aqui
        pushToHistory(entry);
        restoreHistoryEntry(entry);
      });
      return thumb;
    }

    function renderHistory() {
      historyRow.innerHTML = '';
      history.forEach((entry) => historyRow.appendChild(createHistoryThumb(entry)));
      if (!history.length) historyRow.append(Object.assign(document.createElement('p'), { className: 'gi-history-none', textContent: t('historyNone') }));
    }

    // campos que dá pra guardar em JSON (localStorage) — exclui imagem de
    // referência (Blob/Image não serializam) e é reaproveitado pelo histórico
    // (que ainda guarda a imagem, em memória) e pelos presets salvos.
    // a peça inteira pra preset, Galeria e link: a receita mais os blocos
    // arrumados à mão (e o desenho que veio da imagem de referência, que a
    // receita sozinha não refaz)
    function wholePiece() {
      const fresh = buildIconGrid(iconParams(state.seed, ICON_SIZE)).grid;
      const made = packBlocks(state.gridOverride || fresh);
      const hand = state.useImageGuide || (state.gridOverride && JSON.stringify(made) !== JSON.stringify(packBlocks(fresh)));
      return { ...buildBaseSnapshot(), ...packMotion(), ...(hand ? { blocks: made } : {}) };
    }

    // o desenho casa por casa, pra quem for usar o JSON fora do Kata
    function describe() {
      const one = (c) => {
        const turn = { ...(c.orientation ? { corner: c.orientation } : {}), ...(c.manualRotation ? { rotation: c.manualRotation } : {}), ...(c.manualFlip ? { mirrored: true } : {}) };
        const back = c.under ? { behind: c.under } : {};
        if (c.subCells) return { shape: 'group', ...turn, ...back, parts: Object.fromEntries(Object.entries(c.subCells).map(([k, v]) => [k, one(v)])) };
        return c.shape === 'blank' ? { shape: null, ...back } : { shape: c.shape, color: c.color, ...turn, ...back };
      };
      const params = iconParams(state.seed, ICON_SIZE);
      const grid = state.gridOverride || buildIconGrid(params).grid;
      return { background: params.background, rows: grid.length, columns: grid[0].length, cells: grid.flatMap((row, r) => row.map((c, i) => ({ row: r, column: i, ...one(c) }))) };
    }

    function buildBaseSnapshot() {
      return {
        themeKey: state.themeKey,
        seed: state.seed,
        resolution: state.resolution,
        fillDensity: state.fillDensity,
        subdivisionChance: state.subdivisionChance,
        loose: { ...state.loose },
        shapeForms: structuredClone(state.shapeForms || {}),
        detailGradient: state.detailGradient,
        fillEnabled: state.fillEnabled,
        strokeEnabled: state.strokeEnabled,
        strokeColor: state.strokeColor,
        strokeWidth: state.strokeWidth,
        strokeOutlineWidth: state.strokeOutlineWidth,
        gradientFillEnabled: state.gradientFillEnabled,
        gradientFillAngle: state.gradientFillAngle,
        gradientStops: state.gradientStops.map((s) => ({ ...s })),
        grainEnabled: state.grainEnabled,
        grainIntensity: state.grainIntensity,
        grainSize: state.grainSize,
        grainColor: state.grainColor,
        rotation: state.rotation,
        symmetry: state.symmetry,
        background: state.background,
        colors: state.colors.map((c) => ({ ...c })),
        shapesAllowed: [...state.shapesAllowed],
        customShapes: state.customShapes.map((s) => ({ ...s })),
        customShapeCounter: state.customShapeCounter,
        densityGradient: state.densityGradient,
        gradientDirection: state.gradientDirection,
        gradientStrength: state.gradientStrength,
        layout: state.layout,
        backs: state.backs,
        seen: state.seen,
        transparentBg: state.transparentBg,
        blackIcon: state.blackIcon,
        invertColors: state.invertColors,
      };
    }

    // "código" compartilhável = o mesmo snapshot dos presets, só que
    // codificado como texto (base64 de um JSON) em vez de salvo no
    // localStorage — dá pra copiar/colar/mandar por mensagem sem precisar
    // de link nem servidor (o app inteiro já roda só no navegador).
    function encodeShareCode(snapshot) {
      try {
        return btoa(encodeURIComponent(JSON.stringify(snapshot)));
      } catch (err) {
        return null;
      }
    }

    function decodeShareCode(code) {
      try {
        const snapshot = JSON.parse(decodeURIComponent(atob(code.trim())));
        // um texto qualquer colado ali não deveria conseguir passar por
        // "snapshot válido" e quebrar o resto do app. Checa as 3 listas que
        // applySnapshot desreferencia — antes só `colors` era exigida, então
        // um código truncado passava e estourava lá dentro, já com o state
        // mutado (melhor recusar aqui e mostrar "Código inválido").
        if (!snapshot || typeof snapshot !== 'object') return null;
        if (!Array.isArray(snapshot.colors) || !snapshot.colors.length) return null;
        if (!Array.isArray(snapshot.shapesAllowed) || !snapshot.shapesAllowed.length) return null;
        // mesma limpeza do applySnapshot: recusa aqui o que não teria como aplicar
        const clean = sanitizeSnapshot(snapshot, themeKeys);
        // o movimento confere as próprias faixas (restoreMotion)
        return clean && { ...clean, motion: snapshot.motion };
      } catch (err) {
        return null;
      }
    }

    // link compartilhável: `#k=<código>` na URL (ver copyLinkButton). Lido só
    // na montagem; depois de aplicar, o hash é limpo (window.history — o
    // `history` deste escopo é a galeria) pra um F5 não reaplicar o link em
    // cima do que a pessoa já mudou. O link em si continua funcionando.
    function applySnapshotFromLocationHash() {
      const m = /^#k=(.+)$/.exec(location.hash || '');
      if (!m) return;
      let code = m[1];
      try {
        code = decodeURIComponent(code);
      } catch (err) {
        /* já estava sem escape */
      }
      // limpa o hash ANTES de aplicar: se o link quebrar algo, um F5 não
      // repete o erro pra sempre
      window.history.replaceState(null, '', `${location.pathname}${location.search}`);
      const snapshot = decodeShareCode(code);
      let applied = false;
      try {
        applied = !!snapshot && applySnapshot(snapshot);
      } catch (err) {
        console.error(err);
      }
      if (applied) showToast(t('linkAppliedToast'), { kind: 'success' });
      else showToast(t('linkInvalidToast'), { kind: 'error' });
    }

    // URLs blob das imagens de referência só podem ser liberadas quando nada
    // mais aponta pra elas (state, histórico ou refazer) — por isso a checagem
    // roda quando entradas SAEM do histórico/refazer, não na troca de imagem
    // (aí a entrada recém-criada ainda usa a URL antiga).
    // keepEntry = entrada prestes a ser restaurada (já fora do histórico):
    // as URLs dela ainda vão ser usadas, não pode liberar
    function releaseUnreferencedUrls(droppedEntries, keepEntry = null) {
      const candidates = new Set();
      droppedEntries.forEach((entry) => {
        if (entry?.snapshot?.structureImageUrl) candidates.add(entry.snapshot.structureImageUrl);
        if (entry?.snapshot?.colorImageUrl) candidates.add(entry.snapshot.colorImageUrl);
      });
      if (!candidates.size) return;
      const inUse = new Set([state.structureImageUrl, state.colorImageUrl]);
      [...history, ...redoStack, ...(keepEntry ? [keepEntry] : [])].forEach((entry) => {
        inUse.add(entry.snapshot.structureImageUrl);
        inUse.add(entry.snapshot.colorImageUrl);
      });
      candidates.forEach((url) => {
        if (!inUse.has(url)) URL.revokeObjectURL(url);
      });
    }

    function trimHistory() {
      return history.length > HISTORY_LIMIT ? history.splice(HISTORY_LIMIT) : [];
    }

    function buildHistoryEntry() {
      const snapshot = {
        ...buildBaseSnapshot(),
        structureImageUrl: state.structureImageUrl,
        structureImageEl: state.structureImageEl,
        structureImageBlob: state.structureImageBlob,
        useImageGuide: state.useImageGuide,
        colorImageUrl: state.colorImageUrl,
        colorImageEl: state.colorImageEl,
        useSameImageForColor: state.useSameImageForColor,
      };
      // grade editada à mão vai junto (clonada) — sem ela, desfazer ou
      // clicar na miniatura regenerava pela seed e apagava a edição
      const gridOverride = state.gridOverride ? cloneGrid(state.gridOverride) : null;
      const svg = gridOverride
        ? renderGridToSvg({ ...iconParams(state.seed, HISTORY_THUMB_SIZE), grid: gridOverride })
        : iconSvg(state.seed, HISTORY_THUMB_SIZE);
      return { svg, snapshot, frame: exportFrame, motion: pickMotion(), gridOverride, gridOverrideSignature: gridOverride ? state.gridOverrideSignature : null };
    }

    // Todo controle do painel entra no Voltar: guarda como estava no começo de
    // cada gesto e, se o gesto mudou a peça, essa versão vai pro histórico. Quem
    // já guarda sozinho (botões, tema, blocos) avisa por `logged`.
    let before = null;
    let logged = false;
    let lastKey = null;
    const entryKey = (e) => JSON.stringify([e.snapshot, e.gridOverride, e.motion, e.frame], (k, v) => (/Image(El|Blob)$/.test(k) ? undefined : v));
    const armStep = (e) => {
      if (e.type === 'keydown') {
        // setas seguidas no mesmo controle: um passo só
        if (e.repeat || (lastKey && lastKey.el === e.target && e.timeStamp - lastKey.at < 1200)) return void (lastKey && (lastKey.at = e.timeStamp));
        lastKey = { el: e.target, at: e.timeStamp };
      } else lastKey = null;
      logged = false;
      before = buildHistoryEntry();
    };
    const closeStep = () => {
      if (!before || logged || !root.isConnected) return;
      if (entryKey(before) === entryKey(buildHistoryEntry())) return;
      const entry = before;
      before = null;
      pushToHistory(null, entry);
    };
    let stepTimer = 0;
    const soonStep = () => (clearTimeout(stepTimer), (stepTimer = setTimeout(closeStep, 0)));
    const STEP_ON = ['pointerup', 'click', 'keyup', 'change'];
    for (const n of ['pointerdown', 'keydown']) window.addEventListener(n, armStep, true);
    for (const n of STEP_ON) window.addEventListener(n, soonStep);
    cleanupSteps = () => {
      clearTimeout(stepTimer);
      for (const n of ['pointerdown', 'keydown']) window.removeEventListener(n, armStep, true);
      for (const n of STEP_ON) window.removeEventListener(n, soonStep);
    };

    function pushToHistory(keepEntry = null, entry = buildHistoryEntry()) {
      logged = true;
      history.unshift(entry);
      const dropped = trimHistory();
      const droppedRedo = redoStack;
      redoStack = [];
      releaseUnreferencedUrls([...dropped, ...droppedRedo], keepEntry);
      // só a miniatura nova entra (redesenhar as 24 a cada mudança pesava)
      historyRow.prepend(createHistoryThumb(history[0]));
      while (historyRow.childElementCount > history.length) historyRow.lastElementChild.remove();
      paintHistoryRow();
    }

    // Ctrl+Z — volta pro estado mais recente da galeria de Histórico e
    // guarda o atual na pilha de refazer (ver redoStack).
    function undo() {
      if (!history.length) {
        showToast(t('nothingToUndoToast'), { duration: 1400 });
        return;
      }
      mine.mark();
      const entry = history.shift();
      redoStack.push(buildHistoryEntry());
      restoreHistoryEntry(entry);
      renderHistory();
      paintHistoryRow();
      showToast(t('undoToast'), { duration: 1200 });
    }

    // Ctrl+Shift+Z / Ctrl+Y — desfaz o desfazer: o estado atual volta pra
    // galeria (é de novo "o estado antes da mudança") e o guardado reaplica.
    function redo() {
      const entry = redoStack.pop();
      if (!entry) return;
      mine.mark();
      history.unshift(buildHistoryEntry());
      releaseUnreferencedUrls(trimHistory(), entry);
      restoreHistoryEntry(entry);
      renderHistory();
      paintHistoryRow();
      showToast(t('redoToast'), { duration: 1200 });
    }

    function restoreHistoryEntry(entry) {
      logged = true;
      if (entry.frame === 'full' || Object.hasOwn(EXPORT_FRAME_RATIOS, entry.frame || '')) exportFrame = entry.frame;
      restoreMotion(entry.motion);
      Object.assign(state, entry.snapshot);
      state.colors = entry.snapshot.colors.map((c) => ({ ...c }));
      state.shapesAllowed = [...entry.snapshot.shapesAllowed];
      state.customShapes = entry.snapshot.customShapes.map((s) => ({ ...s }));
      // cópia: o editor de degradê muta os stops no lugar e alteraria a entrada
      if (Array.isArray(entry.snapshot.gradientStops)) {
        state.gradientStops = entry.snapshot.gradientStops.map((s) => ({ ...s }));
      }
      normalizeFillStrokeFields(entry.snapshot);
      if (entry.gridOverride) {
        state.gridOverride = cloneGrid(entry.gridOverride);
        state.gridOverrideSignature = entry.gridOverrideSignature;
      } else {
        refreshGridOverrideIfEditing();
      }
      mine.sync();
      buildSidebar();
      render();
    }


    function addCustomShape(entry) {
      pushToHistory();
      const key = `custom:${state.customShapeCounter++}`;
      state.customShapes = [...state.customShapes, { key, ...entry }];
      state.shapesAllowed = [...state.shapesAllowed, key];
      buildSidebar();
      render();
    }

    function removeCustomShape(key) {
      pushToHistory();
      state.customShapes = state.customShapes.filter((s) => s.key !== key);
      state.shapesAllowed = state.shapesAllowed.filter((k) => k !== key);
      buildSidebar();
      render();
    }

    async function applyPaletteFrom(blob) {
      let palette;
      try {
        palette = await extractPaletteFromBlob(blob);
      } catch (err) {
        showError('paletteExtractErrorToast', err);
        return false;
      }
      if (!palette.length) return false;
      state.themeKey = 'custom';
      state.background = palette[0].color;
      state.colors = palette.length > 1 ? palette.slice(1) : palette;
      // mesma razão do applyTheme/applyPaletteOnly: a paleta extraída da
      // imagem deve aparecer de verdade, não invertida/silhueta por causa de
      // um toggle que ficou ligado de antes.
      state.invertColors = false;
      state.blackIcon = false;
      return true;
    }

    async function handleStructureImage(blob, { extractPalette = true, guideStructure = false } = {}) {
      let asset;
      try {
        asset = await loadImageAsset(blob);
      } catch (err) {
        showError('imageLoadErrorToast', err);
        return;
      }

      pushToHistory();
      state.structureImageBlob = blob;
      state.structureImageUrl = asset.url;
      state.structureImageEl = asset.img;
      if (extractPalette && state.useSameImageForColor) {
        await applyPaletteFrom(blob);
      }
      if (guideStructure) {
        state.symmetryBeforeImageGuide = state.symmetry;
        state.symmetry = 'none';
        if (state.fillDensity > 0.7) state.fillDensity = 0.5;
        state.useImageGuide = true;
      }
      buildSidebar();
      render();
    }

    async function handleColorImage(blob) {
      let asset;
      try {
        asset = await loadImageAsset(blob);
      } catch (err) {
        showError('imageLoadErrorToast', err);
        return;
      }

      pushToHistory();
      state.colorImageUrl = asset.url;
      state.colorImageEl = asset.img;
      state.useSameImageForColor = false;
      await applyPaletteFrom(blob);
      buildSidebar();
      render();
    }

    function removeStructureImage() {
      pushToHistory();
      state.structureImageUrl = null;
      state.structureImageEl = null;
      state.structureImageBlob = null;
      state.useImageGuide = false;
      state.symmetry = state.symmetryBeforeImageGuide || 'rotational';
      buildSidebar();
      render();
    }

    function removeColorImage() {
      pushToHistory();
      state.colorImageUrl = null;
      state.colorImageEl = null;
      state.useSameImageForColor = true;
      buildSidebar();
      render();
    }

    function setUseSameImageForColor(value) {
      pushToHistory();
      state.useSameImageForColor = value;
      if (value && state.structureImageBlob) {
        applyPaletteFrom(state.structureImageBlob).then(() => {
          buildSidebar();
          render();
        });
      } else {
        buildSidebar();
        render();
      }
    }

    function setUseImageGuide(value) {
      pushToHistory();
      if (value) {
        state.symmetryBeforeImageGuide = state.symmetry;
        state.symmetry = 'none';
        // em densidade alta o recorte por percentil preenche quase tudo e a
        // imagem de origem some — um valor mais baixo deixa a silhueta legível.
        if (state.fillDensity > 0.7) state.fillDensity = 0.5;
      } else {
        state.symmetry = state.symmetryBeforeImageGuide || 'rotational';
      }
      state.useImageGuide = value;
      buildSidebar();
      render();
    }

    function hexLerp(hexA, hexB, t) {
      const a = parseInt(hexA.slice(1), 16);
      const b = parseInt(hexB.slice(1), 16);
      const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
      const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
      const mix = (x, y) => Math.round(x + (y - x) * t);
      const toHex = (n) => n.toString(16).padStart(2, '0');
      return `#${toHex(mix(ar, br))}${toHex(mix(ag, bg))}${toHex(mix(ab, bb))}`;
    }

    // editor de degradê tipo Photoshop: uma barra com os stops (posição 0-1 +
    // cor) marcados por handles arrastáveis. Clicar na barra (fora de um
    // handle) adiciona um stop novo na posição clicada, com cor interpolada
    // entre os dois vizinhos mais próximos — clicar num handle já existente
    // seleciona ele (mostra o seletor de cor livre + botão de remover).
    function buildGradientStopsEditor() {
      const wrap = document.createElement('div');
      wrap.className = 'control control-gradient-stops';
      const label = document.createElement('span');
      label.className = 'control-label';
      label.textContent = t('gradientStopsLabel');
      wrap.appendChild(label);

      const stops = state.gradientStops;
      if (selectedGradientStopIndex >= stops.length) selectedGradientStopIndex = stops.length - 1;

      const bar = document.createElement('div');
      bar.className = 'gradient-stops-bar';
      const sorted = [...stops].sort((a, b) => a.position - b.position);
      bar.style.background = `linear-gradient(90deg, ${sorted
        .map((s) => `${s.color} ${Math.round(s.position * 100)}%`)
        .join(', ')})`;

      function colorForNewStopAt(position) {
        const sortedStops = [...stops].sort((a, b) => a.position - b.position);
        const after = sortedStops.find((s) => s.position >= position);
        const before = [...sortedStops].reverse().find((s) => s.position <= position);
        if (before && after && before !== after) {
          const span = after.position - before.position;
          const t = span > 0 ? (position - before.position) / span : 0;
          return hexLerp(before.color, after.color, t);
        }
        return (before ?? after ?? sortedStops[0]).color;
      }

      bar.addEventListener('click', (e) => {
        if (e.target !== bar) return; // clique num handle não deve criar stop novo
        const rect = bar.getBoundingClientRect();
        const position = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
        const color = colorForNewStopAt(position);
        stops.push({ position, color });
        selectedGradientStopIndex = stops.length - 1;
        buildSidebar();
        render();
      });

      stops.forEach((stop, index) => {
        const handle = document.createElement('button');
        handle.type = 'button';
        handle.className = 'gradient-stop-handle';
        handle.classList.toggle('selected', index === selectedGradientStopIndex);
        handle.style.left = `${stop.position * 100}%`;
        handle.style.background = stop.color;
        handle.title = stop.color;

        handle.addEventListener('mousedown', (e) => {
          e.preventDefault();
          selectedGradientStopIndex = index;
          const rect = bar.getBoundingClientRect();
          function onMove(moveEvent) {
            const position = Math.max(0, Math.min(1, (moveEvent.clientX - rect.left) / rect.width));
            stop.position = position;
            handle.style.left = `${position * 100}%`;
            bar.style.background = `linear-gradient(90deg, ${[...stops]
              .sort((a, b) => a.position - b.position)
              .map((s) => `${s.color} ${Math.round(s.position * 100)}%`)
              .join(', ')})`;
          }
          function onUp() {
            document.removeEventListener('mousemove', onMove);
            document.removeEventListener('mouseup', onUp);
            render();
          }
          document.addEventListener('mousemove', onMove);
          document.addEventListener('mouseup', onUp);
        });
        handle.addEventListener('click', (e) => {
          e.stopPropagation();
          selectedGradientStopIndex = index;
          buildSidebar();
        });
        bar.appendChild(handle);
      });
      wrap.appendChild(bar);

      const editorRow = document.createElement('div');
      editorRow.className = 'gradient-stop-editor';
      const selectedStop = stops[selectedGradientStopIndex];
      if (selectedStop) {
        const colorInput = document.createElement('input');
        colorInput.type = 'color';
        colorInput.className = 'stroke-color-input';
        colorInput.setAttribute('aria-label', t('gradientStopsLabel'));
        colorInput.value = selectedStop.color;
        colorInput.addEventListener('input', () => {
          selectedStop.color = colorInput.value;
          render();
        });
        editorRow.appendChild(colorInput);

        const removeButton = document.createElement('button');
        removeButton.type = 'button';
        removeButton.className = 'gradient-stop-remove';
        removeButton.textContent = t('gradientStopRemove');
        removeButton.disabled = stops.length <= 2;
        removeButton.addEventListener('click', () => {
          if (stops.length <= 2) return;
          stops.splice(selectedGradientStopIndex, 1);
          selectedGradientStopIndex = Math.max(0, selectedGradientStopIndex - 1);
          buildSidebar();
          render();
        });
        editorRow.appendChild(removeButton);
      }
      wrap.appendChild(editorRow);

      return wrap;
    }

    // a sidebar é reconstruída do zero a cada mudança de estado (~40 pontos
    // chamam isso). Sem esta casca, cada rebuild jogava o scroll de volta pro
    // topo e derrubava o foco do teclado — quem estava ajustando algo lá
    // embaixo perdia o lugar toda vez. Guarda a posição de rolagem (da
    // sidebar, da coluna e de cada seção que rola sozinha no mobile) e uma
    // "assinatura" do elemento focado, reconstrói, e restaura os dois.
    function buildSidebar() {
      const scrollColumn = sidebar.parentElement;
      const prevScroll = { sidebar: sidebar.scrollTop, column: scrollColumn?.scrollTop ?? 0 };
      const sectionScroll = new Map();
      sidebar.querySelectorAll('[data-section-id]').forEach((el) => {
        if (el.scrollTop) sectionScroll.set(el.dataset.sectionId, el.scrollTop);
      });
      const active = document.activeElement;
      const focusKey = active && sidebar.contains(active) ? focusKeyFor(active) : null;

      buildSidebarInner();

      sidebar.scrollTop = prevScroll.sidebar;
      if (scrollColumn) scrollColumn.scrollTop = prevScroll.column;
      sectionScroll.forEach((top, id) => {
        const el = sidebar.querySelector(`[data-section-id="${id}"]`);
        if (el) el.scrollTop = top;
      });
      if (focusKey) {
        const candidates = sidebar.querySelectorAll('button, [tabindex], input, select, textarea');
        const match = Array.from(candidates).find((el) => focusKeyFor(el) === focusKey);
        match?.focus?.({ preventScroll: true });
      }
    }

    // identidade "estável" de um controle entre dois rebuilds (o nó em si é
    // sempre novo): tag + nome acessível + texto curto. Não usa o valor, que
    // é justamente o que acabou de mudar.
    function focusKeyFor(el) {
      const name = el.getAttribute?.('aria-label') || el.getAttribute?.('title') || '';
      const text = (el.textContent || '').trim().slice(0, 40);
      return `${el.tagName}|${el.getAttribute?.('role') || ''}|${name}|${text}|${el.dataset?.sectionId || ''}`;
    }

    function buildSidebarInner() {
      sidebar.innerHTML = '';
      // refeitos abaixo só se o layout atual for o mobile

      // --- Tema ---
      function themePreviewColorsFor(key) {
        return themePreviewColorsForShared(key, themes);
      }

      function buildPreviewDots(colors, max = 4) {
        const wrap = document.createElement('span');
        wrap.className = 'theme-combo-preview';
        colors.slice(0, max).forEach((color) => {
          const dot = document.createElement('span');
          dot.className = 'theme-combo-dot';
          dot.style.background = color;
          wrap.appendChild(dot);
        });
        return wrap;
      }

      function themeDisplayLabel(key) {
        return key === 'custom' ? t('customThemeLabel') : t(`theme_${key}`);
      }

      function cycleTheme(direction) {
        // fora da lista (Personalizado): pra trás cai no último, pra frente no primeiro
        const at = themeKeys.indexOf(state.themeKey);
        const baseIndex = at < 0 && direction < 0 ? 0 : at;
        const nextIndex = (baseIndex + direction + themeKeys.length) % themeKeys.length;
        pushToHistory();
        applyTheme(themeKeys[nextIndex], true);
        buildSidebar();
        render();
      }

      const themePrevButton = document.createElement('button');
      themePrevButton.type = 'button';
      themePrevButton.className = 'theme-arrow-button is-back';
      themePrevButton.innerHTML = ARROW;
      themePrevButton.setAttribute('aria-label', t('previousTheme'));
      themePrevButton.title = t('previousTheme');
      themePrevButton.dataset.themeStep = '-1';
      themePrevButton.addEventListener('click', () => cycleTheme(-1));

      const themeNextButton = document.createElement('button');
      themeNextButton.type = 'button';
      themeNextButton.className = 'theme-arrow-button';
      themeNextButton.innerHTML = ARROW;
      themeNextButton.setAttribute('aria-label', t('nextTheme'));
      themeNextButton.title = t('nextTheme');
      themeNextButton.dataset.themeStep = '1';
      themeNextButton.addEventListener('click', () => cycleTheme(1));

      const themeOption = (key) => ({
        value: key,
        label: themeDisplayLabel(key),
        renderIcon: () => buildPreviewDots(themePreviewColorsFor(key)),
      });
      const themeOptions = [...(state.themeKey === 'custom' ? ['custom'] : []), ...themeKeys].map(themeOption);
      const themeSelect = createIconSelect({
        label: t('themeLabel'),
        options: themeOptions,
        value: state.themeKey,
        onChange: (key) => {
          if (key === 'custom') return;
          pushToHistory();
          applyTheme(key, true);
          buildSidebar();
          render();
        },
      });
      const themeCombo = themeSelect.el.querySelector('.icon-select-combo');

      const themeRow = document.createElement('div');
      themeRow.className = 'theme-row';
      themeRow.appendChild(themePrevButton);
      themeRow.appendChild(themeCombo);
      themeRow.appendChild(themeNextButton);
      // a marca só pinta: grid e formas ficam como estão
      const paintBrand = () => {
        const p = clonePreset(PRESETS[themes.brand.preset]);
        const before = [...state.colors];
        const same = p.colors.length === state.colors.length;
        state.themeKey = 'brand';
        state.colors = same ? recolor(state.colors, p.colors.map((c) => c.color), state.background) : keepDrawing(before, p.colors, state.background);
        state.background = p.background;
        repaintBlocks(before);
        state.invertColors = false;
        state.blackIcon = false;
      };
      const themeBrand = brandButton((on) => {
        // a marca entra ou sai da lista de temas que já estava montada
        themeKeys.splice(0, themeKeys.length, ...Object.keys(themes));
        // desligar a marca só mexe na peça que está usando ela
        if (on || state.themeKey === 'brand') {
          pushToHistory();
          if (on && themes.brand) paintBrand();
          else applyTheme('kata', true);
        }
        buildSidebar();
        render();
      });

      sidebar.appendChild(createSection(t('themeSectionTitle'), [themeRow, themeHint, themeBrand], sectionOptions('theme')));

      // --- Referência de imagem (estrutura) ---
      const structureWrap = document.createElement('div');
      structureWrap.className = 'control control-reference';
      const structureLabel = document.createElement('span');
      structureLabel.className = 'control-label';
      structureLabel.textContent = t('referenceImageLabel');
      structureWrap.appendChild(structureLabel);

      const structureRow = document.createElement('div');
      structureRow.className = 'reference-row';

      if (state.structureImageUrl) {
        const thumb = document.createElement('img');
        thumb.className = 'reference-thumb';
        thumb.src = state.structureImageUrl;
        thumb.alt = t('referenceImageLabel');
        structureRow.appendChild(thumb);
      }

      const structureFileInput = document.createElement('input');
      structureFileInput.type = 'file';
      structureFileInput.accept = 'image/*';
      structureFileInput.setAttribute('aria-label', t('referenceImageLabel'));
      structureFileInput.style.display = 'none';
      structureFileInput.addEventListener('change', () => {
        const file = structureFileInput.files?.[0];
        if (file) handleStructureImage(file);
        structureFileInput.value = '';
      });

      const structureUploadButton = createButton({
        label: state.structureImageUrl ? t('changeImage') : t('uploadImage'),
        variant: 'accent2',
        onClick: () => structureFileInput.click(),
      });

      const structureDrawButton = createButton({
        label: t('drawButton'),
        onClick: () =>
          openDrawCanvas({
            onConfirm: (blob) =>
              handleStructureImage(blob, { extractPalette: false, guideStructure: true }),
          }),
      });

      structureRow.appendChild(structureUploadButton.el);
      structureRow.appendChild(structureDrawButton.el);
      structureRow.appendChild(structureFileInput);

      if (state.structureImageUrl) {
        const structureRemoveButton = createButton({
          label: t('removeImageButton'),
          onClick: () => removeStructureImage(),
        });
        structureRow.appendChild(structureRemoveButton.el);
      }

      structureWrap.appendChild(structureRow);

      const structureHint = document.createElement('span');
      structureHint.className = 'control-hint';
      structureHint.textContent = t('pasteHintStructure');
      structureWrap.appendChild(structureHint);

      const structureImageElements = [structureWrap];

      if (state.structureImageEl) {
        const imageGuideToggle = createToggleSwitch({
          label: t('useImageGuide'),
          value: state.useImageGuide,
          onChange: (checked) => setUseImageGuide(checked),
        });
        structureImageElements.push(imageGuideToggle.el);
      }

      sidebar.appendChild(
        createSection(t('referenceImageLabel'), structureImageElements, sectionOptions('reference'))
      );

      // --- Estrutura ---
      let gridFrame = 0;
      const resolutionSlider = createSlider({
        label: t('resolutionLabel'),
        min: 2,
        max: 40,
        step: 1,
        soft: true, // metade da barra até 11: grade grande é a mais usada
        value: state.resolution,
        def: 3, // o Azulejo abre em 3×3
        formatValue: (v) => `${v}×${v}`,
        onChange: (value) => {
          state.resolution = value;
          // grade fina pesa: arrastando, desenha uma vez por quadro
          cancelAnimationFrame(gridFrame);
          if (value > 14) gridFrame = requestAnimationFrame(render);
          else render();
        },
      });

      const densitySlider = createSlider({
        label: t('densityLabel'),
        min: 10,
        max: 100,
        step: 5,
        value: Math.round(state.fillDensity * 100),
        def: Math.round(PATTERN_START.fillDensity * 100),
        formatValue: (v) => `${v}%`,
        onChange: (value) => {
          state.fillDensity = value / 100;
          render();
        },
      });

      const detailSlider = createSlider({
        label: t('detailLabel'),
        min: 0,
        max: 100,
        step: 5,
        value: Math.round(state.subdivisionChance * 100),
        def: Math.round(PATTERN_START.subdivisionChance * 100),
        formatValue: (v) => `${v}%`,
        onChange: (value) => {
          const was = state.subdivisionChance;
          state.subdivisionChance = value / 100;
          detailGradientSelect.el.hidden = !value;
          if (was !== state.subdivisionChance) render();
        },
      });

      const rotationSelect = createSelect({
        label: t('rotationLabel'),
        options: [0, 90, 180, 270].map((value) => ({ value: String(value), label: `${value}°` })),
        value: String(state.rotation),
        onChange: (value) => {
          state.rotation = Number(value);
          render();
        },
      });

      const square = exportFrame === 'square';
      layoutPicker = state.useImageGuide ? null : createLayoutPicker({
        value: state.layout,
        look: () => ({ colors: state.colors, background: state.background }),
        onChange: (key) => {
          pushToHistory();
          takeLayout(key);
          refreshGridOverrideIfEditing();
          buildSidebar();
          render();
        },
      });
      const gridElements = [...(layoutPicker ? [layoutPicker.el] : []), resolutionSlider.el, densitySlider.el, ...(square ? [rotationSelect.el] : [])];

      if (!square) {
        gridElements.push(Object.assign(document.createElement('p'), { className: 'control-hint', textContent: tl('squareTurns') }));
      } else if (state.useImageGuide || state.densityGradient !== 'none') {
        const note = document.createElement('p');
        note.className = 'control-hint';
        note.textContent = state.useImageGuide
          ? t('symmetryDisabledNote')
          : t('symmetryDisabledGradientNote');
        gridElements.push(note);
      } else {
        const symmetryOn = state.symmetry !== 'none';
        const symmetryToggle = createToggleSwitch({
          label: t('symmetryLabel'),
          value: symmetryOn,
          onChange: (checked) => {
            if (checked) {
              state.symmetry =
                state.symmetryBeforeImageGuide && state.symmetryBeforeImageGuide !== 'none'
                  ? state.symmetryBeforeImageGuide
                  : 'mirror-full';
              state.symmetryBeforeImageGuide = state.symmetry;
            } else {
              if (state.symmetry !== 'none') state.symmetryBeforeImageGuide = state.symmetry;
              state.symmetry = 'none';
            }
            buildSidebar();
            render();
          },
        });
        gridElements.push(symmetryToggle.el);

        if (symmetryOn) {
          const symmetryTypeSelect = createSelect({
            label: t('symmetryTypeLabel'),
            options: SYMMETRY_VALUES.filter((value) => value !== 'none').map((value) => ({
              value,
              label: t(`symmetry_${value}`),
            })),
            value: state.symmetry,
            onChange: (value) => {
              state.symmetry = value;
              state.symmetryBeforeImageGuide = value;
              render();
            },
          });
          gridElements.push(symmetryTypeSelect.el);
        }
      }

      sidebar.appendChild(
        createSection(
          t('structureSection'),
          gridElements,
          sectionOptions('grid', () => randomizeSection(randomizeGridSettings))
        )
      );

      // --- Detalhe (subdivisão em formas menores) ---
      const detailGradientSelect = createSelect({
        label: t('detailGradientLabel'),
        options: ['uniform', 'edge', 'center'].map((value) => ({
          value,
          label: t(`detailGradient${value.charAt(0).toUpperCase()}${value.slice(1)}`),
        })),
        value: state.detailGradient,
        onChange: (value) => {
          state.detailGradient = value;
          render();
        },
      });

      sidebar.appendChild(
        createSection(
          t('detailSectionTitle'),
          [detailSlider.el, detailGradientSelect.el],
          sectionOptions('detail', () => randomizeSection(randomizeDetailSettings))
        )
      );

      detailGradientSelect.el.hidden = !state.subdivisionChance; // sem formas menores, não há onde

      // --- Preenchimento (fill e stroke independentes, tipo Illustrator) ---
      const fillElements = [];

      const fillToggle = createToggleSwitch({
        label: t('fillToggleLabel'),
        value: state.fillEnabled,
        onChange: (checked) => {
          state.fillEnabled = checked;
          // nunca deixa os dois desligados — religa o outro sozinho, e desfaz
          // isso quando o preenchimento volta
          if (!state.fillEnabled) {
            // só a linha na tela: ela precisa aparecer no fundo
            lentLine = { strokeOutlineWidth: state.strokeOutlineWidth, strokeColor: state.strokeColor, strokeEnabled: state.strokeEnabled };
            state.strokeEnabled = true;
            seeLine();
          } else if (checked && lentLine) {
            Object.assign(state, lentLine);
            lentLine = null;
          }
          buildSidebar();
          render();
        },
      });
      fillElements.push(fillToggle.el);

      const strokeToggle = createToggleSwitch({
        label: t('strokeToggleLabel'),
        value: state.strokeEnabled,
        onChange: (checked) => {
          lentLine = null;
          state.strokeEnabled = checked;
          if (!state.strokeEnabled && !state.fillEnabled) state.fillEnabled = true;
          buildSidebar();
          render();
        },
      });
      fillElements.push(strokeToggle.el);
      if (state.layout === 'none') {
        fillElements.push(
          switchOne('gi-backs', { label: tl('backs'), min: 0, max: 100, unit: '%', def: 0, start: 60 }, () => Math.round(state.backs * 100), (v) => ((state.backs = v / 100), render()), () => {})
        );
      }
      fillElements.push(
        createSlider({ label: tl('seen'), min: 1, max: 7, step: 0.1, value: state.seen, def: PATTERN_START.seen, formatValue: (v) => `${v}:1`, onChange: (v) => ((state.seen = v), render()) }).el
      );

      if (state.strokeEnabled) {
        const strokeColorWrap = document.createElement('div');
        strokeColorWrap.className = 'control control-stroke-color';
        const strokeColorLabel = document.createElement('span');
        strokeColorLabel.className = 'control-label';
        strokeColorLabel.textContent = t('strokeColorLabel');
        const strokeColorInput = document.createElement('input');
        strokeColorInput.type = 'color';
        strokeColorInput.className = 'stroke-color-input';
        strokeColorInput.setAttribute('aria-label', t('strokeColorLabel'));
        strokeColorInput.value = state.strokeColor;
        strokeColorInput.addEventListener('input', () => {
          state.strokeColor = strokeColorInput.value;
          render();
        });
        strokeColorWrap.appendChild(strokeColorLabel);
        strokeColorWrap.appendChild(strokeColorInput);
        fillElements.push(strokeColorWrap);

        const strokeWidthSlider = createSlider({
          label: t('strokeWidthLabel'),
          min: 0.3,
          max: 12,
          step: 0.1,
          value: state.strokeOutlineWidth,
          def: PATTERN_START.strokeOutlineWidth,
          formatValue: (v) => `${v}px`,
          onChange: (value) => {
            state.strokeOutlineWidth = value;
            render();
          },
        });
        fillElements.push(strokeWidthSlider.el);
      }

      if (state.fillEnabled) {
        const gradientFillToggle = createToggleSwitch({
          label: t('gradientFillToggleLabel'),
          value: state.gradientFillEnabled,
          onChange: (checked) => {
            state.gradientFillEnabled = checked;
            buildSidebar();
            render();
          },
        });
        fillElements.push(gradientFillToggle.el);

        if (state.gradientFillEnabled) {
          const gradientFillAngleSlider = createDial({
            label: t('gradientFillAngleLabel'),
            min: 0,
            max: 345,
            step: 15,
            value: state.gradientFillAngle,
            def: PATTERN_START.gradientFillAngle,
            onChange: (value) => {
              state.gradientFillAngle = value;
              render();
            },
          });
          fillElements.push(gradientFillAngleSlider.el);

          fillElements.push(buildGradientStopsEditor());

          // grão só existe amarrado ao gradiente interno (decisão do
          // usuário) — some da UI quando o gradiente está desligado.
          const grainToggle = createToggleSwitch({
            label: t('grainToggleLabel'),
            value: state.grainEnabled,
            onChange: (checked) => {
              state.grainEnabled = checked;
              buildSidebar();
              render();
            },
          });
          fillElements.push(grainToggle.el);

          if (state.grainEnabled) {
            const grainIntensitySlider = createSlider({
              label: t('grainIntensityLabel'),
              min: 0,
              max: 100,
              step: 5,
              value: Math.round(state.grainIntensity * 100),
              def: Math.round(PATTERN_START.grainIntensity * 100),
              formatValue: (v) => `${v}%`,
              onChange: (value) => {
                state.grainIntensity = value / 100;
                render();
              },
            });
            fillElements.push(grainIntensitySlider.el);

            const grainSizeSlider = createSlider({
              label: t('grainSizeLabel'),
              min: 0,
              max: 100,
              step: 5,
              value: Math.round(state.grainSize * 100),
              def: Math.round(PATTERN_START.grainSize * 100),
              formatValue: (v) => `${v}%`,
              onChange: (value) => {
                state.grainSize = value / 100;
                render();
              },
            });
            fillElements.push(grainSizeSlider.el);

            const grainColorWrap = document.createElement('div');
            grainColorWrap.className = 'control control-stroke-color';
            const grainColorLabel = document.createElement('span');
            grainColorLabel.className = 'control-label';
            grainColorLabel.textContent = t('grainColorLabel');
            const grainColorInput = document.createElement('input');
            grainColorInput.type = 'color';
            grainColorInput.className = 'stroke-color-input';
            grainColorInput.setAttribute('aria-label', t('grainColorLabel'));
            grainColorInput.value = state.grainColor;
            grainColorInput.addEventListener('input', () => {
              state.grainColor = grainColorInput.value;
              render();
            });
            grainColorWrap.appendChild(grainColorLabel);
            grainColorWrap.appendChild(grainColorInput);
            fillElements.push(grainColorWrap);

            // atalho pra usar uma das cores do tema em vez de escolher no
            // seletor livre — clicar num swatch da paleta seta o grão pra ela.
            const grainColorRow = document.createElement('div');
            grainColorRow.className = 'color-toggle-row';
            state.colors.map((c) => c.color).forEach((hex) => {
              const swatch = document.createElement('button');
              swatch.type = 'button';
              swatch.className = 'color-toggle-swatch';
              swatch.classList.toggle('active', hex.toLowerCase() === state.grainColor.toLowerCase());
              swatch.style.background = hex;
              swatch.title = hex;
              swatch.addEventListener('click', () => {
                state.grainColor = hex;
                buildSidebar();
                render();
              });
              grainColorRow.appendChild(swatch);
            });
            fillElements.push(grainColorRow);
          }
        }
      }

      sidebar.appendChild(
        createSection(
          t('fillSectionTitle'),
          fillElements,
          sectionOptions('fill', () => randomizeSection(() => (randomizeFillSettings(), keepLineVisible())))
        )
      );

      // --- Gradiente ---
      if (state.useImageGuide) {
        const gradientNote = document.createElement('p');
        gradientNote.className = 'control-hint';
        gradientNote.textContent = t('gradientDisabledNote');
        sidebar.appendChild(
          createSection(t('gradientSectionTitle'), [gradientNote], sectionOptions('gradient'))
        );
      } else {
        const gradientTypeSelect = createSelect({
          label: t('gradientTypeLabel'),
          options: [
            { value: 'none', label: t('gradientTypeNone') },
            { value: 'linear', label: t('gradientTypeLinear') },
            { value: 'radial', label: t('gradientTypeRadial') },
          ],
          value: state.densityGradient,
          onChange: (value) => {
            state.densityGradient = value;
            state.gradientDirection = value === 'radial' ? 'center-out' : 'left-to-right';
            buildSidebar();
            render();
          },
        });

        const gradientElements = [gradientTypeSelect.el];

        if (state.densityGradient !== 'none') {
          const directionOptions =
            state.densityGradient === 'radial'
              ? [
                  { value: 'center-out', label: t('gradientRadial_center-out') },
                  { value: 'edge-out', label: t('gradientRadial_edge-out') },
                ]
              : LINEAR_GRADIENT_DIRECTIONS.map((dir) => ({ value: dir, label: t(`gradientDir_${dir}`) }));

          const directionSelect = createSelect({
            label: t('gradientDirectionLabel'),
            options: directionOptions,
            value: state.gradientDirection,
            onChange: (value) => {
              state.gradientDirection = value;
              render();
            },
          });
          gradientElements.push(directionSelect.el);

          const strengthSlider = createSlider({
            label: t('gradientStrengthLabel'),
            min: 10,
            max: 100,
            step: 5,
            value: Math.round(state.gradientStrength * 100),
            formatValue: (v) => `${v}%`,
            onChange: (value) => {
              state.gradientStrength = value / 100;
              render();
            },
          });
          gradientElements.push(strengthSlider.el);
        }

        sidebar.appendChild(
          createSection(
            t('gradientSectionTitle'),
            gradientElements,
            sectionOptions('gradient', () => randomizeSection(randomizeGradientSettings))
          )
        );
      }

      // --- Formas ---
      const shapesGrid = createShapeToggleGrid({
        label: t('shapesSection'),
        shapes: { ...SHAPES, ...buildCustomShapeDefs() },
        value: state.shapesAllowed,
        onChange: (value) => {
          state.shapesAllowed = value;
          state.shapesByHand = true;
          render();
        },
        onRemoveCustom: removeCustomShape,
      });

      const shapeUpload = createShapeUpload(addCustomShape, (err) => showError('shapeLoadErrorToast', err));

      const shapeHint = document.createElement('span');
      shapeHint.className = 'control-hint';
      shapeHint.textContent = t('customShapeHint');

      sidebar.appendChild(
        createSection(
          t('shapesSection'),
          [shapesGrid.el, ...shapeUpload, shapeHint],
          sectionOptions('shapes', () => randomizeSection(randomizeShapesSettings))
        )
      );

      // --- Cores ---
      // mesmo combo com prévia de cores do seletor de tema (buildPreviewDots
      // já definido acima), só que genérico via createIconSelect — dá pra ver
      // as cores de cada paleta salva sem precisar abrir e testar uma a uma.
      if (cleanupPaletteSwapSelect) {
        cleanupPaletteSwapSelect();
        cleanupPaletteSwapSelect = null;
      }
      const paletteSwapSelect = createIconSelect({
        label: t('paletteSwapLabel'),
        options: [
          { value: 'custom', label: t('customThemeLabel'), renderIcon: () => buildPreviewDots(themePreviewColorsFor('custom')) },
          ...Object.keys(PRESETS).map((key) => ({
            value: key,
            label: t(themeKeys.includes(key) ? `theme_${key}` : `palette_${key}`),
            renderIcon: () => buildPreviewDots(themePreviewColorsFor(key)),
          })),
        ],
        value: paletteInUse(),
        onChange: (value) => applyPaletteOnly(value),
      });
      cleanupPaletteSwapSelect = paletteSwapSelect.destroy;
      // cor mexida à mão: Tema e Paletas passam a dizer Personalizado, com as cores de agora
      function sayCustom() {
        state.themeKey = 'custom';
        paletteSwapSelect.value = paletteInUse();
        if (!themeOptions.some((o) => o.value === 'custom')) themeOptions.unshift(themeOption('custom'));
        themeSelect.value = 'custom';
      }

      let shown = state.colors.map((c) => ({ ...c }));
      let kept = [...state.colors];
      const colorSwatches = createColorSwatches({
        label: t('paletteLabel'),
        colors: state.colors,
        onChange: (colors) => {
          // somar ou tirar uma cor só pinta: o desenho fica
          state.colors = keepDrawing(kept, colors, state.background);
          repaintBlocks(shown);
          shown = state.colors.map((c) => ({ ...c }));
          kept = [...state.colors];
          // escolher cor manualmente descola do preset — sem isso o dropdown
          // "Preset palette" ficava mostrando o tema antigo mesmo depois de
          // trocar as cores, dando a impressão de que a mudança não "colou".
          sayCustom();
          render();
        },
      });

      // gira o matiz de cada cor da paleta atual por um passo fixo — uma
      // variação rápida de 1 clique só, sem abrir seletor de cor nenhum
      // (diferente de "gerar paleta a partir de 1 cor", que troca tudo).
      const ROTATE_COLORS_HUE_STEP = 30;
      const rotateColorsButton = createButton({
        label: t('rotateColorsButton'),
        onClick: () => {
          pushToHistory();
          const before = paletteNow();
          state.colors = recolor(state.colors, before.map((color) => {
            const { h, s, l } = hexToHsl(color);
            return hslToHex(h + ROTATE_COLORS_HUE_STEP, s, l);
          }));
          repaintBlocks(before);
          state.themeKey = 'custom';
          buildSidebar();
          render();
        },
      });

      const backgroundColorWrap = document.createElement('div');
      backgroundColorWrap.className = 'control control-background-color';
      const backgroundColorLabel = document.createElement('span');
      backgroundColorLabel.className = 'control-label';
      backgroundColorLabel.textContent = t('backgroundColorLabel');
      const backgroundColorInput = document.createElement('input');
      backgroundColorInput.type = 'color';
      backgroundColorInput.className = 'background-color-input';
      backgroundColorInput.setAttribute('aria-label', t('backgroundColorLabel'));
      backgroundColorInput.value = state.background || '#ffffff';
      backgroundColorInput.addEventListener('input', () => {
        state.colors = recolor(state.colors, paletteNow(), state.background);
        state.background = backgroundColorInput.value;
        repaintBlocks(paletteNow());
        shown = state.colors.map((c) => ({ ...c }));
        kept = [...state.colors];
        colorSwatches.setColors?.(state.colors);
        sayCustom();
        render();
      });
      backgroundColorWrap.appendChild(backgroundColorLabel);
      backgroundColorWrap.appendChild(colorChip(backgroundColorInput));

      const colorsSectionElements = [
        paletteSwapSelect.el,
        colorSwatches.el,
        rotateColorsButton.el,
        backgroundColorWrap,
      ];

      if (state.structureImageEl) {
        const sameImageToggle = createToggleSwitch({
          label: t('useSameImageLabel'),
          value: state.useSameImageForColor,
          onChange: (checked) => setUseSameImageForColor(checked),
        });
        colorsSectionElements.push(sameImageToggle.el);
      }

      if (!state.useSameImageForColor || !state.structureImageEl) {
        const colorImageWrap = document.createElement('div');
        colorImageWrap.className = 'control control-reference';
        const colorImageLabelEl = document.createElement('span');
        colorImageLabelEl.className = 'control-label';
        colorImageLabelEl.textContent = t('colorImageLabel');
        colorImageWrap.appendChild(colorImageLabelEl);

        const colorImageRow = document.createElement('div');
        colorImageRow.className = 'reference-row';

        if (state.colorImageUrl) {
          const thumb = document.createElement('img');
          thumb.className = 'reference-thumb';
          thumb.src = state.colorImageUrl;
          thumb.alt = t('colorImageLabel');
          colorImageRow.appendChild(thumb);
        }

        const colorFileInput = document.createElement('input');
        colorFileInput.type = 'file';
        colorFileInput.accept = 'image/*';
        colorFileInput.setAttribute('aria-label', t('colorImageLabel'));
        colorFileInput.style.display = 'none';
        colorFileInput.addEventListener('change', () => {
          const file = colorFileInput.files?.[0];
          if (file) handleColorImage(file);
          colorFileInput.value = '';
        });

        const colorUploadButton = createButton({
          label: state.colorImageUrl ? t('changeImage') : t('uploadImage'),
          variant: 'accent2',
          onClick: () => colorFileInput.click(),
        });

        colorImageRow.appendChild(colorUploadButton.el);
        colorImageRow.appendChild(colorFileInput);

        if (state.colorImageUrl) {
          const colorRemoveButton = createButton({
            label: t('removeImageButton'),
            onClick: () => removeColorImage(),
          });
          colorImageRow.appendChild(colorRemoveButton.el);
        }

        colorImageWrap.appendChild(colorImageRow);
        colorsSectionElements.push(colorImageWrap);
      }

      sidebar.appendChild(
        createSection(
          t('colorsSection'),
          colorsSectionElements,
          sectionOptions('colors', () => randomizeSection(randomizeColorSettings))
        )
      );

      // --- Gerar paleta a partir de 1 cor ---
      const harmony = harmonyParts(state, () => render());
      const harmonyRow = document.createElement('div');
      harmonyRow.className = 'harmony-row';

      const harmonyColorInput = document.createElement('input');
      harmonyColorInput.type = 'color';
      harmonyColorInput.title = t('harmonyBaseColorLabel');
      harmonyColorInput.setAttribute('aria-label', t('harmonyBaseColorLabel'));
      harmonyColorInput.value = state.harmonyBaseColor;
      harmonyColorInput.addEventListener('input', () => {
        harmony.change(() => (state.harmonyBaseColor = harmonyColorInput.value));
      });

      const harmonyCountSlider = createSlider({
        label: t('harmonyCountLabel'),
        min: 1,
        max: 8,
        step: 1,
        value: state.harmonyCount,
        formatValue: (v) => `${v}`,
        onChange: (value) => {
          harmony.change(() => (state.harmonyCount = value));
        },
      });

      const generateHarmonyButton = createButton({
        label: t('generateHarmonyButton'),
        onClick: () => {
          pushToHistory();
          state.colors = harmonize(state.harmonyBaseColor, state.harmonyCount, state.harmonyKind);
          state.themeKey = 'custom';
          // mesma razão do applyTheme/applyPaletteOnly — ver comentário lá.
          state.invertColors = false;
          state.blackIcon = false;
          buildSidebar();
          render();
        },
      });

      harmonyRow.appendChild(harmonyColorInput);
      harmonyRow.appendChild(generateHarmonyButton.el);

      sidebar.appendChild(
        createSection(
          t('harmonySectionTitle'),
          [harmony.kind, harmonyCountSlider.el, harmony.show, harmonyRow],
          sectionOptions('harmony')
        )
      );

      sidebar.appendChild(createLooseSection({ changed: render, rebuild: buildSidebar, options: sectionOptions('loose', () => randomizeSection(() => (state.loose = rollLoose(1)))) }));

      // --- Aparência ---
      const transparentBgToggle = createToggleSwitch({
        label: t('transparentBgLabel'),
        value: state.transparentBg,
        onChange: (checked) => {
          state.transparentBg = checked;
          render();
        },
      });
      transparentBgToggle.el.dataset.clear = '1';
      const blackIconToggle = createToggleSwitch({
        label: t('blackIconLabel'),
        value: state.blackIcon,
        onChange: (checked) => {
          state.blackIcon = checked;
          render();
        },
      });
      const invertColorsToggle = createToggleSwitch({
        label: t('invertColorsLabel'),
        value: state.invertColors,
        onChange: (checked) => {
          state.invertColors = checked;
          render();
        },
      });
      sidebar.appendChild(
        createSection(
          t('appearanceSection'),
          [blackIconToggle.el, invertColorsToggle.el],
          sectionOptions('appearance', () => randomizeSection(randomizeAppearanceSettings))
        )
      );

      sidebar.appendChild(motion.section(sectionOptions('tile-motion')));
      sidebar.appendChild(motion.effects());

      // --- Compartilhar (código copiável, mesmo "conteúdo" de um preset,
      // sem precisar salvar nada — bom pra mandar uma composição específica
      // pra alguém sem precisar exportar arquivo) ---
      function flashButtonText(button, text, revertTo) {
        setButtonLabel(button.el, text);
        setTimeout(() => {
          setButtonLabel(button.el, revertTo);
        }, 1500);
      }

      const copyCodeButton = createButton({
        label: t('copyCodeButton'),
        onClick: async () => {
          const code = encodeShareCode(wholePiece());
          if (!code) return;
          try {
            await navigator.clipboard.writeText(code);
            flashButtonText(copyCodeButton, t('copyCodeButtonCopied'), t('copyCodeButton'));
          } catch (err) {
            flashButtonText(copyCodeButton, t('copyCodeButtonError'), t('copyCodeButton'));
          }
        },
      });


      const pasteCodeInput = document.createElement('input');
      pasteCodeInput.type = 'text';
      pasteCodeInput.className = 'preset-name-input';
      pasteCodeInput.placeholder = t('pasteCodePlaceholder');
      pasteCodeInput.setAttribute('aria-label', t('pasteCodePlaceholder'));

      const loadCodeButton = createButton({
        label: t('loadCodeButton'),
        onClick: () => {
          const snapshot = decodeShareCode(pasteCodeInput.value);
          if (!snapshot || !applySnapshot(snapshot)) {
            flashButtonText(loadCodeButton, t('loadCodeButtonError'), t('loadCodeButton'));
            return;
          }
          pasteCodeInput.value = '';
        },
      });

      const pasteCodeRow = document.createElement('div');
      pasteCodeRow.className = 'preset-save-row';
      pasteCodeRow.appendChild(pasteCodeInput);
      pasteCodeRow.appendChild(loadCodeButton.el);

      sidebar.appendChild(
        createSection(
          t('shareCodeSectionTitle'),
          [copyCodeButton.el, pasteCodeRow],
          sectionOptions('share')
        )
      );

      // --- Ações (exportar) — continua no fim da sidebar, do jeito de
      // sempre. ---
      const exportSvgButton = createButton({
        label: t('exportSvgButton'),
        onClick: async () => {
          // currentFramedIconSvg já é a composição final (quadrada OU a
          // gerada pro formato escolhido, ver updatePreviewFrame) — não
          // precisa mais nenhuma moldura/repetição aplicada por cima aqui.
          await exportSvgString(currentFramedIconSvg, `${fileName(t('tabGridIcons'), themeInFile())}.svg`, {
            background: backdropColor({ forExport: true }),
          });
          flashExportSuccess(exportSvgButton.el);
        },
      });

      const exportPngButton = createButton({
        label: t('exportPngButton'),
        variant: 'primary',
        onClick: downloadPng,
      });
      pngButtonEl = exportPngButton.el;

      // no mobile os botões de exportar viram só mais uma categoria de
      // ajuste (igual "Formato") — antes ficavam soltos direto na sidebar
      // (fora do sistema de abas), então apareciam repetidos embaixo de
      // TODA categoria aberta, não só quando fazia sentido. No desktop
      // continuam soltos no fim da sidebar, do jeito de sempre.
      paintHistoryRow();
      const dock = createDock({
        history: historyWrap,
        preset: mine.select(),
        presetName: mine.nameField(),
        savePreset: mine.saveButton(),
        deletePreset: mine.deleteButton(),
        lucky: createButton({ label: t('luckyButton'), onClick: handleLucky }),
        make: [
              createButton({ label: t('regenerateButton'), onClick: handleRegenerate }),
              createButton({ label: t('variationsButton'), onClick: handleShowVariations }),
            ],
        other: [exportSvgButton, motion.gif()],
        png: exportPngButton,
        video: motion.video(),
        studio: { ...motion.studio(), still: (long) => pngBlob(long, backdropColor() || CREAM), from: () => previewWrap },
      });
      exportSection = createExportSection({
        ratio: () => lastFramedRatio || 1,
        video: motion.isOn(),
        // sem fundo, a arte escura sumiria na Textura
        toTexture: (long) => pngBlob(long, backdropColor() || CREAM),
        extra: [transparentBgToggle.el, createButton({ label: tl('toMosaic'), onClick: () => openTab('mosaic') }).el],
      });
      sidebar.appendChild(exportSection.el);
      sidebar.appendChild(dock);

      // --- Formato --- sempre uma seção normal da sidebar agora (era uma
      // barra própria fora dela, só no desktop, tentando ficar alinhada
      // com o topo do preview do lado — nunca bateu certo em toda largura
      // de tela). Vira a PRIMEIRA seção, igual as outras (chevron
      // colapsável no desktop, aba de categoria no mobile — ver mais
      // abaixo), sem precisar alinhar nada com mais nada.
      const formatPicker = createFrameTilePicker({
        options: frameTileOptions(),
        value: exportFrame,
        onChange: onFrameChange,
      });
      formatPickerRef = formatPicker;
      const formatSection = createSection(t('formatSectionTitle'), [formatPicker.el], sectionOptions('format'));
      sidebar.insertBefore(formatSection, sidebar.firstChild);
      arrangePanel(sidebar, createSection);
    }

    buildSidebar();
    // "Formato" já entra dentro da sidebar (primeira seção, ver
    // buildSidebar) — sem barra própria solta aqui em cima tentando ficar
    // alinhada com o preview do lado, nunca batia certo em toda largura.
    const sidebarColumn = document.createElement('div');
    sidebarColumn.className = 'gi-sidebar-column';
    sidebarColumn.appendChild(sidebar);

    root.appendChild(sidebarColumn);
    root.appendChild(stage);
    container.appendChild(root);

    const link = () => {
      const code = encodeShareCode(wholePiece());
      return code ? { hash: `#k=${encodeURIComponent(code)}`, lost: false } : null;
    };
    setPiece({ tab: 'grid-icons', describe, link, fresh: () => !history.length, open: (snap) => applySnapshot(snap), capture: () => JSON.parse(pieceKey()), thumb: () => motion.dressUrl(thumbFromSvg(currentFramedIconSvg)), keep: () => putWork(true) });
    render();
    renderHistory();
    const arrived = /^#k=/.test(location.hash || '');
    applySnapshotFromLocationHash();
    // veio da Galeria: abre o item guardado
    const fromGallery = takePendingOpen('grid-icons');
    const openedId = takeOpenedId();
    if (fromGallery && applySnapshot(fromGallery)) {
      if (openedId != null) savedPieces.set(pieceKey(), openedId);
      paintSaved();
      showToast(t('galleryOpenedToast'), { kind: 'success', duration: 1800 });
    }
    // o trabalho em andamento fica neste navegador (ver core/work.js). A
    // imagem de referência não vai junto.
    const lean = (e) => ({ svg: e.svg, frame: e.frame, motion: e.motion, gridOverride: e.gridOverride, gridOverrideSignature: e.gridOverrideSignature, snapshot: leanSnapshot(e.snapshot) });
    const leanSnapshot = (s) => Object.fromEntries(Object.entries(s).filter(([k]) => !/Image|useSame/.test(k)));
    const whole = (e) => {
      const s = e?.snapshot && sanitizeSnapshot(e.snapshot, themeKeys);
      return s && { ...e, snapshot: { ...e.snapshot, ...s } };
    };
    let kept = null; // null: ainda lendo o que ficou da outra vez
    let keepTimer = 0;
    const putWork = (must) => {
      clearTimeout(keepTimer);
      if (kept === null) return;
      const now = lean(buildHistoryEntry());
      const key = JSON.stringify([now.snapshot, now.gridOverride, now.motion, now.frame]);
      if (key === kept && must !== true) return;
      kept = key;
      return saveWork('grid-icons', { list: [now, ...history.slice(0, KEEP - 1).map(lean)], index: 0 });
    };
    const soonWork = () => (clearTimeout(keepTimer), (keepTimer = setTimeout(putWork, 900)));
    const hideWork = () => document.visibilityState === 'hidden' && putWork();
    const freshKey = () => ((n) => JSON.stringify([n.snapshot, n.gridOverride, n.motion, n.frame]))(lean(buildHistoryEntry()));
    // recarregou: a prévia espera o que ficou guardado, sem mostrar outro antes
    const veil = (on) => previewWrap.classList.toggle('is-returning', on);
    if (workLoaded) kept = freshKey();
    else {
      if (wasReloaded() && !arrived && !fromGallery) veil(true);
      loadWork('grid-icons').then((w) => {
        workLoaded = true;
        if (!root.isConnected) return;
        const old = (w?.list || []).map(whole).filter(Boolean);
        kept = freshKey();
        if (!old.length) return;
        if (wasReloaded() && !arrived && !fromGallery && !history.length) {
          history.push(...old.slice(1));
          restoreHistoryEntry(old[0]);
          kept = freshKey();
        } else history.push(...old);
        trimHistory();
        renderHistory();
        paintHistoryRow();
      }).finally(() => veil(false));
    }
    for (const n of ['pointerup', 'keyup', 'change']) window.addEventListener(n, soonWork);
    document.addEventListener('visibilitychange', hideWork);
    cleanupWork = () => {
      putWork();
      for (const n of ['pointerup', 'keyup', 'change']) window.removeEventListener(n, soonWork);
      document.removeEventListener('visibilitychange', hideWork);
    };

    cleanupPaste = listenForPaste(window, { onImage: (file) => handleStructureImage(file) });

    // os mesmos atalhos das outras abas; Espaço gera um azulejo novo (igual ao
    // botão). [ e ] clicam nas setas do tema. Com o menu de bloco aberto as
    // teclas mexiam no azulejo escondido atrás dele.
    cleanupKeyboardShortcuts = bindShortcuts(
      {
        lucky: handleRegenerate,
        save: () => handleSaveToGallery(),
        png: downloadPng,
        copy: copyImage,
        undo,
        redo,
        pause: () => motion.toggle(),
        stage: () => previewWrap,
      },
      () => !!colorMenuEl
    );

    // a largura disponível pro preview muda com o tamanho da tela — sem
    // isso, redimensionar a janela deixava o quadrado contido dentro da
    // moldura com o tamanho errado (calculado só 1x, na largura antiga).
    window.addEventListener('resize', updatePreviewFrame);
    document.addEventListener('fullscreenchange', updatePreviewFrame);
    // recalcula também se a toolbar (Novo azulejo/Criar variações/Estou
    // com sorte) ou a trilha de abas mudar de tamanho por qualquer outro
    // motivo que não seja resize da janela — texto de botão que troca de
    // idioma e fica maior/menor, ou a fonte (Space Grotesk) terminando de
    // carregar depois do primeiro render (o texto pode quebrar linha
    // diferente do fallback do sistema). Sem isso, o preview ficava com o
    // tamanho calculado pra uma toolbar que já não existe mais daquele
    // jeito, sobrando pouco (ou espaço demais) embaixo e cortando os
    // botões ou a trilha de abas.
    const frameSizeObserver = new ResizeObserver(() => updatePreviewFrame());
    frameSizeObserver.observe(toolbarRail);
    frameSizeObserver.observe(stageTabsRow);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => updatePreviewFrame());
    }
    // cruzou os 768px: monta a sidebar no formato do layout novo
    const handleMobileQueryChange = () => {
      buildSidebar();
      updatePreviewFrame();
    };
    mobileQuery.addEventListener('change', handleMobileQueryChange);
    cleanupFrameResize = () => {
      motion.destroy();
      window.removeEventListener('resize', updatePreviewFrame);
      document.removeEventListener('fullscreenchange', updatePreviewFrame);
      mobileQuery.removeEventListener('change', handleMobileQueryChange);
      frameSizeObserver.disconnect();
    };

    cleanupThemeDropdown = () => {
    };
    cleanupLang = onLangChange(() => {
      // "Formato" mora dentro da sidebar (primeira seção) — buildSidebar()
      // (chamado embaixo) já refaz ela com os textos traduzidos junto de
      // tudo mais, sem precisar de nada especial aqui.
      resultTitle.textContent = t('resultTitle');
      resultTabLabel.textContent = t('resultTitle');
      variationsLabel.textContent = t('variationsLabel');
      variationsTabLabel.textContent = t('variationsLabel');
      historyLabel.textContent = t('historyLabel');
      historyTabLabel.textContent = t('historyLabel');
      gridEditToggleRow.el.textContent = t('fineControlLabelShort');
      gridEditToggleRow.el.setAttribute('aria-label', t('fineControlLabel'));
      gridEditToggleRow.el.title = t('fineControlLabel');
      for (const [b, k] of [[regenerateRailButton, 'regenerateButton'], [variationsRailButton, 'variationsButton'], [luckyRailButton, 'luckyButton'], [saveRailButton, 'gallerySaveButton']]) {
        b.title = t(k);
        b.setAttribute('aria-label', t(k));
      }
      sayHints();
      renderHistory();
      buildSidebar();
    });
  },

  unmount() {
    cleanupWork?.();
    cleanupSteps?.();
    cleanupWork = null;
    if (cleanupPaste) {
      cleanupPaste();
      cleanupPaste = null;
    }
    if (cleanupThemeDropdown) {
      cleanupThemeDropdown();
      cleanupThemeDropdown = null;
    }
    if (cleanupLang) {
      cleanupLang();
      cleanupLang = null;
    }
    // fecha o menu de cor/forma se ficar aberto na hora de trocar de aba —
    // closeColorMenu() já não faz nada se nenhum menu estiver aberto.
    if (cleanupColorMenu) {
      cleanupColorMenu();
      cleanupColorMenu = null;
    }
    if (cleanupPaletteSwapSelect) {
      cleanupPaletteSwapSelect();
      cleanupPaletteSwapSelect = null;
    }
    if (cleanupKeyboardShortcuts) {
      cleanupKeyboardShortcuts();
      cleanupKeyboardShortcuts = null;
    }
    if (cleanupFrameResize) {
      cleanupFrameResize();
      cleanupFrameResize = null;
    }
  },
};


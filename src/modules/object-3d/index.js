// Aba "Objeto": pôster 3D. Cubo/torre de ladrilhos com controle por face,
// formas prontas e .obj importado, com a rampa de cor, os ícones do Azulejo,
// fragmentação, twist, espelho e grão. Ver engine.js pro desenho.
import { t, getLang, onLangChange } from '../../core/i18n.js';
import { createSlider } from '../../ui/controls/slider.js';
import { createSelect } from '../../ui/controls/select.js';
import { createToggleSwitch } from '../../ui/controls/toggleSwitch.js';
import { createButton, flashExportSuccess } from '../../ui/controls/button.js';
import { createSection } from '../../ui/controls/section.js';
import { createColorSwatches } from '../../ui/controls/colorSwatches.js';
import { createIconSelect } from '../../ui/controls/iconSelect.js';
import { createShapeToggleGrid } from '../../ui/controls/shapeToggleGrid.js';
import { patternState, isPatternStateInitialized, markPatternStateInitialized } from '../../core/patternState.js';
import { loadThemes, applyTheme, themePreviewColorsFor } from '../../core/themes.js';
import { hexToHsl, hslToHex, generateHarmoniousPalette } from '../../core/color.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { downloadBlob } from '../../core/export.js';
import { randomSeed, createRng } from '../../core/seed.js';
import { showToast } from '../../ui/toast.js';
import { createObjectEngine, ICON_SHAPES, FACE_KEYS, FINISHES, MIN_N, MAX_N, surfaceCount } from './engine.js';
import { paletteFromPattern } from './palettes.js';
import { BUILTIN_PRESETS, snapshot, applyPreset, loadSaved, storeSaved, encodePreset, presetFromHash, HASH_KEY } from './presets.js';

// textos só desta aba (pt/en) — ficam aqui pra não inchar o i18n global
const L = {
  pt: {
    shape: 'Objeto', cube: 'Cubo', tower: 'Torre', sphere: 'Esfera', torus: 'Toro', knot: 'Nó', capsule: 'Cápsula',
    cylinder: 'Cilindro', obj: 'Modelo importado', importObj: 'Importar .obj / .stl', modelUp: 'Eixo pra cima', height: 'Altura', faces: 'Faces', face: 'Face',
    all: 'Todas', right: 'Direita', left: 'Esquerda', top: 'Topo', bottom: 'Base', front: 'Frente', back: 'Trás',
    div: 'Quadrados por lado', icon: 'Ícone', none: 'Nenhum', random: 'Aleatório', iconOrient: 'Rotação do ícone',
    iconScale: 'Tamanho do ícone', iconDensity: 'Quantos têm ícone', iconCount: 'Adesivos com ícone (por lado)', iconStrength: 'Opacidade do ícone',
    grid: 'Grade', gap: 'Vão entre quadrados', depth: 'Espessura', core: 'Miolo escuro', lines: 'Linhas',
    lineWeight: 'Peso da linha', density: 'Densidade da grade (malha)', twist: 'Torção',
    frag: 'Fragmentação', algorithm: 'Algoritmo', band: 'Faixa do gradiente', randomAlg: 'Aleatório', peel: 'Descascar',
    burst: 'Explosão', wave: 'Onda', swapCount: 'Quantos soltam', swapLift: 'Distância', swapSpin: 'Giro', jitter: 'Bagunça',
    holes: 'Deixar buraco', color: 'Cor', palette: 'Paleta', gradPos: 'Posição da transição', gradWidth: 'Largura da transição',
    dither: 'Dither', blocks: 'Cor em blocos', mix: 'Quadrados trocados', invert: 'Inverter', light: 'Luz', ramp: 'Rampa do objeto',
    bgTop: 'Fundo em cima', bgBottom: 'Fundo embaixo', ink: 'Tinta (linhas)', poster: 'Pôster', bgSplit: 'Corte do fundo',
    bgSoft: 'Suavidade do fundo', glow: 'Brilho atrás', mirror: 'Espelho', mNone: 'Sem', mH: 'Horizontal', mV: 'Vertical',
    mQuad: 'Quatro', mKaleido: 'Caleidoscópio', grain: 'Grão', caption: 'Legenda', camera: 'Câmera', az: 'Azimute', el: 'Elevação',
    fov: 'Lente (fov)', zoom: 'Zoom', roll: 'Inclinar', offX: 'Deslocar X', offY: 'Deslocar Y', yaw: 'Girar objeto',
    format: 'Formato', motion: 'Movimento', speed: 'Girar sozinho', breathe: 'Respirar', export: 'Exportar',
    png: 'Baixar PNG', record: 'Gravar vídeo', stop: 'Parar e baixar', lucky: 'Estou com sorte', presets: 'Presets', presetPick: 'Preset', presetChoose: 'Escolher…', presetBuiltin: 'Do Kata', presetMine: 'Meus', savePreset: 'Salvar preset', copyLink: 'Copiar link', deletePreset: 'Apagar preset', presetSaved: 'Preset salvo neste navegador', linkCopied: 'Link copiado: quem abrir vê este resultado', linkFail: 'Não deu pra copiar o link', myPreset: 'Meu preset', presetLoaded: 'Preset aberto do link', seed: 'Semente',
    newSeed: 'Sortear de novo', objFail: 'Não consegui ler esse arquivo', dropHint: 'Arraste um .obj ou .stl aqui',
    rubik: 'Cubo mágico', cubeN: 'Cubinhos por lado', explode: 'Afastar cubinhos', bodyGap: 'Vão entre cubinhos',
    moves: 'Movimentos', rubikAlgo: 'Algoritmo', checker: 'Xadrez', stripes: 'Faixas', spiral: 'Espiral', cross: 'Cruz',
    scramble: 'Quantos giros', turnPartial: 'Giro da próxima camada', turnAnim: 'Embaralhar e desfazer', turnSpeed: 'Giros por segundo',
    takeApart: 'Desmontar', liftAlgo: 'Quais saem', liftCount: 'Quantos cubinhos saem', liftSteps: 'Até quantos passos',
    faceColor: 'Cor da face', auto: 'Automática', inkC: 'Tinta', bgC: 'Fundo', stickerMode: 'Cor dos adesivos',
    byFace: 'Uma cor por face', byRamp: 'Gradiente do tema', bg: 'Fundo', bgMode: 'Fundo', solid: 'Liso',
    field: 'Campo do Gradiente', bgCells: 'Resolução do fundo', bgScale: 'Escala das manchas', bgTurb: 'Turbulência', bgSpeed: 'Velocidade do fundo', bgFull: 'Formas coladas', bgColors: 'Cores do fundo', bgMono: 'Preto e branco', bgTheme: 'Cores do tema',
    bgFade: 'Apagar o fundo', bgMove: 'Fundo se mexendo',
    finish: 'Acabamento', fAuto: 'Automático', fSolid: 'Liso', fDots: 'Pontilhado', fStripes: 'Listras', fChecker: 'Xadrez',
    finishCells: 'Pontos por adesivo', sides: 'Lados', sideIcons: 'Ícones (até 6, um por lado)', netHint: 'Arraste um ícone pra um lado do cubo aberto (ou toque no ícone e depois no lado). Arrastar um lado pro outro troca os dois.', shuffleIcons: 'Embaralhar lados', emptySide: 'Vazio', inkAuto: 'Tinta automática', rubikCore: 'Cubinhos de dentro',
  },
  en: {
    shape: 'Object', cube: 'Cube', tower: 'Tower', sphere: 'Sphere', torus: 'Torus', knot: 'Knot', capsule: 'Capsule',
    cylinder: 'Cylinder', obj: 'Imported model', importObj: 'Import .obj / .stl', modelUp: 'Up axis', height: 'Height', faces: 'Faces', face: 'Face',
    all: 'All', right: 'Right', left: 'Left', top: 'Top', bottom: 'Bottom', front: 'Front', back: 'Back',
    div: 'Squares per side', icon: 'Icon', none: 'None', random: 'Random', iconOrient: 'Icon rotation',
    iconScale: 'Icon size', iconDensity: 'How many get an icon', iconCount: 'Stickers with an icon (per side)', iconStrength: 'Icon opacity',
    grid: 'Grid', gap: 'Gap', depth: 'Thickness', core: 'Dark core', lines: 'Lines',
    lineWeight: 'Line weight', density: 'Grid density (mesh)', twist: 'Twist',
    frag: 'Fragments', algorithm: 'Algorithm', band: 'Gradient band', randomAlg: 'Random', peel: 'Peel',
    burst: 'Burst', wave: 'Wave', swapCount: 'How many break off', swapLift: 'Distance', swapSpin: 'Spin', jitter: 'Jitter',
    holes: 'Leave holes', color: 'Color', palette: 'Palette', gradPos: 'Transition position', gradWidth: 'Transition width',
    dither: 'Dither', blocks: 'Blocky color', mix: 'Swapped squares', invert: 'Invert', light: 'Light', ramp: 'Object ramp',
    bgTop: 'Background top', bgBottom: 'Background bottom', ink: 'Ink (lines)', poster: 'Poster', bgSplit: 'Background split',
    bgSoft: 'Background softness', glow: 'Glow', mirror: 'Mirror', mNone: 'None', mH: 'Horizontal', mV: 'Vertical',
    mQuad: 'Four-way', mKaleido: 'Kaleidoscope', grain: 'Grain', caption: 'Caption', camera: 'Camera', az: 'Azimuth', el: 'Elevation',
    fov: 'Lens (fov)', zoom: 'Zoom', roll: 'Roll', offX: 'Shift X', offY: 'Shift Y', yaw: 'Spin object',
    format: 'Format', motion: 'Motion', speed: 'Auto spin', breathe: 'Breathe', export: 'Export',
    png: 'Download PNG', record: 'Record video', stop: 'Stop and download', lucky: "I'm feeling lucky", presets: 'Presets', presetPick: 'Preset', presetChoose: 'Choose…', presetBuiltin: 'From Kata', presetMine: 'Mine', savePreset: 'Save preset', copyLink: 'Copy link', deletePreset: 'Delete preset', presetSaved: 'Preset saved in this browser', linkCopied: 'Link copied: whoever opens it sees this result', linkFail: "Couldn't copy the link", myPreset: 'My preset', presetLoaded: 'Preset opened from the link', seed: 'Seed',
    newSeed: 'Reroll', objFail: "Couldn't read that file", dropHint: 'Drop an .obj or .stl here',
    rubik: 'Magic cube', cubeN: 'Cubies per side', explode: 'Spread cubies', bodyGap: 'Gap between cubies',
    moves: 'Moves', rubikAlgo: 'Algorithm', checker: 'Checker', stripes: 'Stripes', spiral: 'Spiral', cross: 'Cross',
    scramble: 'How many turns', turnPartial: 'Next layer turn', turnAnim: 'Scramble and solve', turnSpeed: 'Turns per second',
    takeApart: 'Take apart', liftAlgo: 'Which ones', liftCount: 'How many cubies', liftSteps: 'Up to how many steps',
    faceColor: 'Face color', auto: 'Auto', inkC: 'Ink', bgC: 'Background', stickerMode: 'Sticker color',
    byFace: 'One color per face', byRamp: 'Theme gradient', bg: 'Background', bgMode: 'Background', solid: 'Solid',
    field: 'Gradient field', bgCells: 'Background resolution', bgScale: 'Blob scale', bgTurb: 'Turbulence', bgSpeed: 'Background speed', bgFull: 'Shapes touching', bgColors: 'Background colors', bgMono: 'Black and white', bgTheme: 'Theme colors',
    bgFade: 'Fade background', bgMove: 'Moving background',
    finish: 'Finish', fAuto: 'Auto', fSolid: 'Solid', fDots: 'Dots', fStripes: 'Stripes', fChecker: 'Checker',
    finishCells: 'Dots per sticker', sides: 'Sides', sideIcons: 'Icons (up to 6, one per side)', netHint: 'Drag an icon onto a side of the unfolded cube (or tap the icon, then the side). Dragging one side onto another swaps them.', shuffleIcons: 'Shuffle sides', emptySide: 'Empty', inkAuto: 'Automatic ink', rubikCore: 'Inner cubies',
  },
};
const tl = (k) => (L[getLang()] || L.pt)[k] ?? k;

const FORMATS = [
  { value: 'portrait', ratio: 4 / 5, caption: '4:5' },
  { value: 'poster', ratio: 2 / 3, caption: '2:3' },
  { value: 'square', ratio: 1, caption: '1:1' },
  { value: 'story', ratio: 9 / 16, caption: '9:16' },
  { value: 'landscape', ratio: 16 / 9, caption: '16:9' },
];

function defaultFace(div = 10, icon = 'none') {
  return { div, color: 'auto', finish: 'solid', icon, iconOrient: 'tl', iconScale: icon === 'none' ? 0.7 : 1, iconDensity: icon === 'none' ? 0.35 : 1 };
}

// padrão = cubo mágico clássico: cor colada em cor (sem vão, sem linha), e
// cada lado com UM ícone do Azulejo só dele, ocupando o lado inteiro
// (direita, esquerda, topo, base, frente, trás). Os pares opostos
// dividem a cor do tema e se diferenciam pelo ícone; como o ícone gira junto
// com o adesivo, o embaralhado mostra as formas viradas.
const DEFAULT_FACE_ICONS = ['diamond', 'disc', 'cross', 'hourglass', 'triangle', 'quarterCircle'];

// estado da aba (fica vivo entre trocas de aba)
export const objectState = {
  shape: 'rubik',
  cubeN: 3,
  explode: 0,
  bodyGap: 0,
  rubikAlgo: 'random',
  scramble: 14,
  turnPartial: 0,
  turnAnim: true,
  turnSpeed: 1.5,
  finishCells: 4,
  liftAlgo: 'random',
  stickerMode: 'face',
  modelUp: 'y',
  height: 1,
  faces: FACE_KEYS.map((_, i) => defaultFace(9, DEFAULT_FACE_ICONS[i])),
  faceSel: 'all',
  gap: 0,
  depth: 0.15,
  core: true,
  showLines: false,
  lineWeight: 0.04,
  meshDensity: 7,
  twist: 0,
  algorithm: 'band',
  swapCount: 0,
  swapLift: 1,
  swapSpin: 40,
  jitter: 0,
  holes: false,
  // cor vem do estado compartilhado do Kata (patternState: tema, cores,
  // fundo); `palette` é derivada dele a cada update. inkOverride = tinta
  // escolhida à mão (null = a cor mais escura do tema, automática)
  palette: null,
  inkOverride: null,
  gradPos: 0.5,
  gradWidth: 0.35,
  dither: 0.45,
  blocks: true,
  mix: 0,
  invert: false,
  light: 0.45,
  iconStrength: 1,
  bgMode: 'field',
  bgCells: 3,
  bgScale: 2,
  bgColors: 'mono',
  bgFull: true,
  bgTurb: 0.5,
  bgFade: 0,
  bgMove: true,
  bgSpeed: 0.15,
  mirror: 'none',
  grain: 0,
  caption: false,
  az: 38,
  el: 28,
  fov: 30,
  zoom: 1.05,
  roll: 0,
  offX: 0,
  offY: 0,
  yaw: 0,
  speed: 6,
  breathe: false,
  format: 'portrait',
  seed: 7,
};

let engine = null;
let cleanupLang = null;
let cleanupResize = null;
let cleanupCombos = null;

export const objectModule = {
  id: 'object',
  label: () => t('tabObject'),

  async mount(container) {
    // mesmos temas do Azulejo (core/themes.js, fetch em cache). Se o Objeto
    // for a primeira aba aberta, aplica o tema padrão como o Azulejo faria —
    // depois disso tema/cores/formas são os mesmos em todas as abas.
    const themes = await loadThemes();
    const themeKeys = Object.keys(themes);
    if (!isPatternStateInitialized()) {
      markPatternStateInitialized();
      applyTheme(themeKeys.find((k) => k !== 'blank') ?? themeKeys[0], themes);
    }
    let destroyers = [];
    const root = document.createElement('div');
    root.className = 'mo-layout';
    const sidebar = document.createElement('div');
    sidebar.className = 'mo-controls vt-controls';
    const stage = document.createElement('div');
    stage.className = 'mo-stage';
    const resultTitle = document.createElement('div');
    resultTitle.className = 'mo-result-title';
    const previewWrap = document.createElement('div');
    previewWrap.className = 'vt-preview-wrap ob-preview-wrap';
    const canvas = document.createElement('canvas');
    canvas.className = 'vt-canvas';
    previewWrap.appendChild(canvas);
    stage.appendChild(resultTitle);
    stage.appendChild(previewWrap);
    root.appendChild(sidebar);
    root.appendChild(stage);
    container.appendChild(root);

    engine = createObjectEngine(canvas);
    const S = objectState;
    let savedPresets = loadSaved();
    let presetSel = '';
    // link com #object=…: abre esse resultado (uma vez; depois limpa o
    // endereço pra um recarregar não desfazer o que a pessoa mexeu)
    const fromLink = presetFromHash();
    if (fromLink && applyPreset(fromLink, S, patternState, { hasObj: false })) {
      history.replaceState(null, '', location.pathname + location.search);
      queueMicrotask(() => showToast(tl('presetLoaded')));
    }
    const sliders = {};

    function ratio() {
      return (FORMATS.find((f) => f.value === S.format) || FORMATS[0]).ratio;
    }

    function layout() {
      const r = ratio();
      previewWrap.style.aspectRatio = `${r}`;
      const maxH = window.innerHeight * 0.8;
      previewWrap.style.maxWidth = `${Math.round(maxH * r)}px`;
      previewWrap.style.width = '100%';
      const rect = previewWrap.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.max(200, rect.width) * dpr;
      engine.setSize(w, w / r);
    }

    // structural = refaz os ladrilhos; false = só uniforms/câmera/fundo
    function themeName() {
      const k = patternState.themeKey;
      return !k ? 'Kata' : k === 'custom' ? t('customThemeLabel') : t(`theme_${k}`);
    }
    function syncPalette() {
      S.palette = paletteFromPattern(patternState, themeName());
      if (S.inkOverride) S.palette.ink = S.inkOverride;
    }
    function update(structural = true) {
      syncPalette();
      const iconPool = patternState.shapesAllowed || [];
      engine.setOptions({ ...S, iconPool, bgShapes: iconPool }, { structural });
      resultTitle.textContent = `${t('tabObject')} · ${themeName()}`;
    }
    // mexer em tema/cor/forma compartilhados = virar "Personalizado"
    function customized() {
      patternState.themeKey = 'custom';
      patternState.invertColors = false;
      patternState.blackIcon = false;
    }

    // prévia de uma forma do Azulejo (mesmo desenho do catálogo de lá)
    function shapeIcon(key, size = 22) {
      const span = document.createElement('span');
      span.className = 'ob-shape-icon';
      if (key === 'none' || !SHAPES[key]) {
        span.textContent = key === 'random' ? '?' : '–';
        return span;
      }
      span.innerHTML = `<svg viewBox="0 0 ${size} ${size}" width="${size}" height="${size}">${SHAPES[key].draw(size, 'currentColor', 'tl')}</svg>`;
      return span;
    }
    function iconOptions() {
      return [
        { value: 'none', label: tl('none'), renderIcon: () => shapeIcon('none') },
        { value: 'random', label: tl('random'), renderIcon: () => shapeIcon('random') },
        ...ICON_SHAPES.map((k) => ({ value: k, label: t(`shape_${k}`) || k, renderIcon: () => shapeIcon(k) })),
      ];
    }
    function setFaceIcon(i, icon) {
      const was = S.faces[i].icon;
      const f = { ...S.faces[i], icon };
      // de "nenhum" pra um ícone: o ícone entra cobrindo o lado inteiro
      if ((was === 'none' || !was) && icon !== 'none') Object.assign(f, { iconScale: 1, iconDensity: 1 });
      S.faces[i] = f;
    }
    // ---- lados: os ícones escolhidos e onde cada um fica ----
    // Os ícones "escolhidos" são simplesmente os que estão nos lados (sem
    // estado à parte): ligar um ícone põe ele num lado vazio ou repetido;
    // desligar devolve esses lados pros outros escolhidos (ou deixa vazio).
    const isIcon = (k) => k && k !== 'none' && k !== 'random';
    function chosenIcons() {
      return [...new Set(S.faces.map((f) => f.icon).filter(isIcon))];
    }
    function faceHex(fi) {
      const cols = S.palette.colors;
      const c = S.faces[fi].color;
      if (c === 'ink') return S.palette.ink;
      if (c === 'bg') return S.palette.bg;
      if (typeof c === 'number' && cols[c % cols.length]) return cols[c % cols.length];
      if (cols.length >= 6) return cols[fi];
      return cols[Math.floor(fi / 2) % cols.length];
    }
    function toggleSideIcon(key) {
      const chosen = chosenIcons();
      if (chosen.includes(key)) {
        const rest = chosen.filter((k) => k !== key);
        S.faces.forEach((f, i) => {
          if (f.icon !== key) return;
          if (!rest.length) return setFaceIcon(i, 'none');
          // o menos usado, e diferente do lado oposto (que divide a cor)
          const used = (k) => S.faces.filter((x) => x.icon === k).length;
          const opp = S.faces[i ^ 1].icon;
          const pick = [...rest].sort((a, b) => (a === opp) - (b === opp) || used(a) - used(b))[0];
          setFaceIcon(i, pick);
        });
      } else {
        if (chosen.length >= FACE_KEYS.length) return;
        let target = S.faces.findIndex((f) => !isIcon(f.icon));
        if (target < 0) {
          // sem lado vazio: pega um lado cujo ícone se repete em outro
          for (let i = S.faces.length - 1; i >= 0 && target < 0; i--)
            if (S.faces.filter((x) => x.icon === S.faces[i].icon).length > 1) target = i;
        }
        if (target >= 0) setFaceIcon(target, key);
      }
      update(true);
      buildSidebar();
    }
    function shuffleSides() {
      const rng = createRng(randomSeed());
      const icons = S.faces.map((f) => f.icon);
      for (let i = icons.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [icons[i], icons[j]] = [icons[j], icons[i]];
      }
      icons.forEach((k, i) => setFaceIcon(i, k));
      update(true);
      buildSidebar();
    }
    function placeIcon(fi, key) {
      setFaceIcon(fi, key);
      update(true);
      buildSidebar();
    }
    function swapSides(a, b) {
      if (a === b) return;
      const ka = S.faces[a].icon;
      setFaceIcon(a, S.faces[b].icon);
      setFaceIcon(b, ka);
      update(true);
      buildSidebar();
    }

    // ícone "armado" pelo toque (toca no ícone, depois no lado) — sobrevive
    // ao rebuild da barra
    let armedIcon = null;

    // arrastar com o dedo ou o mouse (pointer events: funciona no celular).
    // Solto em cima de um lado do cubo aberto = coloca/troca; sem arrastar
    // (só um toque) = onTap.
    function makeDraggable(el, { icon, face, onTap }) {
      el.style.touchAction = 'none';
      el.addEventListener('pointerdown', (e) => {
        if (e.button > 0) return;
        e.preventDefault();
        const sx = e.clientX;
        const sy = e.clientY;
        let ghost = null;
        const move = (ev) => {
          if (!ghost && Math.hypot(ev.clientX - sx, ev.clientY - sy) < 6) return;
          if (!ghost) {
            ghost = el.cloneNode(true);
            ghost.classList.add('ob-drag-ghost');
            document.body.appendChild(ghost);
          }
          ghost.style.left = `${ev.clientX}px`;
          ghost.style.top = `${ev.clientY}px`;
          document.querySelectorAll('.ob-net-face.drop').forEach((x) => x.classList.remove('drop'));
          document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.ob-net-face')?.classList.add('drop');
        };
        const upHandler = (ev) => {
          window.removeEventListener('pointermove', move);
          window.removeEventListener('pointerup', upHandler);
          window.removeEventListener('pointercancel', upHandler);
          if (!ghost) return onTap?.();
          ghost.remove();
          const target = document.elementFromPoint(ev.clientX, ev.clientY)?.closest('.ob-net-face');
          if (!target) return buildSidebar();
          const fi = Number(target.dataset.face);
          if (face != null) swapSides(face, fi);
          else placeIcon(fi, icon);
        };
        window.addEventListener('pointermove', move);
        window.addEventListener('pointerup', upHandler);
        window.addEventListener('pointercancel', upHandler);
      });
    }

    function buildSidesEditor() {
      const els = [];
      const chosen = chosenIcons();
      const full = chosen.length >= FACE_KEYS.length;

      // 1) escolher os ícones — mesma grade de formas das outras abas,
      //    com limite de 6 (o número de lados do cubo)
      const pick = document.createElement('div');
      pick.className = 'control control-shape-grid';
      const pickLabel = document.createElement('span');
      pickLabel.className = 'control-label';
      pickLabel.textContent = `${tl('sideIcons')} · ${chosen.length}/${FACE_KEYS.length}`;
      const row = document.createElement('div');
      row.className = 'shape-toggle-row';
      ICON_SHAPES.filter((k) => SHAPES[k]).forEach((k) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'shape-toggle';
        b.title = t(`shape_${k}`) || k;
        const on = chosen.includes(k);
        b.classList.toggle('active', on);
        b.disabled = !on && full;
        b.innerHTML = `<svg viewBox="0 0 26 26" width="26" height="26">${SHAPES[k].draw(26, 'currentColor', 'tl')}</svg>`;
        b.addEventListener('click', () => toggleSideIcon(k));
        row.appendChild(b);
      });
      pick.append(pickLabel, row);
      els.push(pick);

      // 2) os escolhidos, prontos pra arrastar (e o "vazio")
      const tray = document.createElement('div');
      tray.className = 'ob-net-tray';
      [...chosen, 'none'].forEach((k) => {
        const chip = document.createElement('div');
        chip.className = 'ob-net-chip';
        chip.classList.toggle('armed', armedIcon === k);
        chip.title = k === 'none' ? tl('emptySide') : t(`shape_${k}`) || k;
        chip.innerHTML =
          k === 'none'
            ? '<span class="ob-net-empty">–</span>'
            : `<svg viewBox="0 0 26 26" width="26" height="26">${SHAPES[k].draw(26, 'currentColor', 'tl')}</svg>`;
        makeDraggable(chip, {
          icon: k,
          onTap: () => {
            armedIcon = armedIcon === k ? null : k;
            buildSidebar();
          },
        });
        tray.appendChild(chip);
      });
      els.push(tray);

      // 3) o cubo aberto, como papel: topo em cima, a faixa do meio é
      //    esquerda · frente · direita · trás, a base embaixo
      const net = document.createElement('div');
      net.className = 'ob-net';
      const SPOTS = [
        { fi: 2, r: 1, c: 2 },
        { fi: 1, r: 2, c: 1 },
        { fi: 4, r: 2, c: 2 },
        { fi: 0, r: 2, c: 3 },
        { fi: 5, r: 2, c: 4 },
        { fi: 3, r: 3, c: 2 },
      ];
      SPOTS.forEach(({ fi, r, c }) => {
        const cell = document.createElement('div');
        cell.className = 'ob-net-face';
        cell.dataset.face = String(fi);
        cell.style.gridRow = String(r);
        cell.style.gridColumn = String(c);
        cell.style.background = faceHex(fi);
        cell.style.color = S.palette.ink;
        cell.title = tl(FACE_KEYS[fi]);
        const k = S.faces[fi].icon;
        if (isIcon(k) && SHAPES[k]) cell.innerHTML = `<svg viewBox="0 0 40 40">${SHAPES[k].draw(40, 'currentColor', S.faces[fi].iconOrient === 'random' ? 'tl' : S.faces[fi].iconOrient || 'tl')}</svg>`;
        makeDraggable(cell, {
          face: fi,
          onTap: () => {
            if (!armedIcon) return;
            const k2 = armedIcon;
            armedIcon = null;
            placeIcon(fi, k2);
          },
        });
        net.appendChild(cell);
      });
      els.push(net);

      const hint = document.createElement('p');
      hint.className = 'ob-net-hint';
      hint.textContent = tl('netHint');
      els.push(hint);
      // tamanho do ícone em todos os lados (100% = o ícone cobre o lado e
      // encosta no do adesivo vizinho; menor = sobra a cor do adesivo em volta)
      els.push(
        createSlider({
          label: tl('iconScale'),
          min: 20,
          max: 100,
          step: 1,
          value: Math.round(Math.min(1, S.faces[0].iconScale) * 100),
          formatValue: pct,
          onChange: (v) => {
            S.faces = S.faces.map((fc) => ({ ...fc, iconScale: v / 100 }));
            update(true);
          },
        }).el
      );
      els.push(createButton({ label: tl('shuffleIcons'), onClick: shuffleSides }).el);
      return els;
    }

    // --- helpers de controle ---
    function slider(key, min, max, step, { fmt, structural = true, scale = 1, label } = {}) {
      const s = createSlider({
        label: label ?? tl(key),
        min,
        max,
        step,
        value: Math.round(S[key] * scale * 1000) / 1000,
        formatValue: fmt || ((v) => String(v)),
        onChange: (v) => {
          S[key] = v / scale;
          update(structural);
        },
      });
      sliders[key] = { ctl: s, scale };
      return s.el;
    }
    function toggle(key, structural = true) {
      return createToggleSwitch({
        label: tl(key === 'showLines' ? 'lines' : key),
        value: S[key],
        onChange: (v) => {
          S[key] = v;
          update(structural);
        },
      }).el;
    }
    function select(key, options, structural = true, onAfter) {
      const s = createSelect({
        label: tl(key),
        options,
        value: S[key],
        onChange: (v) => {
          S[key] = v;
          update(structural);
          onAfter?.(v);
        },
      });
      return s.el;
    }
    const pct = (v) => `${v}%`;
    const deg = (v) => `${v}°`;

    function selectedFaces() {
      return S.faceSel === 'all' ? FACE_KEYS.map((_, i) => i) : [FACE_KEYS.indexOf(S.faceSel)];
    }
    function faceValue(k) {
      return S.faces[selectedFaces()[0]][k];
    }
    function setFace(k, v) {
      selectedFaces().forEach((i) => {
        S.faces[i] = { ...S.faces[i], [k]: v };
      });
      update(true);
    }

    function buildSidebar() {
      const scrollTop = sidebar.scrollTop;
      syncPalette();
      destroyers.forEach((d) => d());
      destroyers = [];
      sidebar.innerHTML = '';

      // ---- presets ----
      const lang = getLang();
      const presetOpts = [
        { value: '', label: tl('presetChoose') },
        ...BUILTIN_PRESETS.map((p) => ({ value: 'b:' + p.id, label: tl('presetBuiltin') + ' · ' + (p.name[lang] || p.name.pt) })),
        ...savedPresets.map((p, i) => ({ value: 's:' + i, label: tl('presetMine') + ' · ' + p.name })),
      ];
      const presetEls = [
        createSelect({
          label: tl('presetPick'),
          options: presetOpts,
          value: presetOpts.some((o) => o.value === presetSel) ? presetSel : '',
          onChange: (v) => {
            presetSel = v;
            const pick = v.startsWith('b:')
              ? BUILTIN_PRESETS.find((p) => 'b:' + p.id === v)?.preset
              : v.startsWith('s:')
                ? savedPresets[Number(v.slice(2))]?.preset
                : null;
            if (pick && applyPreset(pick, S, patternState, { hasObj: engine.hasObj() })) {
              update(true);
              layout();
            }
            buildSidebar();
          },
        }).el,
      ];
      const presetActions = document.createElement('div');
      presetActions.className = 'mo-actions';
      const saveBtn = createButton({
        label: tl('savePreset'),
        onClick: () => {
          const base = tl('myPreset');
          let n = savedPresets.length + 1;
          while (savedPresets.some((p) => p.name === base + ' ' + n)) n++;
          savedPresets = [...savedPresets, { name: base + ' ' + n, preset: snapshot(S, patternState) }];
          storeSaved(savedPresets);
          presetSel = 's:' + (savedPresets.length - 1);
          showToast(tl('presetSaved'));
          buildSidebar();
        },
      });
      const linkBtn = createButton({
        label: tl('copyLink'),
        onClick: async () => {
          const url = location.origin + location.pathname + '#' + HASH_KEY + '=' + encodePreset(snapshot(S, patternState));
          try {
            await navigator.clipboard.writeText(url);
            showToast(tl('linkCopied'));
          } catch {
            showToast(tl('linkFail'), { kind: 'error' });
          }
        },
      });
      presetActions.append(saveBtn.el, linkBtn.el);
      if (presetSel.startsWith('s:')) {
        const delBtn = createButton({
          label: tl('deletePreset'),
          onClick: () => {
            savedPresets = savedPresets.filter((_, i) => 's:' + i !== presetSel);
            storeSaved(savedPresets);
            presetSel = '';
            buildSidebar();
          },
        });
        presetActions.append(delBtn.el);
      }
      presetEls.push(presetActions);
      sidebar.appendChild(createSection(tl('presets'), presetEls, { id: 'presets' }));

      // ---- objeto ----
      const fileInput = document.createElement('input');
      fileInput.type = 'file';
      fileInput.accept = '.obj,.stl';
      fileInput.hidden = true;
      fileInput.addEventListener('change', () => {
        const f = fileInput.files?.[0];
        if (f) loadObjFile(f);
        fileInput.value = '';
      });
      const importBtn = createButton({ label: tl('importObj'), onClick: () => fileInput.click() });
      const shapeOpts = ['rubik', 'cube', 'tower', 'sphere', 'torus', 'knot', 'capsule', 'cylinder']
        .map((v) => ({ value: v, label: tl(v) }))
        .concat(engine.hasObj() ? [{ value: 'obj', label: tl('obj') }] : []);
      const isRubik = S.shape === 'rubik';
      const isTiles = S.shape === 'cube' || S.shape === 'tower';
      const objEls = [select('shape', shapeOpts, true, () => buildSidebar()), importBtn.el, fileInput];
      if (isRubik) {
        // o tamanho muda quantos adesivos cada lado tem: refaz o painel (o
        // máximo de 'Adesivos com ícone' acompanha) depois de soltar
        objEls.push(slider('cubeN', MIN_N, MAX_N, 1, { fmt: (v) => `${v}×${v}×${v}` }));
        objEls[objEls.length - 1].addEventListener('change', () => buildSidebar());
        objEls.push(slider('explode', 0, 150, 1, { fmt: pct, scale: 100 }));
      }
      if (isTiles) objEls.push(slider('height', 0.4, 2.5, 0.05));
      if (S.shape === 'obj')
        objEls.push(
          select('modelUp', [
            { value: 'y', label: 'Y' },
            { value: 'z', label: 'Z' },
            { value: '-z', label: '-Z' },
            { value: 'x', label: 'X' },
          ])
        );
      if (!isRubik) objEls.push(slider('twist', -360, 360, 1, { fmt: deg }));
      objEls.push(slider('yaw', -180, 180, 1, { fmt: deg, structural: false }));
      sidebar.appendChild(createSection(tl('shape'), objEls, { id: 'shape' }));

      // ---- tema (o mesmo combo do Azulejo/Espelho, no patternState) ----
      function renderThemeDots(key) {
        const wrap = document.createElement('span');
        wrap.className = 'theme-combo-preview';
        themePreviewColorsFor(key, themes)
          .slice(0, 4)
          .forEach((color) => {
            const dot = document.createElement('span');
            dot.className = 'theme-combo-dot';
            dot.style.background = color;
            wrap.appendChild(dot);
          });
        return wrap;
      }
      const themeSelect = createIconSelect({
        label: t('themeLabel'),
        options: [
          ...(patternState.themeKey === 'custom' ? [{ value: 'custom', label: t('customThemeLabel'), renderIcon: () => renderThemeDots('custom') }] : []),
          ...themeKeys.map((key) => ({ value: key, label: t(`theme_${key}`), renderIcon: () => renderThemeDots(key) })),
        ],
        value: patternState.themeKey ?? themeKeys[0],
        onChange: (value) => {
          if (value === 'custom') return;
          applyTheme(value, themes);
          S.inkOverride = null;
          update(true);
          buildSidebar();
        },
      });
      destroyers.push(themeSelect.destroy);
      sidebar.appendChild(createSection(t('themeSectionTitle'), [themeSelect.el], { id: 'theme' }));

      // ---- lados: escolher até 6 ícones e arrastar cada um pro seu lado
      //      num cubo aberto (no cubo girando, esquerda/direita não existe) ----
      if (isRubik) sidebar.appendChild(createSection(tl('sides'), buildSidesEditor(), { id: 'sides' }));

      // ---- faces (por face no cubo; geral nas malhas) ----
      const faceEls = [];
      if (isRubik) {
        faceEls.push(
          createSelect({
            label: tl('face'),
            options: [{ value: 'all', label: tl('all') }, ...FACE_KEYS.map((k) => ({ value: k, label: tl(k) }))],
            value: S.faceSel,
            onChange: (v) => {
              S.faceSel = v;
              buildSidebar();
            },
          }).el,
          createSelect({
            label: tl('faceColor'),
            options: [
              { value: 'auto', label: tl('auto') },
              ...S.palette.colors.map((c, i) => ({ value: String(i), label: c })),
              { value: 'ink', label: tl('inkC') },
              { value: 'bg', label: tl('bgC') },
            ],
            value: String(faceValue('color') ?? 'auto'),
            onChange: (v) => setFace('color', /^\d+$/.test(v) ? Number(v) : v),
          }).el,
          createSelect({
            label: tl('finish'),
            options: [{ value: 'auto', label: tl('fAuto') }, ...FINISHES.map((k) => ({ value: k, label: tl('f' + k[0].toUpperCase() + k.slice(1)) }))],
            value: faceValue('finish') || 'auto',
            onChange: (v) => setFace('finish', v),
          }).el,
          slider('finishCells', 2, 10, 1, { structural: false })
        );
      }
      if (isTiles) {
        faceEls.push(
          createSelect({
            label: tl('face'),
            options: [{ value: 'all', label: tl('all') }, ...FACE_KEYS.map((k) => ({ value: k, label: tl(k) }))],
            value: S.faceSel,
            onChange: (v) => {
              S.faceSel = v;
              buildSidebar();
            },
          }).el,
          createSlider({
            label: tl('div'),
            min: 1,
            max: 28,
            step: 1,
            value: faceValue('div'),
            onChange: (v) => setFace('div', v),
          }).el
        );
      }
      if (!isRubik) {
        const iconSel = createIconSelect({
          label: tl('icon'),
          options: iconOptions(),
          value: faceValue('icon') || 'none',
          onChange: (v) => {
            selectedFaces().forEach((i) => setFaceIcon(i, v));
            update(true);
          },
        });
        destroyers.push(iconSel.destroy);
        faceEls.push(iconSel.el);
      }
      faceEls.push(
        createSelect({
          label: tl('iconOrient'),
          options: [
            { value: 'tl', label: '0°' },
            { value: 'tr', label: '90°' },
            { value: 'br', label: '180°' },
            { value: 'bl', label: '270°' },
            { value: 'random', label: tl('random') },
          ],
          value: faceValue('iconOrient'),
          onChange: (v) => setFace('iconOrient', v),
        }).el,
        // cubo mágico: número exato de adesivos com ícone em cada lado (0 a
        // N×N); nas outras formas o número de casas varia, então é proporção
        isRubik
          ? createSlider({
              label: tl('iconCount'),
              min: 0,
              max: S.cubeN * S.cubeN,
              step: 1,
              value: Math.round(faceValue('iconDensity') * S.cubeN * S.cubeN),
              formatValue: (v) => v + ' / ' + S.cubeN * S.cubeN,
              onChange: (v) => setFace('iconDensity', v / (S.cubeN * S.cubeN)),
            }).el
          : createSlider({
              label: tl('iconDensity'),
              min: 0,
              max: 100,
              step: 1,
              value: Math.round(faceValue('iconDensity') * 100),
              formatValue: pct,
              onChange: (v) => setFace('iconDensity', v / 100),
            }).el,
        // no cubo mágico o tamanho fica nos Lados (vale pra todos)
        ...(isRubik
          ? []
          : [
              createSlider({
                label: tl('iconScale'),
                min: 20,
                max: 120,
                step: 1,
                value: Math.round(faceValue('iconScale') * 100),
                formatValue: pct,
                onChange: (v) => setFace('iconScale', v / 100),
              }).el,
            ]),
        slider('iconStrength', 0, 100, 1, { fmt: pct, scale: 100, structural: false })
      );
      sidebar.appendChild(createSection(tl('faces'), faceEls, { id: 'faces' }));

      // ---- grade ----
      const gridEls = [
        slider('gap', 0, 50, 1, { fmt: pct, scale: 100 }),
        slider('depth', 2, 150, 1, { fmt: pct, scale: 100 }),
        toggle('showLines', false),
        slider('lineWeight', 0, 20, 0.5, { fmt: pct, scale: 100, structural: false }),
      ];
      if (isRubik)
        gridEls.push(
          slider('bodyGap', 0, 30, 1, { fmt: pct, scale: 100 }),
          createToggleSwitch({
            label: tl('rubikCore'),
            value: S.core,
            onChange: (v) => {
              S.core = v;
              update(true);
            },
          }).el
        );
      else if (isTiles) gridEls.push(toggle('core'));
      else gridEls.push(slider('meshDensity', 2, 30, 0.5, { label: tl('density') }));
      sidebar.appendChild(createSection(tl('grid'), gridEls, { id: 'grid' }));

      // ---- movimentos e desmontar (cubo mágico) ----
      if (isRubik) {
        sidebar.appendChild(
          createSection(
            tl('moves'),
            [
              select('rubikAlgo', ['random', 'checker', 'stripes', 'cross', 'spiral'].map((v) => ({ value: v, label: tl(v === 'random' ? 'randomAlg' : v) }))),
              slider('scramble', 0, 60, 1),
              slider('turnPartial', 0, 100, 1, { fmt: pct, scale: 100 }),
              toggle('turnAnim'),
              slider('turnSpeed', 0.2, 8, 0.1, { structural: false }),
              slider('seed', 1, 999, 1),
            ],
            { id: 'moves' }
          )
        );
        sidebar.appendChild(
          createSection(
            tl('takeApart'),
            [
              select('liftAlgo', [
                { value: 'random', label: tl('randomAlg') },
                { value: 'band', label: tl('band') },
                { value: 'peel', label: tl('peel') },
                { value: 'burst', label: tl('burst') },
              ]),
              slider('swapCount', 0, surfaceCount(S.cubeN), 1, { label: tl('liftCount') }),
              slider('swapLift', 1, 4, 1, { label: tl('liftSteps') }),
            ],
            { id: 'apart' }
          )
        );
      }

      // ---- fragmentação ----
      if (!isRubik) sidebar.appendChild(
        createSection(
          tl('frag'),
          [
            select('algorithm', [
              { value: 'band', label: tl('band') },
              { value: 'random', label: tl('randomAlg') },
              { value: 'peel', label: tl('peel') },
              { value: 'burst', label: tl('burst') },
              { value: 'wave', label: tl('wave') },
            ]),
            slider('swapCount', 0, 600, 1),
            slider('swapLift', 0, 4, 0.05),
            slider('swapSpin', 0, 180, 1, { fmt: deg }),
            slider('jitter', 0, 100, 1, { fmt: pct, scale: 100 }),
            toggle('holes'),
            slider('seed', 1, 999, 1),
          ],
          { id: 'frag' }
        )
      );

      // ---- cor ----
      // MESMOS controles de cor do Azulejo/Espelho, no patternState
      // compartilhado: a cor mexida aqui aparece nas outras abas e vice-versa
      const colorSw = createColorSwatches({
        label: t('paletteLabel'),
        colors: patternState.colors,
        onChange: (colors) => {
          patternState.colors = colors;
          customized();
          update(true);
        },
      });
      const rotateBtn = createButton({
        label: t('rotateColorsButton'),
        onClick: () => {
          patternState.colors = patternState.colors.map((e) => {
            const { h, s: sat, l } = hexToHsl(e.color);
            return { ...e, color: hslToHex(h + 30, sat, l) };
          });
          customized();
          update(true);
          buildSidebar();
        },
      });
      const colorInput = (labelKey, get, set) => {
        const row = document.createElement('div');
        row.className = 'control control-background-color';
        const lab = document.createElement('span');
        lab.className = 'control-label';
        lab.textContent = tl(labelKey);
        const input = document.createElement('input');
        input.type = 'color';
        input.className = 'background-color-input';
        input.value = get();
        input.addEventListener('input', () => {
          set(input.value);
          update(true);
        });
        row.append(lab, input);
        return row;
      };
      sidebar.appendChild(
        createSection(
          tl('color'),
          [
            colorSw.el,
            rotateBtn.el,
            ...(isRubik
              ? [
                  select('stickerMode', [
                    { value: 'face', label: tl('byFace') },
                    { value: 'ramp', label: tl('byRamp') },
                  ], true, () => buildSidebar()),
                ]
              : []),
            colorInput('bg', () => patternState.background || S.palette.bg, (v) => {
              patternState.background = v;
              customized();
            }),
            colorInput('ink', () => S.palette.ink, (v) => (S.inkOverride = v)),
            ...(S.inkOverride
              ? [createButton({ label: tl('inkAuto'), onClick: () => { S.inkOverride = null; update(true); buildSidebar(); } }).el]
              : []),
            ...(!isRubik || S.stickerMode === 'ramp'
              ? [
                  slider('gradPos', 0, 100, 1, { fmt: pct, scale: 100 }),
                  slider('gradWidth', 2, 100, 1, { fmt: pct, scale: 100 }),
                  slider('dither', 0, 100, 1, { fmt: pct, scale: 100 }),
                  slider('mix', 0, 60, 1, { fmt: pct, scale: 100 }),
                  ...(isRubik ? [] : [toggle('blocks')]),
                  toggle('invert'),
                ]
              : []),
            slider('light', 0, 100, 1, { fmt: pct, scale: 100 }),
          ],
          { id: 'colors' }
        )
      );

      // ---- gerar paleta a partir de 1 cor (o mesmo do Azulejo) ----
      const harmonyRow = document.createElement('div');
      harmonyRow.className = 'harmony-row';
      const harmonyInput = document.createElement('input');
      harmonyInput.type = 'color';
      harmonyInput.title = t('harmonyBaseColorLabel');
      harmonyInput.setAttribute('aria-label', t('harmonyBaseColorLabel'));
      harmonyInput.value = patternState.harmonyBaseColor;
      harmonyInput.addEventListener('input', () => (patternState.harmonyBaseColor = harmonyInput.value));
      const harmonyBtn = createButton({
        label: t('generateHarmonyButton'),
        onClick: () => {
          patternState.colors = generateHarmoniousPalette(patternState.harmonyBaseColor, patternState.harmonyCount);
          customized();
          update(true);
          buildSidebar();
        },
      });
      harmonyRow.append(harmonyInput, harmonyBtn.el);
      const harmonyCount = createSlider({
        label: t('harmonyCountLabel'),
        min: 1,
        max: 8,
        step: 1,
        value: patternState.harmonyCount,
        formatValue: (v) => `${v}`,
        onChange: (v) => (patternState.harmonyCount = v),
      });
      sidebar.appendChild(createSection(t('harmonySectionTitle'), [harmonyRow, harmonyCount.el], { id: 'harmony' }));

      // ---- formas ligadas (as do Azulejo): o que "Aleatório", "Usar ícones
      // do tema" e o fundo usam. Formas desenhadas à mão do Azulejo não
      // entram aqui (o atlas 3D só tem o catálogo), mas ficam guardadas lá.
      const catalog = Object.fromEntries(ICON_SHAPES.filter((k) => SHAPES[k]).map((k) => [k, SHAPES[k]]));
      const handDrawn = (patternState.shapesAllowed || []).filter((k) => !catalog[k]);
      const shapesGrid = createShapeToggleGrid({
        label: t('shapesSection'),
        shapes: catalog,
        value: (patternState.shapesAllowed || []).filter((k) => catalog[k]),
        onChange: (value) => {
          patternState.shapesAllowed = [...value, ...handDrawn];
          customized();
          update(true);
        },
      });
      sidebar.appendChild(createSection(t('shapesSection'), [shapesGrid.el], { id: 'shapes' }));

      // ---- câmera ----
      sidebar.appendChild(
        createSection(
          tl('camera'),
          [
            slider('az', -180, 180, 1, { fmt: deg, structural: false }),
            slider('el', -89, 89, 1, { fmt: deg, structural: false }),
            slider('fov', 10, 110, 1, { fmt: deg, structural: false }),
            slider('zoom', 40, 300, 1, { fmt: pct, scale: 100, structural: false }),
            slider('roll', -180, 180, 1, { fmt: deg, structural: false }),
            slider('offX', -100, 100, 1, { fmt: pct, scale: 100, structural: false }),
            slider('offY', -100, 100, 1, { fmt: pct, scale: 100, structural: false }),
          ],
          { id: 'camera' }
        )
      );

      // ---- pôster ----
      sidebar.appendChild(
        createSection(
          tl('poster'),
          [
            createSelect({
              label: tl('format'),
              options: FORMATS.map((f) => ({ value: f.value, label: f.caption })),
              value: S.format,
              onChange: (v) => {
                S.format = v;
                layout();
                update(false);
              },
            }).el,
            select(
              'mirror',
              [
                { value: 'none', label: tl('mNone') },
                { value: 'h', label: tl('mH') },
                { value: 'v', label: tl('mV') },
                { value: 'quad', label: tl('mQuad') },
                { value: 'kaleido', label: tl('mKaleido') },
              ],
              false
            ),
            select('bgMode', [
              { value: 'field', label: tl('field') },
              { value: 'solid', label: tl('solid') },
            ], false),
            select('bgColors', [
              { value: 'mono', label: tl('bgMono') },
              { value: 'theme', label: tl('bgTheme') },
            ], false),
            slider('bgCells', 2, 80, 1, { structural: false }),
            slider('bgScale', 20, 300, 1, { fmt: pct, scale: 100, structural: false }),
            slider('bgTurb', 0, 100, 1, { fmt: pct, scale: 100, structural: false }),
            slider('bgFade', 0, 95, 1, { fmt: pct, scale: 100, structural: false }),
            toggle('bgFull', false),
            toggle('bgMove', false),
            slider('bgSpeed', 0, 100, 1, { fmt: pct, scale: 100, structural: false }),
            slider('grain', 0, 100, 1, { fmt: pct, scale: 100, structural: false }),
            toggle('caption', false),
          ],
          { id: 'poster' }
        )
      );

      // ---- movimento + exportar ----
      let recBtn;
      recBtn = createButton({
        label: engine.isRecording() ? tl('stop') : tl('record'),
        variant: 'primary',
        onClick: async () => {
          if (engine.isRecording()) {
            const res = await engine.stopRecording();
            recBtn.el.querySelector('.control-button-label').textContent = tl('record');
            if (res?.blob) downloadBlob(res.blob, `kata-objeto.${res.mimeType.startsWith('video/mp4') ? 'mp4' : 'webm'}`);
          } else {
            engine.startRecording();
            recBtn.el.querySelector('.control-button-label').textContent = tl('stop');
          }
        },
      });
      const pngBtn = createButton({
        label: tl('png'),
        variant: 'primary',
        onClick: async () => {
          const blob = await engine.exportPNG(3000);
          if (blob) {
            downloadBlob(blob, `kata-objeto-${S.shape}-${patternState.themeKey || 'kata'}-${S.seed}.png`);
            flashExportSuccess(pngBtn.el);
          }
        },
      });
      const luckyBtn = createButton({ label: tl('lucky'), onClick: () => lucky() });
      const actions = document.createElement('div');
      actions.className = 'mo-actions';
      actions.append(luckyBtn.el, pngBtn.el, recBtn.el);
      sidebar.appendChild(
        createSection(
          tl('motion'),
          [slider('speed', -60, 60, 1, { fmt: (v) => `${v}°/s`, structural: false }), toggle('breathe', false), actions],
          { id: 'export' }
        )
      );

      sidebar.scrollTop = scrollTop;
    }

    // "Estou com sorte": sorteia uma composição de pôster dentro de faixas
    // que costumam funcionar (nada de câmera dentro do objeto etc.)
    function lucky() {
      const rng = createRng(randomSeed());
      const pick = (arr) => arr[Math.floor(rng() * arr.length)];
      const r = (a, b) => a + rng() * (b - a);
      applyTheme(rng() < 0.5 ? 'kata' : pick(themeKeys.filter((k) => k !== 'blank')), themes);
      S.inkOverride = null;
      if (S.shape !== 'obj') S.shape = rng() < 0.7 ? 'rubik' : pick(['cube', 'tower', 'sphere', 'torus', 'knot']);
      S.cubeN = pick([2, 3, 3, 3, 4, 5, 7]);
      S.rubikAlgo = pick(['random', 'random', 'checker', 'stripes', 'cross', 'spiral']);
      S.scramble = Math.round(r(4, 30));
      S.turnPartial = rng() < 0.5 ? 0 : r(0.15, 0.5);
      S.explode = rng() < 0.6 ? r(0, 0.1) : r(0.2, 0.8);
      S.swapCount = rng() < 0.5 ? 0 : Math.round(r(1, S.cubeN * 3));
      S.swapLift = Math.round(r(1, 3));
      S.stickerMode = rng() < 0.75 ? 'face' : 'ramp';
      S.faces = S.faces.map((f) => ({ ...f, div: Math.round(r(4, 14)) }));
      S.twist = rng() < 0.6 ? 0 : Math.round(r(-120, 120));
      S.algorithm = pick(['band', 'random', 'peel', 'burst']);
      S.gradPos = r(0.3, 0.7);
      S.gradWidth = r(0.1, 0.6);
      S.dither = r(0.1, 0.6);
      S.az = Math.round(r(-180, 180));
      S.el = Math.round(r(-60, 60));
      S.fov = Math.round(r(20, 60));
      S.zoom = r(0.85, 1.4);
      S.bgMode = rng() < 0.7 ? 'field' : 'solid';
      S.bgCells = Math.round(r(14, 48));
      S.bgFade = r(0.3, 0.75);
      S.seed = Math.floor(r(1, 999));
      update(true);
      buildSidebar();
    }

    async function loadObjFile(file) {
      try {
        S.modelUp = await engine.setModelFile(file);
        S.shape = 'obj';
        update(true);
        buildSidebar();
      } catch (err) {
        console.error(err);
        showToast(tl('objFail'), { kind: 'error' });
      }
    }

    // arrastar .obj direto no preview
    previewWrap.addEventListener('dragover', (e) => e.preventDefault());
    previewWrap.addEventListener('drop', (e) => {
      e.preventDefault();
      const f = [...(e.dataTransfer?.files || [])].find((x) => /\.(obj|stl)$/i.test(x.name));
      if (f) loadObjFile(f);
    });

    // arrastar no preview gira a câmera (az/el), igual orbitar
    let drag = null;
    previewWrap.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, az: S.az, el: S.el };
      previewWrap.setPointerCapture(e.pointerId);
    });
    previewWrap.addEventListener('pointermove', (e) => {
      if (!drag) return;
      S.az = ((((drag.az - (e.clientX - drag.x) * 0.4 + 180) % 360) + 360) % 360) - 180;
      S.el = Math.max(-89, Math.min(89, drag.el + (e.clientY - drag.y) * 0.4));
      if (sliders.az) sliders.az.ctl.value = Math.round(S.az);
      if (sliders.el) sliders.el.ctl.value = Math.round(S.el);
      update(false);
    });
    const endDrag = () => (drag = null);
    previewWrap.addEventListener('pointerup', endDrag);
    previewWrap.addEventListener('pointercancel', endDrag);

    buildSidebar();
    layout();
    update(true);
    engine.start();

    const onResize = () => layout();
    window.addEventListener('resize', onResize);
    cleanupResize = () => window.removeEventListener('resize', onResize);
    cleanupLang = onLangChange(() => {
      buildSidebar();
      update(false);
    });

    // atalho pra testes/automação: window.__kataObject
    window.__kataObject = { state: S, engine, update, buildSidebar, layout, loadModelFile: loadObjFile };
    cleanupCombos = () => destroyers.forEach((d) => d());
  },

  unmount() {
    cleanupLang?.();
    cleanupResize?.();
    cleanupCombos?.();
    cleanupLang = cleanupResize = cleanupCombos = null;
    engine?.dispose();
    engine = null;
  },
};

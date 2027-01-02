// Presets da aba Objeto.
//
// Um preset é { v, state, pattern }:
// - state: os controles da aba (objectState), sem os derivados (palette);
// - pattern: o que vem do estado compartilhado com as outras abas (tema,
//   fundo, cores, formas ligadas). Sem shapesAllowed, mantém as formas atuais.
//
// BUILTIN_PRESETS vêm com a plataforma. Os do usuário ficam no localStorage
// (STORAGE_KEY), e qualquer um vira link: #object=<base64url do JSON>.

import { FINISH_RANGES } from '../../core/finish.js';
import { PRESETS } from '../../core/palette.js';
import { SHAPES } from '../grid-icons/shapes.js';
import { decodeState } from '../../core/share.js';
import { GROW_TOURS } from './growPlan.js';
import { INK_RANGES, INK_INTS, INK_ENUMS, INK_KINDS, canTravel } from './inkState.js';

const INK_VIEW = {
  marks: { az: 0, el: 0, fov: 30, camMove: 'journey', inkTour: 'tilt' },
  hatch: { az: 0, el: 0, fov: 30, camMove: 'none', inkTour: 'tilt' },
  figures: { az: 0, el: 8, fov: 34, camMove: 'journey', inkTour: 'around' },
  pipes: { az: 0, el: 0, fov: 55, light: 0.75, camMove: 'none', inkTour: 'around' },
};
import { MIN_N, MAX_N, FACE_KEYS } from './rubik.js';

export const STORAGE_KEY = 'kata-object-presets';
export const HASH_KEY = 'object';

const KATA_PATTERN = {
  themeKey: 'kata',
  background: '#0a0a0a',
  colors: [
    { color: '#ea4530', weight: 3 },
    { color: '#f1eec0', weight: 3 },
    { color: '#3aa1d8', weight: 2 },
  ],
};

const TRI = { color: 'auto', finish: 'solid', icon: 'triangle', iconOrient: 'tl', iconScale: 1.2, iconDensity: 0.92 };

// um lado: ícone + ajustes (o resto é o padrão de um lado)
const side = (icon, extra = {}) => ({ div: 9, color: 'auto', finish: 'solid', icon, iconOrient: 'tl', iconScale: 1, iconDensity: 1, ...extra });
const TROPICAL_PATTERN = {
  themeKey: 'tropical',
  background: '#0b3d2e',
  colors: [
    { color: '#ff6b6b', weight: 3 },
    { color: '#ffd166', weight: 3 },
    { color: '#06d6a0', weight: 2 },
    { color: '#f2f2f2', weight: 1 },
  ],
};

const PLAIN = Array.from({ length: 6 }, () => side('none'));

// Presets que vêm com o Kata. Cada um diz só o que muda em relação ao
// Padrão (escolher um preset parte do Padrão; ver index.js). A ideia é
// mostrar o alcance da aba: silhuetas, torre, peças soltas, sem fundo.
export const BUILTIN_PRESETS = [
  {
    id: 'totem',
    name: { pt: 'Bandeirolas', en: 'Bunting' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: {
        shape: 'rubik',
        cubeN: 5,
        cubeH: 5,
        apart: true,
        grainOn: true,
        grain: 0.6,
        explode: 0.0579,
        rubikAlgo: 'spiral',
        scramble: 16,
        turnPartial: 0.1625,
        liftAlgo: 'random',
        stickerMode: 'ramp',
        faces: [8, 8, 8, 12, 12, 9].map((div) => ({ div, ...TRI })),
        depth: 0.42,
        swapCount: 2,
        swapLift: 3,
        gradPos: 0.4901,
        gradWidth: 0.1583,
        dither: 0.1225,
        bgCells: 44,
        bgFade: 0.71,
        bgSpeed: 0.15,
        mirror: 'h',
        az: 66.61,
        el: 2.97,
        fov: 33,
        zoom: 1.75,
        yaw: -109,
        speed: 0,
        format: 'square',
        seed: 91,
      },
    },
  },
  {
    id: 'egg',
    name: { pt: 'Ovo', en: 'Egg' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: {
        shape: 'rubik',
        silhouette: 'sphere',
        cubeN: 3,
        cubeH: 5,
        rubikAlgo: 'random',
        scramble: 20,
        seed: 23,
        az: 30,
        el: 14,
        zoom: 0.85,
        bgCells: 6,
        bgFade: 0.35,
        format: 'portrait',
        faces: [side('disc'), side('triangle'), side('quarterCircle'), side('diamond'), side('hourglass'), side('cross')],
      },
    },
  },
  {
    id: 'apart',
    name: { pt: 'Desmontado', en: 'Taken apart' },
    preset: {
      v: 1,
      pattern: { ...KATA_PATTERN, themeKey: 'custom', background: '#3aa1d8' },
      state: {
        shape: 'rubik',
        cubeN: 4,
        cubeH: 4,
        apart: true,
        liftAlgo: 'burst',
        swapCount: 14,
        swapLift: 2,
        turnAnim: false,
        scramble: 10,
        seed: 41,
        az: 40,
        el: 30,
        zoom: 1.3,
        speed: 8,
        bgMode: 'solid',
        format: 'square',
        faces: [side('triangle'), side('triangle'), side('disc', { iconDensity: 0.5 }), side('quarterCircle'), side('triangle'), side('quarterCircle')],
      },
    },
  },
  {
    id: 'column',
    name: { pt: 'Coluna', en: 'Column' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: {
        shape: 'rubik',
        silhouette: 'cylinder',
        cubeN: 3,
        cubeH: 7,
        stickerMode: 'ramp',
        gradPos: 0.5,
        gradWidth: 0.9,
        dither: 0.2,
        rubikAlgo: 'stripes',
        scramble: 12,
        seed: 5,
        az: 25,
        el: 6,
        zoom: 1.55,
        bgCells: 8,
        bgFade: 0.6,
        format: 'story',
        faces: [
          side('triangle', { iconOrient: 'random' }),
          side('triangle', { iconOrient: 'random' }),
          side('none'),
          side('none'),
          side('triangle', { iconOrient: 'random' }),
          side('triangle', { iconOrient: 'random' }),
        ],
      },
    },
  },
  {
    id: 'cutout',
    name: { pt: 'Recorte (sem fundo)', en: 'Cutout (no background)' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: {
        shape: 'rubik',
        silhouette: 'capsule',
        cubeN: 3,
        cubeH: 4,
        gapOn: true,
        gap: 0.12,
        depth: 0.5,
        rubikAlgo: 'cross',
        scramble: 8,
        seed: 12,
        az: 35,
        el: 20,
        zoom: 0.9,
        bgMode: 'none',
        format: 'square',
        faces: [side('diamond'), side('disc'), side('cross'), side('hourglass'), side('triangle'), side('quarterCircle')],
      },
    },
  },
  {
    id: 'fans',
    name: { pt: 'Leques', en: 'Fans' },
    preset: {
      v: 1,
      pattern: TROPICAL_PATTERN,
      state: {
        shape: 'rubik',
        cubeN: 7,
        cubeH: 7,
        rubikAlgo: 'checker',
        scramble: 30,
        seed: 77,
        turnSpeed: 2.5,
        az: 45,
        el: 35,
        zoom: 1.45,
        light: 0.25,
        bgMode: 'solid',
        format: 'square',
        faces: Array.from({ length: 6 }, () => side('quarterCircle', { iconOrient: 'random' })),
      },
    },
  },
  // foto no cubo e parede de cubos (com as imagens do Kata, sem arquivo)
  {
    id: 'picture-puzzle',
    name: { pt: 'Quebra-cabeça', en: 'Picture puzzle' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', cubeN: 5, cubeH: 5, puzzle: 'cube', faces: PLAIN, photoOn: true, photoMode: 'whole', photoSides: 'each', photoArt: 0, scramble: 9, seed: 12, turnSpeed: 1.5, speed: 0, az: 33, el: 24, zoom: 1.1, light: 0.25, bgMode: 'solid', bgMove: false, format: 'square' },
    },
  },
  {
    id: 'shape-cat',
    name: { pt: 'Gato em formas', en: 'Cat in shapes' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', cubeN: 12, cubeH: 12, puzzle: 'cube', faces: PLAIN, photoOn: true, photoMode: 'shapes', photoSides: 'same', photoArt: 5, scramble: 6, seed: 31, turnSpeed: 1.5, speed: 0, az: 28, el: 20, zoom: 1.15, light: 0.25, bgMode: 'solid', bgMove: false, format: 'square' },
    },
  },
  {
    id: 'mural',
    name: { pt: 'Mural', en: 'Mural' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', puzzle: 'mosaic', faces: PLAIN, mosaicN: 14, mosaicPic: 'photo', photoMode: 'shapes', photoArt: 0, wallView: 'front', wallFill: true, wallOrder: 'wave', scramble: 10, seed: 3, turnSpeed: 1.5, speed: 0, az: 0, el: 0, zoom: 1, light: 0.25, bgMode: 'solid', bgMove: false, format: 'square' },
    },
  },
  {
    id: 'staircase',
    name: { pt: 'Escadaria', en: 'Staircase' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', puzzle: 'mosaic', faces: PLAIN, mosaicN: 6, mosaicPic: 'pattern', wallView: 'iso', wallFill: true, wallOrder: 'wave', scramble: 10, seed: 8, turnSpeed: 1.5, speed: 0, az: 45, el: 35.264, zoom: 1, light: 0.6, bgMode: 'solid', bgMove: false, format: 'portrait' },
    },
  },
  {
    id: 'cube-sign',
    name: { pt: 'Letreiro', en: 'Sign' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', puzzle: 'mosaic', faces: PLAIN, mosaicN: 11, mosaicPic: 'text', mosaicText: 'KA TA', wallView: 'front', wallFill: true, wallOrder: 'wave', scramble: 8, seed: 5, turnSpeed: 1.5, speed: 0, az: 0, el: 0, zoom: 1, light: 0.4, bgMode: 'solid', bgMove: false, format: 'square' },
    },
  },
  // efeitos de imagem (post.js)
  {
    id: 'ink-echo',
    name: { pt: 'Carimbo', en: 'Stamp' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', cubeN: 3, puzzle: 'cube', faces: Array.from({ length: 6 }, (_, i) => side(['triangle', 'quarterCircle', 'disc'][i % 3])), bgMode: 'solid', outlineOn: true, outlineW: 10, outlineColor: 'c1', echoOn: true, echoN: 4, echoShift: 0.55, az: 32, el: 24, zoom: 0.95 },
    },
  },
  {
    id: 'shape-screen',
    name: { pt: 'Halftone', en: 'Halftone' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', silhouette: 'sphere', faces: Array.from({ length: 6 }, () => side('disc', { iconOrient: 'random', iconScale: 0.6 })), dotOn: true, dotCells: 72, dotMode: 'tone', dotMix: true, bgMode: 'solid', zoom: 1, format: 'square' },
    },
  },
  {
    id: 'floor-mirror',
    name: { pt: 'Chão espelhado', en: 'Mirror floor' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', puzzle: 'pyramid', faces: Array.from({ length: 6 }, () => side('triangle')), bgMode: 'solid', reflectOn: true, reflectAmt: 1, reflectStripes: true, outlineOn: true, outlineW: 5, outlineColor: 'c1', offY: 0.2, zoom: 1.05, el: 12 },
    },
  },
  {
    id: 'xray-glow',
    name: { pt: 'Planta', en: 'Blueprint' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', cubeN: 4, cubeH: 4, faces: Array.from({ length: 6 }, () => side('diamond')), xray: true, spring: true, springAmount: 0.6, bgMode: 'solid', echoOn: true, echoN: 2, echoShift: 0.2, zoom: 1.35, format: 'square' },
    },
  },
  // chapado, vários, fundo de cubos e câmera andando
  {
    id: 'flat-poster',
    name: { pt: 'Serigrafia', en: 'Screen print' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', cubeN: 6, cubeH: 6, silhouette: 'sphere', faces: Array.from({ length: 6 }, (_, i) => side(['triangle', 'disc'][i % 2])), flatOn: true, flatMode: 'light', flatLine: true, flatLineW: 5, bgMode: 'solid', zoom: 1.15, format: 'square' },
    },
  },
  {
    id: 'many-ring',
    name: { pt: 'Roda', en: 'Wheel' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', cubeN: 3, puzzle: 'cube', faces: Array.from({ length: 6 }, (_, i) => side(['quarterCircle', 'triangle', 'disc'][i % 3])), manyN: 7, manyLayout: 'ring', manySpread: 51, speed: 20, bgMode: 'solid', format: 'square' },
    },
  },
  {
    id: 'cube-wall',
    name: { pt: 'Avesso', en: 'Inside out' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', cubeN: 3, puzzle: 'cube', faces: Array.from({ length: 6 }, () => side('triangle', { iconOrient: 'random' })), bgMode: 'cubes', bgCubes: 9, bgCubeShapes: false, bgMove: true, bgSpeed: 0.15, outlineOn: true, outlineW: 8, outlineColor: 'ink', zoom: 0.9, format: 'portrait' },
    },
  },
  {
    id: 'vertigo',
    name: { pt: 'Vertigem', en: 'Vertigo' },
    preset: {
      v: 1,
      pattern: KATA_PATTERN,
      state: { shape: 'rubik', cubeN: 5, cubeH: 5, puzzle: 'cube', faces: Array.from({ length: 6 }, (_, i) => side(['diamond', 'quarterCircle'][i % 2])), camMove: 'vertigo', fov: 28, speed: 0, burstOn: true, bgMode: 'field', bgCells: 6, format: 'square' },
    },
  },
  // estrutura que cresce: cada uma com outra paleta e outro caminho de câmera
  ...[
    ['grow-inside', 'kata', 'Por dentro', 'Fly through', { zoom: 1.7, growLine: 3, growCycle: false }],
    ['grow-climb', 'brinquedo', 'Subida', 'Climb', { zoom: 1.5, growLine: 3, growTour: 'climb', growDur: 30, growSpin: true, growN: 90, growBig: 34, growSheets: 4, seed: 12 }],
    ['grow-circuit', 'jacquard', 'Circuito', 'Circuit', { growTour: 'around', zoom: 1.7, growDur: 20, growN: 260, growTilesOn: false, growLine: 3.5, growCycle: false, growTurn: 0.85, growSpread: 0.7, growFog: 0.75, seed: 5 }],
    ['grow-walls', 'gel', 'Paredes de placas', 'Plate walls', { zoom: 1.5, growLine: 3, growCycle: false, growTour: 'layers', growDur: 28, growN: 60, growBig: 40, growSheets: 18, growTiles: 0.3, growPulse: false, growFog: 0.7, seed: 8 }],
    ['grow-plan', 'risografia', 'Vista de cima', 'Top view', { camMove: 'none', az: 0, el: 89, fov: 14, zoom: 1.4, growCycle: false, growSpin: true, growDur: 16, growTall: 0.2, growSpread: 0.8, growN: 130, growBig: 40, growSheets: 6, growFog: 0.35, seed: 21 }],
    ['grow-bloom', 'ameixa', 'Placas grandes', 'Large plates', { zoom: 1.7, growLine: 3, growCycle: false, growTour: 'around', growDur: 24, growShape: 'quarterCircle', growN: 80, growBig: 60, growSheets: 0, growTiles: 0.2, growTall: 0.4, growSpread: 0.6, growSpin: true, growPulse: false, seed: 3 }],
  ].map(([id, theme, pt, en, state]) => ({
    id, name: { pt, en },
    preset: {
      v: 1,
      pattern: { themeKey: theme, background: PRESETS[theme].background, colors: PRESETS[theme].colors.map((c) => ({ color: c.color, weight: c.weight ?? 1 })) },
      state: { shape: 'grow', az: 32, el: 20, zoom: 1, fov: 32, light: 0.4, speed: 0, bgMode: 'solid', camMove: 'journey', ...state },
    },
  })),
  // símbolos, hachuras, figuras e canos: cada um com outra paleta
  ...[
    ['marks-split', 'marks', 'risografia', 'Grade que divide', 'Split grid', { camMove: 'none', markDepth: 4, markUneven: 0.2, markLift: 0, seed: 4 }],
    ['marks-wave', 'marks', 'kata', 'Onda em camadas', 'Layered wave', { markLayout: 'grid', markN: 26, markUneven: 0, markField: 0.85, markWave: 0.9, markRelief: 0.4, markLift: 1.3, markLayers: 3, markDraw: 'mix', markWeight: 1.3, markGaps: 0.12, inkDur: 18, seed: 9 }],
    ['marks-shapes', 'marks', 'gel', 'Vira forma', 'Form shapes', { camMove: 'none', markLayout: 'shape', markN: 34, markUneven: 0, markForms: 3, markLayers: 3, markDraw: 'mix', markWeight: 1.7, markSize: 1.1, markMorph: 3, markLift: 0, inkDur: 18, seed: 12 }],
    ['marks-mixed', 'marks', 'ameixa', 'Tamanhos misturados', 'Mixed sizes', { camMove: 'none', markLayout: 'grid', markN: 18, markUneven: 0.75, markGaps: 0.2, markLift: 0, markDraw: 'flower', inkDur: 20, seed: 7 }],
    ['marks-drops', 'marks', 'fachada', 'Gotas', 'Drops', { camMove: 'none', markDraw: 'drops', markFill: 'solid', markDepth: 3, markUneven: 0.4, markLayers: 2, markMorph: 6, markLift: 0, seed: 3 }],
    ['marks-zoom', 'marks', 'brinquedo', 'De perto', 'Close up', { inkTour: 'close', markDepth: 5, markUneven: 0.5, markDraw: 'star', inkDur: 26, seed: 21 }],
    ['hatch-paper', 'hatch', 'risografia', 'Papel', 'Paper', { seed: 2 }],
    ['hatch-depth', 'hatch', 'kata', 'Folhas separadas', 'Separate sheets', { camMove: 'journey', hatchFrame: false, hatchLift: 1.1, hatchN: 14, hatchGap: 0.6, seed: 6 }],
    ['hatch-bars', 'hatch', 'jacquard', 'Faixas', 'Bars', { hatchShape: 'bars', hatchN: 26, hatchGap: 0.32, hatchGuides: 0.2, seed: 11 }],
    ['hatch-dots', 'hatch', 'gel', 'Círculos', 'Circles', { hatchShape: 'circles', hatchFill: 'dots', hatchN: 15, hatchGap: 0.7, hatchGuides: 0, seed: 5 }],
    ['fig-rose', 'figures', 'risografia', 'Rosa e borboletas', 'Rose and butterflies', { inkDur: 24, figN: 6500 }],
    ['fig-sea', 'figures', 'gel', 'Peixe e cardume', 'Fish and school', { figList: 'fish,school', inkDur: 24, figN: 7000, figSize: 0.95, seed: 5 }],
    ['fig-run', 'figures', 'terracota', 'Corrida na grade', 'Runner on a grid', { figList: 'runner,fish,butterfly', figSnap: true, figCell: 0.42, figSize: 1.15, figWeight: 1.5, figBand: true, inkDur: 24, figN: 7000, camMove: 'none', az: 12, el: 6, seed: 8 }],
    ['fig-bug', 'figures', 'kata', 'Joaninha', 'Ladybug', { figList: 'ladybug,butterflies', figMarks: 'icon', figSize: 1.5, inkDur: 22, figN: 5000, camMove: 'none', az: -24, el: 14, seed: 2 }],
    ['fig-planet', 'figures', 'brinquedo', 'Planeta e nó', 'Planet and knot', { figList: 'globe,knot', figMarks: 'dots', figSize: 1.1, figDust: 0.6, inkDur: 20, figN: 9000, seed: 4 }],
    ['pipes-2000', 'pipes', 'kata', 'Canos dos anos 2000', '2000s pipes', { seed: 7 }],
    ['pipes-dither', 'pipes', 'jacquard', 'Canos em dither', 'Dithered pipes', { pipeLook: 'dots', pipeThick: 0.8, pipeGrid: 12, seed: 3 }],
    ['pipes-square', 'pipes', 'brinquedo', 'Quadrados', 'Square pipes', { pipeSquare: true, pipeJoint: 'plain', pipeLook: 'flat', pipeThick: 0.72, pipeEnd: 'retract', camMove: 'journey', inkTour: 'tilt', pipeGrid: 13, pipeDeep: 0.9, seed: 14 }],
    ['pipes-inside', 'pipes', 'gel', 'Volta completa', 'Full circle', { pipeLook: 'stripes', camMove: 'journey', inkTour: 'around', pipeDeep: 1, pipeThick: 0.6, inkDur: 26, seed: 22 }],
  ].map(([id, shape, theme, pt, en, state]) => ({
    id, name: { pt, en },
    preset: {
      v: 1,
      pattern: { themeKey: theme, background: PRESETS[theme].background, colors: PRESETS[theme].colors.map((c) => ({ color: c.color, weight: c.weight ?? 1 })) },
      state: { shape, bgMode: 'solid', speed: 0, zoom: 1, ...INK_VIEW[shape], ...state },
    },
  })),
  // scans: a sala de exemplo (ou o scan que a pessoa abriu) em vários jeitos
  ...[
    ['scan-points', 'Scan em pontos', 'Scan in points', { scanLook: 'points', scanN: 90, scanSize: 1.05, scanVary: 0.5, scanSweep: true }],
    ['scan-dither', 'Scan em dither', 'Dithered scan', { scanLook: 'skin', scanCell: 4, scanContrast: 1.25, scanDither: 1 }],
    ['scan-blocks', 'Scan em blocos', 'Voxel scan', { scanLook: 'blocks', scanRes: 44, scanShape: 'none', scanSize: 0.92, scanVary: 0, scanDither: 0.15, light: 0.9 }],
    ['scan-stamps', 'Blocos com formas', 'Stamped voxels', { scanLook: 'blocks', scanRes: 15, scanShape: 'random', scanSize: 1, scanVary: 0, scanDither: 0.1 }],
    ['scan-tiles', 'Scan de ladrilhos', 'Tiled scan', { scanLook: 'tiles', scanN: 5, scanShape: 'random', scanSize: 1.25, scanVary: 0.5, scanDither: 0.3 }],
    ['scan-slices', 'Scan em fatias', 'Sliced scan', { scanLook: 'points', scanN: 150, scanSize: 0.75, scanSliceOn: true, scanSlices: 34, scanColor: 'height', scanDither: 0.5, scanWaveOn: true, scanWave: 0.45 }],
    ['scan-dust', 'Desmanchando', 'Falling apart', { scanLook: 'points', scanN: 120, scanSize: 0.9, scanShape: 'random', scanVary: 1.4, scanScatter: 0.9 }],
  ].map(([id, pt, en, state]) => ({ id, name: { pt, en }, preset: { v: 1, pattern: KATA_PATTERN, state: { shape: 'scan', az: 45, el: 30, zoom: 1.16, offY: 0.09, bgMode: 'solid', speed: 0, light: 0.6, scanShape: 'disc', scanDither: 0.6, ...state } } })),
];

// campos que não entram num preset: derivados ou que dependem de arquivo;
// mexer à mão é modo da sessão (link não abre congelado)
const SKIP = new Set(['palette', 'handOn']);

// limites dos números que viram laço por quadro (mesmos do painel): link
// mexido com 1e9 travaria a aba
const RANGES = {
  ...FINISH_RANGES,
  height: [0.1, 4],
  springAmount: [0.1, 1.5],
  echoShift: [0, 1],
  reflectAmt: [0.05, 1],
  manySpread: [0, 180],
  bodyGap: [0, 1.5],
  turnPartial: [0, 1],
  turnSpeed: [0.1, 6],
  gap: [0, 0.5],
  depth: [0, 1.5],
  lineWeight: [0, 0.2],
  twist: [-360, 360],
  swapLift: [0, 4],
  swapSpin: [0, 180],
  jitter: [0, 1],
  gradPos: [0, 1],
  gradWidth: [0, 1],
  dither: [0, 1],
  mix: [0, 0.6],
  light: [0, 1],
  iconStrength: [0, 1],
  bgScale: [0.2, 3],
  bgTurb: [0, 1],
  bgFade: [0, 0.95],
  bgSpeed: [0, 2],
  grain: [0, 1],
  az: [-180, 180],
  el: [-89, 89],
  roll: [-180, 180],
  yaw: [-180, 180],
  offX: [-1, 1],
  offY: [-1, 1],
  speed: [-60, 60],
  mosaicShape: [0, 1e6],
  seed: [0, 1e9],
  scanN: [1, 200],
  scanSize: [0.2, 5],
  scanVary: [0, 2],
  scanRes: [8, 90],
  scanCell: [1, 14],
  scanContrast: [0.2, 3],
  scanDither: [0, 1],
  scanLow: [0, 1],
  scanHigh: [0, 1],
  scanSlices: [3, 120],
  scanScatter: [0, 2],
  scanWave: [0.05, 2],
  scanPace: [0.2, 4],
  growN: [0, 400],
  growTurn: [0, 1],
  growTall: [0.05, 2],
  growSpread: [0.05, 2],
  growLine: [0.2, 12],
  growTiles: [0.05, 1],
  growSize: [0.3, 1.8],
  growBig: [0, 60],
  growSheets: [0, 24],
  growFog: [0, 1],
  growCut: [0, 1],
  growDur: [8, 60],
  growAt: [0, 1],
  ...INK_RANGES,
  cubeN: [MIN_N, MAX_N],
  cubeH: [MIN_N, MAX_N],
  scramble: [0, 60],
  impSize: [3, 9],
  mosaicN: [2, 20],
  photoArt: [0, 1e6],
  photoZoom: [1, 4],
  photoX: [-1, 1],
  photoY: [-1, 1],
  fractalN: [2, 3],
  finishCells: [2, 10],
  manyN: [1, 12],
  swapCount: [0, 600],
  echoN: [2, 6],
  dotCells: [24, 220],
  bgCells: [2, 80],
  bgCubes: [4, 40],
  meshDensity: [2, 30],
  outlineW: [1, 24],
  flatLineW: [1, 10],
  explode: [0, 5],
  zoom: [0.4, 3],
  fov: [10, 110],
};

// contagens: número quebrado num link desalinhava as peças
const INTS = new Set(['cubeN', 'cubeH', 'scramble', 'impSize', 'mosaicN', 'mosaicShape', 'photoArt', 'fractalN', 'finishCells', 'manyN', 'echoN', 'swapCount', 'seed', 'growN', 'growBig', 'growSheets', 'growDur', ...INK_INTS]);

// opções conhecidas de cada seletor (as do painel e as de presets antigos)
const ENUMS = {
  shape: ['rubik', 'grow', ...INK_KINDS, 'obj', 'scan', 'cube', 'tower', 'sphere', 'capsule', 'cylinder', 'torus', 'knot'],
  silhouette: ['cube', 'round', 'sphere', 'cylinder', 'capsule', 'ball'],
  puzzle: ['cube', 'skewb', 'pyramid', 'impossible', 'mosaic'],
  impVariant: ['triangle', 'bars', 'hexagon', 'star', 'stairs', 'cube'],
  mosaicPic: ['one', 'pattern', 'photo', 'text'],
  wallView: ['front', 'iso'],
  wallOrder: ['together', 'wave', 'shuffle'],
  photoMode: ['whole', 'shapes'],
  photoSides: ['same', 'each'],
  photoSrc: ['kata', 'mine'],
  outlineColor: ['ink', 'c0', 'c1', 'c2'],
  echoLag: ['short', 'long'],
  dotMode: ['color', 'size'],
  reflectTint: ['real', 'color'],
  flatMode: ['color', 'light'],
  manyLayout: ['grid', 'ring', 'row'],
  camMove: ['none', 'vertigo', 'orbit', 'dive', 'roll', 'journey'],
  growStyle: ['mix', 'solid', 'outline', 'double'],
  growTour: GROW_TOURS,
  ...INK_ENUMS,
  rubikAlgo: ['random', 'checker', 'stripes', 'cross', 'spiral'],
  liftAlgo: ['random', 'band', 'peel', 'burst'],
  algorithm: ['band', 'random', 'peel', 'burst', 'wave'],
  stickerMode: ['face', 'ramp'],
  modelUp: ['y', 'z', '-z', 'x', '-y'],
  scanLook: ['skin', 'points', 'tiles', 'blocks'],
  scanColor: ['photo', 'real', 'height', 'light'],
  faceSel: ['all', ...FACE_KEYS],
  bgMode: ['field', 'cubes', 'solid', 'none'],
  bgColors: ['mono', 'theme'],
  mirror: ['none', 'h', 'v', 'quad', 'kaleido'],
  format: ['fill', 'square', 'portrait', 'poster', 'story', 'landscape'],
};
const FACE_ENUMS = {
  finish: ['auto', 'solid', 'dots', 'stripes', 'checker', 'pore'],
  iconOrient: ['tl', 'tr', 'br', 'bl', 'random'],
};
const FACE_RANGES = { div: [1, 40], iconScale: [0.2, 1.2], iconDensity: [0, 1] };
const clampTo = (r, v) => Math.min(r[1], Math.max(r[0], v));

// cor só em hex: o fundo e as cores vão parar em SVG montado como texto
const HEX = /^#[0-9a-f]{3,8}$/i;
const isHex = (c) => typeof c === 'string' && HEX.test(c);
const okIcon = (k) => k === 'none' || k === 'random' || (typeof k === 'string' && Object.hasOwn(SHAPES, k));

// cor de um lado: auto, tinta, fundo, índice do tema ou hex
const okFaceColor = (c) => c === 'auto' || c === 'ink' || c === 'bg' || (Number.isInteger(c) && c >= 0 && c < 64) || isHex(c);
// lados vindos de fora: 6 objetos, ícone e cor conhecidos
function cleanFaces(v, cur) {
  if (!Array.isArray(v) || v.length !== 6) return null;
  return v.map((f, i) => {
    const base = cur[i] || cur[0] || {};
    if (!f || typeof f !== 'object' || Array.isArray(f)) return { ...base };
    const out = { ...base };
    for (const [k, x] of Object.entries(f)) {
      if (k === 'color') {
        if (okFaceColor(x)) out.color = x;
        continue;
      }
      if (k in base && typeof x !== typeof base[k]) continue;
      if (typeof x === 'number' && !Number.isFinite(x)) continue;
      if (typeof x === 'object' && x !== null) continue;
      if (FACE_ENUMS[k] && !FACE_ENUMS[k].includes(x)) continue;
      out[k] = FACE_RANGES[k] && typeof x === 'number' ? clampTo(FACE_RANGES[k], x) : x;
    }
    if (!okIcon(out.icon)) out.icon = 'none';
    return out;
  });
}

export function snapshot(objectState, patternState) {
  const state = {};
  for (const [k, v] of Object.entries(objectState)) {
    if (SKIP.has(k)) continue;
    state[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
  }
  return {
    v: 1,
    state,
    pattern: {
      themeKey: patternState.themeKey,
      background: patternState.background,
      colors: JSON.parse(JSON.stringify(patternState.colors || [])),
      shapesAllowed: [...(patternState.shapesAllowed || [])],
    },
  };
}

// aplica só chaves que o estado conhece (preset antigo ou link mexido não
// cria campo novo nem quebra nada); modelo .obj não vem junto: vira cubo
export function applyPreset(preset, objectState, patternState, { hasObj = false } = {}) {
  if (!preset || typeof preset !== 'object' || !preset.state) return false;
  for (let [k, v] of Object.entries(preset.state)) {
    if (!Object.hasOwn(objectState, k) || SKIP.has(k)) continue;
    const cur = objectState[k];
    if (v === null) {
      // tinta à mão aceita null (= sem tinta própria), mesmo se agora tem uma
      if (cur === null || k === 'inkOverride') objectState[k] = null;
      continue;
    }
    if (cur !== null && typeof v !== typeof cur) continue;
    if (cur !== null && Array.isArray(v) !== Array.isArray(cur)) continue;
    if (k === 'faces') {
      const faces = cleanFaces(v, cur);
      if (faces) objectState.faces = faces;
      continue;
    }
    if (typeof v === 'number') {
      if (!Number.isFinite(v)) continue;
      const r = RANGES[k];
      if (r) v = clampTo(r, v);
      if (INTS.has(k)) v = Math.round(v);
    }
    if (ENUMS[k] && !ENUMS[k].includes(v)) continue;
    if (k === 'mosaicText') v = v.slice(0, 60);
    if (k === 'figList') v = v.replace(/[^a-z,]/g, '').slice(0, 80);
    if (['scanShape', 'growShape', 'markShape', 'figShape'].includes(k) && !okIcon(v)) continue;
    // tinta escolhida à mão: só hex
    if (k === 'inkOverride' && !isHex(v)) continue;
    objectState[k] = v && typeof v === 'object' ? JSON.parse(JSON.stringify(v)) : v;
  }
  if (objectState.shape === 'obj' && !hasObj) objectState.shape = 'rubik';
  migrateState(objectState, preset.state);
  const p = preset.pattern;
  if (p) {
    // tudo checado: essas cores e formas viram SVG (innerHTML) no Azulejo/Mosaico
    if (isHex(p.background)) patternState.background = p.background;
    const colors = Array.isArray(p.colors)
      ? p.colors
          .filter((c) => c && isHex(c.color))
          .slice(0, 16)
          .map((c) => ({ color: c.color, weight: Number.isFinite(c.weight) ? Math.min(10, Math.max(0, c.weight)) : 1 }))
      : [];
    if (colors.length) patternState.colors = colors;
    const customKeys = new Set((patternState.customShapes || []).map((c) => c && c.key));
    const shapes = Array.isArray(p.shapesAllowed)
      ? p.shapesAllowed.filter((k) => typeof k === 'string' && (Object.hasOwn(SHAPES, k) || (/^custom:\d+$/.test(k) && customKeys.has(k))))
      : [];
    if (shapes.length) patternState.shapesAllowed = [...new Set(shapes)];
    patternState.themeKey = typeof p.themeKey === 'string' && /^[\w-]{1,40}$/.test(p.themeKey) ? p.themeKey : 'custom';
  }
  return true;
}

// formas que saíram do menu (eram malhas que não giravam) viram o cubo
// mágico com a silhueta mais próxima; torre vira bloco mais alto que largo
const OLD_SHAPES = { cube: 'cube', tower: 'cube', sphere: 'sphere', capsule: 'capsule', cylinder: 'cylinder', torus: 'round', knot: 'round' };

// preset/link antigo: completa o que não existia (liga/desliga explícitos)
export function migrateState(S, raw = S) {
  // a câmera em viagem é só da estrutura
  if (!canTravel(S.shape) && S.camMove === 'journey') S.camMove = 'none';
  if (!S.cubeH || raw.cubeH === undefined) S.cubeH = raw.cubeH ?? S.cubeN;
  if (OLD_SHAPES[S.shape]) {
    const old = S.shape;
    S.silhouette = OLD_SHAPES[old];
    S.shape = 'rubik';
    if (old === 'tower') S.cubeH = Math.min(10, Math.round((S.cubeN || 3) * 1.7));
  }
  // preset de antes das silhuetas era sempre cubo
  if (raw.silhouette === undefined && !OLD_SHAPES[raw.shape]) S.silhouette = 'cube';
  if (!S.silhouette) S.silhouette = 'cube';
  // "vão entre cubinhos" saiu do painel (fazia o mesmo que afastar)
  if (S.bodyGap > 0) {
    if (!(S.explode > 0)) S.explode = Math.min(1.5, S.bodyGap);
    S.bodyGap = 0;
  }
  if (raw.apart === undefined) {
    S.apart = (raw.swapCount ?? 0) > 0;
    if (!S.apart) S.swapCount = 4;
  }
  if (raw.gapOn === undefined) {
    S.gapOn = (raw.gap ?? 0) > 0;
    if (!S.gapOn) S.gap = 0.08;
  }
  if (raw.grainOn === undefined) {
    S.grainOn = (raw.grain ?? 0) > 0;
    if (!S.grainOn) S.grain = 0.5;
  }
  return S;
}

export function loadSaved() {
  try {
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');
    return Array.isArray(list) ? list.filter((p) => p && typeof p.name === 'string' && p.preset) : [];
  } catch {
    return [];
  }
}

export function storeSaved(list) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
    return true;
  } catch {
    return false;
  }
}

// o código do link é o mesmo de toda aba
export { encodeState as encodePreset, decodeState as decodePreset } from '../../core/share.js';

export function presetFromHash(hash = location.hash) {
  const m = new RegExp(`^#${HASH_KEY}=(.+)$`).exec(hash || '');
  return m ? decodeState(m[1]) : null;
}
